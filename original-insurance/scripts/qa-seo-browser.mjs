import { chromium } from 'playwright';
import fs from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const pages = JSON.parse(fs.readFileSync('src/data/pages.json'));
const summaries = JSON.parse(fs.readFileSync('src/data/service-seo.json'));
for (const [id, summary] of Object.entries(summaries)) {
  pages.push({
    path: '/services/' + id,
    title: summary.title + ' | Original Insurance',
    description: summary.description,
  });
}
for (const item of Object.values(JSON.parse(fs.readFileSync('src/data/guides-es.json')))) {
  pages.push({
    path: '/es/servicios/' + item.slug,
    title: item.title + ' | Original Insurance',
    description: item.description,
  });
}
const files = new Map(pages.map(({ path }) => [path, join('dist', path, 'index.html')]));
fs.mkdirSync('../output/playwright', { recursive: true });
const server = createServer((req, res) => {
  const file = files.get(new URL(req.url, 'http://localhost').pathname);
  if (!file || !fs.existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(fs.readFileSync(file));
});
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage();
try {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  await p.route('**/*', (route) =>
    route
      .request()
      .url()
      .startsWith(base + '/') && ['document', 'fetch'].includes(route.request().resourceType())
      ? route.continue()
      : route.abort(),
  );
  await p.goto(base + '/');
  const audit = await p.evaluate(async (pages) => {
    const entries = await Promise.all(
      pages.map(async (item) => {
        const r = await fetch(item.path);
        const text = await r.text();
        return [
          item.path,
          { item, status: r.status, doc: new DOMParser().parseFromString(text, 'text/html') },
        ];
      }),
    );
    const docs = new Map(entries);
    return entries.map(([route, { item, status, doc }]) => {
      const broken = [];
      for (const a of doc.querySelectorAll('a[href^="/"]')) {
        const url = new URL(a.getAttribute('href'), location.origin);
        if (['/quote', '/admin'].includes(url.pathname)) continue;
        const target = docs.get(url.pathname);
        if (!target) broken.push(a.getAttribute('href'));
        else if (url.hash && !target.doc.getElementById(decodeURIComponent(url.hash.slice(1))))
          broken.push(a.getAttribute('href'));
      }
      const levels = [...doc.querySelectorAll('main h1,main h2,main h3,main h4')].map(
        (h) => +h.tagName.slice(1),
      );
      return {
        route,
        status,
        title: doc.title,
        titleMatches: item.title === doc.title,
        descriptionMatches:
          doc.querySelector('meta[name=description]')?.content === item.description,
        h1: [...doc.querySelectorAll('h1')].map((h) => h.textContent.trim()),
        lang: doc.documentElement.lang,
        canonical: doc.querySelector('link[rel=canonical]')?.href,
        brokenLinks: broken,
        headingJumps: levels.filter((n, i) => i && n > levels[i - 1] + 1),
        missingAlt: [...doc.images].filter((i) => !i.hasAttribute('alt')).length,
        schema: [...doc.querySelectorAll('script[type="application/ld+json"]')].map(
          (s) => JSON.parse(s.textContent)['@type'],
        ),
      };
    });
  }, pages);
  fs.writeFileSync(
    '../output/playwright/acquisition-seo-audit.json',
    JSON.stringify(audit, null, 2),
  );
  const failures = audit.filter(
    (r) =>
      r.status !== 200 ||
      !r.titleMatches ||
      !r.descriptionMatches ||
      r.h1.length !== 1 ||
      r.brokenLinks.length ||
      r.headingJumps.length ||
      r.missingAlt,
  );
  assert.deepEqual(
    failures.map((r) => r.route),
    [],
    'Check output/playwright/acquisition-seo-audit.json',
  );
  for (const r of audit) {
    assert.equal(r.lang, r.route === '/es' || r.route.startsWith('/es/') ? 'es' : 'en', r.route);
    assert.equal(r.canonical, 'https://originalinsurance.net' + r.route, r.route);
  }
  assert.equal(audit.find((p) => p.route === '/es').lang, 'es');
  assert.equal(new Set(audit.map((p) => p.title)).size, pages.length);
  console.log(
    `PASS: ${audit.length} production pages; exact metadata, unique titles, one H1, heading order, internal paths and anchors, alt attributes, Spanish language and schema inventory.`,
  );
} finally {
  server.close();
  await b.close();
}
