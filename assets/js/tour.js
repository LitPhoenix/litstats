/* tour.js: "How does it work?" A short walk around a page: one thing lit up at a time with a note beside it.
     const t = new LitTour('bedwars', steps)     steps: a list, or a function returning one (so it can fit the open tab)
     step = { target, fallbackTarget?, title, desc, onShow?, pad? }
     t.start(true)    starts now (a button was pressed)
     t.start(false)   first visit: only a small offer in the corner, once, which leaves by itself. Nothing ever opens unasked.
   Steps whose target is not on the page, or hidden, are left out, so the note always points at something real. The note
   is measured and put where there is room; on phones it sits at the bottom of the screen. */
class LitTour {
  constructor(tourId, steps = []) {
    this.tourId = tourId; this.source = steps; this.steps = []; this.currentStep = 0; this.active = false;
    ['_key', '_place', '_trap'].forEach((k) => { this[k] = this[k].bind(this); });
  }
  static get store() { return { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return 'completed'; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } }; }
  static css() {
    if (document.getElementById('lit-tour-css')) return;
    document.head.insertAdjacentHTML('beforeend', `<style id="lit-tour-css">
      .lit-tour-veil { position: fixed; inset: 0; z-index: 99990; }
      .lit-tour-spot { position: fixed; z-index: 99991; box-sizing: border-box; border: 2px solid var(--accent, #f95716); border-radius: 10px; box-shadow: 0 0 0 200vmax rgba(0, 0, 0, .55); pointer-events: none; transition: left .22s, top .22s, width .22s, height .22s; }
      .lit-tour-box { position: fixed; z-index: 99992; box-sizing: border-box; width: 320px; max-width: calc(100vw - 24px); padding: 16px 18px 14px; border: 1px solid var(--border-strong, #ffffff26); border-radius: 12px; background: var(--surface-block, var(--surface, #1c1c22)); color: var(--text, #fff); font-family: var(--font-ui, 'DM Sans', sans-serif); box-shadow: 0 16px 40px rgba(0, 0, 0, .5); transition: left .22s, top .22s; }
      .lit-tour-box h2 { margin: 0 0 5px; font-size: 16px; font-weight: 700; color: var(--text, #fff); } .lit-tour-box p { margin: 0 0 14px; font-size: 14px; line-height: 1.45; color: var(--text-2, #b5b5b5); }
      .lit-tour-row { display: flex; align-items: center; gap: 6px; } .lit-tour-row span { margin-right: auto; font-size: 12.5px; color: var(--text-3, #888); }
      .lit-tour-row button, .lit-tour-hi button { padding: 7px 12px; border: 0; border-radius: 7px; background: transparent; color: var(--text-2, #bbb); font: 600 13px var(--font-ui, 'DM Sans', sans-serif); cursor: pointer; } .lit-tour-row button:hover, .lit-tour-hi button:hover { color: var(--text, #fff); }
      .lit-tour-box button.go, .lit-tour-hi button.go { background: var(--accent, #f95716); color: #fff; } :is(.lit-tour-box, .lit-tour-hi) button:focus-visible { outline: 2px solid var(--text, #fff); outline-offset: 2px; }
      .lit-tour-hi { position: fixed; z-index: 900; right: 16px; bottom: 16px; display: flex; align-items: center; gap: 4px; max-width: calc(100vw - 32px); box-sizing: border-box; padding: 8px 8px 8px 16px; border: 1px solid var(--border-strong, #ffffff26); border-radius: 10px; background: var(--surface-block, #1c1c22); color: var(--text, #fff); font: 500 14px var(--font-ui, 'DM Sans', sans-serif); box-shadow: 0 10px 28px rgba(0, 0, 0, .35); animation: lit-tour-in .25s ease-out; } .lit-tour-hi span { margin-right: 8px; }
      @keyframes lit-tour-in { from { opacity: 0; transform: translateY(8px); } }
      @media (max-width: 600px) { .lit-tour-box { left: 12px !important; right: 12px; top: auto !important; bottom: 12px; width: auto; } }
      @media (prefers-reduced-motion: reduce) { .lit-tour-spot, .lit-tour-box { transition: none; } .lit-tour-hi { animation: none; } }
    </style>`);
  }

  start(force = false) {
    if (this.active) return;
    if (!force) return this._offer();
    document.querySelector('.lit-tour-hi')?.remove();
    this.all = (typeof this.source === 'function' ? this.source() : this.source) || [];
    this.steps = this.all.filter((s) => this._find(s));
    if (!this.steps.length) { this.tries = (this.tries || 0) + 1; if (this.tries < 25) setTimeout(() => this.start(true), 300); return; }   // the page is still loading
    this.tries = 0;
    LitTour.css(); this.active = true; this.currentStep = 0; this.back = document.activeElement;
    this.veil = document.createElement('div'); this.veil.className = 'lit-tour-veil'; this.veil.onclick = () => this.finish();
    this.spot = document.createElement('div'); this.spot.className = 'lit-tour-spot';
    this.box = document.createElement('div'); this.box.className = 'lit-tour-box'; this.box.setAttribute('role', 'dialog'); this.box.setAttribute('aria-modal', 'true'); this.box.setAttribute('aria-label', 'How this page works');
    document.body.append(this.veil, this.spot, this.box);
    addEventListener('keydown', this._key, true); addEventListener('resize', this._place); addEventListener('scroll', this._place, { passive: true, capture: true });
    if (window.ResizeObserver) { this.ro = new ResizeObserver(this._place); this.ro.observe(document.body); }
    this._show(1);
  }
  /** First visit: a small line in the corner. It goes away by itself and never comes back. */
  _offer() {
    const key = `littour_${this.tourId}`; if (LitTour.store.get(key) || document.querySelector('.lit-tour-hi, .ss-hi')) return;
    LitTour.css(); LitTour.store.set(key, 'completed');
    const el = document.createElement('div'); el.className = 'lit-tour-hi'; el.setAttribute('role', 'status');
    el.innerHTML = '<span>First time here?</span><button type="button" class="go">Show me around</button><button type="button" aria-label="No thanks">✕</button>';
    const t = setTimeout(() => el.remove(), 12000), [go, no] = el.querySelectorAll('button');
    go.onclick = () => { clearTimeout(t); el.remove(); this.start(true); }; no.onclick = () => { clearTimeout(t); el.remove(); };
    document.body.appendChild(el);
  }

  _find(step) {
    for (const q of [step.target, step.fallbackTarget]) { if (!q) continue; const el = [...document.querySelectorAll(q)].find((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden'; }); if (el) return el; }
    return null;
  }
  _show(dir) {
    let step = this.steps[this.currentStep]; if (!step) return this.finish();
    if (typeof step.onShow === 'function') step.onShow();
    const el = this.el = this._find(step);
    if (!el) { this.currentStep += dir; return this.steps[this.currentStep] ? this._show(dir) : this.finish(); }   // it went away meanwhile
    const last = this.currentStep === this.steps.length - 1, n = this.steps.length;
    this.box.innerHTML = `<h2>${step.title}</h2><p>${step.desc}</p><div class="lit-tour-row"><span>${n > 1 ? `${this.currentStep + 1} of ${n}` : ''}</span>${last ? '' : '<button type="button" data-t="skip">Close</button>'}${this.currentStep ? '<button type="button" data-t="back">Back</button>' : ''}<button type="button" class="go" data-t="next">${last ? 'Got it' : 'Next'}</button></div>`;
    this.box.onclick = (e) => { const t = e.target.dataset.t; if (t === 'skip') this.finish(); if (t === 'back') this.prev(); if (t === 'next') this.next(); };
    const r = el.getBoundingClientRect(), head = 76, room = innerHeight - this.box.offsetHeight - 24;
    if (r.top < head || r.bottom > room) scrollTo({ top: Math.max(0, scrollY + r.top - (r.height > room - head ? head : Math.max(head, (room - r.height) / 2))), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    this._place(); this.box.querySelector('.go').focus({ preventScroll: true });
  }
  _place() {
    if (!this.active || !this.el) return;
    const step = this.steps[this.currentStep], pad = step.pad ?? 6, r = this.el.getBoundingClientRect(), W = document.documentElement.clientWidth, H = innerHeight;
    const L = Math.max(4, r.left - pad), T = Math.max(4, r.top - pad), R = Math.min(W - 4, r.right + pad), B = Math.min(H - 4, r.bottom + pad), s = this.spot.style;
    s.left = L + 'px'; s.top = T + 'px'; s.width = Math.max(0, R - L) + 'px'; s.height = Math.max(0, B - T) + 'px';
    const w = this.box.offsetWidth, h = this.box.offsetHeight, g = 12, mid = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const x = mid(L, 12, W - w - 12), y = mid(T, 12, H - h - 12);
    // below, above, right, left: the first side with room; otherwise inside the lit area at the bottom
    const spot = H - B > h + g ? [x, B + g] : T > h + g ? [x, T - h - g] : W - R > w + g ? [R + g, y] : L > w + g ? [L - w - g, y] : [mid((L + R - w) / 2, 12, W - w - 12), H - h - 16];
    this.box.style.left = spot[0] + 'px'; this.box.style.top = spot[1] + 'px';
  }
  _trap(e) { const b = [...this.box.querySelectorAll('button')], i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus(); }
  _key(e) {
    if (e.key === 'Tab') return this._trap(e);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.finish(); }
    if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); this.next(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); this.prev(); }
  }
  /** Look again at every step: something may have finished loading since the last one. */
  next() {
    const at = this.all.indexOf(this.steps[this.currentStep]); this.steps = this.all.filter((s, i) => i <= at ? this.steps.includes(s) : this._find(s));
    this.currentStep = this.steps.filter((s) => this.all.indexOf(s) <= at).length; this._show(1);
  }
  prev() { if (this.currentStep) { this.currentStep--; this._show(-1); } }
  skip() { this.finish(); }
  finish() {
    if (!this.active) return;
    this.active = false; LitTour.store.set(`littour_${this.tourId}`, 'completed');
    [this.veil, this.spot, this.box].forEach((e) => e.remove()); this.ro?.disconnect();
    removeEventListener('keydown', this._key, true); removeEventListener('resize', this._place); removeEventListener('scroll', this._place, { capture: true });
    if (this.back && this.back.focus) this.back.focus({ preventScroll: true });
  }
}
window.LitTour = LitTour;
