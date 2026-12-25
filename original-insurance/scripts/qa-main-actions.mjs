import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { resolve, sep, extname } from 'node:path';

// Only static build fixtures. Block all third-party requests.
const root = resolve(process.env.OIS_QA_DIST || 'dist');
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    for (const width of [320, 390, 768, 1440]) {
      const phone = width < 768;
      const page = await browser.newPage({
        viewport: { width, height: 880 },
        hasTouch: phone,
        reducedMotion: width === 320 ? 'reduce' : 'no-preference',
        forcedColors: width === 768 ? 'active' : 'none',
        ...(process.env.OIS_RECORD && width === 390
          ? { recordVideo: { dir: process.env.OIS_RECORD } }
          : {}),
      });
      const origin = 'http://127.0.0.1:3998';
      let missingLogo = false;
      await page.route('**/*', (route) => {
        const url = new URL(route.request().url());
        const file = resolve(root, '.' + url.pathname, extname(url.pathname) ? '' : 'index.html');
        if (
          (missingLogo && url.pathname.startsWith('/_astro/progressive.')) ||
          url.origin !== origin ||
          !file.startsWith(root + sep) ||
          route.request().method() !== 'GET'
        )
          return route.abort();
        return route.fulfill({ path: file });
      });
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.addInitScript(() => {
        window.writes = [];
        Object.defineProperty(navigator, 'clipboard', {
          value: {
            writeText: (value) =>
              new Promise((resolve, reject) => {
                window.writes.push(value);
                window.finishCopy = (ok) => (ok ? resolve() : reject(new Error('Denied')));
              }),
          },
        });
      });
      for (const lang of ['', '/es']) {
        await page.goto(origin + (lang || '/'));
        const next = page.locator('[data-review-next]');
        await next.focus();
        for (const [key, index] of [
          ['End', 4],
          ['ArrowRight', 1],
          ['Enter', 2],
          ['Home', 1],
          ['ArrowLeft', 4],
        ]) {
          await page.keyboard.press(key);
          assert.match(
            await page.locator('[data-review-status]').textContent(),
            new RegExp((lang ? 'Reseña ' : 'Review ') + index),
          );
          assert.equal(
            await page.locator('[data-review]:visible').getAttribute('data-review'),
            String(index - 1),
          );
          assert(await next.evaluate((b) => b === document.activeElement));
        }
        if (width === 320)
          assert.equal(
            await page
              .locator('.review-enter')
              .evaluate((b) => getComputedStyle(b).animationName.includes('review-arrive')),
            false,
          );
        await page.goto(origin + lang + '/blog');
        const filter = page.locator('.journal-filter button').last();
        await filter.click();
        assert.equal(await filter.getAttribute('aria-pressed'), 'true');
        assert.equal(await filter.locator('.choice-accent').count(), 1);
        const link = await page.locator('.journal-row:visible').first().getAttribute('href');
        for (const address of [false, true]) {
          await page.goto(origin + (address ? (lang ? '/es/ubicacion' : '/locations') : link));
          const button = page.locator(
            address ? '[data-copy-address]' : '.journal-tools [data-copy]',
          );
          await button.focus();
          await page.evaluate(() => document.fonts.ready);
          const mapTop = () =>
            page
              .locator('.office-map')
              .first()
              .evaluate((el) => el.offsetTop);
          const before = address ? await mapTop() : 0;
          const value = address
            ? await button.getAttribute('data-copy-address')
            : await page.locator('link[rel=canonical]').getAttribute('href');
          for (const ok of [true, false, true]) {
            await button.evaluate((b) => {
              b.click();
              b.click();
            });
            assert.equal(await button.getAttribute('aria-busy'), 'true');
            assert.deepEqual(await page.evaluate(() => window.writes.splice(0)), [value]);
            await page.evaluate((ok) => window.finishCopy(ok), ok);
            if (ok) {
              await page.locator('[data-copy-state=success]').waitFor();
              if (address) assert.equal(await mapTop(), before);
            } else {
              assert.equal(
                await page.locator('[data-copy-state=manual] span').textContent(),
                value,
              );
              assert(
                await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
              );
            }
            assert(
              await button.evaluate(
                (b) => b === document.activeElement && !b.hasAttribute('aria-disabled'),
              ),
            );
          }
        }
      }
      missingLogo = true;
      for (const path of ['/insurance-markets', '/es/aseguradoras']) {
        await page.goto(origin + path);
        const field = page.locator('#market-name');
        await field.fill('progressive');
        const cell = page.locator('[data-company="Progressive"]');
        await cell.scrollIntoViewIfNeeded();
        await cell.getByText('Progressive', { exact: true }).waitFor();
        assert.equal(await cell.locator('img').count(), 0);
        assert(await cell.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
        await field.fill('unlisted-000');
        assert.equal(await cell.isVisible(), false);
        await field.fill('');
        assert(await cell.isVisible());
      }
      assert.deepEqual(errors, []);
      await page.close();
      console.log(engine.name(), width, 'EN + ES passed');
    }
  } finally {
    await browser.close();
  }
}
