import { chromium } from 'playwright';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import assert from 'node:assert/strict';

const root = resolve('dist');
const paths = [
  ...readFileSync(resolve(root, 'sitemap.xml'), 'utf8').matchAll(/<loc>(.*?)<\/loc>/g),
].map((m) => new URL(m[1]).pathname);
assert.equal(new Set(paths).size, 188);
const browser = await chromium.launch();
const issues = [];
const sizes = new Map();
try {
  const page = await browser.newPage({ reducedMotion: 'reduce', serviceWorkers: 'block' });
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (
      u.origin !== 'http://ois.test' ||
      !['document', 'font', 'stylesheet'].includes(route.request().resourceType())
    )
      return route.abort();
    const file = resolve(
      root,
      '.' + u.pathname,
      route.request().resourceType() === 'document' ? 'index.html' : '',
    );
    if (!file.startsWith(root + sep) || !existsSync(file)) return route.abort();
    return route.fulfill({ path: file });
  });
  for (const path of paths) {
    await page.goto('http://ois.test' + path);
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const result = await page.evaluate(async () => {
        await document.fonts.ready;
        const title = document.querySelector('main h1');
        if (!title) return { errors: ['Missing h1'] };
        const errors = [];
        const sample = document.createElement('span');
        sample.style.position = 'absolute';
        document.body.append(sample);
        const token = title.closest('.downey-intro')
          ? 'display'
          : title.closest('.journal-nav')
            ? 'h2'
            : 'h1';
        sample.style.fontSize = 'var(--type-' + token + ')';
        const size = getComputedStyle(title).fontSize;
        if (size !== getComputedStyle(sample).fontSize)
          errors.push(
            'Unexpected title size ' + size + ' expected ' + getComputedStyle(sample).fontSize,
          );
        sample.remove();
        for (const el of document.querySelectorAll('main :is(h1,h2,h3,p)')) {
          if (el.closest('.sr-only') || !el.getClientRects().length) continue;
          const css = getComputedStyle(el);
          if (!css.fontFamily.includes('DM Sans')) errors.push(el.tagName + ' ' + css.fontFamily);
          if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0)
            errors.push('Overflow ' + el.textContent.trim().slice(0, 42));
        }
        if (!document.fonts.check('16px "DM Sans Variable"')) errors.push('Missing font');
        return { size, errors };
      });
      if (width === 320) {
        const enlargedWidth = await page.evaluate(async () => {
          const root = document.documentElement;
          const originalSize = root.style.fontSize;
          try {
            root.style.fontSize = '200%';
            await document.fonts.ready;
            return root.scrollWidth;
          } finally {
            root.style.fontSize = originalSize;
          }
        });
        if (enlargedWidth > width + 1) result.errors.push('200% text width ' + enlargedWidth);
      }
      const key = width + ' ' + result.size;
      sizes.set(key, (sizes.get(key) || 0) + 1);
      if (result.errors.length) issues.push({ path, width, errors: result.errors });
    }
  }
} finally {
  await browser.close();
}
console.log(Object.fromEntries(sizes), issues.length, issues.slice(0, 10));
assert.equal(issues.length, 0);
