// npm run ship -- "what you changed"
//
// Puts your own edits on GitHub (and so on the live site) without touching anything else:
//   1. lists the files you changed, leaving out secrets and the leaderboard files the bot updates every day
//   2. runs the tests and the shop check; if anything fails, nothing is saved
//   3. refreshes the ?v= version stamps so browsers load the new CSS and JS
//   4. asks you to confirm, saves (commits) only those files, pulls in the bot's latest leaderboard update,
//      then pushes
// If something goes wrong it stops and says what to do. Your edits are never thrown away.
'use strict';
const { spawnSync } = require('child_process');
const fs = require('fs');
const readline = require('readline');

const ROOT = require('path').resolve(__dirname, '..');
process.chdir(ROOT);

// Never published, whatever happens: secrets and private tooling.
const SECRET = [/(^|\/)\.env/i, /\.env$/i, /\.local\.json$/i, /cloudflareworker\.js$/i, /\.(pem|key|p12)$/i, /credential/i, /(^|\/)secrets?\./i, /(^|\/)\.claude\//, /(^|\/)secrets\//i];
// Updated every day by the leaderboard bot on GitHub. Your copies are older than GitHub's, so they're left out.
const BOT = ['ap_hunters_data.json', 'max_games_data.json', 'questers_data.json', 'ap_history_archive.json'];
const MAX_MB = 20;

const say = (s = '') => console.log(s);
const stop = (s) => { say('\n✖ ' + s); process.exit(1); };
const git = (...args) => spawnSync('git', args, { encoding: 'utf8' });
const gitOk = (...args) => { const r = git(...args); if (r.status !== 0) throw new Error((r.stderr || r.stdout || '').trim() || 'git ' + args.join(' ') + ' failed'); return r.stdout; };
const ask = (q) => new Promise((res) => { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); rl.question(q, (a) => { rl.close(); res(a.trim()); }); });

// Changed files (modified, new or deleted), as paths. Ignored files never show up here.
function changed() {
  const out = gitOk('status', '--porcelain=v1', '-z', '--untracked-files=all').split('\0').filter(Boolean), files = [];
  for (let i = 0; i < out.length; i++) {
    const code = out[i].slice(0, 2), file = out[i].slice(3);
    if (code[0] === 'R' || code[0] === 'C') i++;   // a rename has its old name next; skip it
    files.push({ file, gone: code.includes('D') });
  }
  return files;
}
function sort(files) {
  const keep = [], secret = [], bot = [], big = [];
  for (const f of files) {
    if (SECRET.some((re) => re.test(f.file))) secret.push(f.file);
    else if (BOT.includes(f.file)) bot.push(f.file);
    else if (!f.gone && fs.existsSync(f.file) && fs.statSync(f.file).isFile() && fs.statSync(f.file).size > MAX_MB * 1024 * 1024) big.push(f.file);
    else keep.push(f.file);
  }
  return { keep, secret, bot, big };
}
function run(label, cmd, args) {
  process.stdout.write(label + '... ');
  const r = spawnSync(cmd, args, { encoding: 'utf8' });
  if (r.status !== 0) { say('failed\n'); say((r.stdout || '').split('\n').filter((l) => /✖|not ok|Error|error/.test(l)).slice(0, 25).join('\n') || r.stderr); stop(label + ' failed, so nothing was saved. Fix it (or ask Claude), then run this again.'); }
  say('ok');
}

(async () => {
  const yes = process.argv.includes('--yes');
  let msg = process.argv.slice(2).filter((a) => a !== '--yes').join(' ').trim();

  if (git('rev-parse', '--is-inside-work-tree').status !== 0) stop('This folder is not the LitStats repository.');
  const branch = gitOk('rev-parse', '--abbrev-ref', 'HEAD').trim();
  if (branch !== 'main') stop(`You're on the branch "${branch}", not main. Switch with: git switch main`);
  if (fs.existsSync('.git/rebase-merge') || fs.existsSync('.git/rebase-apply') || fs.existsSync('.git/MERGE_HEAD')) stop('Git is in the middle of a merge or rebase. Finish or cancel it first (git rebase --abort).');

  let { keep, secret, bot, big } = sort(changed());
  if (secret.length) say('Never published (private): ' + secret.join(', '));
  if (bot.length) say('Left out (the leaderboard bot updates these on GitHub): ' + bot.join(', '));
  if (big.length) say(`Left out (bigger than ${MAX_MB} MB): ` + big.join(', '));
  if (!keep.length) {
    // nothing new, but an earlier run may have saved a change that didn't get pushed
    git('fetch', '-q', 'origin');
    const ahead = +(git('rev-list', '--count', 'origin/main..HEAD').stdout || '0').trim();
    if (!ahead) { say('\nNothing of yours to save. Everything is already on GitHub.'); return; }
    say(`\nNothing new to save, but ${ahead} saved change(s) on this computer haven't been pushed yet.`);
    if (!yes && !/^y(es)?$/i.test(await ask('Push them now? (y/n) '))) stop('Cancelled. Nothing was pushed.');
    return pullPush(`your ${ahead} saved change(s)`);
  }

  say('\nChecking your changes:');
  run('Tests', process.execPath, ['--test', 'tests/*.test.js']);
  run('Shop check', process.execPath, ['scripts/checkshop.js']);
  run('Version stamps', process.execPath, ['scripts/stamp.js']);
  ({ keep } = sort(changed()));   // the stamp may have updated some pages

  say('\nThese files will be saved and pushed:');
  keep.forEach((f) => say('  ' + f));
  if (!msg) msg = await ask('\nDescribe the change in a few words: ');
  if (!msg) stop('A short description is needed, for example: npm run ship -- "tweaked the tips"');
  if (!yes && !/^y(es)?$/i.test(await ask(`\nSave and push these ${keep.length} file(s) as "${msg}"? (y/n) `))) stop('Cancelled. Nothing was saved.');

  gitOk('add', '-A', '--', ...keep);
  gitOk('commit', '-m', msg, '--', ...keep);
  say('\n✔ Saved on this computer.');
  pullPush(`"${msg}"`);
})().catch((e) => stop(e.message));

function pullPush(what) {
  // Bring in the bot's leaderboard updates under yours. --autostash keeps any files you left out safe.
  process.stdout.write('Getting the latest from GitHub... ');
  const pull = git('pull', '--rebase', '--autostash', 'origin', 'main');
  if (pull.status !== 0) {
    git('rebase', '--abort');
    say('failed');
    stop('GitHub has a change to the same lines you edited, so git stopped to be safe. Your work is saved on this computer ' +
      'and nothing was pushed. Ask Claude to "finish pushing my last commit", or run: git pull --rebase origin main');
  }
  say('ok');

  process.stdout.write('Pushing... ');
  const push = git('push', 'origin', 'main');
  if (push.status !== 0) { say('failed'); stop('The push was refused: ' + (push.stderr || '').trim().split('\n').pop() + '\nYour work is saved on this computer. Run this command again in a minute.'); }
  say('ok');
  say(`\n✔ Pushed ${what}. GitHub Pages updates the site in a minute or two; API changes redeploy on Vercel.`);
}
