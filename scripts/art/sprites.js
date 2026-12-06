// scripts/art/sprites.js: the 16x16 pixel badges (tier marks, earned badges and the shop icons).
// Shapes are drawn either from layered shapes (shaded + outlined automatically) or from a character grid.
// Edit, then run  node scripts/art/build.js  to regenerate img/cosmetics/.
'use strict';
const { shaded, grid, recolour, circ, ell, poly, seg, rect, or, and, minus, star } = require('./raster');

const GOLD = { base: '#f2b632', hi: '#ffe08a', sh: '#c98a12' };
const S = {};

/* ---------------- tier marks ---------------- */
// Ember: a flame
S['b-supporter'] = shaded({
  outline: '#45140a',
  layers: [
    { mask: or(circ(7.5, 10.4, 4.2), poly([[3.4, 9.6], [5.2, 5.6], [7.4, 3.6], [8.6, 0.8], [9.6, 4.6], [11.8, 8.2], [11.7, 10.6]]), poly([[3.4, 10.2], [2.8, 6.4], [5.6, 8.4]])), base: '#ff6b1a', hi: '#ff9440', sh: '#d9420c' },
    { mask: or(circ(7.7, 11.4, 2.3), poly([[5.6, 11], [7.6, 6.2], [9.8, 11]])), base: '#ffc93d', hi: '#fff0a0', sh: '#f5a623', noOutline: true },
  ],
});
// Arcane: a faceted crystal
const crystal = poly([[7.5, 0.8], [12.6, 5], [12.6, 10.8], [7.5, 15.2], [2.4, 10.8], [2.4, 5]]);
S['b-champion'] = shaded({
  outline: '#1c0f3a',
  layers: [
    { mask: crystal, base: '#6a3fd0', hi: '#8a62ee', sh: '#4e2a9e' },
    { mask: and(crystal, poly([[7.5, 0], [2, 4.8], [2, 11], [7.5, 16], [5.6, 10.3], [5.6, 5.4]])), base: '#b08cff', flat: true },
    { mask: and(crystal, poly([[7.5, 0], [5.6, 5.4], [5.6, 10.3], [7.5, 16], [9.4, 10.3], [9.4, 5.4]])), base: '#8d63f2', flat: true },
  ],
  after: (img) => { img.set(4, 5, '#efe3ff'); img.set(4, 6, '#d9c6ff'); img.set(13, 1, '#d9c6ff'); img.set(14, 2, '#efe3ff'); img.set(13, 3, '#d9c6ff'); img.set(12, 2, '#d9c6ff'); },
});
// Phoenix: a fiery feather
const vane = ell(8.4, 6.8, 6.7, 2.9, -Math.PI / 4);
const along = (x, y) => ((x - 2) + (14 - y)) / 22;
S['b-legend'] = shaded({
  outline: '#4a2105',
  layers: [
    { mask: vane, base: (x, y) => (along(x, y) > 0.72 ? '#ff7d1f' : along(x, y) > 0.45 ? '#ffb02e' : '#ffd04a'), hi: '#ffe58a', sh: '#e0731a' },
    { mask: seg(2.2, 13.8, 12.2, 3.2, 1.05), base: '#8a4206', flat: true },
  ],
  after: (img) => {
    [[9, 9], [10, 8], [11, 7]].forEach(([x, y]) => img.set(x, y, '#e0731a'));        // barbs below the shaft
    [[6, 4], [7, 3]].forEach(([x, y]) => img.set(x, y, '#ffe58a'));                    // sheen above it
    img.clear(12, 8); img.set(11, 8, '#4a2105'); img.clear(5, 5); img.set(5, 6, '#4a2105');   // split barbs
  },
});

/* ---------------- earned badges ---------------- */
// Founder: a numbered medal on a ribbon
S['b-founder'] = shaded({
  outline: '#2b1a06',
  layers: [
    { mask: poly([[3.4, 0.4], [6.6, 0.4], [8.8, 6.4], [6.2, 7.4]]), base: '#3f6fe8', hi: '#6b93ff', sh: '#2a4fb5' },
    { mask: poly([[8.4, 0.4], [11.6, 0.4], [8.8, 7.4], [6.4, 6.4]]), base: '#e23b4e', hi: '#ff6b7c', sh: '#a92536' },
    { mask: circ(7.5, 10.6, 4.5), ...GOLD },
    { mask: star(7.5, 10.8, 3, 1.3), base: '#fff1b8', flat: true, noOutline: true },
  ],
});
// Patron: a heart
S['b-patron'] = shaded({
  outline: '#4a0d22',
  layers: [{ mask: or(circ(5.2, 6.2, 3.25), circ(9.8, 6.2, 3.25), poly([[2.05, 7.2], [12.95, 7.2], [7.5, 13.6]])), base: '#ff4d7e', hi: '#ff8fb0', sh: '#d12a5c' }],
  after: (img) => { img.set(4, 5, '#ffd1df'); },
});
// Tenure: an hourglass in bronze / silver / gold
const hourglass = (m) => shaded({
  outline: '#241a12',
  layers: [
    { mask: poly([[5, 3], [11, 3], [11, 4.6], [8.4, 8], [11, 11.4], [11, 13], [5, 13], [5, 11.4], [7.6, 8], [5, 4.6]]), base: '#d6ecff', hi: '#ffffff', sh: '#a9c6e0' },
    { mask: or(poly([[5.6, 13], [10.4, 13], [8, 10.2]]), rect(6, 4, 10, 5.2)), base: '#f2c46b', flat: true },
    { mask: rect(7.5, 8, 8.5, 12), base: '#f2c46b', flat: true },
    { mask: or(rect(2, 1, 14, 3), rect(2, 13, 14, 15)), ...m },
    { mask: or(rect(3, 3, 4, 13), rect(12, 3, 13, 13)), ...m },
  ],
});
S['b-tenure3'] = hourglass({ base: '#c87f3f', hi: '#e8a466', sh: '#8f5226' });
S['b-tenure6'] = hourglass({ base: '#b8c2cc', hi: '#eef3f7', sh: '#7d8894' });
S['b-tenure12'] = hourglass(GOLD);
// Gifter: a present
S['b-gifter'] = shaded({
  outline: '#13341f',
  layers: [
    { mask: rect(3, 8, 13, 15), base: '#36b062', hi: '#5fd486', sh: '#24834a' },
    { mask: rect(2, 5, 14, 8), base: '#46c873', hi: '#7ce39b', sh: '#2f9a58' },
    { mask: rect(7, 5, 9, 15), base: '#ffd04a', flat: true },
    { mask: or(circ(5.4, 3.4, 1.9), circ(9.6, 3.4, 1.9)), base: '#ffd04a', hi: '#fff0a0', sh: '#e0a52a' },
    { mask: rect(7, 3, 9, 5), base: '#e0a52a', flat: true },
  ],
});

/* ---------------- shop icons ---------------- */
S['ic-spade'] = grid([
  '................',
  '..kkkkkkkkkkk...',
  '..kwwwwwwwwwk...',
  '..kwwwwwwwwsk...',
  '..kwwwwbwwwsk...',
  '..kwwwbbbwwsk...',
  '..kwwbbbbbwsk...',
  '..kwbbbbbbbsk...',
  '..kwbbbbbbbsk...',
  '..kwbbwbwbbsk...',
  '..kwwwwbwwwsk...',
  '..kwwwbbbwwsk...',
  '..kwwwwwwwwsk...',
  '..ksssssssssk...',
  '..kkkkkkkkkkk...',
  '................',
], { k: '#241c2c', w: '#f6f2ea', s: '#cfc7b8', b: '#17121d' });

const IVORY = { k: '#221b26', w: '#f1ebdf', s: '#bdb3a2', g: '#f2b632' };
S['ic-king'] = grid([
  '.......kk.......',
  '......kwwk......',
  '.....kwwwwk.....',
  '......kwwk......',
  '.....kkwwkk.....',
  '....kwwwwwsk....',
  '....kwwwwwsk....',
  '.....kwwwsk.....',
  '....kggggggk....',
  '.....kwwwsk.....',
  '.....kwwwsk.....',
  '....kwwwwwsk....',
  '...kwwwwwwwsk...',
  '..kkkkkkkkkkkk..',
  '..kwwwwwwwwwsk..',
  '..kkkkkkkkkkkk..',
], IVORY);
S['ic-knight'] = grid([
  '................',
  '........k.k.....',
  '.......kwkwk....',
  '......kwwwwwk...',
  '.....kwwkwwwsk..',
  '....kwwwwwwwsk..',
  '...kwwwwwwwwsk..',
  '..kwwwwwwwwwsk..',
  '..kwwwk.kwwwsk..',
  '...kkk..kwwwsk..',
  '.......kwwwwsk..',
  '......kwwwwwsk..',
  '.....kwwwwwwsk..',
  '...kkkkkkkkkkkk.',
  '...kwwwwwwwwwsk.',
  '...kkkkkkkkkkkk.',
], IVORY);
S['ic-rook'] = grid([
  '................',
  '..kkk.kkkk.kkk..',
  '..kwk.kwwk.kwk..',
  '..kwkkkwwkkkwk..',
  '..kwwwwwwwwwsk..',
  '...kkkkkkkkkk...',
  '....kwwwwwsk....',
  '....kwwwwwsk....',
  '....kwwkkwsk....',
  '....kwwkkwsk....',
  '....kwwwwwsk....',
  '...kkkkkkkkkk...',
  '...kwwwwwwwsk...',
  '..kkkkkkkkkkkk..',
  '..kwwwwwwwwwsk..',
  '..kkkkkkkkkkkk..',
], IVORY);
S['ic-crown'] = grid([
  '................',
  '................',
  '.k.....kk.....k.',
  'khk...khyk...khk',
  'khyk..khyk..khyk',
  'khyyk.khyk.khyyk',
  'khyyykhyyykhyyyk',
  'khyyyyyyyyyyyyyk',
  'kyyyyyyyyyyyyyyk',
  'kyRyyyyBByyyyRyk',
  'kyyyyyyyyyyyyyyk',
  'kddddddddddddddk',
  '.kkkkkkkkkkkkkk.',
  '................',
  '................',
  '................',
], { k: '#3a2208', h: '#ffe089', y: '#f2b632', d: '#c4840f', R: '#e8433c', B: '#3f8cff' });

// Cherry blossom: five notched petals
const C0 = [7.5, 8];
const petal = (k) => { const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5; return ell(C0[0] + 3.5 * Math.cos(a), C0[1] + 3.5 * Math.sin(a), 3.4, 2.5, a); };
const notch = (k) => { const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5; return circ(C0[0] + 6.9 * Math.cos(a), C0[1] + 6.9 * Math.sin(a), 1.15); };
const petals = minus(or(...[0, 1, 2, 3, 4].map(petal)), ...[0, 1, 2, 3, 4].map(notch));
S['ic-sakura'] = shaded({
  outline: '#6e2442',
  layers: [
    { mask: petals, base: '#ffb3cc', hi: '#ffdbe8', sh: '#ec86a9' },
    { mask: circ(7.5, 8, 1.8), base: '#ffdf6b', flat: true },
  ],
  after: (img) => { img.set(7, 8, '#f08a3c'); [[7, 5], [5, 7], [10, 7], [6, 10], [9, 10]].forEach(([x, y]) => img.set(x, y, '#ef8fb1')); },
});
// Angel: a halo over spread wings (hand-drawn; the stepped lower edge reads as feathers)
S['ic-angel'] = grid([
  '................',
  '.....kkkkkk.....',
  '....khhhhhhk....',
  '...kyk....kyk...',
  '....kyyyyyyk....',
  '.....kkkkkk.....',
  'kk............kk',
  'kwkk........kkwk',
  'kwwwkk....kkwwwk',
  'kwwwwwkkkkwwwwwk',
  'kswwswwkkwwswwsk',
  '.ksswswkkwswssk.',
  '..kkswwkkwwskk..',
  '....kswkkwsk....',
  '.....kkkkkk.....',
  '................',
], { k: '#262b40', w: '#eef1f8', s: '#b4bdd2', h: '#fff0b0', y: '#f2b632' });
// Sword: blade up-right, gold guard
S['ic-sword'] = shaded({
  outline: '#1b2230',
  layers: [
    { mask: seg(5.4, 10.6, 13.4, 2.6, 2.7), base: '#d9e4ef', hi: '#ffffff', sh: '#8fa2b8' },
    { mask: seg(2.8, 8.4, 7.6, 13.2, 1.9), ...GOLD },
    { mask: seg(4.8, 11.2, 2.6, 13.4, 1.7), base: '#7a4a26', hi: '#9a6236', sh: '#5a321a' },
    { mask: circ(2, 14, 1.3), ...GOLD },
  ],
});
// Crescent moon with a twinkle
S['ic-moon'] = shaded({
  outline: '#262347',
  layers: [{ mask: minus(circ(7, 8.3, 6.3), circ(10.3, 6.2, 5.1)), base: '#f4e6a6', hi: '#fffbe0', sh: '#cbb468' }],
  after: (img) => {
    img.set(3, 9, '#ddc985'); img.set(4, 12, '#ddc985');
    [[12, 12], [11, 12], [13, 12], [12, 11], [12, 13]].forEach(([x, y]) => img.set(x, y, '#fff6cc')); img.set(14, 9, '#fff6cc');
  },
});
S['ic-bolt'] = shaded({
  outline: '#3a2a00',
  layers: [{ mask: poly([[9.6, 0.6], [3.2, 9.2], [7.4, 9.2], [5.4, 15.4], [12.8, 6.2], [8.6, 6.2], [11.2, 0.6]]), base: '#ffd93d', hi: '#fff3a0', sh: '#e6a800' }],
});
S['ic-skull'] = shaded({
  outline: '#1d1820',
  layers: [
    { mask: or(circ(7.5, 6.6, 5.4), rect(4.5, 9.5, 10.5, 14.2), ell(7.5, 10, 4.6, 2.2)), base: '#ece6d8', hi: '#ffffff', sh: '#b9b0a0' },
    { mask: or(circ(5.3, 8, 1.55), circ(9.7, 8, 1.55), poly([[7.5, 9.6], [6.5, 11.2], [8.5, 11.2]]), rect(6, 12.6, 6.9, 14.2), rect(8.1, 12.6, 9, 14.2)), base: '#1d1820', flat: true },
  ],
});
S['ic-star'] = shaded({
  outline: '#3d2700',
  layers: [{ mask: star(7.5, 8.5, 7.4, 3.1), base: '#ffcf3a', hi: '#fff0a0', sh: '#e59a12' }],
  after: (img) => { img.set(6, 6, '#fffbe0'); },
});
const gem = poly([[2.6, 5.4], [5.4, 2.2], [9.6, 2.2], [12.4, 5.4], [7.5, 14]]);
S['ic-gem'] = shaded({
  outline: '#0b2a44',
  layers: [
    { mask: gem, base: '#4fd6ff', hi: '#b3f1ff', sh: '#1e93c9' },
    { mask: and(gem, poly([[2.6, 5.4], [6.4, 5.4], [7.5, 14]])), base: '#7fe2ff', flat: true },
    { mask: and(gem, poly([[6.4, 5.4], [8.6, 5.4], [7.5, 14]])), base: '#3fc4f2', flat: true },
    { mask: and(gem, poly([[8.6, 5.4], [12.4, 5.4], [7.5, 14]])), base: '#1f95cf', flat: true },
    { mask: and(gem, poly([[5.4, 2.2], [9.6, 2.2], [8.6, 5.4], [6.4, 5.4]])), base: '#d9f8ff', flat: true },
  ],
});
S['ic-clover'] = shaded({
  outline: '#123a1a',
  layers: [
    { mask: seg(8.4, 9, 12.4, 14.6, 1.3), base: '#2e7d32', flat: true },
    { mask: or(circ(7.5, 4.4, 2.8), circ(11, 7.8, 2.8), circ(7.5, 11.2, 2.8), circ(4, 7.8, 2.8)), base: '#4cc35a', hi: '#8ee68f', sh: '#2e8f3e' },
  ],
  after: (img) => { [[7, 6], [9, 7], [7, 9], [5, 7], [7, 7]].forEach(([x, y]) => img.set(x, y, '#2e8f3e')); },
});

module.exports = S;
