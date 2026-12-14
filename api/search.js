// GET /api/search?q=lit       -> { players: [{ name, uuid, rank, rankPlusColor, monthlyRankColor }] }  (name suggestions)
// GET /api/search?cape=<uuid>  -> { cape: url | null }  the player's Mojang cape, for the 3D skin viewers
// GET /api/search?ofcape=<name> -> { cape: data URL | null }  the player's OptiFine cape. OptiFine serves plain http
//                                  with no CORS, so a browser can't load it itself; this passes the PNG through.
const { guard } = require('./_lib/guard');
const { searchNames } = require('./_lib/players');

// Mojang's profile holds the cape link (base64 JSON). Cached at the CDN for a day per player; nothing is stored.
async function cape(req, res) {
  const u = String(req.query.cape || '').replace(/-/g, '').toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(u)) return res.status(400).json({ cape: null });
  try {
    const r = await fetch(`https://sessionserver.mojang.com/session/minecraft/profile/${u}`, { signal: AbortSignal.timeout(4000) });
    if (r.status === 204 || r.status === 404) return res.status(200).json({ cape: null });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const prop = ((await r.json()).properties || []).find((x) => x.name === 'textures');
    const url = prop ? JSON.parse(Buffer.from(prop.value, 'base64').toString('utf8'))?.textures?.CAPE?.url : null;
    return res.status(200).json({ cape: typeof url === 'string' && /^https?:\/\/textures\.minecraft\.net\//.test(url) ? url.replace(/^http:/, 'https:') : null });
  } catch (e) {
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');   // Mojang hiccup: try again soon
    return res.status(200).json({ cape: null });
  }
}

// OptiFine keeps one PNG per username. Only that host and a checked name are ever fetched, and only a real PNG
// (256 KB at most) is passed on. Cached at the CDN for a day like the Mojang cape; nothing is stored.
const OF_MAX = 256 * 1024;
async function ofcape(req, res) {
  const name = String(req.query.ofcape || '');
  if (!/^\w{1,16}$/.test(name)) return res.status(400).json({ cape: null });
  try {
    const r = await fetch(`http://s.optifine.net/capes/${name}.png`, { signal: AbortSignal.timeout(8000) });
    if (r.status === 404) return res.status(200).json({ cape: null });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    const png = buf.length > 8 && buf.length <= OF_MAX && buf.readUInt32BE(0) === 0x89504e47 && buf.readUInt32BE(4) === 0x0d0a1a0a;
    return res.status(200).json({ cape: png ? 'data:image/png;base64,' + buf.toString('base64') : null });
  } catch (e) {
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');   // OptiFine hiccup: try again soon
    return res.status(200).json({ cape: null });
  }
}

module.exports = async (req, res) => {
  const isOf = req.query.ofcape !== undefined, isCape = isOf || req.query.cape !== undefined;
  const cache = isCape ? 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' : 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';
  if (!guard(req, res, { cache, rate: { perMinute: 120, burst: 30 } })) return;
  if (isOf) return ofcape(req, res);
  if (isCape) return cape(req, res);
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.status(200).json({ players: [] });
  try { return res.status(200).json({ players: await searchNames(q, Math.min(10, +req.query.limit || 8)) }); }
  catch (e) { res.setHeader('Cache-Control', 'no-store'); return res.status(200).json({ players: [], error: 'search unavailable' }); }
};
