// Shared storage client.
const find = (sfx) => Object.keys(process.env).find(k => !k.includes('READ_ONLY') && sfx.some(s => k.endsWith(s)) && process.env[k]);
const urlName = () => find(['REST_API_URL', 'REDIS_REST_URL']);
const tokenName = () => find(['REST_API_TOKEN', 'REDIS_REST_TOKEN']);
const memory = () => process.env.KV_MEMORY === '1';
const isConfigured = () => memory() || !!(urlName() && tokenName());

async function call(path, body) {
  const res = await fetch(process.env[urlName()] + path, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env[tokenName()]}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error((json && json.error) || `Redis HTTP ${res.status}`);
  return json;
}
/** Single command. */
async function redis(cmd) {
  if (memory()) return require('./_kv_memory').exec(cmd);
  const j = await call('', cmd); if (j.error) throw new Error(j.error); return j.result;
}
/** Many commands in one HTTP request. Returns results in order. */
async function pipeline(cmds) {
  if (!cmds.length) return [];
  if (memory()) { const m = require('./_kv_memory'); return cmds.map(c => m.exec(c)); }
  const arr = await call('/pipeline', cmds);
  return arr.map(r => { if (r.error) throw new Error(r.error); return r.result; });
}
/* Store a record only if nobody stored it since it was read. The record is JSON that starts with its own write count,
   {"wv":N,...}. `after` are commands that go with it (a board line): all of it happens in one step, or none of it. */
const SWAP = `local c = redis.call('GET', KEYS[1])
if ARGV[1] ~= '-' then
  if not c then return 0 end
  if (string.match(c, '^{"wv":(%d+)') or '0') ~= ARGV[1] then return 0 end
end
redis.call('SET', KEYS[1], ARGV[2])
for i = 3, #ARGV do redis.call(unpack(cjson.decode(ARGV[i]))) end
return 1`;
/** was: the write count that was read. Returns false when the record moved on (or is gone): read it again. */
async function swap(key, was, json, after = []) {
  if (memory()) {
    const cur = require('./_kv_memory').exec(['GET', key]), m = cur && /^{"wv":(\d+)/.exec(cur);
    if (!cur || (m ? m[1] : '0') !== String(was)) return false;
    await module.exports.pipeline([['SET', key, json], ...after]); return true;
  }
  const keys = [key, ...new Set(after.map((c) => c[1]))];
  try {
    return Number(await redis(['EVAL', SWAP, String(keys.length), ...keys, String(was), json, ...after.map((c) => JSON.stringify(c.map(String)))])) === 1;
  } catch (e) {
    if (!/unknown command|NOPERM|not (allowed|supported|available)|script/i.test(String(e && e.message))) throw e;
    console.error('swap: scripts are off here, storing the plain way'); // saving goes on, without the guard against two writes at once
    await pipeline([['SET', key, json], ...after]); return true;
  }
}
module.exports = { isConfigured, redis, pipeline, swap, SWAP };
