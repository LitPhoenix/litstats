// /api/auth: Discord sign-in + Minecraft account verification.
//   GET  ?action=login&return=<url>   -> Discord consent screen (scope: identify)
//   GET  ?action=callback             -> Discord redirects here; creates the session cookie, goes back to <return>
//   GET  ?action=me                   -> { user: null } | { user: { id, name, avatar, accounts: [{ uuid, name }], member: { tier, until } | null } }
//   POST ?action=link   { name }      -> verify a Minecraft account: its Hypixel profile's Discord field must equal
//                                        this Discord account's username (Hypixel: /profile > Social Media > Discord)
//   POST ?action=claim  { uuid, item? } -> one-time code to paste into a Ko-fi message (links a payment to an account;
//                                          with an item, the payment also buys it, and any extra stays as credit)
//   POST ?action=logout
// Env: DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, SESSION_SECRET, HYPIXEL_API_KEY. Redirect URI to register in the
// Discord developer portal: https://api.litstats.com/api/auth?action=callback (and http://localhost:3000/... for dev).
'use strict';
const crypto = require('crypto');
const { guard, fail } = require('./_lib/guard');
const S = require('./_lib/session');
const { resolve } = require('./_lib/players');
const kv = require('./_kv');
const C = require('./_lib/cosmetics');

const RETURN_OK = /^https:\/\/(www\.)?litstats\.com(\/|$)|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/;
// The Discord redirect must match the one registered in the Discord app exactly. Production always uses
// api.litstats.com (override with PUBLIC_API_URL); previews and local dev use their own host.
const apiOrigin = (req) => (process.env.PUBLIC_API_URL || (process.env.VERCEL_ENV === 'production' && 'https://api.litstats.com') || `${/^(localhost|127\.)/.test(req.headers.host || '') ? 'http' : 'https'}://${req.headers.host}`).replace(/\/$/, '');
const redirectUri = (req) => apiOrigin(req) + '/api/auth?action=callback';
const body = (req) => { if (req.body && typeof req.body === 'object') return req.body; try { return JSON.parse(req.body || '{}'); } catch (e) { return {}; } };
const accountsOf = (user) => user.uuids.map((uuid) => ({ uuid, name: user['n:' + uuid] || null }));
const normDiscord = (s) => String(s || '').trim().toLowerCase().replace(/#0$/, '');
/** The best active membership across the user's linked accounts: { tier, until } or null (Faithful site font etc.). */
async function memberOf(user) {
  if (!user.uuids.length) return null;
  const rows = await kv.pipeline(user.uuids.map((u) => ['HMGET', 'ls:sup:' + u, 'tier', 'until']));
  let best = null;
  for (const [tier, until] of rows || []) {
    if (C.TIERS[tier] && Number(until) > Date.now() && (!best || C.TIERS[tier].rank > C.TIERS[best.tier].rank || (C.TIERS[tier].rank === C.TIERS[best.tier].rank && Number(until) > best.until))) best = { tier, until: Number(until) };
  }
  return best;
}

// Sign-in and its callback are page navigations, so their errors are shown as a small page (not raw JSON).
// On localhost the page also says which settings are missing, and where to put them.
const isLocal = (req) => /^(localhost|127\.)/.test(req.headers.host || '');
const escHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function errorPage(req, res, status, title, detail, back) {
  const missing = isLocal(req) ? ['DISCORD_CLIENT_ID', 'DISCORD_CLIENT_SECRET'].filter((k) => !process.env[k]) : [];
  const help = missing.length ? `<div class="box"><b>Local setup:</b> add ${missing.map((k) => `<code>${k}</code>`).join(' and ')} to <code>.env.local</code> (values from discord.com/developers &gt; your app &gt; OAuth2) and try again; the API reads that file on every request under <code>vercel dev</code>. If you just updated the code, restart <code>vercel dev</code> once.</div>` : '';
  const to = RETURN_OK.test(String(back || '')) ? back : 'https://litstats.com/supporter';
  res.statusCode = status; res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
  res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escHtml(title)} · LitStats</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#120f0e;color:#f4ece6;font:15px/1.55 system-ui,sans-serif}main{max-width:460px;padding:28px}h1{font-size:22px;margin:0 0 8px}p{color:#bfb1a8;margin:0 0 18px}.box{margin:0 0 18px;padding:12px 14px;border:1px dashed #5a4a40;border-radius:8px;color:#e8d9cf;font-size:14px}code{background:#2a211d;padding:1px 5px;border-radius:4px}a{display:inline-block;padding:10px 16px;border-radius:8px;background:#ff621a;color:#fff;text-decoration:none;font-weight:700}</style></head>
<body><main><h1>${escHtml(title)}</h1><p>${escHtml(detail)}</p>${help}<a href="${escHtml(to.replace(/[?&]ls_auth=1/, ''))}">Back to LitStats</a></main></body></html>`);
}

module.exports = async (req, res) => {
  const action = String(req.query.action || 'me');
  const nav = action === 'login' || action === 'callback';
  if (!guard(req, res, { methods: ['GET', 'POST'], credentials: true, rate: nav ? { perMinute: 20, burst: 10 } : { perMinute: 60, burst: 20 } })) return;
  if (!kv.isConfigured()) return nav ? errorPage(req, res, 503, 'Accounts are offline', 'Sign-in is not available right now. Please try again later.', req.query.return) : fail(res, 503, 'Accounts are not available right now.');
  // Production must have its own secret; local dev falls back to a fixed one (see _lib/session.js).
  if (process.env.VERCEL_ENV === 'production' && !process.env.SESSION_SECRET) return nav ? errorPage(req, res, 500, 'Sign-in is unavailable', 'The server is missing its session secret.', req.query.return) : fail(res, 500, 'Server misconfigured (SESSION_SECRET).');

  try {
    if (action === 'login') {
      if (!process.env.DISCORD_CLIENT_ID) return errorPage(req, res, 503, "Discord sign-in isn't set up", 'This server has no Discord app configured yet.', req.query.return);
      const back = RETURN_OK.test(String(req.query.return || '')) ? String(req.query.return) : 'https://litstats.com/supporter';
      const state = S.seal({ r: back, t: Date.now(), n: crypto.randomBytes(6).toString('hex') });
      const q = new URLSearchParams({ client_id: process.env.DISCORD_CLIENT_ID, response_type: 'code', redirect_uri: redirectUri(req), scope: 'identify', state, prompt: 'none' });
      res.statusCode = 302; res.setHeader('Location', 'https://discord.com/oauth2/authorize?' + q); return res.end();
    }

    if (action === 'callback') {
      const st = S.unseal(req.query.state);
      if (!st || Date.now() - st.t > 10 * 60 * 1000) return errorPage(req, res, 400, 'Sign-in expired', 'That sign-in link is too old. Please press Sign in with Discord again.');
      if (!req.query.code) { res.statusCode = 302; res.setHeader('Location', st.r); return res.end(); }   // user pressed Cancel
      const tok = await fetch('https://discord.com/api/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: process.env.DISCORD_CLIENT_ID, client_secret: process.env.DISCORD_CLIENT_SECRET || '', grant_type: 'authorization_code', code: String(req.query.code), redirect_uri: redirectUri(req) }) }).then((r) => r.json());
      if (!tok.access_token) return errorPage(req, res, 400, 'Discord sign-in failed', tok.error === 'invalid_client' ? "Discord did not accept this app's client secret." : 'Discord did not complete the sign-in. Please try again.', st.r);
      const me = await fetch('https://discord.com/api/users/@me', { headers: { Authorization: 'Bearer ' + tok.access_token } }).then((r) => r.json());
      if (!me.id) return errorPage(req, res, 400, 'Discord sign-in failed', 'Discord did not return your account. Please try again.', st.r);
      await S.saveUser(me.id, { name: me.global_name || me.username, username: me.username, tag: me.discriminator && me.discriminator !== '0' ? `${me.username}#${me.discriminator}` : me.username, avatar: me.avatar ? `https://cdn.discordapp.com/avatars/${me.id}/${me.avatar}.png?size=64` : '' });
      await S.createSession(req, res, me.id);
      res.statusCode = 302; res.setHeader('Location', st.r); return res.end();
    }

    const user = await S.currentUser(req);
    if (action === 'me') return res.status(200).json({ user: user ? { id: user.id, name: user.name, avatar: user.avatar || null, accounts: accountsOf(user), member: await memberOf(user) } : null });
    if (req.method !== 'POST') return fail(res, 405, 'Use POST');
    if (action === 'logout') { await S.destroySession(req, res); return res.status(200).json({ ok: true }); }
    if (!user) return fail(res, 401, 'Sign in with Discord first.');

    if (action === 'link') {
      const who = await resolve(body(req).name);
      const key = require('./_lib/hypixelkey').key();
      const hp = await fetch(`https://api.hypixel.net/v2/player?uuid=${who.uuid}`, { headers: { 'API-Key': key } }).then((r) => r.json());
      if (!hp.success || !hp.player) return fail(res, 404, 'That player has never joined Hypixel.');
      const set = normDiscord(hp.player.socialMedia?.links?.DISCORD);
      const mine = [user.username, user.tag].filter(Boolean).map(normDiscord);
      if (!set || !mine.includes(set)) {
        return fail(res, 409, `To prove this is your account, set your Discord on Hypixel to "${user.username}" (in game: /profile > Social Media > Discord), then try again.`, { hypixelDiscord: set || null });
      }
      const owner = await S.ownerOf(who.uuid);
      if (owner && owner !== user.id) {                     // the account moved to a new Discord: unlink it from the old one only
        const prev = await kv.redis(['HGET', 'ls:user:' + owner, 'uuids']).catch(() => '');
        await kv.redis(['HSET', 'ls:user:' + owner, 'uuids', String(prev || '').split(',').filter((x) => x && x !== who.uuid).join(',')]).catch(() => {});
      }
      const name = hp.player.displayname || who.name;
      await S.saveUser(user.id, { ['n:' + who.uuid]: name });
      user['n:' + who.uuid] = name;
      user.uuids = await S.linkAccount(user, who.uuid);
      return res.status(200).json({ ok: true, accounts: accountsOf(user) });
    }

    if (action === 'claim') {
      const uuid = String(body(req).uuid || '').replace(/-/g, '').toLowerCase();
      if (!user.uuids.includes(uuid)) return fail(res, 403, 'Link that Minecraft account first.');
      const item = body(req).item ? C.itemOf(String(body(req).item)) : null;
      if (body(req).item && !(item && item.price)) return fail(res, 400, 'That is not for sale.');
      const code = 'LS-' + crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
      await kv.redis(['SET', 'ls:claim:' + code, item ? uuid + '|' + item.id : uuid, 'EX', String(7 * 86400)]);
      return res.status(200).json({ code, expiresInDays: 7, item: item ? { id: item.id, name: item.name, price: item.price } : null });
    }
    return fail(res, 400, 'Unknown action');
  } catch (e) {
    console.error('auth', e);
    return fail(res, e.status || 500, e.status === 404 ? 'Player not found' : 'Something went wrong. Please try again.');
  }
};
