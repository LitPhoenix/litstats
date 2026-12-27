// scripts/art/sprites.js: the 16x16 pixel badges (tier marks, earned badges and the shop icons).
// Shapes are drawn either from layered shapes (shaded + outlined automatically) or from a character grid.
// Edit, then run  node scripts/art/build.js  to regenerate img/cosmetics/.
'use strict';
const fs = require('fs');
const path = require('path');
const { shaded, grid, mirror, readPng, recolour, circ, ell, poly, seg, rect, or, and, minus, star } = require('./raster');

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
// The king is all about the cross and the flared crown under it; the queen has a coronet of points instead.
S['ic-king'] = mirror([
  '......kk',
  '......kg',
  '....kkkg',
  '....kggg',
  '....kkkg',
  '..kkkkkg',
  '.kwwwkkk',
  '.kwwwwww',
  '.kwwwwww',
  '..kwwwww',
  '...kgggg',
  '....kwww',
  '...kwwww',
  '..kggggg',
  '..kwwwww',
  '..kkkkkk',
], { ...IVORY, G: '#c98a12' }, { w: 's', g: 'G' });
S['ic-queen'] = mirror([
  '.......k',
  '......kg',
  '.kk...kg',
  'kggk.kww',
  'kggk.kww',
  '.kwk.kww',
  '.kwwkwww',
  '..kwwwpp',
  '..kwwwww',
  '...kgggg',
  '....kwww',
  '....kwww',
  '....kwww',
  '...kwwww',
  '..kggggg',
  '..kkkkkk',
], { ...IVORY, G: '#c98a12', p: '#d8467e' }, { w: 's', g: 'G' });
// The knight: an arched neck and a braided mane down the back of it (m, with a dark line M between the locks).
S['ic-knight'] = grid([
  '......k..k......',
  '.....kwkkwk.....',
  '.....kwwwwkkk...',
  '....kwwwwwmmMk..',
  '...kwwwwwwwmmk..',
  '..kwwkkwwwwmMmk.',
  '.kwwwwwwwwwwmmk.',
  'kwwwwwwwwwwwmMmk',
  'kwkwwwwwwwwwwmmk',
  'kwwwwskkwwwwwmMk',
  '.kkkkk.kwwwwwmk.',
  '.....kwwwwwwsk..',
  '....kwwwwwwssk..',
  '...kggggggggGGk.',
  '..kwwwwwwwwwwssk',
  '..kkkkkkkkkkkkkk',
], { ...IVORY, m: '#b98a4a', M: '#7d5526', G: '#c98a12' });
// The rook: battlements over a flared collar, a tapered tower with an arrow slit, and the same gold bands as the king.
S['ic-rook'] = mirror([
  '.kkkk.kk',
  '.kwwk.kw',
  '.kwwkkkw',
  '.kwwwwww',
  '.kssssss',
  '..kggggg',
  '...kwwww',
  '...kwwwk',
  '...kwwwk',
  '...kwwwk',
  '...kwwww',
  '..kwwsww',
  '..kwwwww',
  '..kggggg',
  '.kwwwwww',
  '.kkkkkkk',
], { ...IVORY, G: '#c98a12' }, { w: 's', g: 'G' });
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
S['ic-skull'] = mirror([
  '....kkkk',
  '..kkwwww',
  '.kwwwwww',
  'kwwwwwww',
  'kwwwwwww',
  'kwwwwwww',
  'kweeewww',
  'kweereww',
  'kweeeews',
  'kwweewwe',
  '.kswwwee',
  '..ksswww',
  '..kwswsw',
  '..kwewew',
  '..kwkwkw',
  '...k.k.k',
], { k: '#17131c', w: '#f0eadc', s: '#b9ae9e', e: '#241a2c', r: '#5a3a68' }, { w: 's' });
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
S['ic-clover'] = grid([
  '................',
  '....kkkkkkk.....',
  '...khhgkgggk....',
  '...khggggggk....',
  '.kkkkgggggkkkk..',
  'khhgkkgdgkkgggk.',
  'khgggggdgggggsk.',
  'kkggddddddddskk.',
  'khgggggdgggggsk.',
  'kgggkkgdgkkggsk.',
  '.kkkkgggggkkkk..',
  '...kgggggssk....',
  '...kggskgssktk..',
  '....kkkkkkkkttk.',
  '............ktk.',
  '.............k..',
], { k: '#123a1a', g: '#4cc35a', h: '#9cf09a', s: '#2e8f3e', d: '#2a7f3a', t: '#3f9a46' });

/* ---------------- animals and friends ---------------- */
S['ic-capybara'] = grid([
  '......gg........',
  '....kkGk........',
  '...kyook........',
  '...kooOk..kk....',
  '..kkkkkkkkbbk...',
  '.khhhhhhhhbdkkk.',
  'khhhhkkhhhbbbhhk',
  'khhhhhhhbbbbbbbk',
  'nnhhhhbbbbbbbbbk',
  'nnbbbbbbbbbbbbbk',
  'kbbbbbbdbbbbbbdk',
  'kddddddbbbbbbddk',
  '.kkkkkdbbbbbddk.',
  '.....kddkkkddk..',
  '.....kdk...kdk..',
  '.....kkk...kkk..',
], { k: '#2e1a10', b: '#a8713f', h: '#c98f57', d: '#7c4e2a', n: '#4a2c1c', y: '#ffc45a', o: '#ff962a', O: '#e06a14', g: '#6cc85a', G: '#3f8a34' });
S['ic-fox'] = mirror([
  '.kk.....',
  'kddk....',
  'koddk...',
  'kopdok..',
  'koppokkk',
  'koppoooo',
  'koooohho',
  'kooooooo',
  'koooeooo',
  'kwooeoow',
  'kwwoooww',
  '.kwwwwww',
  '.kkwwwwn',
  '...kwwwn',
  '....kkww',
  '......kk',
], { k: '#3a1608', o: '#f07a24', h: '#ffa04a', s: '#c4540f', d: '#5a2a1a', p: '#ffc9a0', w: '#fff4e8', W: '#dcc4b4', e: '#24100c', n: '#24100c' }, { o: 's', w: 'W' });
S['ic-panda'] = mirror([
  '........',
  '.kkk....',
  'kebbkkkk',
  'kbbkwwww',
  'kbkwwwww',
  '.kwwwwww',
  '.kwwwwww',
  'kwwbbwww',
  'kwbbbbww',
  'kwbgbbww',
  'kwbbbwwb',
  '.kwwwwwb',
  '.kwwwwww',
  '..kwwwbw',
  '...kkwwb',
  '.....kkk',
], { k: '#17141d', b: '#35313f', e: '#5a5468', w: '#f3efe6', s: '#c3bccb', g: '#ffffff' }, { w: 's' });
// a bamboo shoot in the corner of its mouth
[[10, 13, '#7ed05a'], [11, 13, '#7ed05a'], [12, 12, '#5fb544'], [13, 12, '#7ed05a'], [14, 11, '#5fb544'], [15, 11, '#7ed05a'], [14, 10, '#3f8a34'], [15, 13, '#3f8a34'], [14, 13, '#5fb544']].forEach(([x, y, c]) => S['ic-panda'].set(x, y, c));
S['ic-blackcat'] = mirror([
  '.k......',
  'kbk.....',
  'kbbk....',
  'kbpbk...',
  'kbppbkkk',
  'kbpbbbbb',
  'kbbbbbbb',
  'kbbbbbbb',
  'kbyyybbb',
  'kbyvvybb',
  'kbbyvybb',
  'kbbbbbbp',
  '.kbbbbbb',
  '.kbbbbkb',
  '..kkbbbk',
  '....kkkk',
], { k: '#0f0c16', b: '#443d57', d: '#2f293f', p: '#e78bb0', y: '#ffd84a', v: '#1a1526' }, { b: 'd' });
// Doge: a Shiba with cream cheeks, giving you the side-eye
S['ic-doge'] = grid([
  '..kk........kk..',
  '.kdok......kodk.',
  '.kdpok....kopdk.',
  '.kdpokkkkkkopdk.',
  '.kohhhooooooodk.',
  'khoccooooooccodk',
  'khoooooooooooodk',
  'kooowkoooowkoodk',
  'koockkooookkcodk',
  'koccccccccccccdk',
  'kccccccnncccccsk',
  'kccckccnncckccsk',
  '.kccckkcckkccsk.',
  '.kccccccccccssk.',
  '..kssccccccssk..',
  '...kkkkkkkkkk...',
], { k: '#3a2110', o: '#e8a94c', h: '#f8cd7c', d: '#bd7a2a', c: '#fff3da', s: '#e2c9a0', p: '#f0a890', w: '#ffffff', n: '#2a1610' });
// Neon Palm: a sign bent from glowing tube, a palm in front of a setting sun
S['ic-neonpalm'] = grid([
  '.....kkkkkk.....',
  '...kkCCccCCkk...',
  '..kCckkkkkkcCk..',
  '.kCkkggkkggkkck.',
  '.kckgGggggGgkck.',
  'kCkggkkggkkggkck',
  'kckgkkgGmgkkgkck',
  'kckkkggkmkggkkck',
  'kckkkgkkmkkgkkck',
  'kckyyyykmkyyykck',
  'kckooookmkoookck',
  '.kckkkkmMkkkkck.',
  '.kckqqqmkqqqkck.',
  '..kckkkmkkkkck..',
  '...kkccccccbk...',
  '.....kkkkkk.....',
], { k: '#1a0b34', c: '#5ff0ff', C: '#c8fcff', b: '#5ff0ff', g: '#4dff9e', G: '#c4ffd8', m: '#ff7ac8', M: '#ff7ac8', y: '#f0c44c', o: '#e87a2e', q: '#ff5a9a' });
// neon cat ears: headphones with a pair of glowing ears on top
S['ic-catears'] = mirror([
  '........',
  'kk......',
  'kckk....',
  'kcpckk..',
  'kcppcckk',
  'kcpppccc',
  'kcppccpp',
  '.kcckkkk',
  'kkmmk...',
  'kmmmmk..',
  'kmHHmk..',
  'kmHHmk..',
  'kmHHmk..',
  'kmmmmk..',
  '.kkkk...',
  '........',
], { k: '#1b1030', c: '#5ff0ff', b: '#3a2c5c', p: '#ff6fc0', m: '#ff4fa8', M: '#c22c80', C: '#5ff0ff', H: '#ffd0ea' }, { m: 'M' });
// plain cat ears: cream fur, pink inside, on a dark band
S['ic-catband'] = mirror([
  '..k.....',
  '.kfk....',
  '.kffk...',
  'kffpfk..',
  'kfpppfk.',
  'kfpppfk.',
  'kfppppfk',
  'kfppppfk',
  'kffpppfk',
  '.kffffkk',
  '.kkkkbbb',
  '.kkbbkkk',
  'kbbkk...',
  'kbk.....',
  'kbk.....',
  '.k......',
], { k: '#2a1c24', f: '#f6e8d6', F: '#cdb49c', p: '#ff9ab4', b: '#6a5a78', B: '#463a54' }, { f: 'F', b: 'B' });
S['ic-turtle'] = mirror([
  '......kk',
  '.....kgg',
  '.....keg',
  '.kkk.kgg',
  'kgggkkkk',
  'kggkhhhh',
  '.kkhsddd',
  '..khdlll',
  '.khsdlll',
  '.khdsddd',
  '.khslsdl',
  '..kslsdl',
  '.kkkssdd',
  'kggkkkss',
  '.kkk..kk',
  '........',
], { k: '#12301f', g: '#8fd45a', e: '#12301f', h: '#5fb06a', s: '#3f8a55', d: '#2b6641', l: '#7cc67a' });
S['ic-butterfly'] = mirror([
  '.....a..',
  '.kkk..a.',
  'kBBBkk.a',
  'kBwBbbkk',
  'kBBbbbbd',
  'kBbbccbd',
  '.kBbbccd',
  '.kBBbbbd',
  '..kkkBbd',
  '.kBBBbbd',
  'kBwbbckd',
  'kBBbbk.k',
  '.kBBbk..',
  '..kBk...',
  '...k....',
  '........',
], { k: '#0f1a3a', a: '#8a94b8', B: '#2f5fe0', b: '#4aa6ff', c: '#a6ecff', w: '#ffffff', d: '#2a2440' });
// the pink one: rounder wings, a dark rim, pale windows and a yellow spot
S['ic-pinkfly'] = mirror([
  '.....a..',
  '..kkk.a.',
  '.kPPPk.a',
  'kPpppPkk',
  'kPpwwpPd',
  'kPpwwppd',
  'kDPppppd',
  '.kDDPppd',
  '..kDyPPd',
  '.kPpyyPd',
  'kPpwppkd',
  'kDPpPkkd',
  '.kDPDk.k',
  '..kDk...',
  '...k....',
  '........',
], { k: '#2c1430', a: '#c890b8', P: '#ff6fb4', p: '#ffb0d6', w: '#fff2fa', D: '#c23a84', y: '#ffe27a', d: '#3a2038' });
S['ic-snowman'] = mirror([
  '....kkkk',
  '....kthh',
  '....khhh',
  '....krrr',
  '..kkkkkk',
  '..kthhhh',
  '..kkkkkk',
  '.kwwwwww',
  'kwwwcwww',
  'kwwwcwww',
  'kwwwwwww',
  'kwwcwwww',
  '.kwwwcww',
  '.kswwwwc',
  'krrrssss',
  '.kkkrrrr',
], { k: '#1b2138', h: '#39405e', t: '#5a6488', r: '#e0434f', w: '#eef6ff', s: '#a9c4e6', c: '#232a45' }, { w: 's' });
[[7, 10, '#ffb04a'], [8, 10, '#ff8a2a'], [9, 10, '#ff8a2a'], [10, 10, '#ff8a2a'], [11, 10, '#ff8a2a'], [7, 11, '#d9661a'], [8, 11, '#d9661a'], [9, 11, '#d9661a']].forEach(([x, y, c]) => S['ic-snowman'].set(x, y, c));
// the axolotl: round, smiling, feathery gills (the award badge uses the same picture, see awards.js)
S['ic-axolotl'] = mirror([
  '........',
  '........',
  '..kk.kk.',
  '.kmmkmmk',
  '..kkomkk',
  'kkkkkppp',
  'mmokpppp',
  'kkkppppp',
  'mmopwepp',
  'kkkpeepp',
  '.kkcppkp',
  'mmokpppk',
  'kkk.kppp',
  '....kkkk',
  '........',
  '........',
], { k: '#5c1438', p: '#ffc2dc', s: '#f094bd', m: '#ff4fa0', o: '#ff8a7a', e: '#3a1a5c', w: '#ffffff', c: '#ff8fb6' }, { p: 's' });

/* ---------------- symbols ---------------- */
S['ic-whiteheart'] = grid([
  '................',
  '..kkkk...kkkk...',
  '.khhhhk.kwwwwk..',
  'khhwwwwkwwwwwsk.',
  'khwwwwwwwwwwwsk.',
  'khwwwwwwwwwwwsk.',
  'kwwwwwwwwwwwssk.',
  '.kwwwwwwwwwwsk..',
  '..kwwwwwwwwsk...',
  '...kwwwwwwsk....',
  '....kwwwwsk.....',
  '.....kwwsk......',
  '......ksk.......',
  '.......k........',
  '................',
  '................',
], { k: '#3a3352', w: '#f1ecf7', h: '#ffffff', s: '#b9a9d6' });
const disc = circ(8, 8, 7.2), dotL = rect(7, 4, 9, 6), dotD = rect(7, 11, 9, 13);
const light = and(disc, minus(or(poly([[8, 0], [16, 0], [16, 16], [8, 16]]), circ(8, 12, 3.6)), circ(8, 5, 3.6)));
S['ic-yinyang'] = shaded({
  outline: '#15121f',
  layers: [
    { mask: disc, base: '#3d3759', hi: '#5f5786', sh: '#2c2744' },
    { mask: light, base: '#f2ecdf', flat: true },
    { mask: and(light, minus(disc, circ(7.4, 7.4, 6.8))), base: '#c5b9a6', flat: true },
    { mask: dotL, base: '#f2ecdf', flat: true },
    { mask: dotD, base: '#3d3759', flat: true },
  ],
});
S['ic-rose'] = shaded({
  outline: '#3a0a10',
  layers: [
    { mask: or(circ(8, 7, 5), poly([[2.6, 7], [2, 2.6], [5, 4.6]]), poly([[4.6, 5], [7, 0.4], [9, 4]]), poly([[8, 4], [11.4, 1], [11.6, 5]]), poly([[11, 5], [14.2, 3], [13.2, 8.4]])), base: '#ff8a1f', hi: '#ffd04a', sh: '#f05a14' },
    { mask: seg(8, 11, 7.4, 15, 1.3), base: '#3f9a46', flat: true },
    { mask: ell(10.6, 13.2, 2.1, 1, -0.5), base: '#5fc45a', flat: true },
    { mask: ell(4.8, 13.4, 1.9, 1, 0.5), base: '#3f9a46', flat: true },
    { mask: circ(8, 7.7, 3.9), base: '#b41730', hi: '#dc3a50', sh: '#6e0a1e' },
  ],
  after: (img) => {
    [[7, 6], [8, 6], [9, 7], [9, 8], [8, 9], [7, 9], [6, 8], [6, 7], [10, 5], [5, 9]].forEach(([x, y]) => img.set(x, y, '#6e0a1e'));
    [[7, 7], [8, 7], [6, 5], [7, 5]].forEach(([x, y]) => img.set(x, y, '#e8566a'));
  },
});

/* ---------------- drawn by hand ----------------
   These were redrawn in an editor after the shapes above were written, so the PNG in img/cosmetics/badges/ is the real
   one: it is read back here (for the nameplates that show it) and build.js never writes over it. */
const HAND = ['b-champion', 'b-legend', 'ic-crown', 'ic-gem', 'ic-moon', 'ic-sakura', 'ic-sword'];
for (const id of HAND) {
  const f = path.join(__dirname, '..', '..', 'img', 'cosmetics', 'badges', id + '.png');
  if (fs.existsSync(f)) S[id] = readPng(fs.readFileSync(f));
}
Object.defineProperty(S, 'HAND', { enumerable: false, value: HAND });

module.exports = S;
