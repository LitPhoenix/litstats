// Picks the Hypixel API key for a request.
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
