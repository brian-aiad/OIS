# Original Insurance Website - Claude Instructions

Start with [AGENTS.md](AGENTS.md) for the OneDrive AI_Brain workflow and this project's current shared context. Keep the project rules below; record current status in the shared brain.

Claude and Codex share this repo. Read `docs/AI_WORKFLOW.md` before changing code, SEO routing, deployment scripts, or generated assets.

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
