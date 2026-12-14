import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { quotzalPublicQuoteRedirect } from '../src/server/quotzal-routing.js';

// Exercise the production routing function in-process, without visiting the destination.
process.env.OIS_QUOTZAL_PUBLIC_FORM_ENABLED = 'true';
process.env.OIS_QUOTZAL_ORIGIN = 'https://quotzal.com';
process.env.OIS_QUOTZAL_AGENCY = 'original-insurance';
delete process.env.OIS_QUOTZAL_PREVIEW_AGENCY;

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
    ['/', 'Compare auto, home and business insurance in Downey'],
    ['/auto-insurance-downey-ca', 'Compare auto insurance in Downey, CA'],
    ['/business-insurance-downey', 'Small business insurance in Downey, CA'],
    ['/insurance/downey', 'Independent insurance broker in Downey, CA'],
    ['/insurance/norwalk', 'Car insurance quotes for Norwalk drivers'],
    ['/insurance/lynwood', 'Auto insurance in Lynwood, CA'],
    ['/insurance/pico-rivera', 'Auto and renters insurance in Pico Rivera, CA'],
  ]) {
    const initialTags = outbound.length;
    const source = path === '/' ? 'bing' : path === '/insurance/downey' ? 'linkedin' : 'never_forward';
    await page.goto(output + path + '?private_test=never_forward&utm_source=' + source + '&utm_campaign=bing_places', {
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
    if (source === 'linkedin' || source === 'bing') {
      assert.ok(dataLayer.includes('"campaign_source":"' + source + '"'));
    } else {
      assert.ok(!dataLayer.includes('campaign_source'));
    }
    if (path.endsWith('pico-rivera')) {
      const quote = new URL(
        await page.getByRole('link', { name: 'Get a renters quote' }).getAttribute('href'),
        output,
      );
      assert.equal(quote.pathname, '/quote');
      assert.equal(quote.searchParams.get('type'), 'home');
      assert.equal(quote.searchParams.get('city'), 'pico-rivera');
      assert.equal(quote.searchParams.get('need'), 'renters');
      quote.searchParams.set('utm_source', 'synthetic_test');
      quote.searchParams.set('_gl', 'synthetic_linker');
      const redirect = quotzalPublicQuoteRedirect(new Request(quote));
      assert.equal(redirect?.status, 307);
      const destination = new URL(redirect.headers.get('location'));
      assert.equal(destination.origin, 'https://quotzal.com');
      assert.equal(destination.pathname, '/f/original-insurance');
      assert.deepEqual(Object.fromEntries(destination.searchParams), {
        type: 'home',
        need: 'renters',
        city: 'pico-rivera',
      });
      assert.equal(redirect.headers.get('referrer-policy'), 'no-referrer');
    }
  }
  console.log('Verified mobile phone links, anonymous call events, and Pico Rivera renters routing.');
} finally {
  await browser.close();
}
