#!/usr/bin/env bash
# deploy.sh — Full deploy pipeline for originalinsurance.net
#
# Usage:
#   bash scripts/deploy.sh            # deploy to production
#   bash scripts/deploy.sh --dry-run  # print what would happen, touch nothing
#
# Must be run from repo root (ois_website/).
# Requires: node, npm, vercel CLI authenticated.

set -euo pipefail

DRY_RUN=false
PREVIEW=false
for arg in "$@"; do
  [[ "$arg" == "--dry-run" ]] && DRY_RUN=true
  [[ "$arg" == "--preview" ]] && PREVIEW=true
done
TARGET=production
$PREVIEW && TARGET=preview

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP_DIR="$REPO_ROOT/original-insurance"
STATIC_OUT="$REPO_ROOT/.vercel/output/static"
PRERENDER_SNAPSHOT=""
cleanup() {
  if [[ -n "$PRERENDER_SNAPSHOT" && -d "$PRERENDER_SNAPSHOT" ]]; then
    case "$PRERENDER_SNAPSHOT" in "$REPO_ROOT"/output/release-readiness/prerender.*) rm -rf -- "$PRERENDER_SNAPSHOT" ;; *) fail "Unexpected snapshot path; preserving it" ;; esac
  fi
}
trap cleanup EXIT

log()  { echo "  $*"; }
ok()   { echo "  ✓ $*"; }
fail() { echo "  ✗ $*" >&2; exit 1; }
dryrun() { echo "  [dry-run] would: $*"; }

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  originalinsurance.net deploy pipeline"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# ── Step 0: Require clean working tree ──────────────────────────────────────
log "Checking working tree is clean..."
if [[ -n "$(git -C "$REPO_ROOT" status --porcelain)" ]]; then
  if $PREVIEW; then
    log "Preview uses the current working source; production still requires a clean commit."
  else
    fail "Working tree has uncommitted changes. Commit or stash before deploying."
  fi
fi
ok "Source check complete for $TARGET"

# ── Step 1: SEO lint ────────────────────────────────────────────────────────
log "Running SEO lint..."
if $DRY_RUN; then
  dryrun "cd $APP_DIR && node scripts/seo-lint.mjs"
else
  cd "$APP_DIR"
  node scripts/seo-lint.mjs || fail "SEO lint failed — fix issues before deploying"
  ok "SEO lint passed"
fi

# ── Step 2: npm build (Astro type checking + static HTML + optimized images) ─────────────
log "Building Astro static pages and optimized assets..."
if $DRY_RUN; then
  dryrun "Build for $TARGET and verify production contact delivery settings before publishing"
else
  if $PREVIEW; then
    cd "$APP_DIR"
    npm run build || fail "Preview build failed"
  else
    # Check the published OIS inbox and staff email configuration before taking the HTML snapshot.
    cd "$REPO_ROOT"
    # Use the same public form settings for static quote links and the redirect.
    quote_env=(OIS_QUOTZAL_PUBLIC_FORM_ENABLED=true OIS_QUOTZAL_AGENCY=original-insurance OIS_QUOTZAL_ORIGIN=https://quotzal.com)
    env "${quote_env[@]}" vercel env run --environment production -- npm --prefix original-insurance run build:production \
      || fail "Production build or contact configuration check failed"
    grep -q 'data-direct-quotes="enabled"' "$APP_DIR/dist/index.html" || fail "Public quote navigation is missing"
  fi
  cd "$APP_DIR"
  mkdir -p "$REPO_ROOT/output/release-readiness"
  PRERENDER_SNAPSHOT="$(mktemp -d "$REPO_ROOT/output/release-readiness/prerender.XXXXXX")"
  cp -R "$APP_DIR/dist/." "$PRERENDER_SNAPSHOT/"
  ok "Build complete — prerendered pages saved in dist/"
fi

# ── Step 3: Schema validation ────────────────────────────────────────────────
log "Validating schema on prerendered HTML..."
if $DRY_RUN; then
  dryrun "cd $APP_DIR && node scripts/validate-schema.mjs"
else
  cd "$APP_DIR"
  node scripts/validate-schema.mjs || fail "Schema validation failed — fix before deploying"
  ok "Schema validation passed"
fi

# ── Step 4: vercel build (creates .vercel/output structure) ──────────────────
log "Running vercel build --target $TARGET (creates deployment routing)..."
if $DRY_RUN; then
  dryrun "cd $REPO_ROOT && vercel build --target $TARGET --yes"
else
  cd "$REPO_ROOT"
  vercel build --target "$TARGET" --yes >/dev/null || fail "vercel build failed"
  ok "Vercel output structure created"
fi

# Bundle traced Node function modules before any deployment. This catches native
# ESM resolution errors that Vite/Astro source checks cannot detect.
log "Bundling generated Node handlers and verifying intake runtime..."
if $DRY_RUN; then
  dryrun "node scripts/bundle-vercel-functions.mjs && node scripts/qa-prebuilt-intake.mjs"
else
  node "$REPO_ROOT/scripts/bundle-vercel-functions.mjs" || fail "Function bundling failed"
  node "$REPO_ROOT/scripts/qa-prebuilt-intake.mjs" || fail "Native intake runtime check failed"
  ok "Generated Node handlers load without source-resolution dependencies"
fi

# ── Step 5: Copy prerendered HTML into Vercel output ─────────────────────────
log "Copying prerendered pages into .vercel/output/static/..."
COPIED=0
if $DRY_RUN; then
  find "$APP_DIR/dist" -mindepth 2 -name "index.html" | while read -r f; do
    reldir="${f#$APP_DIR/dist/}"
    reldir="${reldir%/index.html}"
    dryrun "mkdir -p $STATIC_OUT/$reldir && cp $f $STATIC_OUT/$reldir/index.html"
  done
else
  [[ -n "$PRERENDER_SNAPSHOT" && -d "$PRERENDER_SNAPSHOT" ]] || fail "Prerender snapshot missing"
  # Copy prerendered subdirectory pages (about/, faq/, insurance/*, etc.)
  # Note: use snapshot prefix in path stripping since Vercel build can rewrite app dist.
  while IFS= read -r -d '' f; do
    reldir="${f#$PRERENDER_SNAPSHOT/}"
    reldir="${reldir%/index.html}"
    mkdir -p "$STATIC_OUT/$reldir"
    cp "$f" "$STATIC_OUT/$reldir/index.html"
    COPIED=$((COPIED + 1))
  done < <(find "$PRERENDER_SNAPSHOT" -mindepth 2 -name "index.html" -print0)
  # Publish the exact validated build, including hashed Astro assets and 404.html.
  cp -R "$PRERENDER_SNAPSHOT/." "$STATIC_OUT/"
  # Also copy sitemap and robots (may have been updated by build)
  cp "$PRERENDER_SNAPSHOT/sitemap.xml" "$STATIC_OUT/sitemap.xml"
  cp "$PRERENDER_SNAPSHOT/robots.txt"  "$STATIC_OUT/robots.txt"
  ok "Copied $COPIED prerendered pages + root + sitemap + robots.txt"

  # Build Output API does not automatically expose route/index.html at /route.
  # Register each prerendered file at its no-trailing-slash canonical path.
  node "$REPO_ROOT/scripts/configure-vercel-output.mjs" \
    "$REPO_ROOT/.vercel/output/config.json" "$STATIC_OUT" \
    || fail "Failed to configure canonical prerendered output paths"
  ok "Canonical prerendered output paths registered"
fi

# ── Step 6: Deploy to production ─────────────────────────────────────────────
log "Deploying to $TARGET..."
if $DRY_RUN; then
  dryrun "cd $REPO_ROOT && vercel deploy --prebuilt --environment $TARGET"
  echo ""
  echo "  Dry-run complete. No changes made."
  echo ""
  exit 0
fi

cd "$REPO_ROOT"
if $PREVIEW; then
  # The preview launcher supplies only reviewed public routing settings, never credentials.
  [[ -n "${OIS_QUOTZAL_PREVIEW_ORIGIN:-}" ]] || fail "Preview Quotzal origin is required"
  DEPLOY_OUTPUT=$(vercel deploy --prebuilt --environment preview --yes --json \
    --env "OIS_QUOTZAL_ORIGIN=$OIS_QUOTZAL_PREVIEW_ORIGIN" \
    --env "OIS_QUOTZAL_PREVIEW_ORIGIN=$OIS_QUOTZAL_PREVIEW_ORIGIN" \
    --env "OIS_QUOTZAL_PREVIEW_AGENCY=${OIS_QUOTZAL_PREVIEW_AGENCY:-ois-practice}" \
    --env OIS_QUOTZAL_PUBLIC_FORM_ENABLED=true \
    --env OIS_QUOTZAL_STAFF_REDIRECT_ENABLED=true \
    --env OIS_QUOTZAL_LEGACY_WRITES_PAUSED=true)
  mkdir -p "$REPO_ROOT/output/release-readiness"
  printf '%s\n' "$DEPLOY_OUTPUT" > "$REPO_ROOT/output/release-readiness/ois-preview-deploy.json"
  ok "Protected preview deployed. Run the authenticated hosted journey checks before accepting it."
  exit 0
fi
quote_args=()
for setting in "${quote_env[@]}"; do quote_args+=(--env "$setting"); done
DEPLOY_OUTPUT=$(vercel deploy --prebuilt --prod --yes --json "${quote_args[@]}" --env OIS_QUOTZAL_STAFF_REDIRECT_ENABLED=true --env OIS_QUOTZAL_LEGACY_WRITES_PAUSED=true) || fail "Vercel production deployment failed"
mkdir -p "$REPO_ROOT/output/release-readiness"
DEPLOY_RECEIPT="$REPO_ROOT/output/release-readiness/ois-production-deploy.json"
printf '%s\n' "$DEPLOY_OUTPUT" > "$DEPLOY_RECEIPT"
DEPLOY_URL=$(node -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).deployment;if(!d||d.readyState!=="READY"||!d.url)process.exit(1);console.log(d.url)' "$DEPLOY_RECEIPT") || fail "Vercel did not return a ready deployment receipt"
ok "Deployed: $DEPLOY_URL"

# ── Step 7: Wait for CDN and verify ──────────────────────────────────────────
log "Waiting for CDN propagation..."
PROD="https://originalinsurance.net"
MAX_WAIT=120
ELAPSED=0
while [[ $ELAPSED -lt $MAX_WAIT ]]; do
  AGE=$(curl -sI "$PROD/" | grep -oE 'Age: [0-9]+' | grep -oE '[0-9]+' || echo "999")
  if [[ "${AGE:-999}" -lt 30 ]]; then
    ok "CDN updated (Age: ${AGE}s)"
    break
  fi
  sleep 8
  ELAPSED=$((ELAPSED + 8))
done
if [[ $ELAPSED -ge $MAX_WAIT ]]; then
  log "Warning: CDN did not show low Age within ${MAX_WAIT}s — verifying anyway"
fi

log "Running verification checks..."
bash "$REPO_ROOT/scripts/verify-live.sh" || fail "Live verification failed — deployment may have issues"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅ Deploy complete: $PROD"
echo "     Deployment URL: $DEPLOY_URL"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
