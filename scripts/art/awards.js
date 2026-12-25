// scripts/art/awards.js: pixel art for award badges that ship with the site (img/badges/<id>.png).
// build.js writes these ids only; any other art in img/badges/ is never touched.
// To hand-draw one of these instead, delete its entry here and overwrite the PNG.
'use strict';
const { shaded, poly, seg } = require('./raster');
const SPRITES = require('./sprites');

const A = {};
// Founder: the gold medal on a red and blue ribbon (same art the old shop badge used)
A.founder = SPRITES['b-founder'];
// Axolotl: the same one the shop sells
A.axolotl = SPRITES['ic-axolotl'];
// Contributor: a diamond pickaxe, for everyone who helped build LitStats
A.contributor = shaded({
  outline: '#0b2233',
  layers: [
    { mask: seg(2.6, 13.4, 10.4, 5.6, 1.35), base: '#9a6a32', hi: '#c08b48', sh: '#6e4a20' },
    { mask: poly([[4.6, 1.4], [8.8, 0.9], [12.4, 2.2], [14.4, 5.6], [15, 10.2], [12.9, 10.4], [12.2, 7.2], [10.6, 4.8], [8.4, 3.5], [4.8, 3.4]]), base: '#4fd6ff', hi: '#b3f1ff', sh: '#1e93c9' },
  ],
  after: (img) => { img.set(9, 2, '#e6fbff'); img.set(12, 4, '#e6fbff'); },
});

module.exports = A;
