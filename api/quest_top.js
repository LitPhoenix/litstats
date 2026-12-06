// GET /api/quest_top -> { last_update, games: [{ key, name, total, players: [{ uuid, username, count }] }] }
const { getBoard } = require('./_quest_board');

module.exports = async (req, res) => {
  if (!require('./_lib/guard').guard(req, res, { cache: 'public, max-age=60, s-maxage=120, stale-while-revalidate=600' })) return;
  try { return res.status(200).json(await getBoard(100)); }
  catch (e) { console.error('quest_top error:', e); return res.status(500).json({ error: `Failed to load board: ${e.message}` }); }
};