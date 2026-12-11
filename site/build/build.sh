#!/bin/sh
# Rebuilds ../public from the original page snapshot (input/) and the hand-written sources (src/).
# Requires python3 (standard library only). Files in public/ are overwritten; nothing is deleted.
set -eu
cd "$(dirname "$0")"
python3 -I tools/build.py \
  --html input/home.html \
  --css input/css/d25aee7fd4f7c710.css \
  --css input/css/d805397e2d8df67d.css \
  --assets input/opt_assets \
  --raw input/raw_assets \
  --manifest input/manifest.json \
  --icons input/icons.json \
  --flight input/flight.txt \
  --app-src src/app.src.js \
  --trackers src/trackers.js \
  --home-css src/home.css \
  --swiper input/vendor_dl/swiper-bundle.min.js \
  --copy-source src/copy-source.js \
  --out ../public
