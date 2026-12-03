# Original Insurance Website

[AI workflow and shared context](AGENTS.md)

OIS Hub development: [setup and verification](docs/ois-hub/SETUP.md). Private build instructions, business context and the current local checkpoint are ignored files in `docs/ois-hub/`; they are not published in this repository.

Start with the [project structure and workspace guide](docs/PROJECT_STRUCTURE.md) to find source, assets, commands and shared context.

Astro 7.4.14 static website for Original Insurance Services in Downey, California. Requires Node 22.23.4 or a later Node 22 patch.

## Repo Layout

```text
ois_website/
  AGENTS.md                         Codex instructions
  CLAUDE.md                         Claude instructions
  docs/                             handoffs, SEO notes, audits, brand sources
  original-insurance/               Astro app
  scripts/                          repo-root deploy and live verification scripts
```

## Common Commands

Run app commands from `original-insurance/`:

```bash
npm run dev
npm run lint
npm run seo-lint
npm run build
npm run validate:schema
npm run deploy:check
npm run test:site
npm run format:check
```

Run deployment and live verification from the repo root:

```bash
bash scripts/deploy.sh
bash scripts/verify-live.sh
```

The dev server is pinned to `http://localhost:3002` with `strictPort: true`.

## Notes For AI Agents

Start with `AGENTS.md` for the shared OneDrive AI_Brain workflow and current project context. `docs/AI_WORKFLOW.md` holds repository-specific technical and deployment rules. Keep those technical rules and `.claude/skills/original-insurance-seo/SKILL.md` aligned when behavior changes; keep current handoff/status updates in the shared brain.

## Native quote intake

`/quote` is the branded customer intake flow; `/admin` is the employee workspace and `/admin/form-studio` is the owner-only quote editor when the hub is enabled. See [hub setup](docs/ois-hub/SETUP.md) and [intake setup](docs/ops/INTAKE_SETUP.md). Quotzal remains a separate project.

Form editor/admin guide and future agency reuse: [docs/ops/INTAKE_REUSE.md](docs/ops/INTAKE_REUSE.md). Includes VIN decoding, custom questions, mobile workflows, email behavior, and monthly-service boundaries.
