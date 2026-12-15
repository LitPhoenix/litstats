// Lit Mines secrets: each one is sealed with a key made from the thing the player has to do.
// The page finds the key by doing it; the server checks the key by opening the seal. The plain list never ships.
'use strict';
const crypto = require('crypto');
/* the published table, read on first use (the builder runs before it exists) */
const table = () => { try { return require('../../assets/js/idle-secrets.js').S || []; } catch (e) { return []; } };

const sha = (s) => crypto.createHash('sha256').update(s, 'utf8').digest();
/** The public id and the private key for a trigger. */
function derive(on) {
  return { id: sha('lm1:id:' + on).toString('hex').slice(0, 12), key: sha('lm1:key:' + on).toString('hex') };
}
/** Seal one source entry { on, ap, kind, q?, i?, pay } into a published one { id, k, ap, q?, i?, c }. */
function seal(x) {
  const { id, key } = derive(x.on), pt = Buffer.from(JSON.stringify(x.pay || {}), 'utf8');
  const iv = sha('lm1:iv:' + x.on + '|' + pt.toString('utf8')).subarray(0, 12); // new nonce whenever the payload changes
  const c = crypto.createCipheriv('aes-256-gcm', Buffer.from(key, 'hex'), iv);
  const ct = Buffer.concat([c.update(pt), c.final()]);
  const e = { id, k: x.kind, ap: x.ap };
  if (x.q) { e.q = x.q; e.i = x.i; }
  e.c = Buffer.concat([iv, ct, c.getAuthTag()]).toString('base64');
  return e;
}
/** The payload of a published entry, or null when the key is wrong. */
function open(e, keyHex) {
  if (!e || typeof keyHex !== 'string' || !/^[0-9a-f]{64}$/.test(keyHex)) return null;
  const raw = Buffer.from(String(e.c || ''), 'base64');
  if (raw.length < 29) return null;
  try {
    const d = crypto.createDecipheriv('aes-256-gcm', Buffer.from(keyHex, 'hex'), raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(raw.length - 16));
    return JSON.parse(Buffer.concat([d.update(raw.subarray(12, raw.length - 16)), d.final()]).toString('utf8'));
  } catch (err) { return null; }
}
/** For the engine's checks: the payload when this key opens secret `id`, otherwise null. */
const verify = (id, key) => open(table().find((e) => e.id === id), key);

module.exports = { derive, seal, open, verify };
