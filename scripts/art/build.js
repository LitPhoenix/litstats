// scripts/art/build.js: regenerate the cosmetics art in img/cosmetics/ from sprites.js and scenes.js.
//   node scripts/art/build.js                 write img/cosmetics/badges/*.png and img/cosmetics/plates/*.png
//   node scripts/art/build.js --sheet out.png also write one contact sheet of everything (for reviewing art)
// Award art: only the ids in awards.js are written to img/badges/; any other award art there
// is never touched.
'use strict';
const fs = require('fs');
const path = require('path');
const { Img, png } = require('./raster');
const SPRITES = require('./sprites');
const SCENES = require('./scenes');

const ROOT = path.join(__dirname, '..', '..');
const out = (rel, img) => { const p = path.join(ROOT, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, png(img)); return p; };

const written = [];
// Badges redrawn by hand (sprites.js HAND) are left alone: their PNG is the original.
for (const [id, img] of Object.entries(SPRITES)) if (!SPRITES.HAND.includes(id) || !fs.existsSync(path.join(ROOT, `img/cosmetics/badges/${id}.png`))) written.push(out(`img/cosmetics/badges/${id}.png`, img));
for (const [id, img] of Object.entries(require('./awards'))) written.push(out(`img/badges/${id}.png`, img));
// Nameplates are saved pre-scaled 4x (nearest neighbour), so they stay crisp without CSS image-rendering tricks
// (which would also inherit into player heads and flags on the same row).
const up = (src, s) => { const img = new Img(src.w * s, src.h * s); img.draw(src, 0, 0, s); return img; };
// Scenes are saved solid (no built-in dissolve): the site fades them in with a CSS mask, which looks right on any
// row colour in both light and dark themes.
for (const [id, make] of Object.entries(SCENES)) {
  written.push(out(`img/cosmetics/plates/${id}.png`, up(SCENES.solid(make, 160, 28), 4)));        // rows: 640x112, scaled to the row height
  written.push(out(`img/cosmetics/plates/${id}-card.png`, up(SCENES.solid(make, 128, 56), 4)));   // profile card: 512x224
}
console.log(`wrote ${written.length} images to img/cosmetics/`);

const sheetAt = process.argv.indexOf('--sheet');
if (sheetAt > 0) {
  // badges at 6x on a dark and a light strip, then each nameplate at 2x, then each card at 2x
  const ids = Object.keys(SPRITES), sc = 6, cell = 16 * sc + 12;
  const plates = Object.keys(SCENES);
  const W = Math.max(ids.length * cell + 12, 2 * 160 * 2 + 36), H = 2 * (cell + 12) + plates.length * (56 * 2 + 12) + 12;
  const sheet = new Img(W, H);
  const fill = (x0, y0, w, h, c) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) sheet.set(x, y, c); };
  fill(0, 0, W, H, '#14121a');
  fill(0, cell + 12, W, cell + 12, '#f4f1ee');
  ids.forEach((id, i) => { sheet.draw(SPRITES[id], 12 + i * cell, 12, sc); sheet.draw(SPRITES[id], 12 + i * cell, cell + 24, sc); });
  plates.forEach((id, i) => {
    const y = 2 * (cell + 12) + 12 + i * (56 * 2 + 12);
    fill(12, y, 160 * 2, 56, '#1b1a20'); sheet.draw(SCENES[id](160, 28), 12, y, 2);
    sheet.draw(SCENES[id](128, 56), 24 + 160 * 2, y, 2);
  });
  fs.writeFileSync(process.argv[sheetAt + 1], png(sheet));
  console.log('sheet:', process.argv[sheetAt + 1]);
}
