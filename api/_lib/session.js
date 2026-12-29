// Signed-in users, their linked Minecraft accounts, and signed values.
'use strict';
const crypto = require('crypto');
const kv = require('../_kv');
const P = 'ls:';
const SESSION_DAYS = 30;

const secret = () => process.env.SESSION_SECRET || process.env.CLOUDFLARE_AUTH_TOKEN || 'dev-only-secret';
const sign = (v) => crypto.createHmac('sha256', secret()).update(v).digest('base64url').slice(0, 32);
/** Tamper-proof short value: "<payload>.<sig>" */
const seal = (obj) => { const p = Buffer.from(JSON.stringify(obj)).toString('base64url'); return p + '.' + sign(p); };
const unseal = (s) => { const [p, g] = String(s || '').split('.'); if (!p || !g || sign(p) !== g) return null; try { return JSON.parse(Buffer.from(p, 'base64url').toString()); } catch (e) { return null; } };

function cookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach((c) => { const i = c.indexOf('='); if (i > 0) out[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim()); });
  return out;
}
const isLocal = (req) => /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(String(req.headers.host || ''));
function cookieAttrs(req, maxAge) {
  return ['Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAge}`, ...(isLocal(req) ? [] : ['Secure', 'Domain=.litstats.com'])].join('; ');
}

async function createSession(req, res, discordId) {
  const sid = crypto.randomBytes(24).toString('base64url');
  await kv.redis(['SET', P + 'sess:' + sid, String(discordId), 'EX', String(SESSION_DAYS * 86400)]);
  res.setHeader('Set-Cookie', `ls_sid=${sid}; ${cookieAttrs(req, SESSION_DAYS * 86400)}`);
  return sid;
}
/** Start the 30 days again, for somebody who is signed in. */
async function renewSession(req, res) {
  const sid = cookies(req).ls_sid;
  if (sid && await kv.redis(['EXPIRE', P + 'sess:' + sid, String(SESSION_DAYS * 86400)])) res.setHeader('Set-Cookie', `ls_sid=${sid}; ${cookieAttrs(req, SESSION_DAYS * 86400)}`);
}
async function destroySession(req, res) {
  const sid = cookies(req).ls_sid;
  if (sid) await kv.redis(['DEL', P + 'sess:' + sid]).catch(() => {});
  res.setHeader('Set-Cookie', `ls_sid=; ${cookieAttrs(req, 0)}`);
}

/** The signed-in user or null: { id, name, avatar, uuids: [] } */
async function currentUser(req) {
  const sid = cookies(req).ls_sid;
  if (!sid || !kv.isConfigured()) return null;
  const id = await kv.redis(['GET', P + 'sess:' + sid]);
  if (!id) return null;
  return userOf(id, await kv.redis(['HGETALL', P + 'user:' + id]) || []);
}
function userOf(id, f) {
  const u = { id }; for (let i = 0; i < f.length; i += 2) u[f[i]] = f[i + 1];
  u.uuids = (u.uuids || '').split(',').filter(Boolean);
  return u;
}
/** Users by id, in one request (the admin page): null for an id with no user on record. */
async function usersById(ids) {
  if (!ids.length) return [];
  const all = await kv.pipeline(ids.map((id) => ['HGETALL', P + 'user:' + id]));
  return ids.map((id, i) => (all[i] && all[i].length ? userOf(id, all[i]) : null));
}

async function saveUser(id, fields) {
  await kv.redis(['HSET', P + 'user:' + id, ...Object.entries(fields).flatMap(([k, v]) => [k, String(v ?? '')])]);
}

async function linkAccount(user, uuid) {
  const uuids = [...new Set([...user.uuids, uuid])].slice(0, 5);
  await kv.pipeline([['HSET', P + 'user:' + user.id, 'uuids', uuids.join(',')], ['SET', P + 'link:' + uuid, user.id]]);
  return uuids;
}
const ownerOf = (uuid) => kv.redis(['GET', P + 'link:' + uuid]);

module.exports = { seal, unseal, cookies, createSession, renewSession, destroySession, currentUser, usersById, saveUser, linkAccount, ownerOf };
