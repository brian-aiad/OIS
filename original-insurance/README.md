# Original Insurance App

Astro 7.4.14 static site for `https://originalinsurance.net`, using Node 22.23.4 or a later Node 22 patch. Quote requests use native `/quote` intake; the general contact form uses Web3Forms. See [OIS Hub setup](../docs/ois-hub/SETUP.md) for the hosted development backend and employee workspace.

## Commands

```bash
npm install
npm run dev
npm run lint
npm run seo-lint
npm run build
npm run validate:schema
npm run deploy:check
npm run test:site
npm run format:check
```

The dev server uses port `3002`.

## Structure

```text
src/
  components/
  data/
  layouts/
  styles/
  scripts/
  pages/
public/
  images/
scripts/
  qa-site.mjs
  seo-lint.mjs
  validate-schema.mjs
```

Deployment is managed from the repo root with `bash scripts/deploy.sh`.
