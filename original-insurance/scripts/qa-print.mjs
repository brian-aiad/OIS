import { chromium } from 'playwright';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import assert from 'node:assert/strict';
const root = resolve('dist'),
  out = resolve(process.argv[2] || '../output/print'),
  origin = 'https://originalinsurance.net';
mkdirSync(out, { recursive: true });
const paths = Array.from(
  readFileSync('dist/sitemap.xml', 'utf8').matchAll(/<loc>(.*?)<\/loc>/g),
  (m) => new URL(m[1]).pathname,
);
const browser = await chromium.launch();
const rows = [];
try {
  const page = await browser.newPage({ serviceWorkers: 'block', reducedMotion: 'reduce' });
  await page.route('**/*', (r) => {
    const u = new URL(r.request().url()),
      file = resolve(root, '.' + u.pathname, extname(u.pathname) ? '' : 'index.html');
    return u.origin === origin &&
      r.request().method() === 'GET' &&
      file.startsWith(root + sep) &&
      existsSync(file)
      ? r.fulfill({ path: file })
      : r.abort();
  });
  await page.emulateMedia({ media: 'print' });
  for (const path of paths) {
    const html = readFileSync(resolve(root, '.' + path, 'index.html'), 'utf8');
    if (!/class="(ready-list|journal-checklist)"/.test(html)) continue;
    await page.goto(origin + path);
    await page.evaluate(() => document.fonts.ready);
    const boxes = page.locator('.ready-list input,.journal-checklist input');
    const count = await boxes.count();
    assert(count >= 2, path);
    await boxes.first().check();
    assert.equal(await page.locator('input[type=checkbox]:checked').count(), 1, path);
    assert.equal(
      await page
        .locator(
          '.skip-link:visible,.mobile-actions:visible,.site-header:visible,.site-footer:visible,.print-list:visible,.journal-tools:visible',
        )
        .count(),
      0,
      path,
    );
    const guide = !!(await page.locator('.ready-list').count());
    const blocks = await page
      .locator(
        'h1,.guide-example :is(li,h2),.product .fine,.journal-lead p,blockquote,.ready-list li,.question p,.intro,.journal-body article :is(p,h2,li),.journal-source,.journal-help a[href^="tel:"]',
      )
      .allInnerTexts();
    if (!guide) {
      assert.equal(
        await page
          .locator('.journal-help a[href^="tel:"]')
          .evaluate((el) => getComputedStyle(el).color),
        'rgb(20, 43, 68)',
        path,
      );
      blocks.push(await page.locator('.journal-checklist').innerText());
    }
    const formats = ['Letter'];
    if (
      rows.filter((r) => r.path.startsWith('/es/') === path.startsWith('/es/') && r.guide === guide)
        .length < 3 ||
      /limits|limites|fdic|certifica|sr22|inundacion/.test(path)
    )
      formats.push('A4');
    for (const format of formats) {
      const name = path.slice(1).replaceAll('/', '_') + '-' + format;
      await page.pdf({
        path: resolve(out, name + '.pdf'),
        format,
        margin: { top: '0.5in', bottom: '0.5in', left: '0.5in', right: '0.5in' },
      });
      rows.push({ path, name, count, guide, blocks });
    }
  }
  writeFileSync(resolve(out, 'manifest.json'), JSON.stringify(rows));
  console.log(rows.length, rows.filter((r) => r.guide).length);
  for (const [guide, total] of [
    [true, 90],
    [false, 24],
  ])
    assert.equal(rows.filter((r) => r.guide === guide && r.name.endsWith('Letter')).length, total);
} finally {
  await browser.close();
}
