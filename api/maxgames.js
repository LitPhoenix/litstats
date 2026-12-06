// GET /api/maxgames -> players found by live lookups, merged into the Max Games page on load.
// Cached for 30 min at the CDN: the list is ~400 KB, so a short cache would burn through the Redis bandwidth allowance.
const { listPlayers } = require('./_maxgames_registry');

module.exports = async (req, res) => {
  if (!require('./_lib/guard').guard(req, res, { cache: 'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400' })) return;
  try {
    return res.status(200).json(await listPlayers());
  } catch (e) {
    console.error('maxgames registry read failed:', e.message);
    return res.status(200).json({ configured: false, players: {}, error: e.message });
  }
};