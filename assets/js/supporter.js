/* supporter.js: the /supporter landing page and shop.
   One page: account strip (sign in / credit / monthly keeps), hero with live try-on, recently bought, sets, badges,
   nameplates, memberships, the loadout editor (with its own live preview), a thank-you line, and the FAQ.
   Every number shown is real (from the API). Talks to /api/cosmetics and /api/auth (see api/).
   Memberships (Ember, Phoenix) are wardrobe access: members wear every shop badge and nameplate while active and
   claim some to keep each month (Ember one badge, Phoenix two badges or nameplates). Buying an item keeps it forever. */
(() => {
  const KOFI_URL = 'https://ko-fi.com/litstats';          // <- your Ko-fi page (memberships + donations)
  const API = ['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://localhost:3000' : '';  // same-origin in prod (no cross-origin preflight)
  const PENDING = 'litstats_pending_buy';                 // item to resume buying after the Discord round trip
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const usd = (c) => '$' + (c / 100).toFixed(2);
  const store = { get: (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) {} } };
  const ago = (t) => { const m = Math.max(1, Math.round((Date.now() - t) / 60000)); return m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
  const days = (t) => Math.max(1, Math.ceil((t - Date.now()) / 86400000));
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const dateOf = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const DISCORD = '<svg class="sp-dc" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.3 18.3 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.7.1 18.2A19.9 19.9 0 0 0 6.2 21.3l1.3-2.1a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.1 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.8 19.8 0 0 0 6-3.1c.5-5.2-.8-9.8-3.6-13.8zM8.4 15.5c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4zm7.2 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4z"/></svg>';

  // Shown when the API can't be reached, so the page still explains the offer.
  const FALLBACK = {
    tiers: {
      supporter: { rank: 1, name: 'Ember', price: '$3.99 / month', np: 'np-ember', rx: 'rx-embers', badge: 'b-supporter' },
      legend: { rank: 2, name: 'Phoenix', price: '$12 / month', np: 'np-gilded', fr: 'fr-crown', rx: 'rx-phoenix', badge: 'b-legend' },
    },
    items: [], awards: [], prices: { badge: 299, plate: 499, set: 699 }, keep: { 1: { slots: ['b'], n: 1 }, 2: { slots: ['b', 'rx'], n: 2 } }, stats: null,
  };
  let FLAGS = {}, FLAG = null, FLAG_PICKED = false;       // country flags: item id -> item, and the country being shown
  let CAT = FALLBACK, DEFS = {}, USER = null, ACCOUNTS = [], CUR = null, NAME = '', TRY = null, DRAFT = null;

  /* ---------------- helpers ---------------- */
  const head = (id, s = 32) => `https://minotar.net/helm/${encodeURIComponent(id || 'MHF_Steve')}/${s}.png`;
  const account = () => ACCOUNTS.find((a) => a.uuid === CUR) || null;
  const who = () => NAME || account()?.name || 'YourName';
  const items = (pred) => (CAT.items || []).filter((i) => !i.gone && pred(i));
  const byId = (id) => (CAT.items || []).find((i) => i.id === id) || FLAGS[id] || (CAT.awards || []).find((a) => a.id === id);
  const keepOf = (rank) => (CAT.keep || FALLBACK.keep)[rank] || { slots: [], n: 0 };
  const tierBadge = (k) => CAT.tiers?.[k]?.badge || FALLBACK.tiers[k]?.badge || 'b-supporter';
  const owns = (id) => { const a = account(), it = byId(id); if (!a || !it) return false; return it.bundle ? it.bundle.every((p) => a.owned.includes(p)) : a.owned.includes(id); };
  // wearable through the membership (not owned): a set counts when every piece is either owned or included
  const inc = (id) => { const a = account(); return !!(a && (a.included?.includes(id) || (a.flags && FLAGS[id] && !a.owned.includes(id)))); };
  const included = (it) => !owns(it.id) && (it.bundle ? it.bundle.every((p) => owns(p) || inc(p)) : inc(it.id));
  const wearing = (it) => {
    const l = account()?.look || {};
    const on = (p) => (/^rx-/.test(p) ? l.rx === p : (l.b || []).includes(p));
    return it.bundle ? it.bundle.every(on) : on(it.id);
  };
  // A bundle with a piece already owned costs the difference (same rule as the server's priceFor).
  const priceOf = (it) => {
    const a = account(); if (!it.bundle || !a) return it.price;
    const val = (ids) => ids.reduce((s, p) => s + (byId(p)?.price || 0), 0);
    const miss = it.bundle.filter((p) => !a.owned.includes(p)), own = it.bundle.filter((p) => a.owned.includes(p));
    return Math.max(0, Math.min(val(miss), it.price - val(own)));
  };
  // claimable with a monthly claim: a badge or nameplate the tier keeps, priced within its claim cap (pricier ones are buy-only)
  const overCap = (it) => { const f = account()?.free; return !!(f && f.cap && it.price > f.cap); };
  const freeFor = (it) => { const f = account()?.free; return !!(f && f.left > 0 && !it.bundle && f.slots.includes(it.slot) && !owns(it.id) && !overCap(it)); };
  const img = (id, px = 16, cls = 'sp-px') => { const d = DEFS[id]; return d ? `<img class="${cls}" src="${esc(d[1])}" alt="${esc(d[0])}" width="${px}" height="${px}" loading="lazy">` : ''; };
  const badges = (ids, px = 16) => (ids && ids.length ? `<span class="ls-badges${px > 16 ? ' ls-big' : ''}">${ids.map((id) => `<span class="ls-badge">${img(id, px)}</span>`).join('')}</span>` : '');
  // A nameplate's colour and art, as the CSS variables cosmetics.css draws it with (DEFS: [name, art, kind, colour, card]).
  const abs = (p) => '/' + String(p).replace(/^\/+/, '');
  const plateVars = (id) => { const d = DEFS[id]; return d && d[3] ? `--plate-c: ${d[3]}; --plate: url('${abs(d[1])}'); --plate-card: url('${abs(d[4] || d[1])}'); ` : ''; };
  /** A leaderboard row exactly as other players will see it (fr: head frame, ac: accent colour for the row tint). */
  const row = ({ pos, rx, np, font, fr, ac, b = [], value = '', name = who(), uuid = '' }) => `
    <div class="sp-row${rx ? ` ls-row ls-${rx}` : ''}"${rx ? ` style="${esc(plateVars(rx) + '--ls-c: ' + (ac || 'var(--plate-c)'))}"` : ''}>
      ${pos ? `<span class="sp-pos">#${pos}</span>` : ''}<img class="sp-head${fr ? ` ls-fr ls-${fr}` : ''}" src="${head(uuid || name)}" alt="" width="28" height="28">
      <span class="sp-pname${np ? ` ls-np ls-${np}` : ''}${font ? ` ls-${font}` : ''}">${esc(name)}</span>${badges(b)}
      ${value ? `<span class="sp-val">${esc(value)}</span>` : ''}</div>`;
  const discordBtn = (label = 'Sign in with Discord', extra = '', resume = '') => `<button class="sp-btn sp-discord ${extra}" type="button" data-login${resume ? ` data-resume="${esc(resume)}"` : ''}>${DISCORD}<span>${label}</span></button>`;

  async function api(path, opts = {}) {
    let r;
    try {
      r = await fetch(API + path, { credentials: 'include', ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
    } catch (netErr) {
      // fetch threw before any response: the request never reached us (a strict privacy setting or content blocker
      // blocked it, or the connection dropped). Nothing was processed, so nothing was changed or charged.
      const e = new Error("Your browser blocked the request before it reached us, so nothing was changed or charged. This is usually a strict privacy setting or an ad/content blocker. Try allowing litstats.com, or message us and we'll sort it out.");
      e.code = 'NETWORK'; throw e;
    }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(d.error || 'Something went wrong. Please try again.'); e.data = d; throw e; }
    return d;
  }
  function login(resumeItem) {
    if (resumeItem) store.set(PENDING, resumeItem);
    if (window.LitAuth) window.LitAuth.login();
  }
  let toastTmr = 0;
  function toast(html) {
    const t = $('#sp-toast'); if (!t) return;
    t.innerHTML = html; t.hidden = false; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
    clearTimeout(toastTmr); toastTmr = setTimeout(() => { t.classList.remove('show'); t.hidden = true; }, 3800);
  }
  /** A change this browser made: show it on every name now (not after the 5-minute cache), then refresh the page. */
  async function changed(uuid, look) {
    try { sessionStorage.removeItem('litstats_cosmap_v3'); } catch (_) {}
    window.LitCosmetics?.put?.(uuid, look || null);
    await loadAccounts();
  }

  /* ---------------- top strip + hero ---------------- */
  function renderBar() {
    const a = account();
    if (!USER) { $('#sp-bar').innerHTML = `<span class="sp-bar-brand">${img('ic-crown')} Supporter shop</span><span class="sp-bar-gap"></span>${discordBtn('Sign in with Discord', 'sp-btn-sm')}`; return; }
    const keeps = a?.free?.left ? `<button type="button" class="sp-chip-free" data-scroll="badges">${img('b-gifter')} ${a.free.left > 1 ? `${a.free.left} monthly claims available` : 'Monthly claim available'}</button>` : '';
    $('#sp-bar').innerHTML = `<span class="sp-bar-user">${USER.avatar ? `<img src="${esc(USER.avatar)}" alt="" width="22" height="22">` : ''}<b>${esc(USER.name)}</b></span>
      ${ACCOUNTS.length > 1 ? `<select id="sp-for" aria-label="Buying for">${ACCOUNTS.map((x) => `<option value="${x.uuid}" ${x.uuid === CUR ? 'selected' : ''}>${esc(x.name || x.uuid)}</option>`).join('')}</select>` : a ? `<span class="sp-bar-mc"><img src="${head(a.uuid, 24)}" alt="" width="18" height="18"> ${esc(a.name || '')}</span>` : `<button type="button" class="sp-link-btn" data-scroll="mine">Link your Minecraft account</button>`}
      ${a?.tier ? `<span class="sp-bar-tier sp-bar-${a.tier}">${img(tierBadge(a.tier))} ${esc(CAT.tiers[a.tier]?.name || '')}</span>` : ''}${keeps}<span class="sp-bar-gap"></span>
      ${a ? `<span class="sp-bar-credit">Credit <b>${usd(a.credit || 0)}</b></span><button class="sp-btn sp-btn-sm" type="button" data-topup>Add credit</button>` : ''}`;
  }
  function renderHeroCta() {
    $('#sp-hero-cta').innerHTML = `<button class="sp-btn sp-btn-lg sp-btn-primary" type="button" data-scroll="sets">Browse the shop</button>
      ${USER ? `<button class="sp-btn sp-btn-lg" type="button" data-scroll="${account()?.tier ? 'mine' : 'memberships'}">${account()?.tier ? 'My looks' : 'See memberships'}</button>` : discordBtn('Sign in with Discord', 'sp-btn-lg')}`;
  }
  function renderPreview() {
    const t = CAT.tiers, a = account();
    const m = t.supporter || FALLBACK.tiers.supporter;
    const base = a?.look ? { rx: a.look.rx, np: a.look.np, b: a.look.b, font: a.look.font, fr: a.look.fr, ac: a.look.ac } : { rx: m.rx, np: m.np, fr: m.fr, b: ['ic-crown', 'ic-sakura', tierBadge('supporter')] };
    const mine = TRY || DRAFT || base;
    $('#sp-preview').innerHTML = `<div class="sp-board">
      ${row({ pos: 1, ...mine, value: '32,520' })}
      ${row({ pos: 2, name: 'Rival_Player', uuid: 'MHF_Alex', value: '32,205' })}
      ${row({ pos: 3, name: 'EveryoneElse', uuid: 'MHF_Steve', value: '31,990' })}</div>`;
    $('#sp-try-hint').innerHTML = TRY ? `Trying on <b>${esc(TRY.label)}</b>. <button type="button" class="sp-link-btn" data-untry>Reset</button>`
      : DRAFT ? `Previewing your unsaved look. <button type="button" class="sp-link-btn" data-scroll="mine">Save it in My looks</button>`
      : 'Click any item below to try it on.';
  }
  function renderTicker() {
    const el = $('#sp-ticker');
    const r = (CAT.stats?.recent || []).map((x) => {
      const it = byId(x.id), tk = /^tier:/.test(x.id) ? x.id.slice(5) : null, tier = tk && CAT.tiers[tk];
      if (!it && !tier) return '';                                 // an item that no longer exists: leave it out
      const verb = !tier && it.id === 'aw-contributor' ? 'earned' : 'bought';    // everything reads "bought", except the Contributor award
      const icon = tier ? img(tierBadge(tk)) : it.slot === 'b' ? img(it.id) : it.slot === 'rx' ? `<span class="sp-tick-plate" style="background-image:url('${esc(it.art)}')"></span>` : img(tierBadge(it.tier || 'supporter'));
      return `<span class="sp-tick">${icon}<b>${esc(x.name)}</b> ${verb} <b>${esc(tier ? tier.name : it.name)}</b> <em>${ago(x.t)}</em></span>`;
    }).filter(Boolean).slice(0, 6);
    el.hidden = !r.length;
    if (r.length) el.innerHTML = `<span class="sp-ticker-label"><i></i> Recently</span>${r.join('')}`;
  }
  function renderFree() {
    const a = account(), el = $('#sp-free'), f = a?.free;
    if (!f) { el.hidden = true; return; }
    const month = new Date().toLocaleString(undefined, { month: 'long' }), what = f.slots.includes('rx') ? 'any badge or nameplate' : 'any badge';
    const resets = `${plural(days(f.resets), 'day', 'days')}`;
    el.hidden = false;
    el.innerHTML = f.left
      ? `${img('b-gifter', 24)}<span><b>Monthly claim available:</b> claim ${f.left > 1 ? `${f.left} items (${what})` : what} for ${month}, yours forever. You can already wear everything else with your membership. Resets in <b>${resets}</b>.</span><button type="button" class="sp-btn sp-btn-sm sp-btn-gold" data-scroll="badges">${GIFT}Choose</button>`
      : `${img('b-gifter', 24)}<span>You've claimed your item for ${month}. Your next claim unlocks in <b>${resets}</b>.</span>`;
  }

  /* ---------------- shop ---------------- */
  const TICK = '<svg class="sp-ic" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const GIFT = '<svg class="sp-ic" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 5h12v3H2zM3 9h4v5H3zM9 9h4v5H9zM5 1h2v1h2V1h2v3H5z" fill="currentColor"/></svg>';
  /** An item's buttons: one clear main one, and for members a quieter second one to own what they are borrowing. */
  function action(it) {
    const a = account(), p = priceOf(it);
    const borrowed = included(it), claim = `<button class="sp-btn ${borrowed ? 'sp-btn-goldline' : 'sp-btn-gold'}" type="button" data-free="${it.id}">${GIFT}Claim</button>`;
    if (owns(it.id) || borrowed) {
      const wear = wearing(it) ? `<button class="sp-btn sp-btn-on" type="button" data-scroll="mine" title="Change it in My looks">${TICK}Wearing</button>` : `<button class="sp-btn sp-btn-primary" type="button" data-wear="${it.id}">Wear</button>`;
      const second = owns(it.id) ? '' : freeFor(it) ? claim : `<button class="sp-btn sp-btn-quiet" type="button" data-buy="${it.id}" title="Keep it, even without a membership">Buy ${usd(p)}</button>`;
      return `<div class="sp-acts">${wear}${second}</div>`;
    }
    if (it.soon && !a?.early) return `<div class="sp-acts"><button class="sp-btn" type="button" disabled>Out ${dateOf(it.soon)}</button></div>`;
    if (freeFor(it)) return `<div class="sp-acts">${claim}</div>`;
    const part = it.bundle && p < it.price;
    return `<div class="sp-acts"><button class="sp-btn sp-btn-primary" type="button" data-buy="${it.id}"${part ? ' title="You already own part of this, so you only pay for the rest"' : ''}>${part ? 'Complete it' : 'Buy'} ${usd(p)}</button></div>`;
  }
  const tags = (it) => {
    const t = [];
    if (owns(it.id)) t.push('<span class="sp-tag sp-tag-own">Owned</span>');
    else if (it.soon) t.push(`<span class="sp-tag sp-tag-soon">${account()?.early ? 'Early access' : 'Out ' + dateOf(it.soon)}</span>`);
    else if (!included(it) && (CAT.stats?.owners?.[it.id] || 0) >= 3) t.push('<span class="sp-tag">Popular</span>');
    if (it.until) t.push(`<span class="sp-tag sp-tag-hot">Leaves in ${days(Date.parse(it.until) + 86400000)}d</span>`);
    return t.join('');
  };
  /** The "What's what" example: one row with its badge (1) and nameplate (2) marked. */
  function renderKinds() {
    const el = $('#sp-anatomy'); if (!el) return;
    el.innerHTML = `${row({ pos: 1, rx: 'rx-sakura', b: ['ic-sakura'] })}<span class="sp-mark-plate"><i>2</i></span>`;
    const b = el.querySelector('.ls-badges'); if (b) b.insertAdjacentHTML('beforeend', '<i class="sp-mark-n">1</i>');
  }
  // the bundle a badge or nameplate belongs to, for "Matches the Sakura nameplate"
  const setOf = (id) => items((i) => i.slot === 'set').find((s) => s.bundle.includes(id));
  const names = (ids) => { const n = ids.map((b) => esc(byId(b)?.name || '')); return n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0] || ''; };
  // A set with a piece already owned: say so, since the price is then only the rest (set price minus what you own).
  const partOwned = (s) => {
    const a = account(); if (!a || owns(s.id)) return '';
    const mine = s.bundle.filter((p) => a.owned.includes(p));
    return mine.length ? `<span class="sp-set-owned">You own ${names(mine)}: ${usd(priceOf(s))} instead of ${usd(s.price)}</span>` : '';
  };
  function renderShop() {
    const P = CAT.prices || FALLBACK.prices;
    // bundles: "from $6.99" when one of them (Checkmate) costs more
    const setFrom = new Set(items((i) => i.slot === 'set').map((i) => i.price)).size > 1;
    document.querySelectorAll('[data-price]').forEach((el) => { const c = P[el.dataset.price]; if (c) el.textContent = (el.dataset.price === 'set' && setFrom ? 'from ' : '') + usd(c); });
    const sets = items((i) => i.slot === 'set'), shopBadges = items((i) => i.slot === 'b' && i.need === 'shop'), plates = items((i) => i.slot === 'rx' && i.need === 'shop');
    if (!sets.length && !shopBadges.length) { $('#sp-badges').innerHTML = '<p class="sp-muted">The shop is unavailable right now. Please try again later.</p>'; return; }
    $('#sp-sets').innerHTML = sets.map((s) => {
      const plate = s.bundle.find((p) => /^rx-/.test(p)), bs = s.bundle.filter((p) => !/^rx-/.test(p));
      return `<article class="sp-card sp-card-set${TRY?.id === s.id ? ' trying' : ''}" data-try="${s.id}">
        ${media(plate, `<span class="sp-media-badges">${bs.map((b) => img(b, 56)).join('')}</span>`)}
        <div class="sp-card-foot"><div class="sp-card-text"><b>${esc(s.name.replace(/ set$/, ''))}${tags(s)}</b><span>${names(bs)} ${bs.length > 1 ? 'badges' : 'badge'} + ${esc(byId(plate)?.name || '')} nameplate</span>${partOwned(s)}</div>${action(s)}</div>
      </article>`;
    }).join('');
    $('#sp-badges').innerHTML = shopBadges.map((it) => {
      const s = setOf(it.id), plate = s && byId(s.bundle.find((p) => /^rx-/.test(p)));
      return `
      <article class="sp-card sp-card-badge${TRY?.id === it.id ? ' trying' : ''}" data-try="${it.id}">
        ${tags(it)}
        <div class="sp-card-art">${img(it.id, 64)}</div>
        <div class="sp-card-text"><b>${esc(it.name)}</b><span>${plate ? `Matches the ${esc(plate.name)} nameplate` : '&nbsp;'}</span></div>
        ${action(it)}
      </article>`; }).join('');
    tintWells();
    $('#sp-plates').innerHTML = plates.map((it) => `
      <article class="sp-card sp-card-plate${TRY?.id === it.id ? ' trying' : ''}" data-try="${it.id}">
        ${media(it.id)}${row({ rx: it.id })}
        <div class="sp-card-foot"><div class="sp-card-text"><b>${esc(it.name)}${tags(it)}</b><span>${esc(it.desc || '')}</span></div>${action(it)}</div>
      </article>`).join('');
    const ember = CAT.tiers.supporter || FALLBACK.tiers.supporter, pass = $('#sp-pass');
    pass.hidden = !!account()?.tier;
    pass.innerHTML = `${img(tierBadge('supporter'), 32)}<div><b>Can't pick just one?</b><span>Ember members wear every badge, nameplate and flag in the shop, and keep a badge every month.</span></div><button class="sp-btn sp-btn-primary" type="button" data-join="supporter">Join Ember for ${esc(String(ember.price).split(' / ')[0])} a month</button>`;
    renderFlag();
  }
  /** The nameplate's whole scene (its profile card picture), as a card's header. */
  const media = (rx, inner = '') => `<div class="sp-media"><img src="${esc(byId(rx)?.card || byId(rx)?.art || '')}" alt="" width="512" height="224" loading="lazy" decoding="async">${inner}</div>`;

  /* ---------------- your flag: one card for every country ---------------- */
  const ALSO = { gb: 'uk britain england', us: 'usa america', nl: 'holland', ae: 'uae emirates', cz: 'czechia', tr: 'turkiye', kr: 'korea', kp: 'korea', cd: 'drc', mm: 'burma', ci: 'cote divoire', sz: 'swaziland', eu: 'europe eu' };
  const plain = (x) => String(x).toLowerCase().normalize('NFKD').replace(/[^a-z ]/g, '');
  const flagName = (code) => CAT.flags?.[code]?.[0] || '';
  /** Which country to show first: the flag they have, the one they picked last time, else where their browser says they are. */
  function guessFlag() {
    const a = account(), has = (c) => c && CAT.flags?.[c];
    const mine = [a?.look?.rx, ...(a?.look?.b || []), ...(a?.owned || [])].map((id) => FLAGS[id]?.flag).find(has);
    let saved = null; try { saved = localStorage.getItem('litstats_flag'); } catch (e) {}
    const region = (navigator.languages || [navigator.language]).map((l) => (String(l).match(/-([A-Za-z]{2})\b/) || [])[1]?.toLowerCase()).find(has);
    return mine || (has(saved) ? saved : null) || region || 'us';
  }
  function renderFlag() {
    const sec = $('#flag'); if (!CAT.flags) { sec.hidden = true; return; }
    sec.hidden = false;
    if (!FLAG_PICKED) FLAG = guessFlag();
    const b = FLAGS['fl-' + FLAG], rx = FLAGS['rx-flag-' + FLAG], set = FLAGS['set-flag-' + FLAG], box = $('#sp-flag-q');
    $('#sp-flag-cur').src = b.art; if (document.activeElement !== box) box.value = flagName(FLAG);
    $('#sp-flag-view').className = `sp-flag-view${TRY && FLAGS[TRY.id]?.flag === FLAG ? ' trying' : ''}`; $('#sp-flag-view').dataset.try = set.id;
    $('#sp-flag-view').innerHTML = media(rx.id) + row({ rx: rx.id, b: [b.id] });
    const line = (it, art, name, note) => `<div class="sp-flag-opt" data-try="${it.id}">${art}<div class="sp-card-text"><b>${name}${tags(it)}</b><span>${note}</span></div>${action(it)}</div>`;
    const strip = `<span class="sp-flag-strip" style="background-image:url('${esc(rx.art)}')"></span>`;
    $('#sp-flag-buy').innerHTML = line(b, `<span class="sp-flag-art">${img(b.id, 32)}</span>`, 'Flag badge', 'Right after your name')
      + line(rx, `<span class="sp-flag-art">${strip}</span>`, 'Backdrop flag', 'Behind your name and on your profile')
      + line(set, `<span class="sp-flag-art">${strip}${img(b.id, 32)}</span>`, 'Both', partOwned(set) || 'The badge and the backdrop');
  }
  // the country picker: type to filter, arrows and Enter to choose
  const combo = { open: false, at: 0, list: [] };
  function flagList(q) {
    const t = plain(q).trim(), all = Object.entries(CAT.flags || {});
    if (!t) return all;
    const score = ([code, [name]]) => { const n = plain(name); return n.startsWith(t) || code === t ? 0 : n.split(' ').some((w) => w.startsWith(t)) || (ALSO[code] || '').split(' ').some((w) => w.startsWith(t)) ? 1 : n.includes(t) ? 2 : 9; };
    return all.map((e) => [score(e), e]).filter((x) => x[0] < 9).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  }
  function drawCombo(q) {
    const ul = $('#sp-flag-list'), box = $('#sp-flag-q');
    combo.list = flagList(q); combo.open = true;
    combo.at = q ? 0 : Math.max(0, combo.list.findIndex(([code]) => code === FLAG));
    ul.innerHTML = combo.list.map(([code, [name]], i) => `<li role="option" id="sp-fo-${code}" data-flag="${code}" aria-selected="${i === combo.at}"><img src="${esc(FLAGS['fl-' + code].art)}" alt="" width="24" height="24" loading="lazy">${esc(name)}</li>`).join('') || '<li class="sp-combo-none">No country by that name</li>';
    ul.hidden = false; box.setAttribute('aria-expanded', 'true'); markCombo();
  }
  function markCombo() {
    const ul = $('#sp-flag-list');
    [...ul.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === combo.at)));
    const li = ul.children[combo.at]; if (!li || !li.id) return;
    $('#sp-flag-q').setAttribute('aria-activedescendant', li.id);
    if (li.offsetTop < ul.scrollTop || li.offsetTop + li.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = li.offsetTop - ul.clientHeight / 2 + li.offsetHeight / 2;
  }
  function closeCombo() { combo.open = false; $('#sp-flag-list').hidden = true; const q = $('#sp-flag-q'); q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); q.value = flagName(FLAG); }
  function pickFlag(code) {
    FLAG = code; FLAG_PICKED = true; try { localStorage.setItem('litstats_flag', code); } catch (e) {}
    closeCombo();
    if (TRY && FLAGS[TRY.id]) tryOn(FLAGS[TRY.id].bundle ? `set-flag-${code}` : FLAGS[TRY.id].slot === 'b' ? `fl-${code}` : `rx-flag-${code}`); else renderFlag();
  }
  function wireCombo() {
    const q = $('#sp-flag-q'), wrap = q.closest('.sp-combo');
    q.addEventListener('focus', () => { q.select(); if (!combo.open) drawCombo(''); });
    q.addEventListener('click', () => { if (!combo.open) drawCombo(''); });
    q.addEventListener('input', () => drawCombo(q.value));
    q.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!combo.open) return drawCombo(''); const n = combo.list.length; if (n) { combo.at = (combo.at + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; markCombo(); } }
      else if (e.key === 'Enter') { e.preventDefault(); if (combo.open && combo.list[combo.at]) { pickFlag(combo.list[combo.at][0]); q.select(); } }
      else if (e.key === 'Escape' && combo.open) { e.preventDefault(); closeCombo(); }
    });
    // mousedown, not click: it lands before the input loses focus
    $('#sp-flag-list').addEventListener('mousedown', (e) => { e.preventDefault(); const li = e.target.closest('[data-flag]'); if (li) { pickFlag(li.dataset.flag); q.blur(); } });
    wrap.addEventListener('focusout', (e) => { if (combo.open && !wrap.contains(e.relatedTarget)) closeCombo(); });
  }
  /** Tint each badge's well with the badge's own main colour: the average of its pixels, vivid ones counting most. */
  function tintWells() {
    document.querySelectorAll('#sp-badges .sp-card-art').forEach((well) => {
      const im = well.querySelector('img'); if (!im) return;
      const read = () => {
        try {
          const c = document.createElement('canvas'); c.width = c.height = 16;
          const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, 16, 16);
          const d = g.getImageData(0, 0, 16, 16).data, sum = [0, 0, 0]; let n = 0;
          for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] < 128) continue;
            const hi = Math.max(d[i], d[i + 1], d[i + 2]), w = ((hi - Math.min(d[i], d[i + 1], d[i + 2])) / 255) ** 2 * (hi / 255);
            for (let k = 0; k < 3; k++) sum[k] += d[i + k] * w; n += w;
          }
          if (n > 1.5) well.style.setProperty('--well', `rgb(${sum.map((v) => Math.round(v / n)).join(',')})`);
        } catch (e) { /* the default tint stays */ }
      };
      if (im.complete && im.naturalWidth) read(); else im.addEventListener('load', read, { once: true });
    });
  }
  function tryOn(id) {
    const base = account()?.look || {};
    if (/^tier:/.test(id)) {
      const k = id.slice(5), v = CAT.tiers[k]; if (!v) return;
      TRY = { id, label: `${v.name} membership`, rx: v.rx, np: v.np, font: base.font || null, b: [tierBadge(k)] };
    } else {
      const it = byId(id); if (!it) return;
      const keep = { np: base.np || null, font: base.font || null, fr: base.fr || null };
      if (it.slot === 'b') TRY = { id, label: it.name, ...keep, rx: base.rx || null, b: [id] };
      else if (it.slot === 'rx') TRY = { id, label: it.name, ...keep, rx: id, b: base.b || [] };
      else if (it.slot === 'set') TRY = { id, label: it.name, ...keep, rx: it.bundle.find((p) => /^rx-/.test(p)), b: it.bundle.filter((p) => !/^rx-/.test(p)) };
      else return;
    }
    renderPreview(); renderShop();
    const card = $('.sp-try-card'), r = card.getBoundingClientRect();
    if (r.bottom < 80 || r.top > innerHeight) card.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash');
  }
  /** Put on an owned or membership item right away (badges go first in the line-up of three). */
  async function wear(id, btn) {
    const it = byId(id), a = account(); if (!it || !a) return;
    const cur = (a.equipped?.b !== undefined ? a.equipped.b.split(',') : a.look?.b || []).filter(Boolean);
    const front = (bs) => [...bs, ...cur.filter((x) => !bs.includes(x))].slice(0, 3).join(',');
    const loadout = it.slot === 'b' ? { b: front([id]) } : it.slot === 'rx' ? { rx: id }
      : { rx: it.bundle.find((p) => /^rx-/.test(p)), b: front(it.bundle.filter((p) => !/^rx-/.test(p))) };
    if (btn) { btn.disabled = true; btn.textContent = 'Putting on…'; }
    try {
      const d = await api('/api/cosmetics', { method: 'POST', body: JSON.stringify({ uuid: a.uuid, loadout }) });
      TRY = null; DRAFT = null;
      await changed(a.uuid, d.look); renderAll();
      window.LitSFX?.play?.('pop');
      toast(`Now wearing <b>${esc(it.name)}</b> on ${esc(a.name || 'your account')}. <button type="button" class="sp-link-btn" data-scroll="mine">Change in My looks</button>`);
    } catch (err) { if (btn) { btn.disabled = false; btn.textContent = 'Wear'; } toast(esc(err.message)); }
  }

  /* ---------------- memberships ---------------- */
  function perks(k) {
    const nb = items((i) => i.slot === 'b' && i.need === 'shop' && !i.soon).length, np = items((i) => i.slot === 'rx' && i.need === 'shop' && !i.soon).length;
    if (k === 'legend') return ['Everything in Ember', 'The gold Phoenix nameplate, badge and Crown frame', 'Gilded name style, and titles like Mythic and The Final Boss', 'New drops before anyone else'];
    return [`Wear all ${nb} shop badges, ${np} nameplates and any country's flag`, 'The Ember badge and name styles', 'Head frames, titles and your own accent colour', 'Faithful font for your name and the whole site'];
  }
  function renderTiers() {
    const a = account();
    $('#sp-tiers').innerHTML = Object.entries(CAT.tiers).map(([k, v]) => {
      const keep = keepOf(v.rank), mine = a?.tier === k;
      return `<article class="sp-tier sp-tier-${k}${mine ? ' is-mine' : ''}">
        ${mine ? '<span class="sp-ribbon sp-ribbon-mine">Your membership</span>' : ''}
        <div class="sp-tier-head">${img(tierBadge(k), 32)}<div><h3>${esc(v.name)}</h3><p class="sp-price"><b>${esc(String(v.price).split(' / ')[0])}</b> / month</p></div></div>
        <div class="sp-tier-demo" data-try="tier:${k}" title="Try the ${esc(v.name)} look on">${row({ rx: v.rx, np: v.np, b: [tierBadge(k)] })}</div>
        <div class="sp-tier-free">${img('b-gifter', 16)}<span>Claim <b>${keep.n > 1 ? keep.n + ' items' : '1 item'}</b> a month to keep forever: ${keep.slots.includes('rx') ? 'any badge or nameplate' : 'any badge'}</span></div>
        <ul>${perks(k).map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
        <button class="sp-btn sp-btn-primary sp-cta" type="button" data-join="${k}">${mine ? `Add a month of ${esc(v.name)}` : `Join ${esc(v.name)}`}</button>
      </article>`;
    }).join('') + onceCards();
  }
  // The one-month passes share the third column, stacked, so the row is always three cards: Ember, Phoenix, passes
  function onceCards() {
    const once = items((i) => i.slot === 'time');
    if (!once.length) return '';
    return `<div class="sp-tier-stack">${once.map((it) => `
      <article class="sp-tier sp-tier-once sp-once-${esc(it.tier || 'supporter')}"><div class="sp-tier-head">${img(tierBadge(it.tier || 'supporter'), 32)}<div><h3>${esc(it.name)}</h3><p class="sp-price"><b>${usd(it.price)}</b> once</p></div></div>
        <p class="sp-muted">${esc(CAT.tiers[it.tier || 'supporter']?.name || 'Ember')} for one month, no subscription. Paid from your store credit.</p>${action(it)}</article>`).join('')}</div>`;
  }

  /* ---------------- dialogs: buy, keep, join, add credit ---------------- */
  const dlg = () => $('#sp-dialog');
  function openDialog(html) { $('#sp-dialog-body').innerHTML = html; if (!dlg().open) { if (dlg().showModal) dlg().showModal(); else dlg().setAttribute('open', ''); } }
  const artOf = (it) => it.slot === 'rx' ? row({ rx: it.id }) : it.slot === 'set' ? row({ rx: it.bundle.find((p) => /^rx-/.test(p)), b: it.bundle.filter((p) => !/^rx-/.test(p)) }) : `<div class="sp-dialog-icon">${img(it.slot === 'time' ? tierBadge(it.tier || 'supporter') : it.id, 64)}</div>`;
  const linkForm = (note) => `<form class="sp-linkform" data-linkform><label for="sp-lf">Your Minecraft name</label><div class="sp-lf-row"><input id="sp-lf" maxlength="16" autocomplete="off" required value="${esc(NAME)}"><button class="sp-btn sp-btn-primary" type="submit">Link</button></div>
    <p class="sp-muted">${note || 'First, on Hypixel: <code>/profile</code> &gt; Social Media &gt; Discord, and enter your Discord username. That proves the account is yours.'}</p><p class="sp-msg" role="status"></p></form>`;
  async function startBuy(id) {
    const it = byId(id); if (!it) return;
    const head = `<div class="sp-dialog-art">${artOf(it)}</div>`;
    if (!USER) return openDialog(`${head}<h2 id="sp-dialog-title">${esc(it.name)} · ${usd(priceOf(it))}</h2><p>Sign in with Discord so it goes to your Minecraft account. You'll come straight back here to finish.</p>${discordBtn('Sign in with Discord', 'sp-btn-lg sp-wide', id)}`);
    if (!ACCOUNTS.length) { store.set(PENDING, id); return openDialog(`${head}<h2 id="sp-dialog-title">One last step: link your account</h2>${linkForm()}`); }
    const a = account(), price = priceOf(it);
    if (freeFor(it)) return openDialog(`${head}<h2 id="sp-dialog-title">Claim ${esc(it.name)}</h2><p>Use ${a.free.n > 1 ? `one of this month's ${a.free.n} claims` : "this month's claim"} on it? It stays yours forever, even without a membership.</p><div class="sp-actions"><button class="sp-btn sp-btn-gold sp-btn-lg" type="button" data-free-confirm="${it.id}">Claim</button><span class="sp-msg" role="status"></span></div>`);
    const keepNote = (included(it) ? ' You can already wear it with your membership; buying it means it stays yours after that.' : '')
      + (a.free?.left && a.free.slots.includes(it.slot) && overCap(it) ? ` Monthly claims cover items up to ${usd(a.free.cap)}, so this one is bought.` : '');
    if ((a.credit || 0) >= price) return openDialog(`${head}<h2 id="sp-dialog-title">${esc(it.name)}</h2><p>Pay <b>${usd(price)}</b> from your credit (${usd(a.credit)}). It shows on <b>${esc(a.name || 'your account')}</b> right away.${keepNote}</p>
      <div class="sp-actions"><button class="sp-btn sp-btn-primary sp-btn-lg" type="button" data-confirm="${it.id}">Buy for ${usd(price)}</button><span class="sp-msg" role="status"></span></div>`);
    openDialog(`${head}<h2 id="sp-dialog-title">${esc(it.name)} · ${usd(price)}</h2><p class="sp-muted">Getting your code…</p>`);
    try {
      const d = await api('/api/auth?action=claim', { method: 'POST', body: JSON.stringify({ uuid: a.uuid, item: it.id }) });
      const short = Math.max(0, price - (a.credit || 0));
      $('#sp-dialog-body').innerHTML = `${head}<h2 id="sp-dialog-title">${esc(it.name)} · ${usd(price)}</h2>${keepNote ? `<p>${keepNote.trim()}</p>` : ''}
        <ol class="sp-steps">
          <li>Copy your code: <button class="sp-code-btn" type="button" data-copy="${esc(d.code)}">${esc(d.code)}</button></li>
          <li>On Ko-fi, donate <b>${usd(short)}</b> or more and paste the code in the message.${a.credit ? ` (Your ${usd(a.credit)} credit covers the rest.)` : ''}</li>
          <li><b>${esc(it.name)}</b> appears on <b>${esc(a.name || 'your account')}</b> within a minute. Anything extra stays as credit.</li>
        </ol>
        <a class="sp-btn sp-btn-primary sp-btn-lg sp-wide" href="${KOFI_URL}" target="_blank" rel="noopener" data-copy-on="${esc(d.code)}">Copy code & open Ko-fi</a>
        <p class="sp-muted sp-center">The code works for ${d.expiresInDays} days.</p>`;
    } catch (err) { $('#sp-dialog-body').innerHTML = `${head}<p>${esc(err.message)}</p>`; }
  }
  async function done(id, title, look, free) {
    store.set(PENDING, null);
    window.LitSFX?.play?.('levelup');
    // The catalogue (and its stats) is CDN-cached for minutes, so mirror the server's purchase log entry here.
    const who = account()?.name;
    if (CAT.stats && who) CAT.stats.recent = [{ t: Date.now(), id, name: who, ...(free ? { free: 1 } : {}) }, ...(CAT.stats.recent || [])].slice(0, 8);
    await changed(CUR, look); TRY = null; DRAFT = null; renderAll();
    openDialog(`<div class="sp-dialog-art">${artOf(byId(id))}</div><h2 id="sp-dialog-title">${title}</h2><p>${esc(byId(id)?.name || '')} is yours to keep. It's already showing next to your name; change what you wear in My looks.</p><button class="sp-btn sp-btn-primary sp-btn-lg sp-wide" type="button" data-scroll="mine">Go to My looks</button>`);
  }
  async function joinTier(k) {
    const v = CAT.tiers[k], a = account();
    const steps = (code) => `<ol class="sp-steps">${code ? `<li>Copy your code: <button class="sp-code-btn" type="button" data-copy="${esc(code)}">${esc(code)}</button></li>` : ''}
      <li>On Ko-fi, choose the <b>${esc(v.name)}</b> membership${code ? ' and paste the code in the message' : ''}.</li>
      <li>It starts within a minute${a ? ` on <b>${esc(a.name || 'your account')}</b>` : ''}: wear the shop, and claim this month's item${keepOf(v.rank).n > 1 ? 's' : ''}.</li></ol>
      <a class="sp-btn sp-btn-primary sp-btn-lg sp-wide" href="${KOFI_URL}" target="_blank" rel="noopener"${code ? ` data-copy-on="${esc(code)}"` : ''}>${code ? 'Copy code & open Ko-fi' : 'Open Ko-fi'}</a>
      <p class="sp-muted sp-center">Is your Ko-fi connected to the same Discord account? Then it's matched automatically, even without the code.</p>`;
    const top = `<div class="sp-dialog-icon">${img(tierBadge(k), 64)}</div><h2 id="sp-dialog-title">${a?.tier === k ? 'Add a month of' : 'Join'} ${esc(v.name)} · ${esc(v.price)}</h2>`;
    if (!USER) return openDialog(`${top}<p>Sign in first and your membership is matched to your account automatically.</p>${discordBtn('Sign in with Discord', 'sp-btn-lg sp-wide')}
      <p class="sp-muted sp-center">Or <a href="${KOFI_URL}" target="_blank" rel="noopener">go straight to Ko-fi</a> and write <code>ign: YourName</code> in the message.</p>`);
    if (!a) return openDialog(`${top}${linkForm()}`);
    openDialog(`${top}<p class="sp-muted">Getting your code…</p>`);
    try { const d = await api('/api/auth?action=claim', { method: 'POST', body: JSON.stringify({ uuid: a.uuid }) }); $('#sp-dialog-body').innerHTML = top + steps(d.code); }
    catch (err) { $('#sp-dialog-body').innerHTML = top + `<p>${esc(err.message)}</p>`; }
  }
  async function topUp() {
    const a = account(); if (!a) return;
    openDialog(`<div class="sp-dialog-icon">${img('b-patron', 64)}</div><h2 id="sp-dialog-title">Add store credit</h2><p class="sp-muted">Getting your code…</p>`);
    try {
      const d = await api('/api/auth?action=claim', { method: 'POST', body: JSON.stringify({ uuid: a.uuid }) });
      $('#sp-dialog-body').innerHTML = `<div class="sp-dialog-icon">${img('b-patron', 64)}</div><h2 id="sp-dialog-title">Add store credit</h2>
        <ol class="sp-steps"><li>Copy your code: <button class="sp-code-btn" type="button" data-copy="${esc(d.code)}">${esc(d.code)}</button></li><li>Donate any amount on Ko-fi with the code in the message.</li>
        <li>It becomes credit on <b>${esc(a.name || 'your account')}</b> within a minute, plus the permanent Patron badge.</li></ol>
        <a class="sp-btn sp-btn-primary sp-btn-lg sp-wide" href="${KOFI_URL}" target="_blank" rel="noopener" data-copy-on="${esc(d.code)}">Copy code & open Ko-fi</a>`;
    } catch (err) { $('#sp-dialog-body').innerHTML = `<p>${esc(err.message)}</p>`; }
  }

  /* ---------------- my looks ---------------- */
  const TIER_C = { supporter: 'var(--ls-supporter)', champion: 'var(--ls-champion)', legend: 'var(--ls-legend)' };
  /** How this account looks to everyone (l: saved or still being edited): a leaderboard row and the profile header,
   *  drawn with the same classes the rest of the site uses. Updated on every change in the editor, before saving. */
  function lookPreview(a, l) {
    l = l || {};
    const name = a.name || 'YourName', c = l.ac || TIER_C[a.tier] || 'var(--accent)';
    return `<div class="sp-look-item"><span class="sp-look-cap">On leaderboards</span>${row({ pos: 1, rx: l.rx, np: l.np, font: l.font, fr: l.fr, ac: l.ac, b: l.b || [], value: '32,520', name, uuid: a.uuid })}</div>
      <div class="sp-look-item"><span class="sp-look-cap">On your profile</span>
        <div class="sp-prof${l.rx ? ` ls-plate ls-${l.rx}` : ''}" style="${esc((l.rx ? plateVars(l.rx) : '') + '--ls-c: ' + c)}">
          <img class="sp-prof-head${l.fr ? ` ls-fr ls-${l.fr}` : ''}" src="${head(a.uuid, 64)}" alt="" width="56" height="56">
          <div class="sp-prof-text"><div class="sp-prof-line"><span class="sp-prof-name${l.np ? ` ls-np ls-${l.np}` : ''}${l.font ? ` ls-${l.font}` : ''}">${esc(name)}</span>${badges(l.b || [], 24)}</div>
            ${l.ti ? `<span class="ls-title">${esc(l.ti)}</span>` : ''}</div>
        </div></div>`;
  }
  function editor(a) {
    const eq = a.equipped || {}, look = a.look || {}, incl = new Set(a.included || []);
    const chosen = (eq.b !== undefined ? eq.b.split(',') : look.b || []).filter((b) => b && a.badges.includes(b));   // '' = all off
    const pick = (slot) => a.items.filter((i) => i.slot === slot && i.unlocked);
    const cur = (slot) => (eq[slot] === 'none' ? 'none' : eq[slot] || look[slot] || (slot === 'font' ? '' : 'none'));
    const sel = (slot, label) => { const list = pick(slot); if (!list.length) return '';
      return `<label class="sp-field"><span>${label}</span><select data-slot="${slot}"><option value="${slot === 'font' ? '' : 'none'}">None</option>${list.map((i) => `<option value="${i.id}" ${i.id === cur(slot) ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</select></label>`; };
    const title = a.titles.length ? `<label class="sp-field"><span>Title</span><select data-slot="ti"><option value="">None</option>${a.titles.map((x) => `<option ${eq.ti === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>` : '';
    const accent = a.accents.length ? `<div class="sp-field"><span>Accent</span><div class="sp-accents">${a.accents.map((c) => `<button type="button" class="sp-acc${eq.ac === c ? ' on' : ''}" data-ac="${c}" style="--c:${c}" aria-label="Accent ${c}"></button>`).join('')}</div></div>` : '';
    const status = a.tier ? `<span class="sp-status on">${esc(CAT.tiers[a.tier]?.name || a.tier)} until ${new Date(a.until).toLocaleDateString()}</span>` : '<span class="sp-status">No membership</span>';
    return `<div class="sp-acct" data-uuid="${a.uuid}">
      <div class="sp-acct-head"><img src="${head(a.uuid, 40)}" alt="" width="40" height="40"><div><span class="sp-acct-line"><b class="sp-acct-name" data-cos="${a.uuid}">${esc(a.name || a.uuid)}</b></span>
        <span class="sp-acct-meta">${status} · Credit ${usd(a.credit || 0)}</span></div></div>
      <div class="sp-look" data-look aria-live="polite" aria-label="Preview of your look">${lookPreview(a, a.look)}</div>
      ${a.badges.length ? `<div class="sp-field"><span>Badges <em>(tap up to 3, in order${incl.size ? '; dotted ones come with your membership' : ''})</em></span><div class="sp-badge-pick" data-order="${chosen.join(',')}">${a.badges.map((id) => {
        const n = chosen.indexOf(id);
        return `<button type="button" class="sp-bp${n >= 0 ? ' on' : ''}${incl.has(id) ? ' incl' : ''}" data-b="${id}" title="${esc(DEFS[id]?.[0] || id)}${incl.has(id) ? ' · included with your membership' : ''}">${img(id, 32)}${n >= 0 ? `<i>${n + 1}</i>` : ''}</button>`;
      }).join('')}</div></div>` : `<p class="sp-muted">No badges yet. <button class="sp-link-btn" type="button" data-scroll="badges">Browse badges</button></p>`}
      ${pick('np').length ? `<div class="sp-field"><span>Name style</span><div class="sp-chips" data-slot="np"><button type="button" class="sp-chip${cur('np') === 'none' ? ' on' : ''}" data-v="none">Plain</button>${pick('np').map((i) =>
        `<button type="button" class="sp-chip${cur('np') === i.id ? ' on' : ''}" data-v="${i.id}"><span class="ls-np ls-${i.id}">${esc(a.name || 'Name')}</span></button>`).join('')}</div></div>` : ''}
      ${pick('rx').length ? `<div class="sp-field"><span>Nameplate</span><div class="sp-plates" data-slot="rx"><button type="button" class="sp-plate-pick${cur('rx') === 'none' ? ' on' : ''}" data-v="none"><span class="sp-row"><span class="sp-pname">No nameplate</span></span><span class="sp-plate-cap">None</span></button>${pick('rx').map((i) =>
        `<button type="button" class="sp-plate-pick${cur('rx') === i.id ? ' on' : ''}" data-v="${i.id}">${row({ rx: i.id, name: a.name || 'Name', uuid: a.uuid })}<span class="sp-plate-cap">${esc(i.name)}${incl.has(i.id) ? ' · membership' : ''}</span></button>`).join('')}</div></div>` : ''}
      <div class="sp-editor">${sel('fr', 'Head frame')}${sel('font', 'Font')}${title}${accent}</div>
      <div class="sp-actions"><button class="sp-btn sp-btn-primary sp-save" type="button">Save look</button><span class="sp-msg" role="status"></span></div>
    </div>`;
  }
  /** What the editor box currently says (saved or not), as a loadout. */
  function readEditor(box) {
    const loadout = {};
    box.querySelectorAll('select[data-slot]').forEach((s) => { loadout[s.dataset.slot] = s.value; });
    box.querySelectorAll('[data-slot]:not(select)').forEach((g) => { const on = g.querySelector('.on'); if (on) loadout[g.dataset.slot] = on.dataset.v; });
    const bw = box.querySelector('.sp-badge-pick'); if (bw) loadout.b = bw.dataset.order || '';
    const ac = box.querySelector('.sp-acc.on'); if (ac) loadout.ac = ac.dataset.ac;
    return loadout;
  }
  /** Show the editor's unsaved choices at once: in its own preview and in the hero, so a change (font None
   *  included) is visible before saving. */
  function draftFrom(box) {
    const a = ACCOUNTS.find((x) => x.uuid === box.dataset.uuid); if (!a) return;
    const l = readEditor(box), look = a.look || {};
    const pickOr = (slot) => (l[slot] === undefined ? look[slot] || null : l[slot] === 'none' || l[slot] === '' ? null : l[slot]);
    DRAFT = { rx: pickOr('rx'), np: pickOr('np'), font: pickOr('font'), fr: pickOr('fr'), ti: pickOr('ti'), ac: pickOr('ac'),
      b: l.b === undefined ? look.b || [] : l.b ? l.b.split(',') : [] };
    const pv = box.querySelector('[data-look]'); if (pv) pv.innerHTML = lookPreview(a, DRAFT);
    const msg = box.querySelector('.sp-actions .sp-msg'); if (msg) msg.textContent = 'Not saved yet.';
    if (CUR !== a.uuid) { CUR = a.uuid; renderBar(); }
    TRY = null; renderPreview();
  }
  function renderAccount() {
    const box = $('#sp-account');
    if (!USER) { box.innerHTML = `<div class="sp-panel sp-signin"><div><b>Sign in to choose your look</b><p class="sp-muted">Discord sign-in takes two clicks. Then link your Minecraft account once.</p></div>${discordBtn('Sign in with Discord', 'sp-btn-lg')}</div>`; return; }
    box.innerHTML = `<div class="sp-panel">
      <div class="sp-user">${USER.avatar ? `<img src="${esc(USER.avatar)}" alt="" width="36" height="36">` : ''}<div><b>${esc(USER.name)}</b><span class="sp-muted">Signed in with Discord</span></div><button class="sp-btn sp-btn-sm" type="button" data-logout>Sign out</button></div>
      ${ACCOUNTS.map(editor).join('') || '<p class="sp-muted">No Minecraft account linked yet.</p>'}
      <div class="sp-link-wrap">${linkForm(ACCOUNTS.length ? 'Link another account. On Hypixel: <code>/profile</code> &gt; Social Media &gt; Discord must be your Discord username.' : null)}</div>
    </div>`;
    box.querySelectorAll('[data-cos]').forEach((el) => window.LitCosmetics?.decorate?.(el));
  }
  function renderThanks() {
    const n = CAT.stats?.supporters || 0, el = $('#sp-thanks'); if (!el) return;
    el.hidden = n < 1;
    if (n >= 1) el.innerHTML = `${img('b-patron')} <span><b>${n.toLocaleString()}</b> ${n === 1 ? 'person has' : 'people have'} chipped in so far. Thank you.</span>`;
  }

  function renderAll() { renderBar(); renderHeroCta(); renderKinds(); renderPreview(); renderTicker(); renderFree(); renderShop(); renderTiers(); renderAccount(); renderThanks(); }
  async function loadAccounts() {
    USER = window.LitAuth ? await window.LitAuth.getUser(true) : null;
    ACCOUNTS = [];
    if (USER) { try { ACCOUNTS = (await api('/api/cosmetics?mine=1')).accounts || []; } catch (e) {} }
    if (!ACCOUNTS.some((a) => a.uuid === CUR)) CUR = ACCOUNTS[0]?.uuid || null;
    if (!NAME && account()?.name) { NAME = account().name; $('#sp-name').value = NAME; }
  }

  /* ---------------- events ---------------- */
  const scrollTo = (id) => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); };
  const copy = async (text, el) => { try { await navigator.clipboard.writeText(text); if (el) { el.classList.add('copied'); setTimeout(() => el.classList.remove('copied'), 1400); } } catch (_) {} };
  document.addEventListener('click', async (e) => {
    const t = e.target;
    const lg = t.closest('[data-login]'); if (lg) return login(lg.dataset.resume || store.get(PENDING));
    if (t.closest('[data-logout]')) { await window.LitAuth.logout(); await loadAccounts(); DRAFT = null; return renderAll(); }
    const sc = t.closest('[data-scroll]'); if (sc) { e.preventDefault(); if (dlg().open) dlg().close(); return scrollTo(sc.dataset.scroll); }
    const cp = t.closest('[data-copy]'); if (cp) return copy(cp.dataset.copy, cp);
    const co = t.closest('[data-copy-on]'); if (co) { copy(co.dataset.copyOn); return; }        // the link still opens Ko-fi
    if (t.closest('[data-untry]')) { TRY = null; renderPreview(); renderShop(); return; }
    const wr = t.closest('[data-wear]'); if (wr) return wear(wr.dataset.wear, wr);
    const buy = t.closest('[data-buy]'); if (buy) return startBuy(buy.dataset.buy);
    const fr = t.closest('[data-free]'); if (fr) return startBuy(fr.dataset.free);
    const join = t.closest('[data-join]'); if (join) return joinTier(join.dataset.join);
    if (t.closest('[data-topup]')) return topUp();
    const conf = t.closest('[data-confirm], [data-free-confirm]');
    if (conf) {
      const free = conf.hasAttribute('data-free-confirm'), id = free ? conf.dataset.freeConfirm : conf.dataset.confirm, msg = conf.parentElement.querySelector('.sp-msg');
      conf.disabled = true; msg.textContent = free ? 'Claiming…' : 'Buying…';
      try { const d = await api('/api/cosmetics', { method: 'POST', body: JSON.stringify({ uuid: account().uuid, [free ? 'free' : 'buy']: id }) }); await done(id, free ? 'Claimed!' : "It's yours!", d.look, free); }
      catch (err) { conf.disabled = false; msg.textContent = err.message; }
      return;
    }
    const tr = t.closest('[data-try]'); if (tr && !t.closest('button, a')) return tryOn(tr.dataset.try);
    const acc = t.closest('.sp-acc'); if (acc) { acc.parentElement.querySelectorAll('.sp-acc').forEach((x) => x.classList.toggle('on', x === acc)); return draftFrom(acc.closest('.sp-acct')); }
    const chip = t.closest('.sp-chip, .sp-plate-pick'); if (chip) { chip.parentElement.querySelectorAll(':scope > button').forEach((x) => x.classList.toggle('on', x === chip)); return draftFrom(chip.closest('.sp-acct')); }
    const bp = t.closest('.sp-bp');
    if (bp) {
      const wrap = bp.parentElement; let order = (wrap.dataset.order || '').split(',').filter(Boolean);
      if (order.includes(bp.dataset.b)) order = order.filter((x) => x !== bp.dataset.b); else if (order.length < 3) order.push(bp.dataset.b);
      wrap.dataset.order = order.join(',');
      wrap.querySelectorAll('.sp-bp').forEach((x) => { const n = order.indexOf(x.dataset.b); x.classList.toggle('on', n >= 0); x.querySelector('i')?.remove(); if (n >= 0) x.insertAdjacentHTML('beforeend', `<i>${n + 1}</i>`); });
      return draftFrom(bp.closest('.sp-acct'));
    }
    const save = t.closest('.sp-save');
    if (save) {
      const box = save.closest('.sp-acct'), msg = box.querySelector('.sp-actions .sp-msg'), uuid = box.dataset.uuid;
      msg.textContent = 'Saving…'; save.disabled = true;
      try {
        const d = await api('/api/cosmetics', { method: 'POST', body: JSON.stringify({ uuid, loadout: readEditor(box) }) });
        DRAFT = null; await changed(uuid, d.look);
        const pv = box.querySelector('[data-look]'), acct = ACCOUNTS.find((x) => x.uuid === uuid);
        if (pv && acct) pv.innerHTML = lookPreview(acct, d.look);              // what the server actually kept
        window.LitSFX?.play?.('levelup');
        renderBar(); renderPreview(); renderShop(); renderTiers(); renderFree();     // the editor already shows what was saved
        msg.textContent = d.refused?.length ? 'Saved (some items are locked).' : 'Saved. It shows everywhere now.';
      } catch (err) { msg.textContent = err.message; }
      save.disabled = false;
    }
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'sp-for') { CUR = e.target.value; TRY = null; DRAFT = null; renderAll(); return; }
    const box = e.target.closest('.sp-acct'); if (box && e.target.matches('select[data-slot]')) draftFrom(box);
  });
  document.addEventListener('submit', async (e) => {
    const f = e.target.closest('[data-linkform]'); if (!f) return; e.preventDefault();
    const m = f.querySelector('.sp-msg'), name = f.querySelector('input').value.trim(); m.textContent = 'Checking Hypixel…';
    try {
      await api('/api/auth?action=link', { method: 'POST', body: JSON.stringify({ name }) });
      m.textContent = 'Linked!'; await loadAccounts(); renderAll();
      const pending = store.get(PENDING);
      if (pending) startBuy(pending); else if (dlg().open) dlg().close();
    } catch (err) { m.textContent = err.message; }
  });
  let tmr = 0;
  $('#sp-name').addEventListener('input', (e) => { clearTimeout(tmr); tmr = setTimeout(() => { NAME = e.target.value.trim().replace(/[^A-Za-z0-9_]/g, '').slice(0, 16); renderPreview(); renderShop(); renderTiers(); }, 150); });

  /* ---------------- start ---------------- */
  // Prefill the try-on with the player this visitor already uses on LitStats (pinned or last searched).
  try { NAME = (localStorage.getItem('litstats_pinnedPlayer') || (JSON.parse(localStorage.getItem('litstats_recent') || '[]')[0] || {}).name || '').replace(/^"|"$/g, '').slice(0, 16); } catch (e) {}
  if (NAME) $('#sp-name').value = NAME;
  const flagItems = (cat) => {
    const out = {}, P = cat.prices || FALLBACK.prices, at = (code, end) => `img/cosmetics/flags/${code}${end}.png`;
    for (const [code, [name, color]] of Object.entries(cat.flags || {})) {
      const base = { need: 'shop', flag: code }, b = `fl-${code}`, rx = `rx-flag-${code}`;
      out[b] = { ...base, id: b, slot: 'b', name: `${name} flag`, kind: 'Flag', art: at(code, ''), price: P.badge };
      out[rx] = { ...base, id: rx, slot: 'rx', name: `${name} backdrop`, kind: 'Flag nameplate', art: at(code, '-row'), card: at(code, '-card'), color, price: P.plate };
      out[`set-flag-${code}`] = { ...base, id: `set-flag-${code}`, slot: 'set', name: `${name} flag bundle`, kind: 'Bundle', bundle: [b, rx], price: P.set };
    }
    return out;
  };
  const defsFrom = (cat) => { const d = {}; Object.values(FLAGS).forEach((f) => { if (f.slot === 'b') d[f.id] = [f.name, f.art, f.kind]; else if (f.slot === 'rx') d[f.id] = [f.name, f.art, f.kind, f.color, f.card]; }); (cat.items || []).filter((i) => i.slot === 'b').forEach((i) => { d[i.id] = [i.name, i.art, i.kind || '']; });
    (cat.items || []).filter((i) => i.slot === 'rx').forEach((i) => { d[i.id] = [i.name, i.art, i.kind || 'Nameplate', i.color, i.card]; }); (cat.awards || []).forEach((a) => { d[a.id] = [a.name, a.art, a.kind]; }); return d; };
  // badge art paths follow one pattern, so the page can draw before the catalogue arrives
  ['b-gifter', 'b-patron', 'b-supporter', 'b-champion', 'b-legend', 'ic-crown'].forEach((id) => { DEFS[id] = [id, `img/cosmetics/badges/${id}.png`, '']; });
  wireCombo(); renderAll();
  fetch(API + '/api/cosmetics?catalog=1').then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (!d || !d.tiers) return;
    CAT = d; FLAGS = flagItems(d); DEFS = { ...DEFS, ...defsFrom(d) }; window.LitCosmetics?.setDefs?.(DEFS); renderAll();
  }).catch(() => renderShop());
  (function waitAuth(n = 0) {
    if (!window.LitAuth) { if (n < 40) setTimeout(() => waitAuth(n + 1), 150); return; }
    // signed out somewhere else on the page (the header's settings menu): drop the account view
    window.LitAuth.onChange((u) => { if (!u && USER) { USER = null; ACCOUNTS = []; CUR = null; TRY = null; DRAFT = null; renderAll(); } });
    loadAccounts().then(() => {
      renderAll();
      const pending = store.get(PENDING);
      if (pending && USER) { if (ACCOUNTS.length) store.set(PENDING, null); startBuy(pending); }
    });
  })();
})();
