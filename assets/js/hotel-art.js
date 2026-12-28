/* hotel-art.js: the Slumber Hotel at night, drawn pixel by pixel on a small canvas. One window per room: lit when the room is open.
   The sky is left see-through, so the card or button behind it shows. */
window.HotelArt = (() => {
  'use strict';
  const W = 176, H = 120, UP = 9, G = 109, C = 88, made = new Map();       // size, where the ground starts, the middle
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // 3 by 5 letters for the sign
  const ABC = { S: '111100111001111', L: '100100100100111', U: '101101101101111', M: '101111111101101', B: '110101110101110', E: '111100110100111', R: '110101110101101' };
  // windows: 6 on the top floor, 6 on the middle one, 2 on each side of the door, then the owner's big one in the tower
  const COLS = [37, 53, 72, 94, 113, 129], SPOTS = [...COLS.map((x) => [x, 52]), ...COLS.map((x) => [x, 69]), ...[37, 53, 113, 129].map((x) => [x, 89])], WW = 10, WH = 11, OWNER = [C - 9, 24, 18, 11];

  function paint(rooms, owner) {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H + UP; const g = cv.getContext('2d'); g.translate(0, UP);
    const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, dots = (list, c) => list.forEach(([x, y]) => r(x, y, 1, 1, c));
    // sky: stars, two that twinkle, the moon with its shine, thin clouds
    dots([[12, 9], [31, 21], [7, 38], [23, 52], [48, 7], [15, 70], [121, 8], [135, 30], [169, 44], [164, 9], [152, 62], [60, 16], [171, 74], [40, 33]], '#8f86c9'); dots([[20, 30], [128, 17], [54, 25], [167, 58], [5, 60]], '#ffffff');
    [[26, 12], [160, 36]].forEach(([x, y]) => { r(x, y - 2, 1, 5, '#cfc8ff'); r(x - 2, y, 5, 1, '#cfc8ff'); r(x, y, 1, 1, '#fff'); });
    const disc = (cx, cy, rad, c) => { for (let y = -rad; y <= rad; y++) { const w = Math.round(Math.sqrt(rad * rad + rad * .8 - y * y)); r(cx - w, cy + y, w * 2 + 1, 1, c); } };
    disc(148, 20, 14, 'rgba(255,243,196,.05)'); disc(148, 20, 11, 'rgba(255,243,196,.08)'); disc(148, 20, 8, '#fff0bd'); disc(147, 19, 7, '#fff8dd'); dots([[143, 17], [144, 17], [143, 18], [150, 23], [151, 23], [151, 24], [147, 14], [152, 17]], '#e8d594'); r(145, 24, 2, 1, '#e8d594');
    [[140, 27, 26], [146, 28, 24], [4, 45, 18], [9, 46, 20]].forEach(([x, y, w]) => r(x, y, w, 1, 'rgba(160,146,226,.45)'));
    // hills and pines far behind, down to nothing at both ends
    for (let x = 0; x < W; x++) { const e = Math.min(1, x / 34, (W - 1 - x) / 34), h = Math.round(e * (17 + 6 * Math.sin(x / 11) + 3 * Math.sin(x / 4.3))); if (h > 0) r(x, G - h, 1, h, '#231a52'); }
    for (let x = 0; x < W; x++) { const e = Math.min(1, x / 26, (W - 1 - x) / 26), h = Math.round(e * (8 + 4 * Math.sin(x / 7 + 2))); if (h > 0) r(x, G - h, 1, h, '#1b2a4a'); }
    const pine = (x, h, c, hi) => { r(x, G - 3, 1, 3, '#3a2a3e'); for (let i = 0; i < h; i++) { const w = Math.floor((i % 5) / 2 + i / 5) + 0; r(x - w, G - 3 - h + i, w * 2 + 1, 1, c); if (w) r(x - w, G - 3 - h + i, 1, 1, hi); } };
    pine(13, 18, '#1d4440', '#2c6152'); pine(22, 25, '#22504a', '#347060'); pine(155, 23, '#22504a', '#347060'); pine(165, 16, '#1d4440', '#2c6152');
    // the walls: small bricks, light from the moon on the right
    const wall = (x, y, w, h, base, line, lit, dark) => {
      r(x, y, w, h, base);
      for (let yy = y; yy < y + h; yy += 3) { r(x, yy + 2, w, 1, line); for (let xx = x + ((yy - y) % 6 ? 1 : 4); xx < x + w; xx += 6) r(xx, yy, 1, 2, line); }
      for (let i = 0; i < w * h / 34; i++) { const a = (i * 7919) % (w - 3), b = Math.floor(((i * 104729) % h) / 3) * 3; r(x + a, y + b, 2, 1, i % 2 ? lit : dark); }
    };
    wall(33, 46, 110, G - 46, '#51418f', '#44367c', '#5e4da2', '#493a84'); r(33, 46, 2, G - 46, '#3a2d6c'); r(141, 46, 2, G - 46, '#7a68bf');
    [[33, 34], [109, 34]].forEach(([x, w]) => { wall(x, 44, w, G - 44, '#5b4a9e', '#4d3e8a', '#6a58b2', '#514290'); r(x, 44, 1, G - 44, '#43357a'); r(x + w - 1, 44, 1, G - 44, '#8370c9'); });
    // floors and corner stones
    [[33, 65], [33, 83]].forEach(([x, y]) => { r(x, y, 110, 1, '#a894e2'); r(x, y + 1, 110, 1, '#392c69'); });
    for (let y = 46; y < G - 4; y += 6) { r(33, y, 3, 3, '#8d7ad0'); r(140, y, 3, 3, '#a593e4'); }
    r(31, G - 4, 114, 4, '#6a5a9e'); r(31, G - 4, 114, 1, '#9a88cf'); r(31, G - 1, 114, 1, '#453872');
    // roofs: tiles in rows, narrower towards the top
    const roof = (x, y, w, h, slope, top) => { for (let i = 0; i < h; i++) { const a = x + Math.round((h - i) * slope), b = w - 2 * Math.round((h - i) * slope); r(a, y + i, b, 1, i % 3 === 2 ? '#6b2350' : '#a13e74'); if (i % 3 !== 2) for (let k = a + ((Math.floor(i / 3) % 2) * 2); k < a + b; k += 4) r(k, y + i, 1, 1, '#7f2d5e'); if (i % 3 === 0) for (let k = a + 2 + ((Math.floor(i / 3) % 2) * 2); k < a + b; k += 4) r(k, y + i, 1, 1, '#cb5f95'); r(a, y + i, 1, 1, '#5a1c44'); r(a + b - 1, y + i, 1, 1, '#e07fae'); } r(x - 1, y + h, w + 2, 1, '#cbbcf4'); r(x - 1, y + h + 1, w + 2, 1, '#7562b4'); if (top) r(x + Math.round(h * slope), y - 1, w - 2 * Math.round(h * slope), 1, '#e07fae'); };
    roof(64, 36, 48, 8, 0, false); roof(30, 28, 40, 15, 1.05, true); roof(106, 28, 40, 15, 1.05, true);
    [50, 126].forEach((x) => { r(x - 1, 22, 1, 5, '#cbbcf4'); r(x - 2, 21, 3, 1, '#ffd76a'); });
    // the owner's tower
    wall(C - 15, 19, 30, 25, '#5b4a9e', '#4d3e8a', '#6a58b2', '#514290'); r(C - 15, 19, 1, 25, '#43357a'); r(C + 14, 19, 1, 25, '#8370c9'); roof(C - 18, 12, 36, 6, 1, true); r(C - 16, 41, 32, 2, '#a894e2'); r(C - 16, 43, 32, 1, '#392c69');
    // on top: a bed, and somebody asleep in it
    r(C - 10, 9, 20, 2, '#8a5329'); r(C - 10, 4, 2, 7, '#a86a36'); r(C + 8, 7, 2, 4, '#a86a36'); r(C - 8, 6, 5, 3, '#ffffff'); r(C - 8, 8, 5, 1, '#d5cdf0'); r(C - 3, 6, 11, 3, '#e2383f'); r(C - 3, 6, 11, 1, '#ff6a63'); r(C - 3, 6, 2, 3, '#ffffff'); r(C - 7, 5, 3, 2, '#f0b98a'); r(C - 7, 4, 3, 1, '#5a3418');
    const z = (x, y, s, c) => { r(x, y, s, 1, c); for (let i = 1; i < s - 1; i++) r(x + s - 1 - i, y + i, 1, 1, c); r(x, y + s - 1, s, 1, c); }; z(C - 2, -1, 4, '#b9adf2'); z(C + 4, -7, 5, '#ffffff');

    // one window: frame, sill, then curtains and light, or dark glass with a bit of moon in it
    const win = (x, y, w, h, on, big) => {
      if (on) { r(x - 3, y - 3, w + 6, h + 6, 'rgba(255,205,96,.10)'); r(x - 2, y - 2, w + 4, h + 5, 'rgba(255,205,96,.14)'); }
      r(x - 1, y - 1, w + 2, h + 2, '#2b2057'); r(x - 1, y - 2, w + 2, 1, '#cbbcf4'); r(x - 2, y + h, w + 4, 1, '#cbbcf4'); r(x - 2, y + h + 1, w + 4, 1, '#392c69');
      if (on) {
        r(x, y, w, h, '#ffd25a'); r(x, y, w, Math.ceil(h / 3), '#ffe794'); r(x, y + h - 2, w, 2, '#f5ab3d'); r(x + w / 2 - 1, y + 1, 2, 2, '#fffbe2');
        const c = big ? 4 : 2; for (let i = 0; i < h; i++) { const k = i < h * .55 ? c : c - 1; r(x, y + i, k, 1, '#ef6f8c'); r(x + w - k, y + i, k, 1, '#ef6f8c'); } r(x, y, w, 1, '#c94a70'); r(x, y, 1, h, '#c94a70'); r(x + w - 1, y, 1, h, '#ff9db0');
      } else { r(x, y, w, h, '#1b1540'); r(x, y + h - 3, w, 3, '#241c50'); for (let i = 0; i < h - 1; i++) { const a = x + w - 3 - Math.floor(i * .6); if (a >= x) r(a, y + i, 2, 1, '#393072'); } }
      r(x + w / 2 - (w % 2 ? .5 : 0), y, 1, h, on ? '#a5662c' : '#2b2057'); r(x, y + Math.floor(h * .45), w, 1, on ? '#a5662c' : '#2b2057');
      if (on && !big) { r(x + 1, y + h - 1, w - 2, 1, '#3f7d4d'); dots([[x + 2, y + h - 2], [x + w - 4, y + h - 2]], '#ff8ab0'); dots([[x + 4, y + h - 2]], '#fff'); }
    };
    SPOTS.forEach(([x, y], i) => win(x, y, WW, WH, rooms[i] && rooms[i][1])); win(...OWNER, owner[1], true);

    // the sign over the door
    r(C - 17, 85, 34, 9, '#150f33'); r(C - 17, 85, 34, 1, '#8370c9'); r(C - 17, 93, 34, 1, '#8370c9'); r(C - 17, 85, 1, 9, '#8370c9'); r(C + 16, 85, 1, 9, '#8370c9');
    [...'SLUMBER'].forEach((l, i) => { for (let p = 0; p < 15; p++) if (ABC[l][p] === '1') r(C - 13 + i * 4 - 0 + (p % 3), 87 + Math.floor(p / 3), 1, 1, p < 6 ? '#ffd0e2' : '#ff7fb2'); });
    // striped awning, doors, the light that falls out of them
    for (let i = 0; i < 24; i++) { r(C - 12 + i, 94, 1, 3, Math.floor(i / 3) % 2 ? '#fff3f6' : '#e2486a'); if (i % 3 === 1) r(C - 12 + i, 97, 1, 1, Math.floor(i / 3) % 2 ? '#d9c9dc' : '#a82f50'); }
    r(C - 9, 97, 18, G - 97, '#2b1a3a'); [[C - 8, '#b86a30', '#d98a48'], [C, '#a55c28', '#c97a3c']].forEach(([x, c, hi]) => { r(x, 98, 8, G - 98, c); r(x, 98, 8, 1, hi); r(x + 1, 100, 6, 4, '#ffd76a'); r(x + 1, 100, 6, 1, '#fff0b0'); r(x + 4, 100, 1, 4, c); r(x + 1, 106, 6, 2, '#8a4a20'); }); r(C, 98, 1, G - 98, '#5a3018'); r(C - 2, 105, 1, 1, '#fff0b0'); r(C + 2, 105, 1, 1, '#fff0b0');
    // garden: path, hedges, flowers, two lamps
    for (let i = 0; i < H - G; i++) { r(C - 9 - i, G + i, 18 + i * 2, 1, i % 3 === 2 ? '#8b7a5c' : '#a8956f'); for (let k = C - 7 - i + (i % 2) * 3; k < C + 9 + i; k += 6) r(k, G + i, 1, 1, '#7c6c50'); } r(C - 8, G, 16, 1, '#ffe08a'); r(C - 7, G + 1, 14, 1, '#e0c07c'); r(C - 6, G + 2, 12, 1, '#c4ab78');
    [[36, 30], [111, 30]].forEach(([x, w]) => { r(x, G - 6, w, 7, '#1f5a3c'); for (let k = 0; k < w; k++) { r(x + k, G - 7 + (k % 5 === 0 ? 1 : 0), 1, 1, '#37855a'); if (k % 3 === 1) r(x + k, G - 5 + (k % 4), 1, 1, '#2e7550'); if (k % 7 === 3) r(x + k, G - 4 + (k % 3), 1, 1, ['#ff8ab0', '#ffd76a', '#ffffff'][k % 3]); } r(x, G, w, 1, '#153f2a'); });
    [68, 107].forEach((x) => { disc(x, 92, 5, 'rgba(255,215,106,.16)'); disc(x, 92, 3, 'rgba(255,215,106,.22)'); r(x, 95, 1, G - 95, '#1a1238'); r(x - 1, G - 1, 3, 1, '#1a1238'); r(x - 1, 90, 3, 4, '#ffe794'); r(x, 91, 1, 2, '#fffbe2'); r(x - 1, 89, 3, 1, '#1a1238'); r(x - 1, 94, 3, 1, '#1a1238'); });
    return cv.toDataURL('image/png');
  }

  /** rooms = [[name, open]] for 16 rooms, owner = [name, open]. The names show when you point at a window. */
  function svg(rooms, owner) {
    const key = [...rooms, owner].map((x) => +x[1]).join(''); if (!made.has(key)) made.set(key, paint(rooms, owner));
    const tip = ([name, on], x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="transparent"><title>${esc(name)}: ${on ? 'open' : 'still closed'}</title></rect>`;
    const tufts = Array.from({ length: 90 }, (_, i) => (i * 13 - 500 > 60 && i * 13 - 500 < 112 ? '' : `<rect x="${i * 13 - 500}" y="${G + 2 + (i * 7) % 7}" width="2" height="1" fill="#2f6b48"/>`)).join('');
    return `<svg class="bw-hotel" viewBox="0 ${-UP} ${W} ${H + UP}" shape-rendering="crispEdges" role="img" aria-label="The Slumber Hotel, with a lit window for every open room"><rect x="-900" y="${G}" width="2000" height="${H - G + 1}" fill="#1c4531"/><rect x="-900" y="${G}" width="2000" height="1" fill="#3a7a54"/>${tufts}<image href="${made.get(key)}" y="${-UP}" width="${W}" height="${H + UP}"/>${SPOTS.map(([x, y], i) => (rooms[i] ? tip(rooms[i], x, y, WW, WH) : '')).join('')}${tip(owner, ...OWNER)}</svg>`;
  }
  return { svg };
})();
