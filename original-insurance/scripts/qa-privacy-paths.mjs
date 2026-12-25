import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { resolve, extname, sep } from 'node:path';

const root = resolve('dist');
const origin = 'https://originalinsurance.net';
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    for (const signal of ['choice', 'blocked', 'gpc', 'dnt']) {
      const page = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 320, height: 580 } });
      const optional = [];
      await page.addInitScript((signal) => {
        if (signal === 'blocked') Object.defineProperty(window, 'localStorage', {
          get() { throw new DOMException('Blocked', 'SecurityError'); },
        });
        if (signal === 'gpc') Object.defineProperty(navigator, 'globalPrivacyControl', { value: true });
        if (signal === 'dnt') Object.defineProperty(navigator, 'doNotTrack', { value: '1' });
      }, signal);
      await page.route('**/*', (route) => {
        const req = route.request();
        const url = new URL(req.url());
        if (url.origin !== origin || url.pathname.startsWith('/_vercel/') || req.method() !== 'GET') {
          optional.push(url.hostname + url.pathname);
          return route.abort();
        }
        const file = resolve(root, '.' + url.pathname, extname(url.pathname) ? '' : 'index.html');
        if (!file.startsWith(root + sep)) return route.abort();
        return route.fulfill({ path: file });
      });
      await page.goto(origin + '/privacy?test=synthetic#test');
      const mode = () => page.locator('html').getAttribute('data-measurement');
      const change = page.locator('[data-privacy-change]');
      if (signal === 'choice') {
        assert.equal(await mode(), 'on');
        assert(optional.some((v) => v.includes('googletagmanager')));
        assert(!(await page.evaluate(() => JSON.stringify(window.dataLayer))).includes('synthetic'));
        optional.length = 0;
        await Promise.all([page.waitForEvent('load'), change.click()]);
      } else if (signal === 'blocked') {
        await change.click();
        assert.match(await page.locator('[data-privacy-status]').innerText(), /could not be saved/);
      } else assert(await change.isHidden());
      const expected = ['gpc', 'dnt'].includes(signal) ? 'browser' : 'off';
      assert.equal(await mode(), expected);
      await page.reload();
      assert.equal(await mode(), expected);
      await page.locator('.language-switch').first().click();
      await page.waitForURL('**/es/privacidad*');
      assert.equal(await mode(), expected);
      assert.deepEqual(optional, []);
      console.log(engine.name(), signal, 'reload + Spanish passed');
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
