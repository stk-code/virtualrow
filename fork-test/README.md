# Fork test server (stk-code/virtualrow `test` branch only)

**Nothing in this folder belongs upstream.** The `test` branch lives only on the
fork (`stk-code/virtualrow`). Never open a PR from `test`, and never merge `test`
into a feature branch: merges go one way, feature branch → `test`. Feature work is
PR'd from its own branch, which never contains this folder.

## What `test` is

Upstream `dev` plus every branch still waiting for approval upstream, merged
together so they can be tried as one build on a public test server:

- `claude/graphics-overhaul` — the graphics overhaul (draft PR #1650)
- `webxr-support` — Row in VR (behind the `xr` graphics flag: `?gfx=xr` or 🐛 panel)

The list, in merge order, is [`branches.txt`](branches.txt).

## Where it runs

All on the fork owner's own Cloudflare account (free tier), apart from upstream's:

| | Name | URL |
|---|---|---|
| App (static-assets Worker, [`wrangler.web.toml`](wrangler.web.toml)) | `virtualrow-test` | https://virtualrow-test.stk-code.workers.dev/virtualrow/test/ |
| API (Worker, [`wrangler.api.toml`](wrangler.api.toml)) | `virtualrow-api-test` | https://virtualrow-api-test.stk-code.workers.dev |
| Database (D1) | `virtualrow-test` | — |

The app is built like upstream's dev tree (`VITE_DEPLOY_ENV=dev`: 🐛 debug panel and
simulators on) and talks only to the test Worker, so it never reads or writes
upstream dev or production data. Landscape bundles are copied from upstream's
`landscape-bundles` branch to `/virtualrow/test/landscape/` (the app strips only `/app` and `/dev`
from its base when it looks for them; elsewhere every course would ask a guest to sign in).

**Not available on the test server:** sign-in with intervals.icu / Concept2 / Strava.
Their OAuth apps belong upstream and only allow upstream's redirect URIs, and the
test build carries no client IDs. Rows run as a guest (demo row, or the 🐛 simulators,
or a real PM5 over Bluetooth). WebXR needs HTTPS, which `*.workers.dev` provides.

The account's `workers.dev` subdomain is `stk-code` (renamed from the owner's name on
2026-12-26). Cloudflare Pages is not used: `wrangler pages` now delegates to Workers
and refused the project, so the app is a Worker with `[assets]`.

## Commands

```bash
cd workers/api && npx wrangler login && cd -   # once per machine
fork-test/setup.sh       # once: D1, API Worker, secrets; commit the ids and URLs it writes
fork-test/refresh.sh     # merge origin/dev + branches.txt into test, then npm run verify
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push fork test
fork-test/deploy.sh      # build + publish (web | api | both)
```

`refresh.sh` stops at a merge conflict; resolve it, commit, and run it again. When a
branch lands in upstream `dev`, delete its line from `branches.txt`.

## Automatic deploys

[`fork-test-deploy.yml`](../.github/workflows/fork-test-deploy.yml) runs `deploy.sh` on
every push to `test` on the fork. Once: enable workflows on the fork's Actions tab, and
add the repository secrets `CLOUDFLARE_API_TOKEN` (permissions: Workers Scripts edit,
D1 edit, Account Settings read) and `CLOUDFLARE_ACCOUNT_ID`. It does not merge
feature branches: `refresh.sh` still does that, because conflicts need a person.

## Previews of single branches

[`fork-test-previews.yml`](../.github/workflows/fork-test-previews.yml) publishes one
branch without merging it into `test`, at
`https://<name>-virtualrow-test.stk-code.workers.dev/virtualrow/test/`:

| | Name | On | Off |
|---|---|---|---|
| Open upstream PR from this fork | `pr-<number>` | automatic; scheduled every 30 minutes, but GitHub often leaves hours between runs | automatic once the PR closes |
| Any branch | `br-<branch>` | `gh workflow run fork-test-previews.yml -R stk-code/virtualrow -f action=on -f branch=<branch>` | the same with `action=off` |

Run `action=on` again to update a `br-` preview. `action=sync` checks the PRs at once.
Stop all automatic previews with `gh workflow disable fork-test-previews.yml -R stk-code/virtualrow`;
existing ones stay until `node fork-test/previews.mjs remove <name>`.

The fork's default branch must be `test`: GitHub runs schedules and the button only from there.
Previews are public, and use the API and database of `test`, so a branch's own Worker or
migration changes are not in its preview. The API accepts them through [`api-entry.ts`](api-entry.ts).
The free plan keeps 100 previews, and drops the least recently deployed beyond that.

Each `pr-` preview is linked in one comment on its upstream PR, edited on later deploys and
marked as removed once the PR closes. This needs the repository secret `UPSTREAM_COMMENT_TOKEN`
(a classic token with `public_repo`); delete the secret to stop the comments. To get a preview and
its comment right after opening or pushing to a PR, run
`gh workflow run fork-test-previews.yml -R stk-code/virtualrow -f action=sync`.
