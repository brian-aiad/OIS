# Original Insurance Services: project structure

## Purpose

The Original Insurance Services marketing website and native quote intake.

## Canonical workspace

Use the existing real project directory for this device:

| Device | Canonical project |
|---|---|
| Windows | `%USERPROFILE%/Desktop/Projects/ois_website` |
| Mac | `~/Code/Projects/ois_website` |

Windows uses one real Desktop Projects folder. The Mac uses its real local Projects folder outside its iCloud-synced Desktop. These are actual folders, not project shortcuts. `OLD_Projects` inside each Projects directory retains older projects.

Fetch the existing origin and compare its intended shared branch before work. Preserve dirty or divergent work before updating. Reuse this checkout for future iterations; do not create Desktop demo, mobile, refinement or release copies. Keep temporary isolation under a separate local worktree location and retire it after preserving useful work.

## Folder map

| Folder | Contents |
|---|---|
| `original-insurance/src/` | Astro pages, layouts, components, styles, intake and server code. |
| `original-insurance/public/images/` | Published site images and static assets. |
| `original-insurance/src/assets/` | Imported image assets processed by Astro. |
| `docs/` | Operating instructions, handoffs, SEO records, intake setup and brand sources. |
| `original-insurance/scripts/` | Local validation and synthetic browser checks. |
| `scripts/` | Repository deployment and live verification helpers. |

Preserve these framework paths and asset URLs. Organize new files within the appropriate existing category; update imports and validate if a runtime path must change.

## Commands

Run application commands from `original-insurance/`: `npm run dev` (port 3002), `npm run lint`, `npm run seo-lint`, `npm run build` and `npm run validate:schema`.

Read [AI_WORKFLOW.md](AI_WORKFLOW.md) before source, routing or deployment changes. Production uses the established repository-root `scripts/deploy.sh` workflow; a GitHub push is not proof of a production deployment. Preserve the project's Vercel association and existing route rules.

## Shared context

Start with [AI workflow and shared context](../AGENTS.md), including the shared `WORKFLOW.md` and the project context below.

Read the shared OneDrive `Downloads/AI_Brain/START_HERE.md`, then `Projects/original-insurance/CONTEXT.md`. Keep current changes, checks, commit and remaining work there. The repository documents how the code works; the shared context records the current cross-device handoff.

Original supplied material belongs in the brain's project `Assets/Originals` category when appropriate; optimized runtime assets stay in this repository. Store review packages under `Reviews` and source notes under `Notes/Sources`. Keep credentials, private operational data and dependencies device-local.

## History/recovery

Git records committed source history. Device-local `Code/Archive` and `Code/Organization_Backups` hold verified recovery packages and move receipts; consult the shared project context for the exact current receipt. `OLD_Projects` holds older projects and is not another active clone. Do not delete unique files or history merely because their folder name looks old.
