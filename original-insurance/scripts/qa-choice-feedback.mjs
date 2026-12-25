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
      await page.route('**/*', (route) => {
        const url = new URL(route.request().url());
        const file = resolve(root, '.' + url.pathname, extname(url.pathname) ? '' : 'index.html');
        if (
          url.origin !== origin ||
          !file.startsWith(root + sep) ||
          route.request().method() !== 'GET'
        )
          return route.abort();
        return route.fulfill({ path: file });
      });
      for (const path of ['/', '/es']) {
        await page.goto(origin + path);
        const tabs = page.locator('[data-coverage-tab]');
        const active = page.locator('[data-coverage-tab][aria-selected=true] .choice-accent');
        await active.waitFor({ state: 'attached' });
        if (phone) {
          const menu = page.locator('button.menu-toggle');
          await menu.tap();
          await page.locator('#mobile-nav[open]').waitFor();
          const aligned = await page
            .locator('#mobile-nav .mobile-menu-bottom a[lang]')
            .evaluate((link) => {
              const range = document.createRange();
              range.selectNodeContents(link.firstChild);
              const text = range.getBoundingClientRect();
              const arrow = link.querySelector('svg').getBoundingClientRect();
              return (
                arrow.left > text.right &&
                Math.abs(text.top + text.height / 2 - arrow.top - arrow.height / 2) < 4
              );
            });
          assert(aligned, 'Language switch arrow should align with its label');
          await page.keyboard.press('Escape');
          await page.waitForFunction(() => document.activeElement.matches('button.menu-toggle'));
        } else if (width === 1440) {
          const button = page.locator('a.nav-quote').first();
          const arrow = button.locator('svg').last();
          const box = await button.boundingBox();
          await button.hover({ position: { x: 12, y: 16 } });
          assert.equal(await arrow.evaluate((e) => e.style.getPropertyValue('--aim-x')), '-2px');
          assert.deepEqual(await button.boundingBox(), box);
          await page.keyboard.press('Escape');
          assert.equal(await arrow.evaluate((e) => e.style.getPropertyValue('--aim-x')), '');
        }
        await tabs.first().focus();
        await page.keyboard.press('End');
        await page.keyboard.press('Home');
        await page.keyboard.press('ArrowRight');
        assert.equal(await tabs.nth(1).locator('.choice-accent').count(), 1);
        await tabs.first().evaluate((e) => (e.parentElement.dir = 'rtl'));
        await page.keyboard.press('ArrowRight');
        assert.equal(await tabs.first().locator('.choice-accent').count(), 1);
        if (width === 320) assert.equal(await active.evaluate((e) => e.getAnimations().length), 0);
        const filters = page.locator('[data-market]');
        const last = filters.last();
        // Separate positioning from activation. WebKit can keep scrolling an off-screen
        // control between the pointer-down and pointer-up of Playwright's click.
        await last.evaluate((button) =>
          button.scrollIntoView({ behavior: 'instant', block: 'center' }),
        );
        if (phone) await last.tap();
        else await last.click();
        assert.equal(await last.getAttribute('aria-pressed'), 'true');
        assert.equal(await last.locator('.choice-accent').count(), 1);
        assert.deepEqual(
          await page
            .locator('[data-market-group]:visible')
            .evaluateAll((groups) => groups.map((group) => group.dataset.marketGroup)),
          ['commercial'],
        );
        if (width === 390)
          await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
          false,
        );
      }
      await page.close();
      console.log(engine.name(), width, 'EN + ES passed');
    }
  } finally {
    await browser.close();
  }
}
