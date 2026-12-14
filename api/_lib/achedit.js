// Achievements tab of the admin page: progress bars and text for achievements, kept in assets/js/achievement-data.js.
// The achievements page loads that file before cabinet.js and merges it over the built-in tips and trackers.
// One entry per achievement:
//   { game, title, desc?, tip?, secret?, bar?: { parts: [{ path, upTo?, label? }], target, unit? } }
// A bar adds up every part's value from the player's API data (a list counts its items, true counts 1); a part with
// upTo counts at most that much, and with a label it is listed under the bar while unfinished.
const crypto = require('crypto');

const PATH = 'assets/js/achievement-data.js';
const PAGE = 'ap.html';
const HEAD = '// Achievement progress bars and text added on the admin page (Achievements tab). The admin page saves this file;\n'
  + '// the achievements page merges it over the built-in tips and trackers. Keep it valid JSON between the = and the ;\n';
const fail = (msg) => Object.assign(new Error(msg), { status: 400 });
const hash = (s) => crypto.createHash('sha1').update(String(s).replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);
const keyOf = (e) => `${e.game}|${e.title}`.toLowerCase();

function parse(text) {
  const m = String(text || '').match(/window\.LS_ACH_DATA\s*=\s*([\s\S]*?);?\s*$/);
  if (!m) throw Object.assign(new Error('The achievement data file is damaged (no window.LS_ACH_DATA = ...).'), { status: 500 });
  const data = JSON.parse(m[1]);
  return { entries: Array.isArray(data.entries) ? data.entries : [] };
}

/** One entry per line, sorted by game then title, so every change is a small readable diff. */
function format(data) {
  const order = ['game', 'title', 'desc', 'tip', 'secret', 'bar'];
  const clean = (e) => Object.fromEntries(order.filter((k) => e[k] !== undefined && e[k] !== '' && e[k] !== false).map((k) => [k, e[k]]));
  const list = data.entries.map(clean).sort((a, b) => a.game.localeCompare(b.game) || a.title.localeCompare(b.title));
  return HEAD + 'window.LS_ACH_DATA = {\n  "entries": [' + (list.length ? '\n' + list.map((e) => '    ' + JSON.stringify(e)).join(',\n') + '\n  ' : '') + ']\n};\n';
}

const plain = (s, max, what) => {
  if (s === undefined || s === null || s === '') return undefined;
  if (typeof s !== 'string') throw fail(`${what} should be text.`);
  const t = s.trim().replace(/\s+/g, ' ');
  if (t.length > max) throw fail(`${what} is too long (${t.length} characters, at most ${max}).`);
  if (/[<>]/.test(t)) throw fail(`${what} can't contain < or >.`);
  return t || undefined;
};
const PATH_RX = /^[A-Za-z0-9_ \-]+(\.[A-Za-z0-9_ \-]+)*$/;

/** Checks one entry and returns it cleaned up, or throws a plain-words error. */
function cleanEntry(e) {
  if (!e || typeof e !== 'object') throw fail('Nothing to save.');
  const game = plain(e.game, 60, 'The game'), title = plain(e.title, 100, 'The achievement name');
  if (!game || !title) throw fail('Pick the achievement first.');
  const out = { game, title, desc: plain(e.desc, 300, 'The description'), tip: plain(e.tip, 600, 'The tip'), secret: e.secret === true || undefined };
  if (e.bar) {
    const b = e.bar, parts = Array.isArray(b.parts) ? b.parts.filter((p) => p && String(p.path || '').trim()) : [];
    if (!parts.length) throw fail('The progress bar needs at least one API value.');
    if (parts.length > 40) throw fail('A progress bar can add up at most 40 values.');
    const target = Number(b.target);
    if (!Number.isInteger(target) || target < 1 || target > 1e12) throw fail('The progress bar target should be a whole number above 0.');
    out.bar = {
      parts: parts.map((p, i) => {
        const path = String(p.path).trim();
        if (path.length > 200 || !PATH_RX.test(path)) throw fail(`API value ${i + 1} ("${path.slice(0, 60)}") should look like rawStats.Pit.profile.renown: names joined by dots.`);
        const part = { path };
        if (p.upTo !== undefined && p.upTo !== null && p.upTo !== '') {
          const u = Number(p.upTo);
          if (!Number.isInteger(u) || u < 1 || u > 1e12) throw fail(`"Counts up to" for API value ${i + 1} should be a whole number above 0, or empty.`);
          part.upTo = u;
        }
        const label = plain(p.label, 40, `The label of API value ${i + 1}`); if (label) part.label = label;
        return part;
      }),
      target,
    };
    const unit = plain(b.unit, 20, 'The unit'); if (unit) out.bar.unit = unit;
  }
  if (!out.desc && !out.tip && !out.secret && !out.bar) throw fail('Add a description, a tip, the secret tag or a progress bar; an empty entry does nothing.');
  return out;
}

/** Problems in a whole file (used by the build check). */
function problems(data) {
  const out = [], seen = new Set();
  (data.entries || []).forEach((e, i) => {
    try { cleanEntry(e); } catch (err) { out.push(`entry ${i + 1} (${e && e.title}): ${err.message}`); }
    if (e && seen.has(keyOf(e))) out.push(`"${e.title}" is in the file twice.`);
    if (e) seen.add(keyOf(e));
  });
  return out;
}

/**
 * change: { op: 'save', entry, was?: { game, title } } or { op: 'delete', game, title }.
 * page is ap.html as it is now: its ?v= for the data file is bumped so browsers pick up the change at once.
 */
function apply(current, change, page) {
  const data = { entries: (current.entries || []).slice() };
  let message;
  if (change.op === 'save') {
    const entry = cleanEntry(change.entry);
    const was = change.was ? keyOf(change.was) : keyOf(entry);
    const at = data.entries.findIndex((e) => keyOf(e) === was);
    const clash = data.entries.findIndex((e) => keyOf(e) === keyOf(entry));
    if (clash >= 0 && clash !== at) throw fail(`"${entry.title}" already has an entry. Open that one instead.`);
    if (at >= 0) data.entries[at] = entry; else data.entries.push(entry);
    message = `Achievements: ${at >= 0 ? 'update' : 'add'} ${entry.title}`;
  } else if (change.op === 'delete') {
    const at = data.entries.findIndex((e) => keyOf(e) === keyOf(change));
    if (at < 0) throw fail('That entry is already gone.');
    message = `Achievements: remove ${data.entries[at].title}`;
    data.entries.splice(at, 1);
  } else throw fail('Unknown change.');
  const bad = problems(data); if (bad.length) throw fail(bad[0]);
  const content = format(data);
  const files = [{ path: PATH, content }];
  if (page) {
    const rx = /(assets\/js\/achievement-data\.js\?v=)[0-9a-f]+/;
    if (!rx.test(page)) throw Object.assign(new Error('ap.html does not load assets/js/achievement-data.js.'), { status: 500 });
    files.push({ path: PAGE, content: page.replace(rx, '$1' + hash(content)) });
  }
  return { data, files, message };
}

module.exports = { PATH, PAGE, parse, format, problems, apply, cleanEntry };
