#!/bin/sh
# Functional tests (31 checks) against a local copy of ../public, in the installed Google Chrome.
# Requests to the WordPress API are intercepted, so no real leads are sent.
# First run: (cd tools && npm install)
set -eu
cd "$(dirname "$0")"
PORT="${PORT:-8765}"
python3 -I -m http.server "$PORT" --bind 127.0.0.1 --directory ../public >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER' EXIT
sleep 1
node tools/functest.js "http://127.0.0.1:$PORT/"
