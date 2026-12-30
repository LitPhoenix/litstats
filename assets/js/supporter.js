/* supporter.js: the /supporter landing page and shop.
   One page: account strip (sign in / credit / monthly keeps), hero with live try-on, recently bought, sets, badges,
   nameplates, memberships, the loadout editor (with its own live preview), a thank-you line, and the FAQ.
   Every number shown is real (from the API). Talks to /api/cosmetics and /api/auth (see api/).
   Memberships (Ember, Phoenix) are wardrobe access: members wear every shop badge and nameplate while active and
   claim some to keep each month (Ember one badge, Phoenix two badges or nameplates). Buying an item keeps it forever. */
(() => {
  const KOFI_URL = 'https://ko-fi.com/litstats';          // <- your Ko-fi page (memberships + donations)
  const API = ['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://localhost:3000' : '';  // same-origin in prod (no cross-origin preflight)
  const PASS = 'pass-mines';                              // the Lit Mines pass: game perks for good
  const PENDING = 'litstats_pending_buy';                 // item to resume buying after the Discord round trip ("gift:<id>" for a gift)
  const GIFTCODE = 'litstats_gift_code';                  // a gift code being used, kept over the Discord round trip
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
  let READY = false, AUTHED = false;                       // the shop's items and the account have both answered (or failed)
  let CAT = FALLBACK, DEFS = {}, USER = null, ACCOUNTS = [], CUR = null, NAME = '', TRY = null, DRAFT = null;

  /* ---------------- helpers ---------------- */
  const head = (id, s = 32) => `https://minotar.net/helm/${encodeURIComponent(id || 'MHF_Steve')}/${s}.png`;
  const account = () => ACCOUNTS.find((a) => a.uuid === CUR) || null;
  const who = () => NAME || account()?.name || 'YourName';
  const items = (pred) => (CAT.items || []).filter((i) => !i.gone && pred(i));
  const byId = (id) => (CAT.items || []).find((i) => i.id === id) || FLAGS[id] || (CAT.awards || []).find((a) => a.id === id) || lookOf(id);
  /** Several things worn together ("ic-doge,rx-end"): a bundle made on the spot, priced by the same rule as the server's. */
  function lookOf(id) {
    if (!String(id).includes(',')) return undefined;
    const bundle = id.split(','), its = bundle.map((i) => (CAT.items || []).find((x) => x.id === i) || FLAGS[i]);
    if (its.some((i) => !i || !i.price)) return undefined;
    const n = its.map((i) => i.name + (i.slot === 'rx' && !i.flag ? ' nameplate' : ''));
    return { id, slot: 'set', look: true, need: 'shop', name: `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`, bundle, price: lookPrice(bundle, []) };
  }
  function lookPrice(ids, own) {
    const val = (l) => l.reduce((s, p) => s + (byId(p)?.price || 0), 0), miss = ids.filter((p) => !own.includes(p));
    const sets = [...items((i) => i.slot === 'set' && !i.starter && !i.soon), ...ids.map((p) => FLAGS[p] && FLAGS['set-flag-' + FLAGS[p].flag]).filter(Boolean)].filter((s) => s.bundle.every((p) => ids.includes(p)));
    return Math.min(val(miss), ...sets.map((s) => Math.max(0, Math.min(val(s.bundle.filter((p) => !own.includes(p))), s.price - val(s.bundle.filter((p) => own.includes(p))))) + val(miss.filter((p) => !s.bundle.includes(p)))));
  }
  const keepOf = (rank) => (CAT.keep || FALLBACK.keep)[rank] || { slots: [], n: 0 };
  const tierBadge = (k) => CAT.tiers?.[k]?.badge || FALLBACK.tiers[k]?.badge || 'b-supporter';
  const owns = (id) => { const a = account(), it = byId(id); if (!a || !it) return false; return it.bundle ? it.bundle.every((p) => a.owned.includes(p)) : a.owned.includes(id); };
  // wearable through the membership (not owned): a set counts when every piece is either owned or included
  const inc = (id) => { const a = account(); return !!(a && ((a.tier && id === PASS) || a.included?.includes(id) || (a.flags && FLAGS[id] && !a.owned.includes(id)))); };
  const included = (it) => !owns(it.id) && (it.bundle ? it.bundle.every((p) => owns(p) || inc(p)) : inc(it.id));
  const wearing = (it) => {
    const l = account()?.look || {};
    const on = (p) => (/^rx-/.test(p) ? l.rx === p : (l.b || []).includes(p));
    return it.bundle ? it.bundle.every(on) : on(it.id);
  };
  // A bundle with a piece already owned costs the difference (same rule as the server's priceFor).
  const priceOf = (it) => {
    const a = account(); if (!it.bundle || !a || it.starter) return it.price;
    if (it.look) return lookPrice(it.bundle, a.owned);
    const val = (ids) => ids.reduce((s, p) => s + (byId(p)?.price || 0), 0);
    const miss = it.bundle.filter((p) => !a.owned.includes(p)), own = it.bundle.filter((p) => a.owned.includes(p));
    return Math.max(0, Math.min(val(miss), it.price - val(own)));
  };
  // what a bundle's pieces cost one by one: the real price it is compared with, never an invented one
  const partsOf = (it) => (it.bundle || []).reduce((s, p) => s + (byId(p)?.price || 0), 0);
  const was = (it) => (it.bundle && partsOf(it) > it.price && !(!it.starter && account() && it.bundle.some((p) => account().owned.includes(p))) ? `<s class="sp-was" title="Bought one by one">${usd(partsOf(it))}</s>` : '');
  // The welcome pack, for anyone who has nothing from the shop yet (the server checks it too).
  const starter = () => { const s = items((i) => i.starter)[0]; return s && (!account() || account().starter) ? s : null; };
  // The bundle this item would finish, when that is the cheaper way to get the last piece.
  const finishes = (it) => { const a = account(); if (!a || it.bundle || owns(it.id)) return null; const s = setOf(it.id); return s && !s.soon && s.bundle.every((p) => p === it.id || a.owned.includes(p)) && priceOf(s) < it.price ? s : null; };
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
  /** The sticky strip: what you're trying on, with its buy button; otherwise your account. */
  function renderBar() {
    const a = account(), bar = $('#sp-bar');
    if (!AUTHED && !TRY) { bar.innerHTML = `<span class="sp-bar-brand">${img('ic-crown')} Supporter shop</span><span class="sp-bar-gap"></span>${bone('150px', '34px')}`; return; }
    bar.classList.toggle('is-trying', !!TRY);
    if (TRY) {
      const v = TRY.tier && CAT.tiers[TRY.tier], it = !v && byId(TRY.id), parts = [...(v ? ['tier:' + TRY.tier] : []), ...TRY.add];
      const chip = (id) => { const k = /^tier:/.test(id) && id.slice(5), x = k ? CAT.tiers[k] : byId(id); return `<button class="sp-tb-chip" type="button" data-drop="${esc(id)}" aria-label="Take off ${esc(x.name)}" title="Take off ${esc(x.name)}">${k ? img(tierBadge(k), 24) : x.slot === 'rx' ? `<span class="sp-flag-strip" style="background-image:url('${esc(x.art)}')"></span>` : img(id, 24)}<span>${esc(x.name)}</span>${CROSS}</button>`; };
      bar.innerHTML = `<div class="sp-tb-look">${row(TRY)}</div>
        <div class="sp-tb-chips" aria-label="What you're trying on">${parts.map(chip).join('')}</div>
        <div class="sp-tb-price"><b>${v ? esc(String(v.price).split(' / ')[0]) : owns(it.id) ? 'Yours' : included(it) ? 'Included' : usd(priceOf(it))}</b>${v ? '<span>a month, all of it included</span>' : was(it)}</div>
        <div class="sp-tb-acts">${v ? `<button class="sp-btn sp-btn-primary sp-btn-t-${TRY.tier}" type="button" data-join="${TRY.tier}">Join ${esc(v.name)}</button>` : action(it)}<button class="sp-tb-x" type="button" data-untry aria-label="Take everything off" title="Take everything off">${CROSS}</button></div>`;
      return;
    }
    if (!USER) { $('#sp-bar').innerHTML = `<span class="sp-bar-brand">${img('ic-crown')} Supporter shop</span><span class="sp-bar-gap"></span>${discordBtn('Sign in with Discord', 'sp-btn-sm')}`; return; }
    const keeps = a?.free?.left ? `<button type="button" class="sp-chip-free" data-scroll="badges">${img('b-gifter')} ${a.free.left > 1 ? `${a.free.left} monthly claims available` : 'Monthly claim available'}</button>` : '';
    $('#sp-bar').innerHTML = `<span class="sp-bar-user">${USER.avatar ? `<img src="${esc(USER.avatar)}" alt="" width="22" height="22">` : ''}<b>${esc(USER.name)}</b></span>
      ${ACCOUNTS.length > 1 ? `<select id="sp-for" aria-label="Buying for">${ACCOUNTS.map((x) => `<option value="${x.uuid}" ${x.uuid === CUR ? 'selected' : ''}>${esc(x.name || x.uuid)}</option>`).join('')}</select>` : a ? `<span class="sp-bar-mc"><img src="${head(a.uuid, 24)}" alt="" width="18" height="18"> ${esc(a.name || '')}</span>` : `<button type="button" class="sp-link-btn" data-scroll="mine">Link your Minecraft account</button>`}
      ${a?.tier ? `<span class="sp-bar-tier sp-bar-${a.tier}">${img(tierBadge(a.tier))} ${esc(CAT.tiers[a.tier]?.name || '')}</span>` : ''}${keeps}<span class="sp-bar-gap"></span>
      ${a ? `<span class="sp-bar-credit">Credit <b>${usd(a.credit || 0)}</b></span><button class="sp-btn sp-btn-sm" type="button" data-topup>Add credit</button>` : ''}`;
  }
  function renderHeroCta() {
    // whatever the name above is wearing, with its price; nothing chosen yet: this week's bundle
    const v = TRY?.tier && CAT.tiers[TRY.tier], it = v ? null : TRY ? byId(TRY.id) : feature(), el = $('#sp-hero-cta');
    if (!v && !it) { el.innerHTML = '<button class="sp-btn sp-btn-lg sp-btn-primary" type="button" data-scroll="badges">Browse the shop</button>'; return; }
    const mine = it && (owns(it.id) || included(it));
    el.innerHTML = `<div class="sp-hero-what"><b>${esc(v ? v.name : it.name.replace(/ set$/, ' bundle'))}</b><span>${v ? 'Everything in the shop, for a month at a time' : it.bundle ? `${names(it.bundle.filter((p) => !/^rx-/.test(p)))}${it.bundle.some((p) => /^rx-/.test(p)) ? ` + ${esc(byId(it.bundle.find((p) => /^rx-/.test(p)))?.name || '')} nameplate` : ''}` : it.slot === 'rx' ? 'Nameplate' : 'Badge'}${TRY ? ' <button type="button" class="sp-link-btn" data-untry>Take it off</button>' : ''}</span></div>
      <div class="sp-hero-price">${v ? `<b>${esc(String(v.price).split(' / ')[0])}</b>` : mine ? `<b>${owns(it.id) ? 'Yours' : 'Included'}</b>` : `${was(it)}<b>${usd(priceOf(it))}</b>`}</div>
      ${v ? `<button class="sp-btn sp-btn-primary sp-btn-t-${TRY.tier}" type="button" data-join="${TRY.tier}">Join ${esc(v.name)}</button>` : action(it)}`;
  }
  function renderPreview() {
    const t = CAT.tiers, a = account();
    const m = t.supporter || FALLBACK.tiers.supporter;
    const base = a?.look ? { rx: a.look.rx, np: a.look.np, b: a.look.b, font: a.look.font, fr: a.look.fr, ac: a.look.ac } : { rx: m.rx, np: m.np, fr: m.fr, b: ['ic-crown', 'ic-doge', tierBadge('supporter')] };
    const f = feature(), wearF = f && { ...base, ...(a?.look ? {} : { np: null, fr: null }), rx: f.bundle.find((p) => /^rx-/.test(p)), b: f.bundle.filter((p) => !/^rx-/.test(p)) };
    const mine = TRY || DRAFT || wearF || base, scene = byId(mine.rx)?.card || DEFS[mine.rx]?.[4], at = $('#sp-hero-scene');
    if (scene && at.dataset.rx !== mine.rx) { at.dataset.rx = mine.rx; const im = new Image(), key = mine.rx; im.alt = ''; im.src = abs(scene); const show = () => { if (at.dataset.rx === key) { at.append(im); setTimeout(() => { while (at.firstChild && at.firstChild !== im) at.firstChild.remove(); }, 400); } }; if (im.decode) im.decode().then(show, show); else im.onload = show; }
    renderHeroCta(); renderStrip();
    $('#sp-preview').innerHTML = `<div class="sp-board">
      ${row({ pos: 1, ...mine, value: '32,520' })}
      ${row({ pos: 2, name: 'Rival_Player', uuid: 'MHF_Alex', value: '32,205' })}
      ${row({ pos: 3, name: 'EveryoneElse', uuid: 'MHF_Steve', value: '31,990' })}</div>`;
  }
  /** The looks under the hero, always in this order. Any other bundle only shows when one of these is gone. */
  const STRIP = ['sakura', 'reef', 'rooftops', 'hotspring', 'cyberpunk', 'highroller', 'aurora', 'checkmate'];
  function renderStrip() {
    const f = feature(), el = $('#sp-hero-strip'); el.hidden = !f; if (!f) return;
    const at = (s) => { const n = STRIP.indexOf(s.id.slice(4)); return n < 0 ? 99 : n; };
    const list = items((i) => i.slot === 'set' && !i.starter && !i.soon).sort((x, y) => at(x) - at(y)).slice(0, 8);
    const now = TRY ? null : f.id;
    el.innerHTML = list.map((s) => { const rx = byId(s.bundle.find((p) => /^rx-/.test(p))), n = s.name.replace(/ set$/, ''); return `<button type="button" class="sp-look-btn${now === s.id ? ' now' : ''}${on(s.id)}" data-try="${s.id}" aria-pressed="${isOn(s.id) || now === s.id}"><img src="${esc(rx.card || rx.art)}" alt="" width="128" height="56" loading="lazy"><span>${esc(n)}</span></button>`; }).join('');
  }
  function renderTicker() {
    const el = $('#sp-ticker');
    const r = (CAT.stats?.recent || []).map((x) => {
      const it = byId(x.id), tk = /^tier:/.test(x.id) ? x.id.slice(5) : null, tier = tk && CAT.tiers[tk];
      if (!it && !tier) return '';                                 // an item that no longer exists: leave it out
      const verb = !tier && it.id === 'aw-contributor' ? 'earned' : x.sent ? 'gifted' : 'bought';    // everything reads "bought", except the Contributor award
      const icon = tier ? img(tierBadge(tk)) : it.id === PASS ? '<img class="sp-px" src="img/limbo-favicon.png" alt="" width="16" height="16">' : it.slot === 'b' ? img(it.id) : it.slot === 'rx' ? `<span class="sp-tick-plate" style="background-image:url('${esc(it.art)}')"></span>` : it.bundle?.some((p) => !/^rx-/.test(p)) ? img(it.bundle.find((p) => !/^rx-/.test(p))) : img(tierBadge(it.tier || 'supporter'));
      return `<span class="sp-tick">${icon}<b>${esc(x.name)}</b> ${verb} <b>${esc(tier ? tier.name : it.name)}</b> ${Date.now() - x.t < 7 * 86400000 ? `<em>${ago(x.t)}</em>` : ''}</span>`;
    }).filter(Boolean).slice(0, 6);
    // One line, never scrolled: what does not fit is left out (supporter.css). When nothing sold lately, old dates
    // would only look sad, so the line shows what most people have instead. Those counts are real as well.
    const newest = Math.max(0, ...(CAT.stats?.recent || []).map((x) => x.t)), fresh = r.length >= 3 && Date.now() - newest < 7 * 86400000;
    const top = Object.entries(CAT.stats?.owners || {}).filter(([id, c]) => c > 0 && byId(id) && ['b', 'rx'].includes(byId(id).slot)).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([id]) => { const it = byId(id); return `<span class="sp-tick">${it.slot === 'b' ? img(id) : `<span class="sp-tick-plate" style="background-image:url('${esc(it.art)}')"></span>`}<b>${esc(it.name)}</b></span>`; });
    const show = fresh ? r : top.length >= 4 ? top : [];
    el.hidden = !show.length;
    if (show.length) el.innerHTML = `<span class="sp-ticker-label"><i></i> ${fresh ? 'Recently' : 'Popular'}</span><div class="sp-ticks">${show.join('')}</div>`;
  }
  function renderFree() {
    const a = account(), el = $('#sp-free'), f = a?.free;
    if (!f) { el.hidden = true; return; }
    const month = new Date().toLocaleString(undefined, { month: 'long' }), what = f.slots.includes('rx') ? 'any badge or nameplate' : 'any badge';
    const resets = `${plural(days(f.resets), 'day', 'days')}`;
    el.hidden = false;
    el.innerHTML = f.left
      ? `${img('b-gifter', 24)}<span><b>Monthly claim available:</b> claim ${f.left > 1 ? `${f.left} items (${what})` : what} for ${month}, yours forever. You can already wear everything else with your membership. Resets in <b>${resets}</b>.</span><button type="button" class="sp-btn sp-btn-sm sp-btn-gold" data-scroll="badges">Choose</button>`
      : `${img('b-gifter', 24)}<span>You've claimed your item for ${month}. Your next claim unlocks in <b>${resets}</b>.</span>`;
  }

  /* ---------------- shop ---------------- */
  const TICK = '<svg class="sp-ic" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CROSS = '<svg class="sp-ic" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const GIFT = '<svg class="sp-ic" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 5h12v3H2zM3 9h4v5H3zM9 9h4v5H9zM5 1h2v1h2V1h2v3H5z" fill="currentColor"/></svg>';
  const giftBtn = (it) => (it.starter || it.soon ? '' : `<button class="sp-btn sp-btn-gift" type="button" data-gift="${it.id}" title="Gift it to a friend" aria-label="Gift ${esc(it.name)} to a friend">${GIFT}</button>`);
  /** An item's buttons: one clear main one, for members a quieter second one to own what they borrow, and the gift. */
  function action(it) {
    const a = account(), p = priceOf(it);
    const borrowed = included(it), claim = `<button class="sp-btn ${borrowed ? 'sp-btn-goldline' : 'sp-btn-gold'}" type="button" data-free="${it.id}">Claim</button>`;
    if (owns(it.id) || borrowed) {
      const wear = wearing(it) ? `<button class="sp-btn sp-btn-on" type="button" data-scroll="mine" title="Change it in My looks">${TICK}Wearing</button>` : `<button class="sp-btn sp-btn-primary" type="button" data-wear="${it.id}">Wear</button>`;
      const second = owns(it.id) ? '' : freeFor(it) ? claim : `<button class="sp-btn sp-btn-quiet" type="button" data-buy="${it.id}" title="Keep it, even without a membership">Buy ${usd(p)}</button>`;
      return `<div class="sp-acts">${wear}${second}${giftBtn(it)}</div>`;
    }
    if (it.soon && !a?.early) return `<div class="sp-acts"><button class="sp-btn" type="button" disabled>Out ${dateOf(it.soon)}</button></div>`;
    if (freeFor(it)) return `<div class="sp-acts">${claim}${giftBtn(it)}</div>`;
    const last = finishes(it);
    if (last) return `<div class="sp-acts"><button class="sp-btn sp-btn-primary" type="button" data-buy="${last.id}" title="You own the rest of the ${esc(last.name)}, so this is all that's left to pay">Finish the set ${priceOf(last) ? usd(priceOf(last)) : 'free'}</button>${giftBtn(it)}</div>`;
    const part = it.bundle && !it.look && p < it.price;
    return `<div class="sp-acts"><button class="sp-btn sp-btn-primary" type="button" data-buy="${it.id}"${part ? ' title="You already own part of this, so you only pay for the rest"' : ''}>${part ? 'Finish the set' : 'Buy'} ${p ? usd(p) : 'free'}</button>${giftBtn(it)}</div>`;
  }
  const tags = (it) => {
    const t = [];
    if (owns(it.id)) t.push('<span class="sp-tag sp-tag-own">Owned</span>');
    else if (it.soon) t.push(`<span class="sp-tag sp-tag-soon">${account()?.early ? 'Early access' : 'Out ' + dateOf(it.soon)}</span>`);
    else if (!included(it) && (CAT.stats?.owners?.[it.id] || 0) >= 3) t.push('<span class="sp-tag">Popular</span>');
    else if (!included(it) && it.id === PICKS.b?.id || it.id === PICKS.rx?.id) t.push('<span class="sp-tag sp-tag-pick">Pick of the week</span>');
    if (it.until) t.push(`<span class="sp-tag sp-tag-hot">Leaves in ${days(Date.parse(it.until) + 86400000)}d</span>`);
    return t.join('');
  };
  /** The "What's what" example: one row with its badge (1) and nameplate (2) marked. */
  function renderKinds() {
    const el = $('#sp-anatomy'); if (!el) return;
    el.innerHTML = `${row({ pos: 1, rx: 'rx-hotspring', b: ['ic-capybara'] })}<span class="sp-mark-plate"><i>2</i></span>`;
    const b = el.querySelector('.ls-badges'); if (b) b.insertAdjacentHTML('beforeend', '<i class="sp-mark-n">1</i>');
  }
  // the bundle a badge or nameplate belongs to, for "Matches the Sakura nameplate"
  const setOf = (id) => items((i) => i.slot === 'set' && !i.starter).find((s) => s.bundle.includes(id));
  const names = (ids) => { const n = ids.map((b) => esc(byId(b)?.name || '')); return n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0] || ''; };
  // A set with a piece already owned: say so, since the price is then only the rest (set price minus what you own).
  const partOwned = (s) => {
    const a = account(); if (!a || owns(s.id)) return '';
    const mine = s.bundle.filter((p) => a.owned.includes(p));
    return mine.length ? `<span class="sp-set-owned">You own ${names(mine)}, so you only pay the difference</span>` : '';
  };
  const isOn = (id) => { if (!TRY) return false; if (/^tier:/.test(id)) return TRY.tier === id.slice(5); const it = byId(id); return !!it && (it.bundle || [id]).every((p) => TRY.add.includes(p)); };
  const on = (id) => (isOn(id) ? ' trying' : '');
  // what the bundle takes off its own pieces' prices
  const saving = (s) => { const d = partsOf(s) - s.price; return d > 0 && was(s) && !owns(s.id) && !included(s) ? `<span class="sp-tag sp-tag-save">Save ${usd(d)}</span>` : ''; };
  const setCard = (s) => {
    const plate = s.bundle.find((p) => /^rx-/.test(p)), bs = s.bundle.filter((p) => !/^rx-/.test(p));
    return `<article class="sp-card sp-card-set${on(s.id)}" data-try="${s.id}">
        ${media(plate, `<span class="sp-media-badges${bs.length > 1 ? ' sp-many' : ''}">${bs.map((b) => img(b, 56)).join('')}</span>`)}
        <div class="sp-card-foot"><div class="sp-card-text"><b>${esc(s.name.replace(/ set$/, ''))}${tags(s)}${saving(s)}${owns(s.id) || included(s) ? '' : `<span class="sp-now">${was(s)}${usd(priceOf(s))}</span>`}</b><span>${names(bs)} ${bs.length > 1 ? 'badges' : 'badge'} + ${esc(byId(plate)?.name || '')} nameplate</span>${partOwned(s)}</div>${action(s)}</div>
      </article>`;
  };
  const SPARK = '<svg class="sp-spark" viewBox="0 0 40 32" shape-rendering="crispEdges" aria-hidden="true"><path d="M6 5h1v1h1v1H7v1H6V7H5V6h1zM33 8h1v1h1v1h-1v1h-1v-1h-1V9h1zM8 24h1v1H8zM34 25h1v1h-1zM30 3h1v1h-1zM3 15h1v1H3zM36 17h1v1h-1z"/></svg>';
  const badgeCard = (it) => {
    const s = setOf(it.id), plate = s && byId(s.bundle.find((p) => /^rx-/.test(p)));
    return `<article class="sp-card sp-card-badge${on(it.id)}" data-try="${it.id}">
        ${tags(it)}
        <div class="sp-card-art">${img(it.id, 96)}${SPARK}</div>
        <div class="sp-card-text"><b>${esc(it.name)}</b><span>${plate ? `Matches the ${esc(plate.name)} nameplate` : '&nbsp;'}</span></div>
        ${action(it)}
      </article>`;
  };
  const plateCard = (it) => `<article class="sp-card sp-card-plate${on(it.id)}" data-try="${it.id}">
        ${media(it.id)}${row({ rx: it.id })}
        <div class="sp-card-foot"><div class="sp-card-text"><b>${esc(it.name)}${tags(it)}</b><span>${esc(it.desc || '')}</span></div>${action(it)}</div>
      </article>`;
  /* A few things at a time: each list starts short and opens on request, and badges have filters. */
  const small = matchMedia('(max-width: 600px)');
  const FIRST = () => (small.matches ? { sets: 4, plates: 4, badges: 8 } : { sets: 6, plates: 6, badges: 15 });
  const OPEN = {}; let GROUP = 'picks';
  const GROUPS = [['picks', 'Our picks'], ['animals', 'Animals'], ['royal', 'Chess and cards'], ['nature', 'Nature'], ['style', 'Style'], ['all', 'All']];
  const firstOf = (key, list) => (OPEN[key] ? list : list.slice(0, FIRST()[key]));
  const more = (key, list, what) => (list.length > FIRST()[key] ? `<button class="sp-btn sp-more" type="button" data-more="${key}" aria-expanded="${!!OPEN[key]}">${OPEN[key] ? 'Show fewer' : `Show all ${list.length} ${what}`}</button>` : '');
  /* This week's picks: one bundle (the shop window), one nameplate and one badge, the same for everyone, new every
     Monday (UTC). They are always in the shop as well, at the same price, so nothing is ever about to run out. */
  const WEEK = 7 * 86400000, MONDAY = 4 * 86400000;
  let PICKS = {};
  const feature = () => PICKS.s || null;             // the shop window: always one of the looks in the strip
  function setPicks() {
    const sets = items((i) => i.slot === 'set' && !i.starter && !i.soon), plates = items((i) => i.slot === 'rx' && i.need === 'shop' && !i.soon), bs = items((i) => i.slot === 'b' && i.need === 'shop' && !i.soon);
    const w = Math.floor((Date.now() - MONDAY) / WEEK), at = (list, step) => list[(w * step) % list.length];
    const inStrip = sets.filter((x) => STRIP.includes(x.id.slice(4))), s = at(inStrip.length ? inStrip : sets, 1), rx = at(plates.filter((p) => !s?.bundle.includes(p.id)), 7), b = at(bs.slice(0, 16).filter((x) => !s?.bundle.includes(x.id) && setOf(x.id) !== setOf(rx?.id)), 11);
    PICKS = { s, rx, b };
  }
  /** Three ways in: something small, everything for a month, and the gold one. Drawn once the account is known, and it
   *  stays for members too, with their own membership marked, so the cards never vanish after loading. */
  function renderWays() {
    if (!AUTHED) { $('#sp-ways').innerHTML = WAY_BONES; return; }
    const has = account()?.tier || null;
    const el = $('#start'), t = CAT.tiers, st = starter(), e = t.supporter, p = t.legend; el.hidden = !e || !p; if (el.hidden) return;
    const mineTag = '<span class="sp-way-tag sp-way-mine">Your membership</span>', looks = '<div class="sp-acts"><button class="sp-btn sp-way-quiet" type="button" data-scroll="mine">Change my look</button></div>';
    const worth = items((i) => (i.slot === 'b' || i.slot === 'rx') && i.need === 'shop' && !i.soon).reduce((s, i) => s + i.price, 0), first = st || feature(), rx = first?.bundle.find((x) => /^rx-/.test(x));
    const li = (l) => `<ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul>`;
    const way = (cls, id, look, name, price, list, btn, tag = '') => `<article class="sp-way ${cls}${on(id)}" data-try="${id}">${tag}<div class="sp-way-look">${row(look)}</div><div class="sp-way-head"><h3>${name}</h3><p class="sp-way-price">${price}</p></div>${list}${btn}</article>`;
    $('#sp-ways').innerHTML = (first ? way('', first.id, { rx, b: first.bundle.filter((x) => x !== rx) }, esc(st ? st.name : first.name.replace(/ set$/, ' bundle')), `${was(first)}<b>${usd(priceOf(first))}</b> once`,
        li([`${names(first.bundle.filter((x) => x !== rx))} badge`, `${esc(byId(rx)?.name || '')} nameplate`, st ? 'Yours forever, one pack per player' : 'Yours forever']), `${owns(first.id) || included(first) ? action(first) : `<div class="sp-acts"><button class="sp-btn sp-way-quiet" type="button" data-buy="${first.id}">${st ? 'Get the welcome pack' : 'Get the bundle'}</button></div>`}`) : '')
      + way('sp-way-main', 'tier:supporter', { rx: e.rx, np: e.np, b: [tierBadge('supporter')] }, esc(e.name), `<b>${esc(String(e.price).split(' / ')[0])}</b> a month`,
        li([`Wear <b>everything</b> in the shop${worth ? `, ${usd(worth)} bought one by one` : ''}`, 'Keep one badge every month', 'Cancel any time on Ko-fi']), has === 'supporter' ? looks : has ? '<div class="sp-acts"><button class="sp-btn sp-way-quiet" type="button" disabled>Part of your Phoenix</button></div>' : '<div class="sp-acts"><button class="sp-btn sp-btn-primary" type="button" data-join="supporter">Join Ember</button></div>', has === 'supporter' ? mineTag : has ? '' : '<span class="sp-way-tag">Most for your money</span>')
      + way('sp-way-gold', 'tier:legend', { rx: p.rx, np: p.np, b: [tierBadge('legend')] }, esc(p.name), `<b>${esc(String(p.price).split(' / ')[0])}</b> a month`,
        li(['Everything in Ember', 'The gold Phoenix look, only for members', 'Keep two badges or nameplates every month']), has === 'legend' ? looks : '<div class="sp-acts"><button class="sp-btn sp-way-goldbtn" type="button" data-join="legend">Join Phoenix</button></div>', has === 'legend' ? mineTag : '');
  }
  function renderBadges(shopBadges) {
    const list = GROUP === 'all' ? shopBadges : GROUP === 'picks' ? [...(PICKS.b ? [PICKS.b] : []), ...shopBadges.filter((x) => x !== PICKS.b)].slice(0, FIRST().badges) : shopBadges.filter((b) => b.group === GROUP);
    $('#sp-badge-tabs').innerHTML = GROUPS.map(([k, n]) => `<button type="button" class="sp-tab" data-group="${k}" aria-pressed="${GROUP === k}">${n}${k === 'all' ? ` <span>${shopBadges.length}</span>` : ''}</button>`).join('');
    $('#sp-badges').innerHTML = list.map(badgeCard).join('');
    tintWells();
  }
  function renderShop() {
    setPicks();
    const P = CAT.prices || FALLBACK.prices;
    const sets = items((i) => i.slot === 'set' && !i.starter), shopBadges = items((i) => i.slot === 'b' && i.need === 'shop'), plates = items((i) => i.slot === 'rx' && i.need === 'shop');
    // bundles: "from $6.99" when one of them (Checkmate) costs more
    const setFrom = new Set(sets.map((i) => i.price)).size > 1;
    document.querySelectorAll('[data-price]').forEach((el) => { const c = P[el.dataset.price]; if (c) el.textContent = (el.dataset.price === 'set' && setFrom ? 'from ' : '') + usd(c); });
    if (!sets.length && !shopBadges.length) { $('#sp-badges').innerHTML = '<p class="sp-muted">The shop is unavailable right now. Please try again later.</p>'; return; }
    renderWays();
    $('#sp-sets').innerHTML = firstOf('sets', PICKS.s ? [PICKS.s, ...sets.filter((x) => x !== PICKS.s)] : sets).map(setCard).join(''); $('#sp-sets-more').innerHTML = more('sets', sets, 'bundles');
    $('#sp-plates').innerHTML = firstOf('plates', PICKS.rx ? [PICKS.rx, ...plates.filter((x) => x !== PICKS.rx)] : plates).map(plateCard).join(''); $('#sp-plates-more').innerHTML = more('plates', plates, 'nameplates');
    renderBadges(shopBadges);
    const ember = CAT.tiers.supporter || FALLBACK.tiers.supporter, pass = $('#sp-pass');
    pass.hidden = !!account()?.tier;
    pass.innerHTML = `${img(tierBadge('supporter'), 32)}<div><b>Like more than one?</b><span>Ember members wear every badge, nameplate and flag in the shop, and keep a badge every month.</span></div><button class="sp-btn sp-btn-primary" type="button" data-join="supporter">Join Ember for ${esc(String(ember.price).split(' / ')[0])} a month</button>`;
    renderFlag();
  }
  /** Mark the card being tried on, without drawing the whole shop again. */
  function markTrying() { document.querySelectorAll('main.sp [data-try]').forEach((el) => el.classList.toggle('trying', isOn(el.dataset.try))); }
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
    $('#sp-flag-view').className = `sp-flag-view${on(set.id)}`; $('#sp-flag-view').dataset.try = set.id;
    $('#sp-flag-view').innerHTML = media(rx.id) + row({ rx: rx.id, b: [b.id] });
    const line = (it, art, name, note) => `<div class="sp-flag-opt" data-try="${it.id}">${art}<div class="sp-card-text"><b>${name}${tags(it)}</b><span>${note}</span></div>${action(it)}</div>`;
    const strip = `<span class="sp-flag-strip" style="background-image:url('${esc(rx.art)}')"></span>`;
    $('#sp-flag-buy').innerHTML = line(b, `<span class="sp-flag-art">${img(b.id, 32)}</span>`, 'Flag badge', 'Right after your name')
      + line(rx, `<span class="sp-flag-art">${strip}</span>`, 'Backdrop flag', 'Behind your name and on your profile')
      + line(set, `<span class="sp-flag-art">${strip}${img(b.id, 32)}</span>`, `Both<span class="sp-now">${was(set)}${owns(set.id) || included(set) ? '' : usd(priceOf(set))}</span>`, partOwned(set) || 'The badge and the backdrop');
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
    // a flag being tried on changes country with the picker, and everything else stays on
    if (TRY?.add.some((id) => FLAGS[id])) setTry([...new Set(TRY.add.map((id) => (FLAGS[id] ? (FLAGS[id].slot === 'b' ? `fl-${code}` : `rx-flag-${code}`) : id)))], TRY.tier);
    renderFlag();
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
  // badges with little colour of their own (black, white, grey) get a backdrop picked for them
  const WELL = { 'ic-blackcat': '#ffb02e', 'ic-skull': '#8d4dff', 'ic-spade': '#22b06a', 'ic-knight': '#3f8cff', 'ic-rook': '#3f8cff', 'ic-king': '#8d4dff', 'ic-yinyang': '#19b8a6', 'ic-whiteheart': '#ff4f8f', 'ic-angel': '#4aa8ff', 'ic-panda': '#4fc25a', 'ic-snowman': '#3fa9ff', 'ic-moon': '#4b62ff', 'ic-sword': '#22b8d8', 'ic-catband': '#ff6fa8' };
  /** Tint each badge's well with the badge's own main colour: the average of its pixels, vivid ones counting most. */
  function tintWells() {
    document.querySelectorAll('.sp-card-badge .sp-card-art').forEach((well) => {
      const im = well.querySelector('img'); if (!im) return;
      const set = WELL[well.closest('[data-try]')?.dataset.try]; if (set) return well.style.setProperty('--well', set);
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
  /** What is being tried on: shop items (add: up to three badges and one nameplate) and maybe a membership's look. */
  function setTry(add, tier) {
    const rxs = add.filter((p) => /^rx-/.test(p)).slice(-1), bs = add.filter((p) => !/^rx-/.test(p)).slice(-3);
    add = [...bs, ...rxs];
    if (!add.length && !tier) TRY = null;
    else {
      const base = account()?.look || {}, v = tier && CAT.tiers[tier], set = items((i) => i.slot === 'set' && !i.starter).concat(rxs[0] && FLAGS[rxs[0]] ? [FLAGS['set-flag-' + FLAGS[rxs[0]].flag]] : []).find((s) => s.bundle.length === add.length && s.bundle.every((p) => add.includes(p)));
      const id = v ? 'tier:' + tier : set ? set.id : add.join(',');
      const b = [...bs, ...(v ? [tierBadge(tier)] : []), ...(base.b || [])];
      TRY = { id, add, tier: tier || null, label: v ? `the ${v.name} look` : byId(id)?.name || '', rx: rxs[0] || (v ? v.rx : base.rx) || null, np: (v ? v.np : base.np) || null, font: base.font || null, fr: base.fr || null, b: [...new Set(b)].slice(0, 3) };
    }
    renderPreview(); renderBar(); markTrying();
  }
  /** Click an item to put it on with what is already on; click it again to take it off. A bundle is a whole look, so it
   *  replaces the rest, and a membership shows its own nameplate. */
  function tryOn(id) {
    const had = TRY ? TRY.add : [], tier = TRY?.tier || null;
    if (/^tier:/.test(id)) { const k = id.slice(5); if (!CAT.tiers[k]) return; setTry(tier === k ? had : had.filter((p) => !/^rx-/.test(p)), tier === k ? null : k); }
    else {
      const it = byId(id); if (!it || !['b', 'rx', 'set'].includes(it.slot)) return;
      if (isOn(id)) setTry(had.filter((p) => !(it.bundle || [id]).includes(p)), tier);
      else setTry(it.bundle ? it.bundle : [...had.filter((p) => it.slot !== 'rx' || !/^rx-/.test(p)), id], tier);
    }
    window.LitSFX?.play?.('pop');
    const look = $('.sp-tb-look'); if (look) { look.classList.remove('pop'); void look.offsetWidth; look.classList.add('pop'); }
  }
  /** A burst of pixel confetti over the dialog, for something that is now yours. */
  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div'); box.className = 'sp-confetti'; box.setAttribute('aria-hidden', 'true');
    box.innerHTML = Array.from({ length: 34 }, (_, i) => { const a = Math.random() * Math.PI * 2, d = 70 + Math.random() * 130; return `<i style="--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d * 0.7 - 40)}px;--r:${Math.round(Math.random() * 360)}deg;--c:${['#ff621a', '#ffd25a', '#5ff0ff', '#ff7ab0', '#5af0a0', '#a98bff'][i % 6]};--d:${(0.8 + Math.random() * 0.6).toFixed(2)}s"></i>`; }).join('');
    $('#sp-dialog').appendChild(box); setTimeout(() => box.remove(), 1600);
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
  // what a month's claims would cost in the shop: the dearest items each tier may claim, at the default prices
  const claimWorth = (keep) => { const P = CAT.prices || FALLBACK.prices, each = keep.slots.includes('rx') ? P.plate : P.badge; return keep.n ? `, worth ${keep.slots.includes('rx') ? 'up to ' : ''}<b>${usd(each * keep.n)}</b>` : ''; };
  function perks(k) {
    const nb = items((i) => i.slot === 'b' && i.need === 'shop' && !i.soon).length, np = items((i) => i.slot === 'rx' && i.need === 'shop' && !i.soon).length;
    if (k === 'legend') return ['Everything in Ember', 'The gold Phoenix nameplate, badge and Crown frame', 'Gilded name style, and titles like Mythic and The Final Boss', 'New drops before anyone else'];
    const all = items((i) => (i.slot === 'b' || i.slot === 'rx') && i.need === 'shop' && !i.soon).reduce((s, i) => s + i.price, 0);
    return [`Wear all ${nb} shop badges, ${np} nameplates and any country's flag${all ? ` (${usd(all)} bought one by one)` : ''}`, 'The Ember badge and name styles', 'Head frames, titles and your own accent colour', 'Every Lit Mines perk', 'Faithful font for your name and the whole site'];
  }
  function renderTiers() {
    const a = account();
    // the bigger one first, so the smaller one is read next to it
    $('#sp-tiers').innerHTML = Object.entries(CAT.tiers).sort((x, y) => y[1].rank - x[1].rank).map(([k, v]) => {
      const keep = keepOf(v.rank), mine = a?.tier === k;
      return `<article class="sp-tier sp-tier-${k}${mine ? ' is-mine' : ''}">
        ${mine ? '<span class="sp-ribbon sp-ribbon-mine">Your membership</span>' : k === 'supporter' && !a?.tier ? '<span class="sp-ribbon sp-ribbon-mine">Good place to start</span>' : ''}
        <div class="sp-tier-head">${img(tierBadge(k), 32)}<div><h3>${esc(v.name)}</h3><p class="sp-price"><b>${esc(String(v.price).split(' / ')[0])}</b> / month</p></div></div>
        <div class="sp-tier-demo" data-try="tier:${k}" title="Try the ${esc(v.name)} look on">${row({ rx: v.rx, np: v.np, b: [tierBadge(k)] })}</div>
        <div class="sp-tier-free">${img('b-gifter', 16)}<span>Claim <b>${keep.n > 1 ? keep.n + ' items' : '1 item'}</b> a month to keep forever: ${keep.slots.includes('rx') ? 'any badge or nameplate' : 'any badge'}${claimWorth(keep)}</span></div>
        <ul>${perks(k).map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
        <button class="sp-btn sp-btn-primary sp-cta" type="button" data-join="${k}">${mine ? `Add a month of ${esc(v.name)}` : `Join ${esc(v.name)}`}</button>
      </article>`;
    }).join('') + onceCards();
  }
  /** The Lit Mines pass: one payment for the game's perks. Members have them already, for as long as they are members. */
  function renderPass() {
    const sec = $('#mines'), it = byId(PASS); sec.hidden = !it || !!it.gone; if (sec.hidden) return;
    const a = account(), own = owns(PASS), member = !own && a?.tier;
    $('#sp-mines').innerHTML = `<div class="sp-mines-art"><img class="sp-px" src="img/limbo-favicon.png" alt="" width="96" height="96"></div>
      <div class="sp-mines-text"><h3>${esc(it.name)}${own ? '<span class="sp-tag sp-tag-own">Yours</span>' : ''}</h3>
        <ul>${['Your crew works 12 hours while you are away, not 4, and brings 25% more', 'Autocrafting, automatic lift and lamps that relight', 'Open every crate at once', 'Six saved puzzles instead of three', 'Extra looks for your cabin, pickaxe and sky'].map((x) => `<li>${x}</li>`).join('')}</ul>
        <p class="sp-muted">It never makes you luckier. <a href="/mines1337">Play Lit Mines</a></p></div>
      <div class="sp-mines-buy">${own ? '<p class="sp-price"><b>Yours</b></p><p class="sp-muted">For good. Have fun in the mines.</p>' : `<p class="sp-price"><b>${usd(it.price)}</b> once</p><p class="sp-muted">${member ? `You have these perks while ${esc(CAT.tiers[a.tier]?.name || 'your membership')} runs. The pass keeps them after that.` : 'Yours forever, no subscription. Also part of Ember and Phoenix while you are a member.'}</p>`}
        <div class="sp-acts">${own ? '' : `<button class="sp-btn sp-btn-primary" type="button" data-buy="${PASS}">${member ? 'Keep them for good' : 'Get the pass'}</button>`}${giftBtn(it)}</div></div>`;
  }
  // The one-month passes share the third column, stacked, so the row is always three cards: Ember, Phoenix, passes
  function onceCards() {
    const once = items((i) => i.slot === 'time').sort((x, y) => y.price - x.price);
    if (!once.length) return '';
    return `<div class="sp-tier-stack">${once.map((it) => { const k = it.tier || 'supporter', name = CAT.tiers[k]?.name || 'Ember'; return `
      <article class="sp-tier sp-tier-once sp-once-${esc(k)}"><div class="sp-tier-head">${img(tierBadge(k), 32)}<div><h3>${esc(name)} pass</h3><p class="sp-price"><b>${usd(it.price)}</b> once</p></div></div>
        <p class="sp-muted">Everything in ${esc(name)} for one month. It ends by itself.</p>
        <div class="sp-tear" aria-hidden="true"></div>
        <div class="sp-acts"><button class="sp-btn sp-btn-pass" type="button" data-buy="${it.id}">Get one month</button>${giftBtn(it)}</div></article>`; }).join('')}</div>`;
  }

  /* ---------------- dialogs: buy, keep, join, add credit ---------------- */
  const dlg = () => $('#sp-dialog');
  function openDialog(html) { $('#sp-dialog-body').innerHTML = html; if (!dlg().open) { if (dlg().showModal) dlg().showModal(); else dlg().setAttribute('open', ''); } }
  const mine = () => (account()?.name ? { name: account().name, uuid: CUR } : {});      // in dialogs: the account it goes to
  const artOf = (it) => it.slot === 'pass' ? '<div class="sp-dialog-icon"><img class="sp-px" src="img/limbo-favicon.png" alt="" width="64" height="64"></div>' : it.slot === 'rx' ? row({ ...mine(), rx: it.id }) : it.slot === 'set' ? row({ ...mine(), rx: it.bundle.find((p) => /^rx-/.test(p)), b: it.bundle.filter((p) => !/^rx-/.test(p)) }) : `<div class="sp-dialog-icon">${img(it.slot === 'time' ? tierBadge(it.tier || 'supporter') : it.id, 64)}</div>`;
  const linkForm = (note) => `<form class="sp-linkform" data-linkform><label for="sp-lf">Your Minecraft name</label><div class="sp-lf-row"><input id="sp-lf" maxlength="16" autocomplete="off" spellcheck="false" placeholder="Minecraft name" required><button class="sp-btn sp-btn-primary" type="submit">Link</button></div>
    <p class="sp-muted">${note || 'First, on Hypixel: <code>/profile</code> &gt; Social Media &gt; Discord, and enter your Discord username. That proves the account is yours.'}</p><p class="sp-msg" role="status"></p></form>`;
  /** Buy for me, or as a gift: the same dialog with a switch at the top. */
  async function startBuy(id, gift = false) {
    const it = byId(id); if (!it) return;
    if (it.starter || it.soon) gift = false;
    const a = account(), price = gift ? it.price : priceOf(it), claiming = !gift && freeFor(it), mineAlready = !gift && !it.grant && owns(it.id);
    if (mineAlready) { store.set(PENDING, null); return toast(`<b>${esc(it.name)}</b> ${it.look ? 'are' : 'is'} already yours.`); }
    const sw = it.starter || it.soon || claiming || owns(it.id) ? '' : `<div class="sp-switch" role="group" aria-label="Who is it for?"><button type="button" data-for="${it.id}" aria-pressed="${!gift}">For me</button><button type="button" data-for="${it.id}" data-as-gift aria-pressed="${gift}">${GIFT}As a gift</button></div>`;
    const head = `${sw}<div class="sp-dialog-art">${artOf(it)}</div>`;
    const title = (x) => `<h2 id="sp-dialog-title">${gift ? 'Gift: ' : ''}${esc(it.name)}${x ? ` · ${was(it)} ${price ? usd(price) : 'free'}` : ''}</h2>`;
    const how = gift ? `<p>You get a code to send to a friend. They type it in on this page and it's theirs. You don't need their name, and the code doesn't expire.</p>` : '';
    // the matching bundle, offered next to a single item (never picked for you)
    const s = !gift && !it.bundle && !it.grant ? setOf(it.id) : null;
    const offer = s && !s.soon && !claiming && !included(s) && priceOf(s) > price ? `<button class="sp-offer" type="button" data-buy="${s.id}"><span class="sp-offer-art">${s.bundle.filter((p) => p !== it.id).map((p) => (/^rx-/.test(p) ? `<span class="sp-flag-strip" style="background-image:url('${esc(byId(p).art)}')"></span>` : img(p, 32))).join('')}</span><span><b>Add ${names(s.bundle.filter((p) => p !== it.id))}</b><span>The whole set: ${was(s)} ${usd(priceOf(s))}</span></span></button>` : '';
    if (!USER) return openDialog(`${head}${title(1)}${how}<p>Sign in with Discord ${gift ? 'to get your code' : 'so it goes to your Minecraft account'}. You'll come straight back here to finish.</p>${discordBtn('Sign in with Discord', 'sp-btn-lg sp-wide', (gift ? 'gift:' : '') + id)}`);
    if (!ACCOUNTS.length) { store.set(PENDING, (gift ? 'gift:' : '') + id); return openDialog(`${head}<h2 id="sp-dialog-title">One last step: link your account</h2>${linkForm()}`); }
    if (claiming) return openDialog(`${head}<h2 id="sp-dialog-title">Claim ${esc(it.name)}</h2><p>Use ${a.free.n > 1 ? `one of this month's ${a.free.n} claims` : "this month's claim"} on it? It stays yours forever, even without a membership.</p><div class="sp-actions"><button class="sp-btn sp-btn-gold sp-btn-lg" type="button" data-free-confirm="${it.id}">Claim</button><span class="sp-msg" role="status"></span></div>`);
    const keepNote = gift ? '' : (included(it) ? (it.id === PASS ? ' You have these perks while your membership runs; the pass keeps them after that.' : ' You can already wear it with your membership; buying it means it stays yours after that.') : '')
      + (a.free?.left && a.free.slots.includes(it.slot) && overCap(it) ? ` Monthly claims cover items up to ${usd(a.free.cap)}, so this one is bought.` : '');
    if ((a.credit || 0) >= price) return openDialog(`${head}${title()}${how}<p>Pay <b>${usd(price)}</b> from your credit (${usd(a.credit)}).${gift ? '' : ` ${it.id === PASS ? 'The perks are for' : 'It shows on'} <b>${esc(a.name || 'your account')}</b>${it.id === PASS ? '.' : ' right away.'}${keepNote}`}</p>${offer}
      <div class="sp-actions"><button class="sp-btn sp-btn-primary sp-btn-lg" type="button" data-confirm="${it.id}"${gift ? ' data-as-gift' : ''}>${gift ? 'Buy the gift' : 'Buy'} for ${usd(price)}</button><span class="sp-msg" role="status"></span></div>`);
    openDialog(`${head}${title(1)}<p class="sp-muted">Getting your code…</p>`);
    try {
      const d = await api('/api/auth?action=claim', { method: 'POST', body: JSON.stringify({ uuid: a.uuid, item: it.id, ...(gift ? { gift: true } : {}) }) });
      const short = Math.max(0, price - (a.credit || 0));
      $('#sp-dialog-body').innerHTML = `${head}${title(1)}${how}${keepNote ? `<p>${keepNote.trim()}</p>` : ''}${offer}
        <ol class="sp-steps">
          <li>Copy your payment code: <button class="sp-code-btn" type="button" data-copy="${esc(d.code)}">${esc(d.code)}</button></li>
          <li>On Ko-fi, donate <b>${usd(short)}</b> or more and paste the code in the message.${a.credit ? ` (Your ${usd(a.credit)} credit covers the rest.)` : ''}</li>
          <li>${gift ? 'Your gift code shows up here and in My looks' : `<b>${esc(it.name)}</b> ${it.id === PASS ? 'starts' : 'appears'} on <b>${esc(a.name || 'your account')}</b>`} within a minute. Anything extra stays as credit.</li>
        </ol>
        <a class="sp-btn sp-btn-primary sp-btn-lg sp-wide" href="${KOFI_URL}" target="_blank" rel="noopener" data-copy-on="${esc(d.code)}" data-await="${it.id}"${gift ? ' data-as-gift' : ''}>Copy code & open Ko-fi</a>
        <p class="sp-muted sp-center" id="sp-await">The code works for ${d.expiresInDays} days.</p>`;
    } catch (err) { $('#sp-dialog-body').innerHTML = `${head}<p>${esc(err.message)}</p>`; }
  }
  /** After "open Ko-fi": look for the item now and then (about two minutes, only while this dialog is open and seen). */
  let awaiting = 0;
  function awaitPurchase(id, gift) {
    const it = byId(id), a = account(); if (!it || !a) return;
    const run = ++awaiting, uuid = a.uuid, had = new Set((a.gifts || []).map((g) => g.code)), until = a.until || 0; let tries = 0;
    const el = $('#sp-await'); if (el) el.textContent = 'Waiting for your Ko-fi donation. This updates by itself.';
    const look = async () => {
      if (run !== awaiting || !dlg().open || tries >= 16) return;
      if (document.visibilityState === 'visible') {
        tries++;
        try {
          const now = ((await api('/api/cosmetics?mine=1')).accounts || []).find((x) => x.uuid === uuid);
          if (run !== awaiting || !dlg().open) return;
          const g = gift && now?.gifts?.find((x) => !had.has(x.code) && x.id === id);
          if (g) { await loadAccounts(); renderAll(); return giftDone(id, g.code); }
          if (!gift && now && (it.grant || it.slot === 'time' ? (now.until || 0) > until : (it.bundle || [id]).every((p) => now.owned.includes(p)))) return done(id, "It's yours!", now.look);
        } catch (e) { /* try again next time */ }
      }
      setTimeout(look, 8000);
    };
    setTimeout(look, 8000);
  }
  async function done(id, title, look, free) {
    store.set(PENDING, null); awaiting++;
    window.LitSFX?.play?.('levelup');
    // The catalogue (and its stats) is CDN-cached for minutes, so mirror the server's purchase log entry here.
    const who = account()?.name, it = byId(id);
    if (CAT.stats && who) CAT.stats.recent = [{ t: Date.now(), id, name: who, ...(free ? { free: 1 } : {}) }, ...(CAT.stats.recent || [])].slice(0, 8);
    await changed(CUR, look); TRY = null; DRAFT = null; renderAll();
    const s = it && !it.bundle ? setOf(id) : null, rest = s && !s.soon && !owns(s.id) && !included(s) ? s : null, l = account()?.look || look || {};
    openDialog(`<div class="sp-dialog-art">${it?.slot === 'time' || id === PASS ? artOf(it) : row({ rx: l.rx, np: l.np, font: l.font, fr: l.fr, ac: l.ac, b: l.b || [], value: '32,520', ...mine() })}</div><h2 id="sp-dialog-title">${title}</h2><p>${id === PASS ? 'The perks switch on in Lit Mines within 10 minutes. If the game is open, reload it then.' : it?.slot === 'time' ? 'Your membership has started.' : `${esc(it?.name || '')} ${it?.look ? 'are' : 'is'} on your name right now, everywhere on LitStats, and yours to keep.`}</p>
      ${rest ? `<button class="sp-offer" type="button" data-buy="${rest.id}"><span class="sp-offer-art">${rest.bundle.filter((p) => !owns(p)).map((p) => (/^rx-/.test(p) ? `<span class="sp-flag-strip" style="background-image:url('${esc(byId(p).art)}')"></span>` : img(p, 32))).join('')}</span><span><b>Finish the set for ${usd(priceOf(rest))}</b><span>${names(rest.bundle.filter((p) => !owns(p)))}: you only pay the difference</span></span></button>` : ''}
      <div class="sp-actions"><button class="sp-btn sp-btn-primary sp-btn-lg" type="button" data-close>Done</button>${id === PASS ? '<a class="sp-btn sp-btn-lg" href="/mines1337">Play Lit Mines</a>' : '<button class="sp-btn sp-btn-lg" type="button" data-scroll="mine">Change my look</button>'}</div>`);
    confetti();
  }

  /* ---------------- gifts ---------------- */
  const giftLink = (code) => `${location.origin}/supporter?gift=${encodeURIComponent(code)}`;
  function giftDone(id, code) {
    store.set(PENDING, null); awaiting++;
    window.LitSFX?.play?.('levelup');
    openDialog(`<div class="sp-dialog-art">${artOf(byId(id))}</div><h2 id="sp-dialog-title">Your gift is ready</h2><p>Send this to your friend. It works once, for whoever uses it first, so only share it with them.</p>
      <p class="sp-center"><button class="sp-code-btn sp-code-lg" type="button" data-copy="${esc(code)}">${esc(code)}</button></p>
      <button class="sp-btn sp-btn-primary sp-btn-lg sp-wide" type="button" data-copy="${esc(giftLink(code))}">Copy a link to send</button>
      <p class="sp-muted sp-center">You can find it again under My looks.</p>`);
    confetti();
  }
  /** Use a gift code: show what's inside first, then ask. */
  async function useGift(code) {
    code = String(code || '').trim().slice(0, 40); if (!code) return;
    const top = '<h2 id="sp-dialog-title">You have a gift</h2>';
    if (!USER) { store.set(GIFTCODE, code); return openDialog(`<div class="sp-dialog-icon">${img('b-gifter', 64)}</div>${top}<p>Sign in with Discord to open it. You'll come straight back here.</p>${discordBtn('Sign in with Discord', 'sp-btn-lg sp-wide')}`); }
    if (!ACCOUNTS.length) { store.set(GIFTCODE, code); return openDialog(`<div class="sp-dialog-icon">${img('b-gifter', 64)}</div>${top}<p>Link your Minecraft account so it knows where to go.</p>${linkForm()}`); }
    store.set(GIFTCODE, null);
    const a = account();
    openDialog(`<div class="sp-dialog-icon">${img('b-gifter', 64)}</div>${top}<p class="sp-muted">Opening it…</p>`);
    try {
      const g = await api('/api/cosmetics', { method: 'POST', body: JSON.stringify({ uuid: a.uuid, peek: code }) }), it = byId(g.id);
      if (!it) throw new Error('This gift can\'t be shown right now. Your code still works, so please try again in a few minutes.');
      const note = g.full ? 'You already have this one. The code still works, so you can pass it on.' : g.owned.length ? `You already have ${names(g.owned)}, so you'd only get the rest.` : '';
      openDialog(`<div class="sp-dialog-art">${artOf(it)}</div><h2 id="sp-dialog-title">${esc(it.name)}</h2><p>${g.from ? `A gift from <b>${esc(g.from)}</b>.` : 'A gift for you.'} ${note || `It goes to <b>${esc(a.name || 'your account')}</b> and stays yours${it.slot === 'time' ? ' for a month' : ''}.`}</p>
        ${g.full ? '' : `<div class="sp-actions"><button class="sp-btn sp-btn-primary sp-btn-lg" type="button" data-redeem="${esc(code)}">Accept the gift</button><span class="sp-msg" role="status"></span></div>`}`);
    } catch (err) { openDialog(`<div class="sp-dialog-icon">${img('b-gifter', 64)}</div><h2 id="sp-dialog-title">Gift code</h2><p>${esc(err.message)}</p>${giftForm()}`); }
  }
  const giftForm = () => `<form class="sp-linkform" data-giftform><label for="sp-gc">Got a gift code?</label><div class="sp-lf-row"><input id="sp-gc" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="GIFT-XXXX-XXXX-XXXX" required><button class="sp-btn" type="submit">Open</button></div></form>`;
  async function redeem(code, btn) {
    const msg = btn.parentElement.querySelector('.sp-msg'), a = account(); btn.disabled = true; msg.textContent = 'Opening…';
    try {
      const d = await api('/api/cosmetics', { method: 'POST', body: JSON.stringify({ uuid: a.uuid, redeem: code }) }), it = byId(d.id);
      window.LitSFX?.play?.('levelup'); await changed(a.uuid, d.look); TRY = null; renderAll();
      openDialog(`<div class="sp-dialog-art">${artOf(it)}</div><h2 id="sp-dialog-title">It's yours!</h2><p>${esc(it.name)} is on your account${it.slot === 'time' ? ', and your membership has started' : ' for good'}.</p><div class="sp-actions">${it.id === PASS ? '<a class="sp-btn sp-btn-primary sp-btn-lg" href="/mines1337">Play Lit Mines</a>' : it.slot === 'time' || wearing(it) ? `<button class="sp-btn sp-btn-primary sp-btn-lg" type="button" data-scroll="mine">Go to My looks</button>` : `<button class="sp-btn sp-btn-primary sp-btn-lg" type="button" data-wear="${it.id}">Wear it now</button><button class="sp-btn sp-btn-lg" type="button" data-close>Later</button>`}</div>`);
      confetti();
    } catch (err) { btn.disabled = false; msg.textContent = err.message; }
  }
  function giftList() {
    const g = ACCOUNTS.flatMap((a) => a.gifts || []); if (!g.length) return '';
    return `<div class="sp-field"><span>Gifts you bought</span><ul class="sp-gifts">${g.map((x) => `<li>${/^set-|^rx-/.test(x.id) ? img('b-gifter', 16) : img(x.id, 16) || img('b-gifter', 16)}<b>${esc(byId(x.id)?.name || 'Gift')}</b>${x.to ? `<span>Opened by ${esc(x.to)}</span>` : `<button class="sp-code-btn" type="button" data-copy="${esc(x.code)}">${esc(x.code)}</button><button class="sp-link-btn" type="button" data-copy="${esc(giftLink(x.code))}">Copy link</button>`}</li>`).join('')}</ul></div>`;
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
  let PART = 'b';                                          // which part of the look is open in the editor
  function editor(a) {
    const eq = a.equipped || {}, look = a.look || {}, incl = new Set(a.included || []);
    const chosen = (eq.b !== undefined ? eq.b.split(',') : look.b || []).filter((b) => b && a.badges.includes(b));   // '' = all off
    const pick = (slot) => a.items.filter((i) => i.slot === slot && i.unlocked);
    const cur = (slot) => (eq[slot] === 'none' ? 'none' : eq[slot] || look[slot] || (slot === 'font' ? '' : 'none'));
    const sel = (slot, label) => { const list = pick(slot); if (!list.length) return '';
      return `<label class="sp-field"><span>${label}</span><select data-slot="${slot}"><option value="${slot === 'font' ? '' : 'none'}">None</option>${list.map((i) => `<option value="${i.id}" ${i.id === cur(slot) ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</select></label>`; };
    const title = a.titles.length ? `<label class="sp-field"><span>Title</span><select data-slot="ti"><option value="">None</option>${a.titles.map((x) => `<option ${eq.ti === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>` : '';
    const accent = a.accents.length ? `<div class="sp-field"><span>Accent</span><div class="sp-accents">${a.accents.map((c) => `<button type="button" class="sp-acc${eq.ac === c ? ' on' : ''}" data-ac="${c}" style="--c:${c}" aria-label="Accent ${c}"></button>`).join('')}</div></div>` : '';
    const status = a.tier ? `${img(tierBadge(a.tier))}<b>${esc(CAT.tiers[a.tier]?.name || a.tier)}</b> until ${new Date(a.until).toLocaleDateString()}` : 'No membership';
    const extras = `${sel('fr', 'Head frame')}${sel('font', 'Font')}${title}${accent}`;
    const parts = [['b', 'Badges'], ...(pick('rx').length ? [['rx', 'Nameplate']] : []), ...(pick('np').length ? [['np', 'Name style']] : []), ...(extras ? [['x', 'Extras']] : [])], open = parts.some(([k]) => k === PART) ? PART : 'b';
    const part = (k, note, html) => `<div class="sp-part" data-part="${k}"${k === open ? '' : ' hidden'}>${note ? `<p class="sp-muted">${note}</p>` : ''}${html}</div>`;
    return `<div class="sp-acct" data-uuid="${a.uuid}">
      <aside class="sp-acct-side">
        <div class="sp-acct-head"><img src="${head(a.uuid, 40)}" alt="" width="40" height="40"><div><b class="sp-acct-name">${esc(a.name || a.uuid)}</b><span class="sp-acct-meta">${status}</span></div></div>
        <div class="sp-look" data-look aria-live="polite" aria-label="Preview of your look">${lookPreview(a, a.look)}</div>
        <div class="sp-actions"><button class="sp-btn sp-btn-primary sp-btn-lg sp-wide sp-save" type="button">Save look</button><span class="sp-msg" role="status"></span></div>
      </aside>
      <div class="sp-acct-main">
      <div class="sp-parts" role="group" aria-label="What to change">${parts.map(([k, l]) => `<button type="button" data-partpick="${k}" aria-pressed="${k === open}">${l}</button>`).join('')}</div>
      ${part('b', a.badges.length ? `Pick up to 3. They show in the order you click them.${incl.size ? ' Dashed ones come with your membership.' : ''}` : '', a.badges.length ? `<div class="sp-badge-pick" data-order="${chosen.join(',')}">${a.badges.map((id) => {
        const n = chosen.indexOf(id);
        return `<button type="button" class="sp-bp${n >= 0 ? ' on' : ''}${incl.has(id) ? ' incl' : ''}" data-b="${id}" title="${esc(DEFS[id]?.[0] || id)}${incl.has(id) ? ' · included with your membership' : ''}">${img(id, 32)}${n >= 0 ? `<i>${n + 1}</i>` : ''}</button>`;
      }).join('')}</div>` : `<p class="sp-muted">No badges yet. <button class="sp-link-btn" type="button" data-scroll="badges">Browse badges</button></p>`)}
      ${pick('np').length ? part('np', '', `<div class="sp-chips" data-slot="np"><button type="button" class="sp-chip${cur('np') === 'none' ? ' on' : ''}" data-v="none">Plain</button>${pick('np').map((i) =>
        `<button type="button" class="sp-chip${cur('np') === i.id ? ' on' : ''}" data-v="${i.id}"><span class="ls-np ls-${i.id}">${esc(a.name || 'Name')}</span></button>`).join('')}</div>`) : ''}
      ${pick('rx').length ? part('rx', '', `<div class="sp-plates" data-slot="rx"><button type="button" class="sp-plate-pick${cur('rx') === 'none' ? ' on' : ''}" data-v="none"><span class="sp-row"><span class="sp-pname">No nameplate</span></span><span class="sp-plate-cap">None</span></button>${pick('rx').map((i) =>
        `<button type="button" class="sp-plate-pick${cur('rx') === i.id ? ' on' : ''}" data-v="${i.id}">${row({ rx: i.id, name: a.name || 'Name', uuid: a.uuid })}<span class="sp-plate-cap">${esc(i.name)}${incl.has(i.id) ? ' · membership' : ''}</span></button>`).join('')}</div>`) : ''}
      ${extras ? part('x', '', `<div class="sp-editor">${extras}</div>`) : ''}
      </div></div>`;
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
    if (!AUTHED || !READY) { box.innerHTML = `<div class="sp-panel sp-loading" aria-hidden="true">${bone('40%', '24px')}${bone('100%', '72px')}${bone('70%', '18px')}</div>`; return; }
    if (!USER) { box.innerHTML = `<div class="sp-panel sp-signin"><div><b>Sign in to choose your look</b><p class="sp-muted">Discord sign-in takes two clicks. Then link your Minecraft account once.</p></div>${discordBtn('Sign in with Discord', 'sp-btn-lg')}</div><div class="sp-panel">${giftForm()}</div>`; return; }
    const link = ACCOUNTS.length ? `<details class="sp-more-acc"><summary>Link another Minecraft account</summary>${linkForm('On Hypixel, <code>/profile</code> &gt; Social Media &gt; Discord must be your Discord username.')}</details>` : '';
    box.innerHTML = `${ACCOUNTS.map((a) => `<div class="sp-panel">${editor(a)}</div>`).join('') || `<div class="sp-panel"><h3>Link your Minecraft account</h3>${linkForm()}</div>`}
      <div class="sp-mine-row">
        <div class="sp-panel"><h3>Gifts</h3>${giftForm()}${giftList()}</div>
        <div class="sp-panel"><h3>Account</h3><div class="sp-user">${USER.avatar ? `<img src="${esc(USER.avatar)}" alt="" width="36" height="36">` : ''}<div><b>${esc(USER.name)}</b><span class="sp-muted">Signed in with Discord</span></div><button class="sp-btn sp-btn-sm" type="button" data-logout>Sign out</button></div>${link}</div>
      </div>`;
  }
  function renderThanks() {
    const n = CAT.stats?.supporters || 0, el = $('#sp-thanks'); if (!el) return;
    el.hidden = n < 100;                                   // a small number reads worse than none
    if (n >= 100) el.innerHTML = `${img('b-patron')} <span><b>${n.toLocaleString()}</b> ${n === 1 ? 'person has' : 'people have'} chipped in so far. Thank you.</span>`;
  }

  /** Grey shapes in the places the real cards will take, so nothing jumps or bunches up while the shop loads. */
  const bone = (w, h, extra = '') => `<span class="sp-bone" style="width:${w};height:${h};${extra}"></span>`;
  const bones = (n, cls, inner) => Array.from({ length: n }, () => `<div class="${cls} sp-loading" aria-hidden="true">${inner}</div>`).join('');
  const WAY_BONES = bones(3, 'sp-way', `${bone('100%', '54px')}${bone('55%', '24px')}${bone('90%', '14px')}${bone('75%', '14px')}${bone('82%', '14px')}${bone('100%', '44px')}`);
  function renderLoading() {
    const f = FIRST(), card = (art, foot) => `${bone('100%', 'auto', `aspect-ratio:${art};border-radius:0`)}<div class="sp-bone-foot">${bone('60%', '18px')}${bone('85%', '13px')}${bone('100%', '40px')}</div>`;
    renderBar();
    $('#sp-preview').innerHTML = `<div class="sp-board">${bone('100%', '66px')}${bone('100%', '42px')}${bone('100%', '42px')}</div>`;
    $('#sp-hero-cta').innerHTML = `${bone('45%', '36px')}${bone('128px', '46px', 'margin-left:auto')}`;
    $('#sp-hero-strip').innerHTML = Array.from({ length: 8 }, () => `<span class="sp-look-btn sp-loading" aria-hidden="true">${bone('100%', 'auto', 'aspect-ratio:128/56')}${bone('60%', '12px')}</span>`).join('');
    $('#sp-ways').innerHTML = WAY_BONES;
    $('#sp-sets').innerHTML = bones(f.sets, 'sp-card', card('512 / 224')); $('#sp-plates').innerHTML = bones(f.plates, 'sp-card', card('512 / 224')); $('#sp-badges').innerHTML = bones(f.badges, 'sp-card', card('1'));
    $('#sp-tiers').innerHTML = bones(3, 'sp-tier', `${bone('60%', '36px')}${bone('100%', '44px')}${bone('90%', '14px')}${bone('80%', '14px')}${bone('85%', '14px')}${bone('100%', '44px')}`);
    renderAccount();
  }
  function renderAll() { if (!READY) return renderLoading(); setPicks(); renderBar(); renderKinds(); renderPreview(); renderTicker(); renderFree(); renderShop(); renderTiers(); renderPass(); renderAccount(); renderThanks(); }
  async function loadAccounts() {
    const user = window.LitAuth ? await window.LitAuth.getUser(true) : null;
    let list = []; if (user) { try { list = (await api('/api/cosmetics?mine=1')).accounts || []; } catch (e) {} }
    USER = user; ACCOUNTS = list; AUTHED = true;                 // both at once, so no half-loaded account is ever drawn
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
    if (t.closest('[data-close]')) return dlg().close();
    const gr = t.closest('[data-group]'); if (gr) { GROUP = gr.dataset.group; renderBadges(items((i) => i.slot === 'b' && i.need === 'shop')); $(`#sp-badge-tabs [data-group="${GROUP}"]`)?.focus(); return; }
    const mo = t.closest('[data-more]'); if (mo) { const k = mo.dataset.more; OPEN[k] = !OPEN[k]; renderShop(); if (!OPEN[k]) document.getElementById(k === 'plates' ? 'nameplates' : k).scrollIntoView({ block: 'start' }); $(`[data-more="${k}"]`)?.focus({ preventScroll: true }); return; }
    const fo = t.closest('[data-for]'); if (fo) return startBuy(fo.dataset.for, fo.hasAttribute('data-as-gift'));
    const gi = t.closest('[data-gift]'); if (gi) return startBuy(gi.dataset.gift, true);
    const rd = t.closest('[data-redeem]'); if (rd) return redeem(rd.dataset.redeem, rd);
    const sc = t.closest('[data-scroll]'); if (sc) { e.preventDefault(); if (dlg().open) dlg().close(); return scrollTo(sc.dataset.scroll); }
    const cp = t.closest('[data-copy]'); if (cp) return copy(cp.dataset.copy, cp);
    const co = t.closest('[data-copy-on]'); if (co) { copy(co.dataset.copyOn); if (co.dataset.await) awaitPurchase(co.dataset.await, co.hasAttribute('data-as-gift')); return; }        // the link still opens Ko-fi
    if (t.closest('[data-untry]')) return setTry([], null);
    const dp = t.closest('[data-drop]'); if (dp) { const id = dp.dataset.drop; setTry(TRY.add.filter((p) => p !== id), /^tier:/.test(id) ? null : TRY.tier); ($('.sp-tb-chip') || $('#sp-bar button'))?.focus({ preventScroll: true }); return; }
    const wr = t.closest('[data-wear]'); if (wr && dlg().open) { await wear(wr.dataset.wear, wr); return dlg().close(); }
    if (wr) return wear(wr.dataset.wear, wr);
    const buy = t.closest('[data-buy]'); if (buy) return startBuy(buy.dataset.buy);
    const fr = t.closest('[data-free]'); if (fr) return startBuy(fr.dataset.free);
    const join = t.closest('[data-join]'); if (join) return joinTier(join.dataset.join);
    if (t.closest('[data-topup]')) return topUp();
    const conf = t.closest('[data-confirm], [data-free-confirm]');
    if (conf) {
      const gift = conf.hasAttribute('data-as-gift'), free = conf.hasAttribute('data-free-confirm'), id = free ? conf.dataset.freeConfirm : conf.dataset.confirm, msg = conf.parentElement.querySelector('.sp-msg');
      conf.disabled = true; msg.textContent = free ? 'Claiming…' : 'Buying…';
      try { const d = await api('/api/cosmetics', { method: 'POST', body: JSON.stringify({ uuid: account().uuid, [gift ? 'gift' : free ? 'free' : 'buy']: id }) }); if (gift) { await loadAccounts(); renderAll(); giftDone(id, d.code); } else await done(id, free ? 'Claimed!' : "It's yours!", d.look, free); }
      catch (err) { conf.disabled = false; msg.textContent = err.message; }
      return;
    }
    const pp = t.closest('[data-partpick]'); if (pp) { PART = pp.dataset.partpick; const box = pp.closest('.sp-acct'); box.querySelectorAll('[data-partpick]').forEach((x) => x.setAttribute('aria-pressed', String(x === pp))); box.querySelectorAll('.sp-part').forEach((x) => { x.hidden = x.dataset.part !== PART; }); return; }
    const tr = t.closest('[data-try]'); if (tr && (tr.matches('button') || !t.closest('button, a'))) return tryOn(tr.dataset.try);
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
  $('#sp-dialog').addEventListener('close', () => { awaiting++; });
  document.addEventListener('submit', async (e) => {
    const gf = e.target.closest('[data-giftform]'); if (gf) { e.preventDefault(); return useGift(gf.querySelector('input').value); }
    const f = e.target.closest('[data-linkform]'); if (!f) return; e.preventDefault();
    const m = f.querySelector('.sp-msg'), name = f.querySelector('input').value.trim(); m.textContent = 'Checking Hypixel…';
    try {
      await api('/api/auth?action=link', { method: 'POST', body: JSON.stringify({ name }) });
      m.textContent = 'Linked!'; await loadAccounts(); renderAll();
      const pending = store.get(PENDING), code = store.get(GIFTCODE);
      if (code) useGift(code); else if (pending) resume(pending); else if (dlg().open) dlg().close();
    } catch (err) { m.textContent = err.message; }
  });
  const resume = (p) => startBuy(p.replace(/^gift:/, ''), p.startsWith('gift:'));
  let tmr = 0, TYPED = false;
  $('#sp-name').addEventListener('input', (e) => { TYPED = true; if (!READY) { NAME = e.target.value.trim().replace(/[^A-Za-z0-9_]/g, '').slice(0, 16); return; } clearTimeout(tmr); tmr = setTimeout(() => { NAME = e.target.value.trim().replace(/[^A-Za-z0-9_]/g, '').slice(0, 16); renderPreview(); renderBar(); renderShop(); renderTiers(); }, 150); });

  /* ---------------- start ---------------- */
  // The previews wear the pinned player's name (else the last one searched), until somebody types another one.
  const pinned = () => { try { return (localStorage.getItem('litstats_pinnedPlayer') || (JSON.parse(localStorage.getItem('litstats_recent') || '[]')[0] || {}).name || '').replace(/^"|"$/g, '').slice(0, 16); } catch (e) { return ''; } };
  const usePin = () => { const n = pinned(); if (n && n !== NAME) { NAME = n; $('#sp-name').value = n; return true; } return false; };
  usePin();
  const repin = () => { if (!TYPED && usePin() && READY) { renderPreview(); renderBar(); renderKinds(); renderShop(); renderTiers(); } };
  window.addEventListener('storage', (e) => { if (e.key === 'litstats_pinnedPlayer') repin(); }); window.addEventListener('litpin:change', repin);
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
  const catReady = fetch(API + '/api/cosmetics?catalog=1').then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (!d || !d.tiers) return;
    READY = true; CAT = d; FLAGS = flagItems(d); DEFS = { ...DEFS, ...defsFrom(d) }; window.LitCosmetics?.setDefs?.(DEFS); renderAll();
  }).catch(() => {}).then(() => { if (!READY) { READY = true; renderAll(); } });
  // a slow sign-in answer must not hold the page back: show it signed out, and fill the account in when it comes
  setTimeout(() => { if (!AUTHED) { AUTHED = true; renderAll(); } }, 2500);
  (function waitAuth(n = 0) {
    if (!window.LitAuth) { if (n < 40) setTimeout(() => waitAuth(n + 1), 150); else { AUTHED = true; renderAll(); } return; }
    // signed out somewhere else on the page (the header's settings menu): drop the account view
    window.LitAuth.onChange((u) => { if (!u && USER) { USER = null; ACCOUNTS = []; CUR = null; TRY = null; DRAFT = null; renderAll(); } });
    loadAccounts().then(() => {
      renderAll();
      // a link to one item (/supporter?get=pass, from Lit Mines): straight to it
      const get = new URLSearchParams(location.search).get('get');
      if (get === 'pass') { history.replaceState(null, '', location.pathname); catReady.then(() => { $('#mines')?.scrollIntoView({ block: 'center' }); startBuy(PASS); }); return; }
      // a gift link (/supporter?gift=CODE), or one being opened before the Discord round trip
      const code = new URLSearchParams(location.search).get('gift') || (USER && store.get(GIFTCODE));
      if (code) { history.replaceState(null, '', location.pathname); catReady.then(() => useGift(code)); return; }
      const pending = store.get(PENDING);
      if (pending && USER) { if (ACCOUNTS.length) store.set(PENDING, null); catReady.then(() => resume(pending)); }
    });
  })();
})();
