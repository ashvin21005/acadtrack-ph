#!/usr/bin/env bash
set -euo pipefail
# Isolate test builds from production credentials, including .env.local.
export VITE_SUPABASE_URL="" VITE_SUPABASE_PUBLISHABLE_KEY=""
if [[ ${1:-} != --built ]]; then
  node_modules/.bin/vite build --mode demo --outDir dist-demo
  VITE_SUPABASE_URL=https://qa.invalid VITE_SUPABASE_PUBLISHABLE_KEY=test-only node_modules/.bin/vite build --outDir dist-qa
fi
python3 -m http.server 5173 -b 127.0.0.1 -d dist-demo >/dev/null 2>&1 & demo=$!
python3 -m http.server 5197 -b 127.0.0.1 -d dist-demo >/dev/null 2>&1 & seed=$!
python3 -m http.server 5198 -b 127.0.0.1 -d dist-qa >/dev/null 2>&1 & qa=$!
trap 'kill "$demo" "$seed" "$qa" 2>/dev/null || true' EXIT
sleep 1
kill -0 "$demo" "$seed" "$qa"
export DEMO_URL=http://127.0.0.1:5173
for suite in frontend desktop calendar-exam responsive regression cloud-sync workspace;do
  node "tests/$suite.mjs"
done
