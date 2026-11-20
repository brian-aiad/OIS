# Original Insurance Website - Codex Instructions

<!-- AI_BRAIN_STANDARD:BEGIN -->
## Shared AI context and working standard

The single maintained project context is in OneDrive's `Downloads/AI_Brain`:
- Windows: `%USERPROFILE%\OneDrive\Downloads\AI_Brain`
- Mac: `~/Library/CloudStorage/OneDrive-Personal/Downloads/AI_Brain`

Before work, read `START_HERE.md`, `WORKFLOW.md`, and `Projects/original-insurance/CONTEXT.md` in that brain. Follow this repository's technical and release rules as well.

Reuse the existing real checkout: Windows `%USERPROFILE%/Desktop/Projects/ois_website`; Mac `~/Code/Projects/ois_website`. Inspect branch, remotes, and local changes, preserve unfinished work, fetch the existing origin, and reconcile the intended shared branch safely. Do not create another permanent clone for an iteration.

After meaningful work, run the required and relevant checks, commit and push according to the user's authorization, then update the shared project `CONTEXT.md` with date/device, verified result, branch/commit, checks, remaining work, and next step. Verify receiving-device source and note contents before claiming synchronization.

Keep current handoff and status in the shared brain; dated repository notes are historical evidence and implementation references. Keep credentials and private operational data out of Git and shared notes. If OneDrive is unavailable, preserve local work and report the pending context update without creating another authoritative brain.
<!-- AI_BRAIN_STANDARD:END -->

Codex and Claude share this repo. Read `docs/AI_WORKFLOW.md` before changing code, SEO routing, deployment scripts, or generated assets.

Critical rules:

- App directory: `original-insurance/`
- Repo-root scripts: `scripts/deploy.sh`, `scripts/verify-live.sh`
- Dev server: `cd original-insurance && npm run dev` on port `3002`
- Local validation: `npm run lint`, `npm run seo-lint`, `npm run build`, `npm run validate:schema`
- Deploy only through `bash scripts/deploy.sh` from the repo root. Do not rely on GitHub/Vercel push deploys for this site.
- Canonical paths do not use trailing slashes. Explicit trailing-slash redirects in `original-insurance/vercel.json` are intentional.
- `?q=` URLs are stripped by `original-insurance/middleware.js` with a `308` redirect and also disallowed in `robots.txt`.
- Do not add `SearchAction` or `{search_term_string}` schema; the site has no public search feature.
- Do not delete `.vercel/project.json`; it links the repo to the correct Vercel project.

Technical references and dated handoffs:

- `docs/AI_WORKFLOW.md`
- `docs/handoffs/HANDOFF_CLAUDE_2026-05-26.md`
- `docs/seo/SEO_CONVENTIONS.md`
- `.claude/skills/original-insurance-seo/SKILL.md`
