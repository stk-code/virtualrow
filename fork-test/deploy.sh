#!/usr/bin/env bash
# FORK TEST SERVER ONLY — build the current checkout and publish it to the
# Cloudflare test server: the app (static-assets Worker), the API Worker + D1 migrations.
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
wr() { (cd "$root/workers/api" && npx --no-install wrangler "$@"); }

if [ "$what" = all ] || [ "$what" = api ]; then
  grep -q REPLACE_ME "$here/wrangler.api.toml" && { echo "run fork-test/setup.sh first" >&2; exit 1; }
  [ -d workers/api/node_modules ] || (cd workers/api && npm ci --no-audit --no-fund)
  wr d1 migrations apply virtualrow-test --remote -c "$here/wrangler.api.toml"
  wr deploy -c "$here/wrangler.api.toml" --var "ALLOWED_ORIGINS:${TEST_WEB_URL},http://localhost:5180" --var "TEST_WEB_URL:${TEST_WEB_URL}"
fi

if [ "$what" = all ] || [ "$what" = web ]; then
  "$here/build-site.sh" "$root"
  wr deploy -c "$here/wrangler.web.toml"
  echo "Live: $TEST_WEB_URL$TEST_BASE_PATH/"
fi
