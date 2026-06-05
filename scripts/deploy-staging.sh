#!/usr/bin/env bash
# Deploy the STAGING site to GitHub Pages (gh-pages branch of the site repo).
# Builds dist-staging/ (banner + noindex, see build-staging.mjs) and force-pushes
# it as an orphan gh-pages branch. Idempotent: re-run any time public/ changes.
#
# Interim staging only (SPA-12). Production (custom domain) lands via SPA-15.
set -euo pipefail

REPO_REMOTE="${SITE_REMOTE:-git@github.com:cylon4b9/spacely-sprockets-site.git}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

node scripts/build-staging.mjs

TMP="$(mktemp -d)"
cp -r dist-staging/. "$TMP"/
cd "$TMP"
git init -q
git checkout -q -b gh-pages
git -c user.email="cto@spacely.local" -c user.name="CTO" add -A
git -c user.email="cto@spacely.local" -c user.name="CTO" commit -q -m "deploy: staging site — labeled internal preview, noindex (SPA-12)

Co-Authored-By: Paperclip <noreply@paperclip.ing>"
git remote add origin "$REPO_REMOTE"
git push -f -q origin gh-pages
cd "$ROOT"
rm -rf "$TMP"
echo "deployed staging -> gh-pages on $REPO_REMOTE"
