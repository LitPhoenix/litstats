/* renderMiniAvatar(skinImg): a tiny big-headed character drawn from a Minecraft skin, on a 14 by 14 grid with a
   see-through background. skinImg is a loaded image or canvas (64x64, the old 64x32, or a larger copy of either).
   Returns a canvas `scale` times 14 pixels wide (20 unless you pass { scale }). Every cell is one skin pixel picked by
   hand below, never a blend, so it stays crisp at any size. */
(function (root) {
  'use strict';
  const GRID = 14, SHADE = 0.13; // how much darker the parts facing away are
  const run = (n, from) => Array.from({ length: n }, (_, i) => (from || 0) + i);
  const FACE = run(8), SIDE = [0, 2, 4, 6];

  /* Each part: where it goes (x, y), the skin corner of its base layer and its outer layer, and which skin columns and
     rows fill its cells. The side of the head is the one that touches the right edge of the face, so hair and ears line up.
     The chin hangs one cell over the body in front, and the back of the head is level with the far arm. */
  function parts(old, slim) {
    const armFront = slim ? [0, 2] : [0, 3], armSide = [1, 3];
    const sleeve = [1, 4, 10], leg = [2, 11];
    // old skins have one arm and one leg: the other side is the same one mirrored
    const farArm = old ? { at: [44, 20], cols: armFront.slice().reverse() } : { at: [36, 52], over: [52, 52], cols: armFront };
    const farArmSide = old ? { at: [40, 20], cols: armSide.slice().reverse() }
      : { at: [slim ? 39 : 40, 52], over: [slim ? 55 : 56, 52], cols: armSide };
    const farLeg = old ? { at: [4, 20], cols: [3, 1, 0] } : { at: [20, 52], over: [4, 52], cols: [0, 2, 3] };
    return [
      { x: 4, y: 12, at: [4, 20], over: old ? null : [4, 36], cols: [0, 1, 3], rows: leg },
      { x: 7, y: 12, ...farLeg, rows: leg, shadeFrom: 2 },
      { x: 2, y: 9, at: [44, 20], over: old ? null : [44, 36], cols: [1], rows: sleeve },
      { x: 3, y: 9, at: [20, 20], over: old ? null : [20, 36], cols: [0, 1, 3, 4, 6, 7], rows: [0, 4, 9] },
      { x: 9, y: 9, ...farArm, rows: sleeve },
      { x: 11, y: 9, ...farArmSide, rows: sleeve, shadeFrom: 0 },
      { x: 1, y: 1, at: [8, 8], over: [40, 8], cols: FACE, rows: FACE },
      { x: 9, y: 1, at: [16, 8], over: [48, 8], cols: SIDE, rows: FACE, shadeFrom: 0 },
    ];
  }

  /** What the skin's pixels say: slim arms, and an old skin whose hat layer is a solid block (it means "no hat").
      A skin from another site that may not be read is drawn with the usual arms. */
  function inspect(img, unit, old) {
    try {
      const c = document.createElement('canvas'); c.width = 64; c.height = old ? 32 : 64;
      const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0, 64 * unit, c.height * unit, 0, 0, 64, c.height);
      const slim = !old && g.getImageData(54, 20, 1, 1).data[3] === 0;
      let hat = true;
      if (old) { const d = g.getImageData(32, 8, 32, 8).data; hat = false; for (let i = 3; i < d.length; i += 4) if (d[i] < 255) { hat = true; break; } }
      return { slim, hat };
    } catch (e) { return { slim: false, hat: true }; }
  }

  function renderMiniAvatar(skinImg, opts) {
    const w = skinImg.naturalWidth || skinImg.width, h = skinImg.naturalHeight || skinImg.height;
    if (!w || !(h === w || h * 2 === w)) throw new Error('renderMiniAvatar: not a Minecraft skin (' + w + 'x' + h + ').');
    const old = h * 2 === w, unit = w / 64, look = inspect(skinImg, unit, old);
    const small = document.createElement('canvas'); small.width = small.height = GRID;
    const g = small.getContext('2d'); g.imageSmoothingEnabled = false;
    parts(old, look.slim).forEach((p) => {
      const layers = [p.at]; if (p.over && look.hat) layers.push(p.over);
      layers.forEach(([u, v]) => p.rows.forEach((r, j) => p.cols.forEach((c, i) => {
        g.drawImage(skinImg, (u + c) * unit, (v + r) * unit, unit, unit, p.x + i, p.y + j, 1, 1);
      })));
      if (p.shadeFrom != null) {
        g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(0,0,0,' + SHADE + ')';
        g.fillRect(p.x + p.shadeFrom, p.y, p.cols.length - p.shadeFrom, p.rows.length);
        g.globalCompositeOperation = 'source-over';
      }
    });
    const scale = Math.max(1, Math.round((opts && opts.scale) || 20));
    const out = document.createElement('canvas'); out.width = out.height = GRID * scale;
    const o = out.getContext('2d'); o.imageSmoothingEnabled = false; o.drawImage(small, 0, 0, out.width, out.height);
    return out;
  }
  root.renderMiniAvatar = renderMiniAvatar;
})(window);
