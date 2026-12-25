import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { chromium, webkit } from 'playwright';

const root = resolve('dist');
const origin = 'https://originalinsurance.net';
const paths = JSON.parse(readFileSync('src/data/pages.json', 'utf8'))
  .map(({ path }) => path)
  .filter((path) => /^\/(es\/)?blog(\/|$)/.test(path));
assert.equal(paths.length, 26);
const widths = [320, 390, 549, 550, 551, 768, 849, 850, 851, 1440];
for (const engine of [webkit, chromium]) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ serviceWorkers: 'block', reducedMotion: 'reduce' });
    await page.route('**/*', (route) => {
      const req = route.request(),
        u = new URL(req.url());
      const file = resolve(root, '.' + u.pathname, extname(u.pathname) ? '' : 'index.html');
      if (
        req.method() !== 'GET' ||
        u.origin !== origin ||
        !file.startsWith(root + sep) ||
        !existsSync(file)
      )
        return route.abort();
      return route.fulfill({ path: file });
    });
    for (const path of paths) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(origin + path);
      const lead = page.locator('.journal-lead img');
      await lead.evaluate(async (img) => {
        await document.fonts.ready;
        await img.decode();
      });
      for (const width of widths) {
        await page.setViewportSize({ width, height: width === 768 ? 390 : 844 });
        const [w, h, container] = await lead.evaluate((img) => [
          img.clientWidth,
          img.clientHeight,
          img.closest('.journal-lead').clientWidth,
        ]);
        const label = engine.name() + ' ' + path + ' ' + width + 'px ' + w + 'x' + h;
        assert(w > 0 && h > 0, label);
        if (width <= 850) {
          assert(Math.abs(container - w) <= 1, label);
          assert(Math.abs(h - w / (width <= 550 ? 1.88 : 2.2)) <= 1, label);
        }
      }
    }
    console.log(engine.name(), paths.length * widths.length, 'journal lead layouts passed');
  } finally {
    await browser.close();
  }
}
