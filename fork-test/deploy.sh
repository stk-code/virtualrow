#!/usr/bin/env bash
# FORK TEST SERVER ONLY — build the current checkout and publish it to the
# Cloudflare test server: the app on Pages, the API Worker + D1 migrations.
#   fork-test/deploy.sh          # both
#   fork-test/deploy.sh web      # app only
#   fork-test/deploy.sh api      # Worker + migrations only
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; root="$(dirname "$here")"
# shellcheck source=/dev/null
source "$here/test.env"
what="${1:-all}"
cd "$root"
[ -z "$(git status --porcelain -- src workers db public)" ] \
  || echo "warning: uncommitted changes in src/workers/db/public are deployed too" >&2
sha="$(git rev-parse HEAD)"
wr() { (cd "$root/workers/api" && npx --no-install wrangler "$@"); }

if [ "$what" = all ] || [ "$what" = api ]; then
  grep -q REPLACE_ME "$here/wrangler.api.toml" && { echo "run fork-test/setup.sh first" >&2; exit 1; }
  [ -d workers/api/node_modules ] || (cd workers/api && npm ci --no-audit --no-fund)
  wr d1 migrations apply virtualrow-test --remote -c "$here/wrangler.api.toml"
  wr deploy -c "$here/wrangler.api.toml"
fi

if [ "$what" = all ] || [ "$what" = web ]; then
  [ -n "$TEST_API_URL" ] || echo "warning: TEST_API_URL empty, the app builds without a Worker" >&2
  # Same shape as the dev tree in deploy-pages.yml: debug tools on, own Worker.
  NODE_ENV=production BASE_PATH="$TEST_BASE_PATH" VITE_DEPLOY_ENV=dev \
    VITE_BUILD_SHA="$sha" VITE_API_BASE_URL="$TEST_API_URL" npm run build
  git checkout -q -- docs/changelog.html  # prebuild regenerates it; keep the tree clean
  site="$(mktemp -d)"; trap 'rm -rf "$site"' EXIT
  mkdir -p "$site$TEST_BASE_PATH"
  cp -r build/. "$site$TEST_BASE_PATH/"
  # SPA deep links: Pages serves the nearest 404.html for a missing path,
  # which is the app shell (absolute asset URLs), as GitHub Pages does.
  cp build/index.html "$site$TEST_BASE_PATH/404.html"
  cp build/index.html "$site/404.html"
  # Landscape bundles sit beside the app (/virtualrow/landscape/v1/), as on GitHub Pages.
  if git ls-remote --exit-code --heads origin landscape-bundles >/dev/null 2>&1; then
    git fetch -q --depth 1 origin landscape-bundles
    mkdir -p "$site$(dirname "$TEST_BASE_PATH")/landscape"
    git archive FETCH_HEAD | tar -x -C "$site$(dirname "$TEST_BASE_PATH")/landscape"
  fi
  printf '/ %s/ 302\n' "$TEST_BASE_PATH" > "$site/_redirects"
  big="$(find "$site" -type f -size +25M)"
  [ -z "$big" ] || { echo "Pages refuses files over 25 MiB:" >&2; echo "$big" >&2; exit 1; }
  echo "files: $(find "$site" -type f | wc -l) (Pages limit 20000)"
  wr pages deploy "$site" --project-name "$CF_PAGES_PROJECT" --branch main \
    --commit-hash "$sha" --commit-message "test $(git log -1 --format=%s | cut -c1-60)" --commit-dirty=true
  echo "Live: https://$CF_PAGES_PROJECT.pages.dev$TEST_BASE_PATH/"
fi
