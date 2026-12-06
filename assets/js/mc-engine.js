/* mc-engine.js: Minecraft inventory slots, the item tooltip and the 3D player model. Shared by Blitz, Blitz Stars,
   Protection Leaderboard, SkyWars, Bed Wars, Murder Mystery and the Mega Walls upgrades.

   MCEngine.makeSlotHtml(item, img, emptyType?, opts?) -> one slot's HTML
     item = { id, name, rarity, lines: [{ text, cls }], stack, durability (0-100), enchanted, customImg }
     emptyType 'helmet' | 'chestplate' | 'leggings' | 'boots' draws the faint armour outline in an empty slot.
     opts = { cls: 'extra classes', attrs: 'extra attributes' }. Without opts the HTML starts with '<div class="slot"'
     (some pages splice attributes in after that).
   Tooltip: hovering a slot that has data-item fires 'tt-format' ({ detail: { item, html, slot } }) so the page can write it.
     If no page fills html, the item's name and lines are shown as they are. It appears on the first frame at the
     cursor and follows it with a transform (no layout per move). MCEngine.hideTooltip() hides it.
   Item images that fail to load try the item API once (data-fb), then go invisible. */
(function () {
  'use strict';
  const API_BASE = 'https://api.minecraftitems.xyz/api/item/';
  const API_KEY = 'mcapi_5cb1f0643162ea2f7b0aa174d27061cdfa1f35c318532b602a9bf86045063ff9';
  const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const durColour = (d) => (d > 50 ? '#55ff55' : d > 20 ? '#ffff55' : '#ff0000');
  // Glint mask = the item's own image. Absolute URL: a relative url() can resolve against a stylesheet's folder.
  const absUrl = (u) => { try { return new URL(u, document.baseURI).href; } catch (e) { return u; } };
  const maskStyle = (img) => { const u = attr(absUrl(img)); return `-webkit-mask-image:url('${u}');mask-image:url('${u}')`; };
  const glintHtml = (img) => `<span class="mc-glint" style="${maskStyle(img)}"></span>`;

  /* ---------------- tooltip ---------------- */
  let tip = null, active = null, x = 0, y = 0, w = 0, h = 0, raf = 0;

  function place() {
    raf = 0;
    if (!active) return;
    const off = 12, pad = 10, vw = window.innerWidth, vh = window.innerHeight;
    let left = x + off, top = y + off;
    if (left + w > vw - pad) left = x - off - w;          // no room on the right: flip to the left of the cursor
    if (top + h > vh - pad) top = vh - pad - h;           // no room below: lift it to fit
    tip.style.transform = `translate3d(${Math.max(pad, left) | 0}px,${Math.max(pad, top) | 0}px,0)`;
  }
  function hide() {
    if (!active) return;
    active = null;
    tip.classList.remove('show');
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  function show(slot, e) {
    let it;
    try { it = JSON.parse(slot.dataset.item); } catch (err) { return hide(); }
    const ev = new CustomEvent('tt-format', { detail: { item: it, html: '', slot } });
    document.dispatchEvent(ev);
    const html = ev.detail.html || MCEngine.tooltipHtml(it);
    if (!html) return hide();
    active = slot;
    tip.innerHTML = html;
    tip.classList.add('show');
    w = tip.offsetWidth; h = tip.offsetHeight;            // the one layout read per slot entered
    x = e.clientX; y = e.clientY;
    place();                                              // now, so it never flashes at the last slot's spot
  }

  const MCEngine = {
    API_BASE,
    API_KEY,
    BLOCK_IDS: new Set(['chest', 'tnt', 'cactus', 'wither_skeleton_skull', 'grass', 'minecart', 'chest_minecart', 'rail', 'powered_rail', 'redstone_torch']),
    viewers: {},

    getApiFallback(it) {
      return `${API_BASE}${it.id}?apiKey=${API_KEY}&size=4&glint=false`;
    },

    makeSlotHtml(it, img, emptyType = null, opts = {}) {
      const cls = opts.cls ? ' ' + opts.cls : '', extra = opts.attrs ? ' ' + opts.attrs : '';
      if (!it || (!it.id && !it.customImg)) {
        if (!emptyType) return `<div class="slot${cls}"${extra}></div>`;
        const t = emptyType.charAt(0).toUpperCase() + emptyType.slice(1);
        return `<div class="slot${cls}"${extra}><div class="item-wrapper"><img class="slot-ghost" src="img/blitz/Empty_Armor_Slot_${t}.png" alt="" draggable="false"></div></div>`;
      }
      const fb = it.id ? ` data-fb="${attr(this.getApiFallback(it))}"` : '';
      const dur = it.durability !== undefined && it.durability !== null
        ? `<div class="durability-bar"><i style="width:${Number(it.durability) || 0}%;background:${durColour(it.durability)}"></i></div>` : '';
      const count = it.stack > 1 ? `<span class="count">${it.stack}</span>` : '';
      return `<div class="slot${cls}" data-item="${attr(JSON.stringify(it))}"${extra}>`
        + `<div class="item-wrapper${it.enchanted ? ' enchanted' : ''}"><img src="${attr(img)}"${fb} alt="" draggable="false" decoding="async">${it.enchanted ? glintHtml(img) : ''}</div>`
        + `${dur}${count}</div>`;
    },

    /** The plain tooltip: name (rarity colour) + lines. Text is HTML, written by the page. */
    tooltipHtml(it) {
      if (!it || !it.name) return '';
      return `<span class="tt-name r-${it.rarity || 'common'}">${it.name}</span>`
        + (it.lines || []).map((l) => `<span class="tt-line ${l.cls || ''}">${l.text}</span>`).join('');
    },

    hideTooltip: hide,

    /** The enchantment glint for a page that builds its own item markup: put it inside the item's wrapper. */
    glintHtml,

    initTooltip() {
      if (tip) return;
      tip = document.getElementById('tooltip');
      if (!tip) {
        tip = document.createElement('div');
        tip.id = 'tooltip';
        tip.className = 'mc-tooltip';
        tip.setAttribute('aria-hidden', 'true');
        document.body.appendChild(tip);
      }
      // mouseover fires on every element the pointer enters (a tap on touch screens too), so it alone decides
      // show / switch / hide; moving inside the same slot (onto its image) changes nothing.
      document.addEventListener('mouseover', (e) => {
        const slot = e.target.closest ? e.target.closest('.slot') : null;
        if (slot === active) return;
        if (slot && slot.dataset.item) show(slot, e); else hide();
      }, { passive: true });
      document.addEventListener('mouseout', (e) => { if (!e.relatedTarget) hide(); }, { passive: true });   // left the window
      document.addEventListener('mousemove', (e) => {
        if (!active) return;
        if (!active.isConnected) return hide();           // the slot was re-rendered under the cursor
        x = e.clientX; y = e.clientY;
        if (!raf) raf = requestAnimationFrame(place);
      }, { passive: true });
    },

    /* ---------------- 3D player ---------------- */
    initPlayerCanvas(canvasId, boxId) {
      const c = document.getElementById(canvasId);
      if (!c || this.viewers[canvasId] || typeof skinview3d === 'undefined') return;
      const isMain = canvasId === 'player-canvas-main';
      let cached = null;
      try { cached = localStorage.getItem('blitz_skin_username') || sessionStorage.getItem('blitz_user'); } catch (e) {}
      try {
        const viewer = new skinview3d.SkinViewer({
          canvas: c, width: isMain ? 100 : 112, height: isMain ? 160 : 144,
          skin: cached ? `https://minotar.net/skin/${encodeURIComponent(cached)}` : 'img/skin.png',
          enableControls: false, devicePixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
        });
        viewer.zoom = isMain ? 0.9 : 0.85;
        viewer.playerObject.position.y = isMain ? 1.6 : -2;
        viewer.autoRotate = false;
        this.viewers[canvasId] = viewer;

        // The head (and a little of the body) follows the cursor, one update per frame at most. Angles are measured
        // from the head itself, not the middle of the box: a cursor level with the face gets a level gaze.
        const box = document.getElementById(boxId);
        if (!box) return;
        let mx = 0, my = 0, frame = 0, aim = null;
        const LOOK_UP = 0.1;
        // Where the head's centre sits on the canvas (as a fraction of its size), and how far the camera looks up at
        // it. Without that tilt a level head seen from below reads as looking over the cursor. Found once, on the
        // first move, by projecting the head through the camera (the scene has rendered by then).
        const headAim = () => {
          const p = viewer.playerObject, head = p.skin.head, cam = viewer.camera;
          const rot = [head.rotation.x, head.rotation.y, p.rotation.x, p.rotation.y];
          head.rotation.set(0, 0, 0); p.rotation.set(0, 0, 0);
          p.updateMatrixWorld(true); cam.updateMatrixWorld();
          const V = head.position.constructor;                                   // three.js Vector3 (skinview3d bundles its own)
          const v = head.localToWorld(new V(0, 4, 0)), eye = cam.getWorldPosition(new V());   // the head box sits 4 px above its neck pivot
          const tilt = Math.atan2(v.y - eye.y, eye.z - v.z);
          v.project(cam);
          head.rotation.x = rot[0]; head.rotation.y = rot[1]; p.rotation.x = rot[2]; p.rotation.y = rot[3];
          return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, tilt };
        };
        const look = () => {
          frame = 0;
          if (!box.offsetWidth) return;                   // hidden view
          try { aim = aim || headAim(); } catch (e) { aim = { x: 0.5, y: 0.2, tilt: 0 }; }
          const r = c.getBoundingClientRect();
          const rx = (mx - (r.left + aim.x * r.width)) / (window.innerWidth / 2), ry = (my - (r.top + aim.y * r.height)) / (window.innerHeight / 2);
          const p = viewer.playerObject;
          p.skin.head.rotation.y = Math.max(-0.5, Math.min(0.5, rx * 0.8));
          // LOOK_UP: the gaze read a touch below the cursor, so it is lifted slightly (negative x = looking up)
          p.skin.head.rotation.x = Math.max(-0.6, Math.min(0.6, aim.tilt + ry * 0.5 - LOOK_UP));
          p.rotation.y = Math.max(-0.5, Math.min(0.5, rx * 0.6));
          p.rotation.x = ry * 0.15;
        };
        document.addEventListener('mousemove', (e) => { mx = e.clientX; my = e.clientY; if (!frame) frame = requestAnimationFrame(look); }, { passive: true });
      } catch (err) {
        console.error('3D Skin Viewer init failed:', err);
      }
    },

    updatePlayerSkin(canvasId, usernameOrUrl) {
      const viewer = this.viewers[canvasId];
      if (!viewer) return;
      viewer.loadSkin(usernameOrUrl.startsWith('http') ? usernameOrUrl : `https://minotar.net/skin/${encodeURIComponent(usernameOrUrl)}`);
    },
  };

  // Broken item image: try the item API once (the glint follows the new image), then hide it and its glint.
  // Errors don't bubble, so capture.
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (img.tagName !== 'IMG' || !img.parentElement || !img.parentElement.classList.contains('item-wrapper')) return;
    const glint = img.parentElement.querySelector('.mc-glint');
    if (img.dataset.fb) {
      const fb = img.dataset.fb; delete img.dataset.fb; img.src = fb;
      if (glint) glint.style.cssText = maskStyle(fb);
      return;
    }
    img.style.opacity = '0';
    if (glint) glint.remove();
  }, true);

  // Glints animate only while on (or near) the screen: a leaderboard can hold a hundred enchanted items, and each
  // running animation costs a little every frame. Slots arrive via innerHTML, so a MutationObserver finds new glints
  // (and lets go of removed ones).
  if ('IntersectionObserver' in window && 'MutationObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('live', e.isIntersecting)), { rootMargin: '120px' });
    const each = (n, fn) => { if (n.nodeType !== 1) return; if (n.classList.contains('mc-glint')) fn(n); else if (n.firstElementChild) n.querySelectorAll('.mc-glint').forEach(fn); };
    const watch = (root) => each(root, (g) => io.observe(g));
    new MutationObserver((ms) => ms.forEach((m) => {
      m.addedNodes.forEach(watch);
      m.removedNodes.forEach((n) => each(n, (g) => io.unobserve(g)));
    })).observe(document.documentElement, { childList: true, subtree: true });
    if (document.body) watch(document.body);
  } else {
    document.documentElement.classList.add('mc-glint-always');
  }

  window.MCEngine = MCEngine;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => MCEngine.initTooltip());
  else MCEngine.initTooltip();
})();
