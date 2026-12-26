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
| App (Cloudflare Pages) | `virtualrow-test` | https://virtualrow-test.pages.dev/virtualrow/test/ |
| API (Worker) | `virtualrow-api-test` | `TEST_API_URL` in [`test.env`](test.env) |
| Database (D1) | `virtualrow-test` | — |

The app is built like upstream's dev tree (`VITE_DEPLOY_ENV=dev`: 🐛 debug panel and
simulators on) and talks only to the test Worker, so it never reads or writes
upstream dev or production data. Landscape bundles are copied from upstream's
`landscape-bundles` branch to `/virtualrow/landscape/`, as on GitHub Pages.

**Not available on the test server:** sign-in with intervals.icu / Concept2 / Strava.
Their OAuth apps belong upstream and only allow upstream's redirect URIs, and the
test build carries no client IDs. Rows run as a guest (demo row, or the 🐛 simulators,
or a real PM5 over Bluetooth). WebXR needs HTTPS, which `*.pages.dev` provides.

## Commands

```bash
cd workers/api && npx wrangler login && cd -   # once per machine
fork-test/setup.sh       # once: D1, Pages project, Worker, secrets; commit the ids it writes
fork-test/refresh.sh     # merge origin/dev + branches.txt into test, then npm run verify
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push fork test
fork-test/deploy.sh      # build + publish (web | api | both)
```

`refresh.sh` stops at a merge conflict; resolve it, commit, and run it again. When a
branch lands in upstream `dev`, delete its line from `branches.txt`.
