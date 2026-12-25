import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve, extname } from 'node:path';

const origin = 'https://originalinsurance.net';
const dist = resolve(process.env.OIS_QA_DIST || resolve(import.meta.dirname, '../dist'));
const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext();
const requests = [];
let holdQuote;
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
};
await context.route('**/*', async (route) => {
  const url = new URL(route.request().url());
  if (url.origin === 'https://quotzal.com' && url.pathname === '/f/original-insurance') {
    requests.push(url);
    if (holdQuote) await holdQuote;
    await route
      .fulfill({ contentType: 'text/html', body: '<h1>Synthetic quote destination</h1>' })
      .catch(() => {});
    return;
  }
  if (url.origin !== origin) return route.abort();
  let file = resolve(dist, '.' + url.pathname);
  if (existsSync(file) && statSync(file).isDirectory()) file = resolve(file, 'index.html');
  if (!existsSync(file)) return route.abort();
  return route.fulfill({ path: file, contentType: mime[extname(file)] });
});

try {
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  let observedRecovery;
  await page.exposeFunction('recordQuoteRecovery', (message) => {
    observedRecovery?.(message);
  });
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      // Exercise the direct handoff on the mocked origin without changing build settings.
      document.documentElement.dataset.directQuotes = 'enabled';
      const panel = document.querySelector('#quote-recovery');
      if (!panel) return;
      new MutationObserver(() => {
        if (!panel.hidden) window.recordQuoteRecovery(panel.innerText);
      }).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
    });
  });
  const recovery = page.locator('#quote-recovery');
  const quote = page.locator('header .nav-quote');
  const open = async (path = '/') => {
    await page.goto(origin + path);
    // Wait for the deferred marketing script and allow native click handling.
    await page.waitForLoadState('load');
    assert.equal(await page.locator('html').getAttribute('data-direct-quotes'), 'enabled');
    assert.equal(await recovery.isVisible(), false);
    assert.equal(await recovery.locator('[data-quote-retry]').getAttribute('href'), null);
  };

  await open();
  await quote.click();
  await page.waitForURL('https://quotzal.com/f/original-insurance**');
  assert.equal(requests.length, 1);

  await open('/es');
  await page.setViewportSize({ width: 390, height: 844 });
  const drawer = page.locator('#mobile-nav');
  const opener = page.locator('.menu-toggle');
  const closeDrawer = drawer.getByRole('button', { name: 'Cerrar navegación' });
  const retry = recovery.getByRole('link', { name: 'Volver a intentar' });
  const dock = page.locator('.mobile-actions');
  assert.deepEqual(
    await dock.getByRole('link').evaluateAll((links) =>
      links.map((link) => [link.protocol, link.getBoundingClientRect().height >= 44]),
    ),
    [['tel:', true], ['mailto:', true], ['https:', true]],
  );
  await opener.focus();
  await page.keyboard.press('Space');
  await drawer.waitFor({ state: 'visible' });
  assert.ok(await closeDrawer.evaluate((button) => button === document.activeElement));
  assert.equal(await drawer.evaluate((dialog) => getComputedStyle(dialog).overscrollBehaviorY), 'contain');
  await page.keyboard.press('Escape');
  await drawer.waitFor({ state: 'hidden' });
  assert.ok(await opener.evaluate((button) => button === document.activeElement));

  await opener.click();
  await page.setViewportSize({ width: 1280, height: 720 });
  await drawer.waitFor({ state: 'hidden' });
  await page.waitForFunction(() => document.activeElement.matches('.desktop-nav a'));

  await page.setViewportSize({ width: 390, height: 844 });
  await context.setOffline(true);
  await opener.click();
  await drawer.locator('[data-quote]').click();
  await recovery.waitFor({ state: 'visible' });
  await page.waitForFunction(() => document.activeElement.matches('[data-quote-status]'));
  await retry.focus();
  await page.keyboard.press('Enter');
  assert.ok(await retry.evaluate((link) => link === document.activeElement));
  await page.keyboard.press('Escape');
  assert.equal(await recovery.isVisible(), false);
  assert.ok(await opener.evaluate((button) => button === document.activeElement));

  await quote.click();
  await recovery.waitFor({ state: 'visible' });
  assert.match(await recovery.innerText(), /No tiene conexión/);
  assert.match(await recovery.locator('a[href^="tel:"]').getAttribute('href'), /13105388666/);
  assert.equal(requests.length, 1);
  for (const viewport of [
    { width: 320, height: 568 },
    { width: 568, height: 270 },
  ]) {
    await page.setViewportSize(viewport);
    const bounds = await recovery.boundingBox();
    assert.ok(bounds.x >= 0 && bounds.y >= 0);
    assert.ok(
      bounds.x + bounds.width <= viewport.width && bounds.y + bounds.height <= viewport.height,
    );
    assert.ok(await recovery.evaluate((panel) => panel.scrollWidth <= panel.clientWidth));
    await recovery.getByRole('button', { name: 'Cerrar' }).scrollIntoViewIfNeeded();
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await recovery.getByRole('button', { name: 'Cerrar' }).click();
  await quote.click();
  await recovery.waitFor({ state: 'visible' });
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow')));
  assert.equal(await recovery.isVisible(), false);
  await quote.click();
  await recovery.waitFor({ state: 'visible' });
  await context.setOffline(false);
  await page.waitForFunction(() =>
    document.querySelector('[data-quote-status]').textContent.includes('Se restableció la conexión'),
  );
  await retry.click();
  await page.waitForURL('https://quotzal.com/f/original-insurance**');
  assert.equal(requests.at(-1).searchParams.get('lang'), 'es');

  await open();
  let complete;
  holdQuote = new Promise((resolve) => {
    complete = resolve;
  });
  const recovered = new Promise((resolve) => {
    observedRecovery = resolve;
  });
  void quote.click({ noWaitAfter: true });
  const message = await Promise.race([
    recovered,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Slow handoff recovery did not appear')), 8000),
    ),
  ]);
  assert.match(message, /taking a while/);
  complete();
  await page.waitForURL('https://quotzal.com/f/original-insurance**');
  holdQuote = undefined;

  await open();
  const canonical = await quote.getAttribute('href');
  assert.match(canonical, /^\/quote(?:\?|$)/);
  await page.evaluate(() => {
    const link = document.querySelector('header .nav-quote');
    link.dispatchEvent(
      new MouseEvent('click', { button: 0, ctrlKey: true, bubbles: true, cancelable: true }),
    );
  });
  assert.equal(await quote.getAttribute('href'), canonical);
  // With direct quotes switched off, the retry preserves the local quote route.
  await page.evaluate(() => delete document.documentElement.dataset.directQuotes);
  await context.setOffline(true);
  await quote.click();
  await recovery.waitFor({ state: 'visible' });
  assert.equal(await recovery.locator('[data-quote-retry]').getAttribute('href'), origin + canonical);
  await context.setOffline(false);
  console.log(
    'Mobile navigation, dock, fast quote, keyboard recovery, reconnect, slow handoff and modified click passed.',
  );
} finally {
  await browser.close();
}
