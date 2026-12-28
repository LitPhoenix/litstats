/* armour-modern.js: melee damage in Minecraft Java 26.1, for the Armor Checker. No page code in here, so the tests can
   run it (tests/armour-modern.test.js). Damage is in health points (2 = one heart). The numbers are the game's own:
     a swing    weapon + Strength (3 a level); a mace adds its smash; a critical hit is x1.5 of all that; then Sharpness
     armor      points lose strength to big hits, and toughness holds them up: clamp(A - hit / (2 + T / 4), A / 5, 20) x 4%
     Breach     takes 15 points off that percentage per level
     Protection 1 a level on each piece (IV is the most), 4% each off what is left, always the same */
(function (root) {
  'use strict';
  const SLOTS = ['helmet', 'chestplate', 'leggings', 'boots'];
  // [helmet, chestplate, leggings, boots], toughness a piece
  const ARMOUR = {
    leather: [[1, 3, 2, 1], 0], copper: [[2, 4, 3, 1], 0], golden: [[2, 5, 3, 1], 0], chainmail: [[2, 5, 4, 1], 0], turtle: [[2, 0, 0, 0], 0],
    iron: [[2, 6, 5, 2], 0], diamond: [[3, 8, 6, 3], 2], netherite: [[3, 8, 6, 3], 3], head: [[0, 0, 0, 0], 0],
  };
  // damage with the player's own 1 included, swings a second
  const WEAPON = {
    sword: { wooden: [4, 1.6], golden: [4, 1.6], stone: [5, 1.6], copper: [5, 1.6], iron: [6, 1.6], diamond: [7, 1.6], netherite: [8, 1.6] },
    axe: { wooden: [7, .8], golden: [7, 1], stone: [9, .8], copper: [9, .8], iron: [9, .9], diamond: [9, 1], netherite: [10, 1] },
    spear: { wooden: [1, 1 / .65], golden: [1, 1 / .95], stone: [2, 1 / .75], copper: [2, 1 / .85], iron: [3, 1 / .95], diamond: [4, 1 / 1.05], netherite: [5, 1 / 1.15] },
    mace: { mace: [6, .6] }, trident: { trident: [9, 1.1] },
  };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const points = (mat, slot) => (ARMOUR[mat] ? ARMOUR[mat][0][SLOTS.indexOf(slot)] : 0);
  const toughness = (mat) => (ARMOUR[mat] ? ARMOUR[mat][1] : 0);
  const takesSharp = (kind) => kind === 'sword' || kind === 'axe' || kind === 'spear';

  /** The three totals of a set ({ helmet: { mat, prot } | null, ... }). */
  function totals(set) {
    let A = 0, T = 0, epf = 0;
    SLOTS.forEach((s) => { const p = set[s]; if (p) { A += points(p.mat, s); T += toughness(p.mat); epf += clamp(p.prot || 0, 0, 4); } });
    return { points: A, toughness: T, epf };
  }
  /** Bonus of a mace smash after falling this many blocks (more than 1.5): 4 a block, then 2, then 1, plus Density. */
  function smash(fall, density) {
    if (!(fall > 1.5)) return 0;
    return (fall <= 3 ? 4 * fall : fall <= 8 ? 12 + 2 * (fall - 3) : 22 + (fall - 8)) + .5 * (density || 0) * fall;
  }
  /** One fully charged swing. A falling mace always lands as a critical hit; a spear's jab never does. */
  function swing(w) {
    const [base, speed] = WEAPON[w.kind][w.mat] || WEAPON.sword.iron, body = base + 3 * (w.strength || 0);
    const sharp = takesSharp(w.kind) && w.sharp ? .5 + .5 * w.sharp : 0, bonus = w.kind === 'mace' ? smash(w.fall, w.density) : 0;
    const crit = (body + bonus) * 1.5 + sharp, normal = bonus ? crit : body + sharp;
    return { normal, crit: w.kind === 'spear' ? null : crit, smash: bonus > 0, breach: w.kind === 'mace' ? w.breach || 0 : 0, ticks: Math.ceil(20 / speed - .5 - 1e-9) };
  }
  /** What is left of a hit after armor, Breach and Protection. */
  function through(damage, t, breach) {
    const held = clamp(t.points - damage / (2 + t.toughness / 4), t.points * .2, 20) / 25;
    return damage * (1 - clamp(held - .15 * (breach || 0), 0, 1)) * (1 - clamp(t.epf, 0, 20) / 25);
  }
  /** A set hit by a weapon (or none: then the most it can block, against a very light hit). */
  function fight(set, w, hp) {
    const t = totals(set);
    if (!w) return { ...t, percent: 100 * (1 - (1 - Math.min(20, t.points) / 25) * (1 - Math.min(20, t.epf) / 25)), hit: null };
    const d = swing(w), per = through(d.normal, t, d.breach), crit = d.crit === null ? null : through(d.crit, t, d.breach);
    const hits = Math.max(1, Math.ceil(hp / per - 1e-9));
    return { ...t, percent: 100 * (1 - per / d.normal), hit: w, dmg: d, per, crit, hits, seconds: d.smash ? null : (hits - 1) * d.ticks / 20 };
  }
  const api = { SLOTS, ARMOUR, WEAPON, points, toughness, takesSharp, totals, smash, swing, through, fight };
  root.ModernArmour = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window === 'object' ? window : globalThis);
