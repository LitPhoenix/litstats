// The colours of FKDR and win/loss on /megawalls: strictly above each value, on the exact number and not the rounded one.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'megawalls.js'), 'utf8');
const from = src.indexOf('  const ratio = (a, b)'), to = src.indexOf('\n', src.indexOf('  const good = (kind, a, b)'));
const { goodCls, good } = new Function(src.slice(from, to) + '\nreturn { goodCls, good };')();

test('each step starts just above its value', () => {
  for (const [kind, steps] of [['fkdr', [1, 2, 4, 8]], ['wlr', [.33, .5, .85, 1.2]]]) steps.forEach((v, i) => {
    assert.equal(goodCls(kind, v), i ? 'good-' + (i - 1) : 'good-low', `${kind} at ${v}`);
    assert.equal(goodCls(kind, v + .001), 'good-' + i, `${kind} above ${v}`);
  });
});

test('no games, and never lost, do not break it', () => {
  assert.equal(good('fkdr', undefined, undefined), '<span class="good-low">0.00</span>');
  assert.equal(good('fkdr', 9, 0), '<span class="good-3">9.00</span>');
  assert.equal(good('wlr', 1, 3), '<span class="good-0">0.33</span>');
});
