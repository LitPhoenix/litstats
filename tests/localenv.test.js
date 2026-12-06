// api/_lib/localenv.js: .env.local is read under `vercel dev` (which never reads it itself), and nowhere else.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const L = require('../api/_lib/localenv');

function tmpDir(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-env-'));
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
  return dir;
}
function withEnv(vars, fn) {
  const before = {};
  for (const k of Object.keys(vars)) { before[k] = process.env[k]; if (vars[k] === undefined) delete process.env[k]; else process.env[k] = vars[k]; }
  try { return fn(); } finally { for (const [k, v] of Object.entries(before)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } }
}

test('parses KEY=value lines, quotes, export and comments', () => {
  assert.deepEqual(L.parse('# note\nA=1\nexport B="two words"\n  C = \'x\'  \nnot a line\n'), { A: '1', B: 'two words', C: 'x' });
});

test('under vercel dev: fills missing keys, .env.local wins, real environment values are never overridden', () => {
  L._reset();
  const dir = tmpDir({ '.env.development.local': 'LSX_ONE=old\nLSX_TWO=dev\n', '.env.local': 'LSX_ONE=new\nLSX_KEEP=file\n' });
  withEnv({ NOW_REGION: 'dev1', LSX_ONE: undefined, LSX_TWO: undefined, LSX_KEEP: 'real' }, () => {
    L.load([dir]);
    assert.equal(process.env.LSX_ONE, 'new');
    assert.equal(process.env.LSX_TWO, 'dev');
    assert.equal(process.env.LSX_KEEP, 'real');
    // an edit is picked up on the next call, no restart
    fs.writeFileSync(path.join(dir, '.env.local'), 'LSX_ONE=edited\n');
    const t = new Date(Date.now() + 5000); fs.utimesSync(path.join(dir, '.env.local'), t, t);
    L.load([dir]);
    assert.equal(process.env.LSX_ONE, 'edited');
    delete process.env.LSX_ONE; delete process.env.LSX_TWO;
  });
});

test('does nothing outside vercel dev (tests, scripts, production)', () => {
  L._reset();
  const dir = tmpDir({ '.env.local': 'LSX_NOPE=1\n' });
  withEnv({ NOW_REGION: undefined, VERCEL_REGION: undefined, VERCEL_ENV: 'production', LSX_NOPE: undefined }, () => {
    assert.deepEqual(L.load([dir]), []);
    assert.equal(process.env.LSX_NOPE, undefined);
  });
  withEnv({ NOW_REGION: undefined, VERCEL_REGION: undefined, VERCEL_ENV: undefined, LSX_NOPE: undefined }, () => {
    assert.deepEqual(L.load([dir]), []);
  });
});
