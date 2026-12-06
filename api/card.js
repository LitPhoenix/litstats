// GET /api/card?player=<name>            -> 1200x630 PNG share card (head, rank, AP, completion, maxed games, quests)
// GET /api/card?player=<name>&html=1     -> tiny HTML page with Open Graph tags, for link-preview bots only
//
// Share links are https://litstats.com/p/<name> (or /p/<name>/<page>). vercel.json sends link-preview bots (Discord,
// Twitter/X, WhatsApp, Telegram, Slack...) to the HTML mode, and redirects everyone else straight to the page, so a
// human click never runs this function. The image lives at https://api.litstats.com/api/card/<name>.png: the .png
// ending lets Cloudflare cache it, and each card is rendered at most once per player per 6 hours per CDN region.
//
// Cost: no Redis reads except the small cosmetics map (memoised) and the name lookup the player endpoint already does.
'use strict';
const fs = require('fs');
const path = require('path');
const { guard } = require('./_lib/guard');

const NAME_RE = /^[A-Za-z0-9_]{1,16}$/;
const SITE = 'https://litstats.com';
const API = 'https://api.litstats.com';
const FALLBACK_IMG = SITE + '/img/lq-opengraph.jpg';
const PAGES = {
  ap: ['Achievement cabinet', 'every achievement, AP and completion'],
  quest: ['Quests', 'quests left today and this week, plus their quest calendar'],
  megawalls: ['Mega Walls', 'class prestiges, upgrades and skins'],
  blitz: ['Blitz kits', 'Blitz Survival Games kit levels'],
  blitzstars: ['Blitz Stars', 'Blitz Star unlocks'],
  skywars: ["Angel's Descent", "SkyWars Angel's Descent unlocks"],
  bedwars: ['Dreamfeast', 'Bed Wars Dreamfeast unlocks'],
  mm: ['Murder Mystery Descent', 'Murder Mystery Descent unlocks'],
};

// ---- Minecraft colours (dark backgrounds) ---------------------------------------------------------------------------
const MC = { BLACK: '#000000', DARK_BLUE: '#3b4dff',  // real #0000AA is unreadable on the dark card DARK_GREEN: '#00AA00', DARK_AQUA: '#00AAAA', DARK_RED: '#AA0000', DARK_PURPLE: '#AA00AA',
  GOLD: '#FFAA00', GRAY: '#AAAAAA', DARK_GRAY: '#555555', BLUE: '#5555FF', GREEN: '#55FF55', AQUA: '#55FFFF', RED: '#FF5555',
  LIGHT_PURPLE: '#FF55FF', YELLOW: '#FFFF55', WHITE: '#FFFFFF' };
function rankParts(rank, plusColor, monthly) {
  const r = String(rank || 'NON').replace(/[[\]]/g, '').toUpperCase();
  if (r === 'NON' || !r) return null;
  const plus = MC[plusColor] && plusColor !== 'BLACK' ? MC[plusColor] : MC.RED;
  if (r.includes('++')) { const c = monthly === 'AQUA' ? MC.AQUA : MC.GOLD; return { c, parts: [['[MVP', c], ['++', plus], [']', c]] }; }
  if (r.startsWith('MVP')) return { c: MC.AQUA, parts: r.includes('+') ? [['[MVP', MC.AQUA], ['+', plus], [']', MC.AQUA]] : [['[MVP]', MC.AQUA]] };
  if (r.startsWith('VIP')) return { c: MC.GREEN, parts: r.includes('+') ? [['[VIP', MC.GREEN], ['+', MC.GOLD], [']', MC.GREEN]] : [['[VIP]', MC.GREEN]] };
  if (r.includes('YOUTUBE')) return { c: MC.RED, parts: [['[', MC.RED], ['YOUTUBE', MC.WHITE], [']', MC.RED]] };
  if (r.includes('PIG')) return { c: MC.LIGHT_PURPLE, parts: [['[PIG', MC.LIGHT_PURPLE], ['+++', MC.AQUA], [']', MC.LIGHT_PURPLE]] };
  if (r === 'GAME_MASTER' || r === 'GM') return { c: MC.DARK_GREEN, parts: [['[GM]', MC.DARK_GREEN]] };
  const c = MC.RED; return { c, parts: [['[' + r.replace(/_/g, ' ').slice(0, 10) + ']', c]] };
}

// ---- small helpers --------------------------------------------------------------------------------------------------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');
const day = () => new Date().toISOString().slice(0, 10).replace(/-/g, '');
const h = (type, style, children) => ({ type, props: { style, children } });
const row = (style, children) => h('div', { display: 'flex', ...style }, children);
const text = (t, style) => h('div', { display: 'flex', ...style }, t);

let font = null;
const fontData = () => (font ||= fs.readFileSync(path.join(__dirname, '..', 'assets', 'fonts', 'Minecraft.ttf')));

// satori turns the element tree into SVG; resvg (WebAssembly, no native binary) turns the SVG into PNG.
let engineP = null;
function engine() {
  return (engineP ||= (async () => {
    const resvg = require('@resvg/resvg-wasm');
    await resvg.initWasm(fs.readFileSync(require.resolve('@resvg/resvg-wasm/index_bg.wasm')));
    return { satori: require('satori').default, Resvg: resvg.Resvg };
  })().catch((e) => { engineP = null; throw e; }));
}
async function toPng(tree) {
  const { satori, Resvg } = await engine();
  const svg = await satori(tree, { width: 1200, height: 630, fonts: [{ name: 'Minecraft', data: fontData(), weight: 400, style: 'normal' }] });
  return Buffer.from(new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng());
}

async function fetchHead(uuid) {
  try {
    const r = await fetch(`https://minotar.net/helm/${uuid}/240.png`, { signal: AbortSignal.timeout(3000) });
    if (!r.ok) return null;
    return 'data:image/png;base64,' + Buffer.from(await r.arrayBuffer()).toString('base64');
  } catch (e) { return null; }
}

// Supporter looks (accent colour, tier, title). The map is tiny; keep it for 10 minutes.
let cos = { t: 0, map: {} };
const TIER = { supporter: ['Ember', '#ff7a2f'], champion: ['Arcane', '#a970ff'], legend: ['Phoenix', '#f5c443'] };
async function lookOf(uuid) {
  try {
    if (Date.now() - cos.t > 600000) cos = { t: Date.now(), map: await require('./_lib/cosmetics').publicMap() };
    return cos.map[String(uuid).replace(/-/g, '').toLowerCase()] || null;
  } catch (e) { return null; }
}

// The player endpoint, called in-process: same caches, same Redis bookkeeping, no second function invocation.
function loadPlayer(name) {
  return new Promise((resolve) => {
    const headers = {};
    const res = {
      statusCode: 200,
      setHeader(k, v) { headers[String(k).toLowerCase()] = v; },
      getHeader(k) { return headers[String(k).toLowerCase()]; },
      status(c) { this.statusCode = c; return this; },
      json(b) { resolve({ status: this.statusCode, body: b }); return this; },
      send(b) { resolve({ status: this.statusCode, body: b }); return this; },
      end() { resolve({ status: this.statusCode, body: null }); return this; },
    };
    const req = { method: 'GET', url: '/api/player?name=' + name, query: { name }, socket: {},
      headers: { 'x-litstats-auth': process.env.CLOUDFLARE_AUTH_TOKEN || '', 'x-admin-token': process.env.ADMIN_TOKEN || '', 'cf-connecting-ip': 'card-renderer' } };
    Promise.resolve(require('./player')(req, res)).catch((e) => resolve({ status: 500, body: { error: e.message } }));
  });
}

// ---- the card -------------------------------------------------------------------------------------------------------
function stat(label, value, sub) {
  return h('div', { display: 'flex', flexDirection: 'column', gap: 10, width: 250 }, [
    text(label, { fontSize: 18, color: '#8b8b95', letterSpacing: 1 }),
    text(value, { fontSize: 46, color: '#f4f4f6' }),
    text(sub || ' ', { fontSize: 18, color: '#6f6f78' }),
  ]);
}

function cardTree(p, head, look) {
  const rk = rankParts(p.rank, p.rankPlusColor, p.monthlyRankColor);
  const nameColor = rk ? rk.c : '#d8d8dc';
  const tier = look && look.tier && TIER[look.tier];
  const accent = (look && look.ac) || (tier && tier[1]) || '#ff621a';
  const g = p.globalTotals || {};
  const pct = g.possibleAchs ? (g.unlockedAchs / g.possibleAchs) * 100 : 0;
  const nameSize = p.username.length > 13 ? 62 : 72;

  const chips = [];
  if (tier) chips.push(text(tier[0], { fontSize: 20, color: accent, border: `2px solid ${accent}`, borderRadius: 8, padding: '6px 12px', background: 'rgba(255,255,255,0.04)' }));
  if (look && look.ti) chips.push(text(look.ti, { fontSize: 20, color: '#c9c9cf', padding: '8px 2px' }));
  if (p.guildTag) chips.push(text('[' + p.guildTag + ']', { fontSize: 22, color: MC[p.guildColor] && p.guildColor !== 'BLACK' ? MC[p.guildColor] : MC.GRAY, padding: '7px 2px' }));

  return h('div', {
    width: 1200, height: 630, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '56px 64px 48px',
    fontFamily: 'Minecraft', color: '#f4f4f6',
    backgroundColor: '#0c0c0f',
    backgroundImage: `radial-gradient(circle at 0% 0%, ${accent}40 0%, transparent 55%), radial-gradient(circle at 100% 100%, ${accent}22 0%, transparent 50%)`,
  }, [
    row({ alignItems: 'center', gap: 48 }, [
      h('div', { display: 'flex', width: 216, height: 216, borderRadius: 20, padding: 8, background: tier ? accent : 'rgba(255,255,255,0.08)', boxShadow: `0 0 60px ${accent}55` },
        [head ? { type: 'img', props: { src: head, width: 200, height: 200, style: { width: 200, height: 200, borderRadius: 14 } } } : h('div', { width: 200, height: 200, borderRadius: 14, background: '#2a2a31' }, null)]),
      h('div', { display: 'flex', flexDirection: 'column', gap: 18, flex: 1 }, [
        row({ alignItems: 'baseline', gap: 18, flexWrap: 'wrap' }, [
          rk ? row({ fontSize: nameSize * 0.72 }, rk.parts.map(([t, c]) => text(t, { color: c }))) : null,
          text(p.username, { fontSize: nameSize, color: nameColor }),
        ].filter(Boolean)),
        chips.length ? row({ gap: 14, alignItems: 'center' }, chips) : null,
      ].filter(Boolean)),
    ]),
    h('div', { display: 'flex', flexDirection: 'column', gap: 22 }, [
      row({ justifyContent: 'space-between' }, [
        stat('ACHIEVEMENT POINTS', num(p.achievementPoints), g.possibleAP ? 'of ' + num(g.possibleAP) : ''),
        stat('COMPLETION', pct.toFixed(1) + '%', g.possibleAchs ? num(g.unlockedAchs) + ' of ' + num(g.possibleAchs) : ''),
        stat('GAMES MAXED', num((p.maxGames || []).length), 'fully completed'),
        stat('QUESTS', num(p.questsCompleted), 'completed'),
      ]),
      h('div', { display: 'flex', width: '100%', height: 14, borderRadius: 7, background: 'rgba(255,255,255,0.08)' },
        [h('div', { display: 'flex', width: Math.max(1, Math.min(100, pct)).toFixed(2) + '%', height: 14, borderRadius: 7, backgroundImage: `linear-gradient(90deg, ${accent}, #ffb46a)` }, null)]),
      row({ justifyContent: 'space-between', alignItems: 'center' }, [
        row({ alignItems: 'center', gap: 14 }, [text('LitStats', { fontSize: 30, color: accent }), text('litstats.com/p/' + p.username.toLowerCase(), { fontSize: 20, color: '#77777f' })]),
        text('Hypixel achievements', { fontSize: 20, color: '#77777f' }),
      ]),
    ]),
  ]);
}

const rendered = new Map();                                  // name|day -> PNG buffer (two bots asking at once share one render)
async function renderPng(name) {
  const key = name.toLowerCase() + '|' + day();
  if (rendered.has(key)) return { png: await rendered.get(key) };
  const job = (async () => {
    const r = await loadPlayer(name);
    if (r.status !== 200 || !r.body || !r.body.username) { const e = new Error((r.body && r.body.error) || 'lookup failed'); e.status = r.status; throw e; }
    const p = r.body;
    const [head, look] = await Promise.all([fetchHead(String(p.uuid).replace(/-/g, '')), lookOf(p.uuid)]);
    return toPng(cardTree(p, head, look));
  })();
  rendered.set(key, job);
  if (rendered.size > 40) rendered.delete(rendered.keys().next().value);
  try { return { png: await job }; } catch (e) { rendered.delete(key); throw e; }
}

// Pages that were renamed: old share links (/p/<name>/cabinet) still unfurl as the new page.
const PAGE_ALIAS = { cabinet: 'ap', angel: 'skywars' };
function botPage(name, page) {
  page = PAGE_ALIAS[page] || page;
  const [label, what] = PAGES[page] || PAGES.ap;
  const target = `${SITE}/${page in PAGES ? page : 'ap'}?player=${encodeURIComponent(name)}`;
  const title = `${name} - ${label} | LitStats`;
  const desc = `${name}'s Hypixel stats on LitStats: ${what}.`;
  const image = `${API}/api/card/${encodeURIComponent(name.toLowerCase())}.png?d=${day()}`;   // new URL each day, so chat apps don't keep a stale card
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"><meta name="theme-color" content="#ff5100">
<meta property="og:type" content="profile"><meta property="og:site_name" content="LitStats"><meta property="og:url" content="${esc(SITE + '/p/' + name)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(image)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(image)}">
<link rel="canonical" href="${esc(target)}"></head><body><a href="${esc(target)}">${esc(title)}</a></body></html>`;
}

module.exports = async (req, res) => {
  const html = !!req.query.html;
  // The HTML mode makes no outside calls, so it may be reached on litstats.com without the Cloudflare header.
  if (!guard(req, res, { public: html, rate: { perMinute: 30, burst: 10 } })) return;
  const name = String(req.query.player || req.query.name || '').trim();
  if (!NAME_RE.test(name)) { res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400'); return res.status(400).json({ error: 'Invalid username' }); }

  if (html) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
    return res.status(200).send(botPage(name, String(req.query.page || 'ap')));
  }

  try {
    const { png } = await renderPng(name);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400');
    return res.status(200).send(png);
  } catch (e) {
    // No card: point the preview at the normal site image. Unknown players are remembered for an hour; outages not at all.
    res.setHeader('Cache-Control', e.status === 404 || e.status === 400 ? 'public, max-age=600, s-maxage=3600' : 'no-store');
    if (e.status !== 404 && e.status !== 400) console.error('card failed:', e.message);
    res.setHeader('Location', FALLBACK_IMG);
    return res.status(302).end();
  }
};

module.exports.cardTree = cardTree;           // for tests
module.exports.toPng = toPng;
module.exports.rankParts = rankParts;
module.exports.botPage = botPage;
