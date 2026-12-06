// api/_lib/hypixelkey.js: which Hypixel API key a request uses.
// Keys live only in Vercel env vars: HYPIXEL_API_KEY (main) and HYPIXEL_API_KEY_2 (optional second key).
// Rotation is switched on/off in the admin dashboard (/admin -> "Hypixel API keys"), stored in Redis as ls:cfg:keyrotate.
// When on, requests alternate between the keys so each carries half the load. When off (or with only one key), every
// request uses the main key. The switch is read from Redis at most once a minute per server instance, so it's nearly free.
'use strict';
const kv = require('../_kv');

const FLAG = 'ls:cfg:keyrotate';
const keys = () => [process.env.HYPIXEL_API_KEY, process.env.HYPIXEL_API_KEY_2].map((k) => (k || '').trim()).filter(Boolean);
let rotate = false, checked = 0, turn = 0, pending = null;

function refresh() {
  if (pending || Date.now() - checked < 60000 || !kv.isConfigured()) return;
  checked = Date.now();
  pending = kv.redis(['GET', FLAG]).then((v) => { rotate = v === '1'; }).catch(() => {}).finally(() => { pending = null; });
}

/** The key for this request (rotating when switched on and a second key exists). */
function key() {
  refresh();
  const k = keys();
  if (!rotate || k.length < 2) return k[0];
  turn = (turn + 1) % k.length;
  return k[turn];
}

async function status() {
  const v = kv.isConfigured() ? await kv.redis(['GET', FLAG]) : null;
  return { rotate: v === '1', keys: keys().length };
}
async function setRotate(on) {
  await kv.redis(on ? ['SET', FLAG, '1'] : ['DEL', FLAG]);
  rotate = !!on; checked = Date.now();
  return status();
}

module.exports = { key, status, setRotate };
