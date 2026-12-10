import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.OIS_QA_URL || 'http://127.0.0.1:3039';
const output = 'https://originalinsurance.net';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const outbound = [];
  await page.route('**/*', async (route) => {
    const target = new URL(route.request().url());
    if (target.hostname === 'www.googletagmanager.com') {
      outbound.push(target.pathname);
      return route.fulfill({
        contentType: 'application/javascript',
        body: '/* isolated Google tag stub */',
      });
    }
    if (target.origin !== output) return route.abort();
    if (target.pathname === '/api/intake')
      return route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Test-only form outage' }),
      });
    const response = await fetch(base + target.pathname + target.search);
    return route.fulfill({
      status: response.status,
      contentType: response.headers.get('content-type') ?? 'text/plain',
      body: Buffer.from(await response.arrayBuffer()),
    });
  });
  await page.addInitScript(() => {
    window.eventsForTest = [];
    window.addEventListener('ois:conversion', (event) => window.eventsForTest.push(event.detail));
    window.addEventListener(
      'click',
      (event) => {
        if (event.target.closest('a[href^="tel:"]')) event.preventDefault();
      },
      true,
    );
  });
  for (const [path, heading] of [
    ['/', 'Insurance options. A local team.'],
    ['/insurance/lynwood', 'Auto insurance in Lynwood, CA'],
    ['/insurance/pico-rivera', 'Auto and renters insurance in Pico Rivera, CA'],
  ]) {
    const initialTags = outbound.length;
    await page.goto(output + path + '?private_test=never_forward', {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForFunction(() =>
      Array.from(document.scripts).some((script) =>
        script.src.includes('googletagmanager.com/gtag/js'),
      ),
    );
    await page
      .waitForResponse((response) => response.url().includes('googletagmanager.com/gtag/js'), {
        timeout: 2000,
      })
      .catch(() => {});
    assert.equal(
      outbound.length,
      initialTags + 1,
      'analytics script should be requested once per page',
    );
    assert.equal((await page.locator('main h1').innerText()).replace(/\s+/g, ' ').trim(), heading);
    const primary = page.locator('main .actions .button').first();
    assert.equal(await primary.getAttribute('href'), 'tel:+13105388666');
    assert.ok(await primary.isVisible());
    await primary.click();
    await page.locator('.mobile-actions a[href^="tel:"]').click();
    const { events, dataLayer } = await page.evaluate(() => ({
      events: window.eventsForTest,
      dataLayer: JSON.stringify(window.dataLayer),
    }));
    assert.deepEqual(
      events
        .filter((event) => event.name === 'phone_click')
        .map((event) => event.parameters.placement),
      ['hero', 'mobile'],
    );
    assert.ok(!dataLayer.includes('never_forward'), 'query string must stay out of analytics');
    if (path.endsWith('pico-rivera')) {
      const quote = new URL(
        await page.getByRole('link', { name: 'Get a renters quote' }).getAttribute('href'),
        output,
      );
      assert.equal(quote.pathname, '/quote');
      assert.equal(quote.searchParams.get('type'), 'home');
      assert.equal(quote.searchParams.get('city'), 'pico-rivera');
    }
  }
  await page.goto(output + '/quote?type=home', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Try again' }).waitFor();
  for (const [selector, placement] of [
    ['.header-help', 'header'],
    ['#quote-root a[href^="tel:"]', 'content'],
    ['.quote-footer a[href^="tel:"]', 'footer'],
  ]) {
    const phone = page.locator(selector);
    assert.equal(await phone.getAttribute('href'), 'tel:+13105388666');
    assert.ok(await phone.isVisible());
    const calls = () =>
      page.evaluate(() => window.eventsForTest.filter(({ name }) => name === 'phone_click'));
    const before = (await calls()).length;
    await phone.click();
    const after = await calls();
    assert.equal(after.length, before + 1, 'one phone_click per quote tap');
    assert.deepEqual(after.at(-1).parameters, { source_page: '/quote', placement });
  }
  console.log(
    'Mobile call buttons, two distinct click placements, private-query exclusion, Pico Rivera renters handoff, and quote outage phone fallback passed.',
  );
} finally {
  await browser.close();
}
