// GET /api/search?q=lit       -> { players: [{ name, uuid, rank, rankPlusColor, monthlyRankColor }] }  (name suggestions)
// GET /api/search?cape=<uuid>  -> { cape: url | null }  the player's Mojang cape, for the 3D skin viewers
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

module.exports = async (req, res) => {
  const isCape = req.query.cape !== undefined;
  const cache = isCape ? 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' : 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';
  if (!guard(req, res, { cache, rate: { perMinute: 120, burst: 30 } })) return;
  if (isCape) return cape(req, res);
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.status(200).json({ players: [] });
  try { return res.status(200).json({ players: await searchNames(q, Math.min(10, +req.query.limit || 8)) }); }
  catch (e) { res.setHeader('Cache-Control', 'no-store'); return res.status(200).json({ players: [], error: 'search unavailable' }); }
};
