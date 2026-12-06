// GET /api/search?q=lit -> { players: [{ name, uuid, rank, rankPlusColor, monthlyRankColor }] }
// Prefix search over every player LitStats has looked up (Redis sorted set ls:names, see _lib/players.js).
// One Redis command per uncached prefix; the CDN caches each prefix for an hour.
const { guard } = require('./_lib/guard');
const { searchNames } = require('./_lib/players');

module.exports = async (req, res) => {
  if (!guard(req, res, { cache: 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400', rate: { perMinute: 120, burst: 30 } })) return;
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.status(200).json({ players: [] });
  try { return res.status(200).json({ players: await searchNames(q, Math.min(10, +req.query.limit || 8)) }); }
  catch (e) { res.setHeader('Cache-Control', 'no-store'); return res.status(200).json({ players: [], error: 'search unavailable' }); }
};
