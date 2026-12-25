// One cold browser context per built public page. No production analytics or submissions.
import { chromium } from 'playwright';
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { createServer } from 'node:http';
import assert from 'node:assert/strict';

const dist = resolve(import.meta.dirname, '../dist');
const out = resolve(import.meta.dirname, '../../output/playwright');
mkdirSync(out, { recursive: true });
const pages = JSON.parse(readFileSync(resolve(import.meta.dirname, '../src/data/pages.json'))).map(
  ({ path }) => path,
);
const files = new Map(
  readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const file = resolve(entry.parentPath, entry.name);
      return [
        '/' +
          file
            .slice(dist.length + 1)
            .split(sep)
            .join('/'),
        file,
      ];
    }),
);
const guides = [...files.keys()]
  .filter((p) => /^\/(?:services|es\/servicios)\/[^/]+\/index\.html$/.test(p))
  .map((p) => p.slice(0, -11));
const translations = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../src/data/guides-es.json')),
);
assert.equal(
  guides.length,
  2 * Object.keys(translations).length,
  'Build both languages before testing',
);
// Service-only topics have a message action instead of a quote. Check the exact office form in each language.
const assistance = new Map();
for (const id of [
  'certificates',
  'notary',
  'paperwork',
  'policy-review',
  'proof',
  'registration',
  'translation',
]) {
  const fragment = ['proof', 'certificates'].includes(id) ? '#request-documents' : '#office-message';
  assistance.set('/services/' + id, '/contact' + fragment);
  assistance.set('/es/servicios/' + translations[id].slug, '/es/contacto' + fragment);
}
for (const route of assistance.keys()) assert.ok(guides.includes(route), route);
assistance.set('/contact', '#office-message');
assistance.set('/es/contacto', '#office-message');
// Include every published route, even when a blog or city is generated separately.
const paths = [
  ...readFileSync(resolve(dist, 'sitemap.xml'), 'utf8').matchAll(/<loc>(.*?)<\/loc>/g),
].map(([, href]) => new URL(href).pathname);
assert.equal(new Set(paths).size, paths.length);
for (const route of [...pages, ...guides]) assert.ok(paths.includes(route), route);
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.json': 'application/json',
};
const server = createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://127.0.0.1');
  const file = files.get(pathname) ?? files.get((pathname === '/' ? '' : pathname) + '/index.html');
  if (!file || req.method !== 'GET') {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = 'http://127.0.0.1:' + server.address().port;
const results = [];
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  for (const width of [390, 1440]) {
    for (const route of paths) {
      const ctx = await browser.newContext({
        viewport: { width, height: width === 390 ? 844 : 900 },
        deviceScaleFactor: width === 390 ? 2 : 1,
        isMobile: width === 390,
        serviceWorkers: 'block',
      });
      const failures = [];
      await ctx.route('**/*', (r) =>
        new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
          ? r.continue()
          : r.abort(),
      );
      const page = await ctx.newPage();
      page.on('response', (r) => {
        if (r.status() >= 400 && new URL(r.url()).origin === origin)
          failures.push(new URL(r.url()).pathname);
      });
      const href = assistance.get(route);
      const selector = href ? 'a[href="' + href + '"]' : 'a[href^="/quote"]';
      await page.addInitScript((actionSelector) => {
        const vitals = (window.oisPerf = { lcp: 0, cls: 0, action: 0, maxTask: 0 });
        const observe = (type, fn) =>
          new PerformanceObserver((list) => list.getEntries().forEach(fn)).observe({
            type,
            buffered: true,
          });
        observe('largest-contentful-paint', (e) => {
          vitals.lcp = Math.round(e.startTime);
          vitals.element = e.element?.tagName;
        });
        observe('layout-shift', (e) => {
          if (!e.hadRecentInput) vitals.cls += e.value;
        });
        observe('longtask', (e) => {
          vitals.maxTask = Math.max(vitals.maxTask, Math.round(e.duration));
        });
        const tick = () => {
          if (
            [...document.querySelectorAll(actionSelector)].some((a) => {
              const b = a.getBoundingClientRect();
              return (
                b.width > 0 &&
                b.height > 0 &&
                b.top >= 0 &&
                b.bottom <= innerHeight &&
                a.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
              );
            })
          )
            vitals.action = Math.round(performance.now());
          else if (performance.now() < 5000) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }, selector);
      try {
        const response = await page.goto(origin + route, { waitUntil: 'load', timeout: 15000 });
        assert.equal(response.status(), 200, route);
        await page.evaluate(() => document.fonts.ready.then(() => true));
        // Observe the initial viewport without scrolling, including late image decodes.
        await page.waitForFunction(
          () => window.oisPerf.lcp && performance.getEntriesByName('first-contentful-paint').length,
          undefined,
          { timeout: 5000 },
        );
        await page.waitForTimeout(475);
        const data = await page.evaluate(() => {
          const n = performance.getEntriesByType('navigation')[0],
            res = performance.getEntriesByType('resource');
          const metrics = window.oisPerf;
          return {
            ...metrics,
            cls: +metrics.cls.toFixed(4),
            fcp: Math.round(
              performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0,
            ),
            load: Math.round(n.loadEventEnd),
            ttfb: Math.round(n.responseStart),
            kib: Math.round([n, ...res].reduce((s, r) => s + r.encodedBodySize, 0) / 1024),
            overflow: document.documentElement.scrollWidth > innerWidth + 1,
          };
        });
        const problems = [];
        if (!data.fcp || !data.lcp || !data.load) problems.push('missing timing');
        if (data.lcp > 2500) problems.push('LCP');
        if (data.cls > 0.1) problems.push('layout shift');
        if (data.overflow) problems.push('overflow');
        if (data.kib > 1024) problems.push('page weight');
        if (!data.action || data.action > 1500) problems.push(href ? 'office link' : 'quote link');
        if (failures.length) problems.push(...failures);
        results.push({ route, width, ...data, problems });
        if (problems.length) console.warn(route, width, problems);
      } finally {
        await ctx.close();
      }
    }
    const rows = results.filter((r) => r.width === width);
    const p75 = (key) =>
      rows.map((row) => row[key]).sort((a, b) => a - b)[Math.ceil(rows.length * 0.75) - 1];
    console.log({
      width,
      routes: rows.length,
      p75LcpMs: p75('lcp'),
      p75ActionLinkMs: p75('action'),
      p75LoadMs: p75('load'),
      p75InitialKiB: p75('kib'),
      maxEarlyShift: Math.max(...rows.map((r) => r.cls)),
    });
  }
} finally {
  writeFileSync(resolve(out, 'performance.json'), JSON.stringify(results, null, 2) + '\n');
  await browser?.close();
  server.close();
}
assert.equal(results.length, paths.length * 2);
assert.equal(
  results.filter((r) => r.problems.length).length,
  0,
  'Inspect output/playwright/performance.json',
);
