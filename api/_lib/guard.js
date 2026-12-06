// api/_lib/guard.js: the one front door for every /api route.
//   const { guard } = require('./_lib/guard');
//   if (!guard(req, res, { cache: 'public, max-age=60, s-maxage=300, stale-while-revalidate=600' })) return;
// It handles CORS (exact origin match), OPTIONS, the Cloudflare origin lock, per-IP rate limiting and Cache-Control.
//
// Origin lock (anti-scraping). In Cloudflare, add a Transform Rule on api.litstats.com that sets the request header
// X-Litstats-Auth: <CLOUDFLARE_AUTH_TOKEN>. Then set API_LOCK=strict in Vercel: requests that did not come through
// Cloudflare (e.g. scrapers hitting the *.vercel.app URL directly) are refused. Until then API_LOCK defaults to "soft":
// a wrong token or a foreign browser Origin is refused, but a missing token is allowed.
'use strict';
const crypto = require('crypto');
const localEnv = require('./localenv');
localEnv.load();                     // local dev: .env.local (vercel dev never reads it); no-op on Vercel

// Secrets piped into `vercel env add` (e.g. from console.log) arrive with a trailing newline; strip it once here,
// since every route loads this file before it reads any of them.
for (const k of ['SESSION_SECRET', 'PUBLIC_API_URL', 'ADMIN_TOKEN', 'DISCORD_CLIENT_ID', 'DISCORD_CLIENT_SECRET', 'KOFI_VERIFICATION_TOKEN', 'CLOUDFLARE_AUTH_TOKEN']) {
  if (typeof process.env[k] === 'string') process.env[k] = process.env[k].trim();
}

const SITE_ORIGINS = new Set(['https://litstats.com', 'https://www.litstats.com']);
const isDev = () => !process.env.VERCEL_ENV || process.env.NODE_ENV === 'development';
const isLocalOrigin = (o) => /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
const originAllowed = (o) => SITE_ORIGINS.has(o) || (isDev() && isLocalOrigin(o)) || (process.env.EXTRA_ORIGINS || '').split(',').includes(o);

const safeEq = (a, b) => {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
};

function clientIp(req) {
  return String(req.headers['cf-connecting-ip'] || req.headers['x-real-ip'] || (req.headers['x-forwarded-for'] || '').split(',')[0] || req.socket?.remoteAddress || 'unknown').trim();
}

// Token bucket per IP, kept in this function instance's memory (free: no Redis commands).
// Cloudflare's rate-limiting rule is the first line of defence; this one catches whatever gets past it.
const BUCKETS = new Map();
function rateLimited(ip, { perMinute = 60, burst = 20 } = {}) {
  const now = Date.now(), refill = perMinute / 60000;
  let b = BUCKETS.get(ip);
  if (!b) { b = { tokens: burst, t: now }; BUCKETS.set(ip, b); }
  b.tokens = Math.min(burst, b.tokens + (now - b.t) * refill); b.t = now;
  if (BUCKETS.size > 5000) for (const [k, v] of BUCKETS) { if (now - v.t > 120000) BUCKETS.delete(k); if (BUCKETS.size < 4000) break; }
  if (b.tokens < 1) return Math.ceil((1 - b.tokens) / refill / 1000);
  b.tokens -= 1; return 0;
}

const fail = (res, status, error, extra) => { res.status(status).json({ error, ...(extra || {}) }); return false; };

/** Admin requests carry X-Admin-Token (never a query string, so it can't leak into logs or caches). */
function isAdmin(req) { return safeEq(req.headers['x-admin-token'], process.env.ADMIN_TOKEN); }

/**
 * @param opts.methods  allowed methods (default GET)
 * @param opts.cache    Cache-Control for successful responses (default no-store)
 * @param opts.rate     { perMinute, burst } or false to skip rate limiting (e.g. webhooks)
 * @param opts.public   true = callable without a browser Origin and without the Cloudflare header (webhooks)
 * @returns true when the handler may continue; otherwise a response has already been sent.
 */
function guard(req, res, opts = {}) {
  localEnv.load();                   // picks up .env.local edits without restarting vercel dev (local only)
  const methods = opts.methods || ['GET'];
  const origin = req.headers.origin || '';
  res.setHeader('Vary', 'Origin');
  if (origin && originAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    if (opts.credentials) res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  res.setHeader('Access-Control-Allow-Methods', [...methods, 'OPTIONS'].join(','));
  res.setHeader('Access-Control-Allow-Headers', 'Accept, Content-Type, X-Litstats-Auth, X-Admin-Token');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method === 'OPTIONS') { res.status(204).end(); return false; }
  if (!methods.includes(req.method)) return fail(res, 405, 'Method not allowed');

  if (!opts.public && !isDev()) {
    const expected = process.env.CLOUDFLARE_AUTH_TOKEN, sent = req.headers['x-litstats-auth'];
    const strict = (process.env.API_LOCK || 'soft') === 'strict';
    if (expected && sent && !safeEq(sent, expected)) return fail(res, 403, 'Forbidden');
    if (strict && !(expected && safeEq(sent, expected)) && !isAdmin(req)) return fail(res, 403, 'Forbidden');
    if (origin && !originAllowed(origin)) return fail(res, 403, 'Forbidden');
  }

  if (opts.rate !== false && !isAdmin(req)) {
    const route = String(req.url || '').split('?')[0];          // each endpoint has its own allowance
    const wait = rateLimited(clientIp(req) + '|' + route, opts.rate);
    if (wait) { res.setHeader('Retry-After', String(wait)); return fail(res, 429, 'Too many requests. Slow down a little.'); }
  }
  res.setHeader('Cache-Control', opts.cache || 'no-store');
  // A failure (5xx, or Hypixel saying "slow down") must never sit in the CDN cache: the next visitor should retry.
  const status = res.status.bind(res);
  res.status = (code) => { if (code >= 500 || code === 429) res.setHeader('Cache-Control', 'no-store'); return status(code); };
  return true;
}

module.exports = { guard, isAdmin, clientIp, originAllowed, fail };
