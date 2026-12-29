#!/usr/bin/env bash
# FORK TEST SERVER ONLY — build a checkout of the app into fork-test/.site/, the
# folder both the test server (deploy.sh) and the previews (previews.mjs) upload.
#   fork-test/build-site.sh [checkout]   # default: this one
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; src="$(cd "${1:-$here/..}" && pwd)"
# shellcheck source=/dev/null
source "$here/test.env"
cd "$src"
[ -n "$TEST_API_URL" ] || echo "warning: TEST_API_URL empty, the app builds without a Worker" >&2
# Same shape as the dev tree in deploy-pages.yml: debug tools on, own Worker.
NODE_ENV=production BASE_PATH="$TEST_BASE_PATH" VITE_DEPLOY_ENV=dev \
  VITE_BUILD_SHA="$(git rev-parse HEAD)" VITE_API_BASE_URL="$TEST_API_URL" npm run build
git checkout -q -- docs/changelog.html  # prebuild regenerates it; keep the tree clean
site="$here/.site"
rm -rf "$site"; mkdir -p "$site$TEST_BASE_PATH"
cp -r build/. "$site$TEST_BASE_PATH/"
# SPA deep links: a missing path gets the nearest 404.html (not_found_handling),
# which is the app shell (absolute asset URLs), as on GitHub Pages.
cp build/index.html "$site$TEST_BASE_PATH/404.html"
cp build/index.html "$site/404.html"
# Landscape bundles (pre-baked map data; a guest may row only those courses).
# landscapeBundleBaseUrl() strips only /app and /dev from the base, so a
# /virtualrow/test build reads them under /virtualrow/test/landscape/v1/.
# Upstream's branch: `origin` locally, set by the workflows in CI.
landscape="${LANDSCAPE_REMOTE:-origin}"
if git ls-remote --exit-code --heads "$landscape" landscape-bundles >/dev/null 2>&1; then
  git fetch -q --depth 1 "$landscape" landscape-bundles
  mkdir -p "$site$TEST_BASE_PATH/landscape"
  git archive FETCH_HEAD | tar -x -C "$site$TEST_BASE_PATH/landscape"
else
  echo "warning: no landscape bundles at $landscape, guests cannot row the mapped courses" >&2
fi
printf '/ %s/ 302\n' "$TEST_BASE_PATH" > "$site/_redirects"
big="$(find "$site" -type f -size +25M)"
[ -z "$big" ] || { echo "Workers assets refuse files over 25 MiB:" >&2; echo "$big" >&2; exit 1; }
echo "files: $(find "$site" -type f | wc -l) (Workers assets limit 20000 on the free plan)"
