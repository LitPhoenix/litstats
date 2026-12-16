// In-memory Redis stand-in for local development (KV_MEMORY=1). Implements only the commands LitStats uses.
// Data lives in this process and disappears on restart. Never used in production.
const DB = new Map(), EXP = new Map();
const live = (k) => { const e = EXP.get(k); if (e && Date.now() > e) { DB.delete(k); EXP.delete(k); } return DB.get(k); };
const S = (v) => (v == null ? null : String(v));
const hash = (k) => { let v = live(k); if (!(v instanceof Map)) { v = new Map(); DB.set(k, v); } return v; };
const set_ = (k) => { let v = live(k); if (!(v instanceof Set)) { v = new Set(); DB.set(k, v); } return v; };
const zset = (k) => { let v = live(k); if (!(v && v.z)) { v = { z: new Map() }; DB.set(k, v); } return v.z; };
const list = (k) => { let v = live(k); if (!Array.isArray(v)) { v = []; DB.set(k, v); } return v; };
function lexIn(m, min, max) {
  const lo = min === '-' ? null : min.slice(1), hi = max === '+' ? null : max.slice(1);
  if (lo !== null && (min[0] === '[' ? m < lo : m <= lo)) return false;
  if (hi !== null && (max[0] === '[' ? m > hi : m >= hi)) return false;
  return true;
}
function exec(cmd) {
  const [c, k, ...a] = cmd.map(String); const C = c.toUpperCase();
  switch (C) {
    case 'GET': { const v = live(k); return typeof v === 'string' ? v : null; }
    case 'SCAN': { // SCAN cursor MATCH pattern COUNT n: everything in one step (cursor back to 0); only * wildcards
      const mi = a.findIndex((x) => x.toUpperCase() === 'MATCH'), pat = mi >= 0 ? a[mi + 1] : '*';
      const re = new RegExp('^' + pat.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
      return ['0', [...DB.keys()].filter((x) => live(x) !== undefined && re.test(x))];
    }
    case 'SET': {
      const nx = a.includes('NX'), exI = a.indexOf('EX');
      if (nx && live(k) !== undefined) return null;
      DB.set(k, a[0]); if (exI > -1) EXP.set(k, Date.now() + Number(a[exI + 1]) * 1000); else EXP.delete(k);
      return 'OK';
    }
    case 'DEL': { let n = 0; [k, ...a].forEach((x) => { if (DB.delete(x)) n++; EXP.delete(x); }); return n; }
    case 'EXISTS': return live(k) !== undefined ? 1 : 0;
    case 'EXPIRE': if (live(k) === undefined) return 0; EXP.set(k, Date.now() + Number(a[0]) * 1000); return 1;
    case 'INCR': case 'INCRBY': { const v = Number(live(k) || 0) + (C === 'INCR' ? 1 : Number(a[0])); DB.set(k, String(v)); return v; }
    case 'HSET': { const h = hash(k); let n = 0; for (let i = 0; i < a.length; i += 2) { if (!h.has(a[i])) n++; h.set(a[i], a[i + 1]); } return n; }
    case 'HGET': { const h = live(k); return h instanceof Map ? S(h.get(a[0])) : null; }
    case 'HMGET': { const h = live(k); return a.map((f) => (h instanceof Map ? S(h.get(f)) : null)); }
    case 'HGETALL': { const h = live(k); return h instanceof Map ? [...h].flat() : []; }
    case 'HDEL': { const h = live(k); let n = 0; if (h instanceof Map) a.forEach((f) => { if (h.delete(f)) n++; }); return n; }
    case 'HINCRBY': { const h = hash(k); const v = Number(h.get(a[0]) || 0) + Number(a[1]); h.set(a[0], String(v)); return v; }
    case 'SADD': { const s = set_(k); let n = 0; a.forEach((m) => { if (!s.has(m)) { s.add(m); n++; } }); return n; }
    case 'SREM': { const s = live(k); let n = 0; if (s instanceof Set) a.forEach((m) => { if (s.delete(m)) n++; }); return n; }
    case 'SMEMBERS': { const s = live(k); return s instanceof Set ? [...s] : []; }
    case 'SISMEMBER': { const s = live(k); return s instanceof Set && s.has(a[0]) ? 1 : 0; }
    case 'SCARD': { const s = live(k); return s instanceof Set ? s.size : 0; }
    case 'ZADD': { const z = zset(k); let n = 0; for (let i = 0; i < a.length; i += 2) { if (!z.has(a[i + 1])) n++; z.set(a[i + 1], Number(a[i])); } return n; }
    case 'ZREM': { const z = live(k); let n = 0; if (z && z.z) a.forEach((m) => { if (z.z.delete(m)) n++; }); return n; }
    case 'ZRANGEBYLEX': {
      const z = live(k); if (!(z && z.z)) return [];
      let out = [...z.z.keys()].sort().filter((m) => lexIn(m, a[0], a[1]));
      const li = a.indexOf('LIMIT'); if (li > -1) out = out.slice(Number(a[li + 1]), Number(a[li + 1]) + Number(a[li + 2]));
      return out;
    }
    case 'ZSCORE': { const z = live(k); return z && z.z && z.z.has(a[0]) ? String(z.z.get(a[0])) : null; }
    case 'ZREVRANGE': {
      const z = live(k); if (!(z && z.z)) return [];
      const arr = [...z.z].sort((x, y) => y[1] - x[1]).slice(Number(a[0]), Number(a[1]) === -1 ? undefined : Number(a[1]) + 1);
      return a.includes('WITHSCORES') ? arr.flatMap(([m, s]) => [m, String(s)]) : arr.map(([m]) => m);
    }
    case 'LPUSH': { const l = list(k); l.unshift(...a.reverse()); return l.length; }
    case 'LRANGE': { const l = live(k); if (!Array.isArray(l)) return []; const e = Number(a[1]); return l.slice(Number(a[0]), e === -1 ? undefined : e + 1); }
    case 'LREM': { const l = live(k); if (!Array.isArray(l)) return 0; const before = l.length; DB.set(k, l.filter((x) => x !== a[1])); return before - DB.get(k).length; }
    case 'LTRIM': { const l = live(k); if (!Array.isArray(l)) return 'OK'; const e = Number(a[1]); DB.set(k, l.slice(Number(a[0]), e === -1 ? undefined : e + 1)); return 'OK'; }
    case 'LLEN': { const l = live(k); return Array.isArray(l) ? l.length : 0; }
    default: throw new Error('KV_MEMORY: unsupported command ' + C);
  }
}
module.exports = { exec };
