// api/_lib/github.js: saves edits made on the admin page (the shop) to the site's GitHub repo as one commit. That
// commit redeploys the site by itself, like any other push, and shows up in the repo's history (so it can be undone).
// Needs a fine-grained GitHub token for this repo only, with "Contents: Read and write", in the Vercel environment
// as GITHUB_TOKEN. Without a token, local development writes the files straight to disk instead.
'use strict';
const fs = require('fs');
const path = require('path');

const API = 'https://api.github.com';
const BRANCH = 'main';
const repo = () => (process.env.VERCEL_GIT_REPO_OWNER && process.env.VERCEL_GIT_REPO_SLUG
  ? `${process.env.VERCEL_GIT_REPO_OWNER}/${process.env.VERCEL_GIT_REPO_SLUG}` : 'LitPhoenix/litstats');
const token = () => process.env.GITHUB_TOKEN || '';
const deployed = () => !!process.env.VERCEL && process.env.VERCEL_ENV !== 'development';
/** How edits are saved: 'github' (a commit), 'local' (files on this computer) or 'off' (live site without a token). */
const mode = () => (token() ? 'github' : deployed() ? 'off' : 'local');
const ROOT = [path.join(__dirname, '..', '..'), process.cwd()].find((d) => fs.existsSync(path.join(d, 'img', 'cosmetics'))) || process.cwd();
const fail = (msg, status = 502, extra = {}) => Object.assign(new Error(msg), { status, ...extra });

async function gh(method, url, body) {
  const r = await fetch(`${API}/repos/${repo()}${url}`, {
    method,
    headers: { Authorization: `Bearer ${token()}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'litstats-admin', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 404 && method === 'GET' && url.startsWith('/contents/')) return null;
  const j = await r.json().catch(() => ({}));
  if (r.ok) return j;
  if (r.status === 401) throw fail('GitHub refused the token. It may have expired: make a new one and put it in Vercel.', 502, { gh: 401 });
  if (r.status === 403 || r.status === 404) throw fail('The GitHub token is not allowed to change the site. It needs "Contents: Read and write" on this repository.', 502, { gh: r.status });
  throw fail(`GitHub said: ${j.message || 'error ' + r.status}`, 502, { gh: r.status });
}
const contents = (p, ref) => gh('GET', `/contents/${p.split('/').map(encodeURIComponent).join('/')}?ref=${ref}`);

/** Read one text file as it is now (on GitHub, or on disk locally). null if it doesn't exist. */
async function read(p) {
  if (mode() !== 'github') { try { return fs.readFileSync(path.join(ROOT, p), 'utf8'); } catch (e) { return null; } }
  const f = await contents(p, BRANCH);
  return f ? Buffer.from(f.content || '', 'base64').toString('utf8') : null;
}

/**
 * Make one change. build(read) gets the current files and returns { files: [{ path, content }], message, ... }
 * (content null deletes the file). On GitHub it is one commit on main; if someone else pushed meanwhile (the
 * leaderboard update, another edit), build runs again on top of their commit so nothing of theirs is lost.
 */
async function save(build) {
  if (mode() === 'off') throw fail('Saving is off: the site has no GitHub token yet. See "How to turn on saving" on this tab.', 503);
  if (mode() === 'local') {
    const out = await build(read);
    for (const f of out.files) {
      const full = path.join(ROOT, f.path);
      if (f.content === null) { try { fs.unlinkSync(full); } catch (e) {} continue; }
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, f.content);
    }
    return { ...out, where: 'local' };
  }
  for (let attempt = 1; ; attempt++) {
    const head = (await gh('GET', `/git/ref/heads/${BRANCH}`)).object.sha;
    const base = (await gh('GET', `/git/commits/${head}`)).tree.sha;
    const readAt = async (p) => { const f = await contents(p, head); return f ? Buffer.from(f.content || '', 'base64').toString('utf8') : null; };
    const out = await build(readAt);
    if (!out.files.length) return { ...out, where: 'github', commit: head };
    const tree = [];
    for (const f of out.files) {
      if (f.content === null) { if (await contents(f.path, head)) tree.push({ path: f.path, mode: '100644', type: 'blob', sha: null }); continue; }
      const blob = await gh('POST', '/git/blobs', { content: Buffer.from(f.content).toString('base64'), encoding: 'base64' });
      tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    const t = await gh('POST', '/git/trees', { base_tree: base, tree });
    const c = await gh('POST', '/git/commits', { message: out.message, tree: t.sha, parents: [head] });
    try {
      await gh('PATCH', `/git/refs/heads/${BRANCH}`, { sha: c.sha, force: false });
      return { ...out, where: 'github', commit: c.sha };
    } catch (e) {
      if (e.gh !== 422 || attempt >= 3) throw e;           // 422: main moved on while we worked; build again on top of it
    }
  }
}

module.exports = { mode, read, save, repo, BRANCH };
