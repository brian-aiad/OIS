// Generated service routes are outside pages.json. Exercise both versions from the built sitemap.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const root = resolve('dist');
const origin = 'https://originalinsurance.net';
const paths = [...readFileSync(resolve(root, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map((match) => new URL(match[1]).pathname)
  .filter((p) => /^\/(services|es\/servicios)\//.test(p));
const count = Object.keys(JSON.parse(readFileSync('src/data/guide-examples.json'))).length;
assert(count > 0);
assert.equal(new Set(paths).size, count * 2);
assert.equal(paths.filter((p) => p.startsWith('/es/')).length, count);
const browser = await chromium.launch();
const issues = [];
try {
  const context = await browser.newContext({
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
    viewport: { width: 390, height: 810 },
  });
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    const file = resolve(root, '.' + url.pathname, extname(url.pathname) ? '' : 'index.html');
    if (url.origin !== origin || !file.startsWith(root + sep) || route.request().method() !== 'GET' ||
        url.pathname.startsWith('/_vercel/')) return route.abort();
    return route.fulfill({ path: file });
  });
  const page = await context.newPage();
  for (const path of paths) {
    await page.goto(origin + path);
    const first = page.locator('.ready-list input').first();
    await first.focus();
    await page.keyboard.press('Space');
    assert(await first.isChecked(), path);
    await page.locator('.call-notes summary').press('Enter');
    assert(await page.locator('.call-notes[open]').count(), path);
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    for (const v of result.violations)
      issues.push({ path, id: v.id, targets: v.nodes.map((n) => n.target) });
    await page.locator('[data-reset-list]').click();
    assert(!(await first.isChecked()), path);
    console.log(path, result.violations.length, 'findings');
  }
} finally {
  await browser.close();
}
assert.deepEqual(issues, []);
