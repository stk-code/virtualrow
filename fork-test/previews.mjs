#!/usr/bin/env node
// FORK TEST SERVER ONLY — previews of single branches, beside the test server.
//   node fork-test/previews.mjs plan sync            # one preview per open upstream PR from the fork
//   node fork-test/previews.mjs plan on|off <branch> # one branch, by hand
//   node fork-test/previews.mjs deploy <name> <sha>  # upload fork-test/.site as preview <name>
//   node fork-test/previews.mjs remove <name>
//   node fork-test/previews.mjs comments [removed…]  # the preview link on each upstream PR
// `plan` prints {deploy: [{name, ref, sha}], remove: [name]}; the workflow acts on it.
import { spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const UPSTREAM = 'maximum-trainer/virtualrow';
const FORK = 'stk-code/virtualrow';
const WORKER = 'virtualrow-test';
const here = dirname(fileURLToPath(import.meta.url));

/** `<name>-virtualrow-test` is one DNS label, so at most 63 characters. */
export const branchPreviewName = (branch) => {
  const slug = branch.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 63 - `br--${WORKER}`.length);
  return `br-${slug.replace(/^-+|-+$/g, '')}`;
};

/**
 * What `sync` changes. Only `pr-<number>` previews are its own: one switched on
 * by hand (`br-…`) stays until it is switched off by hand.
 * @param pulls open upstream PRs from the fork: {number, ref, sha}
 * @param previews existing previews: {name, sha}
 */
export const planSync = (pulls, previews) => {
  const live = new Map(previews.map((p) => [p.name, p.sha]));
  const wanted = pulls.map((p) => ({ name: `pr-${p.number}`, ref: p.ref, sha: p.sha }));
  const names = new Set(wanted.map((w) => w.name));
  return {
    deploy: wanted.filter((w) => live.get(w.name) !== w.sha),
    remove: previews.map((p) => p.name).filter((n) => /^pr-\d+$/.test(n) && !names.has(n)),
  };
};

const MARKER = '<!-- fork-test-preview -->';

export const liveComment = (url, sha) => `${MARKER}
**Preview:** ${url}

Built from ${sha}. Unofficial test build from the fork: shared test database, no sign-in. Updated when the PR changes, removed when it closes.`;

export const removedComment = `${MARKER}
**Preview removed**, because this PR is closed.`;

/** Create, edit or leave alone: one comment per PR, and only ever our own. */
export const planComment = (comments, login, body, { create }) => {
  const own = comments.find((c) => c.user?.login === login && c.body?.startsWith(MARKER));
  if (!own) return create ? { method: 'POST' } : null;
  return own.body.replace(/\r\n/g, '\n') === body ? null : { method: 'PATCH', id: own.id };
};

const getJson = async (url, token, init = {}) => {
  const res = await fetch(url, {
    ...init,
    headers: { 'User-Agent': 'fork-test', ...(token && { Authorization: `Bearer ${token}` }) },
  });
  // Any failure stops the run: an unread PR list must never look like "no PRs".
  if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
  return res.json();
};

const allPages = async (url, token, pick) => {
  const all = [];
  for (let page = 1; ; page += 1) {
    const items = pick(await getJson(`${url}${url.includes('?') ? '&' : '?'}per_page=100&page=${page}`, token));
    all.push(...items);
    if (items.length < 100) return all;
  }
};

const openPulls = async () =>
  (await allPages(`https://api.github.com/repos/${UPSTREAM}/pulls?state=open`, process.env.GITHUB_TOKEN, (r) => r))
    .filter((p) => p.head.repo?.full_name === FORK)
    .map((p) => ({ number: p.number, ref: p.head.ref, sha: p.head.sha }));

const existingPreviews = async () => {
  const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account } = process.env;
  if (!token || !account) throw new Error('set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID');
  const base = `https://api.cloudflare.com/client/v4/accounts/${account}/workers/workers/${WORKER}/previews`;
  const list = await allPages(base, token, (r) => r.result);
  return Promise.all(
    list.map(async ({ name, urls }) => {
      // A preview whose upload failed has no deployment: treat it as out of date.
      const latest = await getJson(`${base}/${encodeURIComponent(name)}/deployments/latest`, token).catch(() => null);
      return { name, url: urls?.[0], sha: latest?.result?.annotations?.['workers/tag'] ?? null };
    }),
  );
};

const plan = async (action, branch) => {
  if (action === 'sync') return planSync(await openPulls(), await existingPreviews());
  if (!branch) throw new Error(`${action} needs a branch`);
  const name = branchPreviewName(branch);
  if (action === 'off') return { deploy: [], remove: [name] };
  if (action !== 'on') throw new Error(`unknown action ${action}`);
  const head = await getJson(`https://api.github.com/repos/${FORK}/commits/${encodeURIComponent(branch)}`, process.env.GITHUB_TOKEN);
  return { deploy: [{ name, ref: branch, sha: head.sha }], remove: [] };
};

const wrangler = (args) => {
  const run = spawnSync('npx', ['--no-install', 'wrangler', ...args, '-c', join(here, 'wrangler.web.toml')], {
    cwd: join(here, '../workers/api'),
    encoding: 'utf8',
    env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' },
  });
  if (run.status !== 0) throw new Error(`wrangler ${args.join(' ')} failed:\n${run.stderr}`);
  return run.stdout;
};

const summary = (text) => {
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
};

const basePath = () => /^TEST_BASE_PATH=(.*)$/m.exec(readFileSync(join(here, 'test.env'), 'utf8'))[1];

const deploy = (name, sha) => {
  // The JSON names the account's email address and CI logs are public: print the URL only.
  const out = wrangler(['preview', '--name', name, '--tag', sha, '--json']);
  const url = JSON.parse(out.slice(out.indexOf('{'))).preview.urls[0];
  summary(`Preview of ${sha.slice(0, 8)}: ${url}${basePath()}/ (unofficial test build, shared test database, no sign-in)`);
};

const remove = (name) => {
  wrangler(['preview', 'delete', '--name', name, '--skip-confirmation']);
  summary(`Removed preview ${name}`);
};

// Compares every open PR with its preview, so a comment that failed once, or a
// preview older than this feature, is caught up on the next run.
const comments = async (removed) => {
  const token = process.env.UPSTREAM_COMMENT_TOKEN;
  if (!token) return summary('No UPSTREAM_COMMENT_TOKEN: PR comments skipped');
  const api = 'https://api.github.com';
  const { login } = await getJson(`${api}/user`, token);
  const previews = new Map((await existingPreviews()).map((p) => [p.name, p]));
  const wanted = [
    ...(await openPulls()).flatMap(({ number }) => {
      const p = previews.get(`pr-${number}`);
      return p?.sha && p.url ? [{ number, body: liveComment(`${p.url}${basePath()}/`, p.sha), create: true }] : [];
    }),
    ...removed.filter((n) => /^pr-\d+$/.test(n)).map((n) => ({ number: Number(n.slice(3)), body: removedComment, create: false })),
  ];
  for (const { number, body, create } of wanted) {
    try {
      const thread = `${api}/repos/${UPSTREAM}/issues/${number}/comments`;
      const step = planComment(await allPages(thread, token, (r) => r), login, body, { create });
      if (!step) continue;
      const url = step.id ? `${api}/repos/${UPSTREAM}/issues/comments/${step.id}` : thread;
      await getJson(url, token, { method: step.method, body: JSON.stringify({ body }) });
      summary(`${step.id ? 'Updated' : 'Posted'} the preview comment on PR ${number}`);
    } catch (error) {
      // One locked PR must not keep the others from their comment.
      summary(`Comment on PR ${number} failed: ${error.message}`);
      process.exitCode = 1;
    }
  }
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, a, b] = process.argv.slice(2);
  if (command === 'plan') console.log(JSON.stringify(await plan(a, b)));
  else if (command === 'deploy' && a && b) deploy(a, b);
  else if (command === 'remove' && a) remove(a);
  else if (command === 'comments') await comments([a, b, ...process.argv.slice(5)].filter(Boolean));
  else throw new Error('usage: previews.mjs plan sync|on|off [branch] | deploy <name> <sha> | remove <name> | comments [removed…]');
}
