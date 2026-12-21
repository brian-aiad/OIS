// Replay the production origin from local output. All off-site navigation is
// intercepted, including quote forms. Never create a lead or send telemetry.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { chromium, webkit } from 'playwright';
import { quotzalPublicQuoteRedirect } from '../src/server/quotzal-routing.js';
const root = resolve('dist'),
  origin = 'https://originalinsurance.net';
const config = JSON.parse(readFileSync('vercel.json', 'utf8'));
const headers = Object.fromEntries(
  config.headers.find((x) => x.source === '/(.*)' && !x.has).headers.map((x) => [x.key, x.value]),
);
const policy = headers['Content-Security-Policy'];
assert.ok(policy.includes("frame-ancestors 'self'"));
assert.ok(
  !policy
    .split(';')
    .find((x) => x.trim().startsWith('script-src '))
    .includes("'unsafe-inline'"),
);
const mime = {
  '.js': 'application/javascript',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
};
const publicPages = readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.html'));
let quotePaths = new Set(),
  direct;
for (const f of publicPages) {
  const html = readFileSync(resolve(root, f), 'utf8');
  for (const tag of html.matchAll(/<script\b([^>]*)>/g))
    assert.ok(/src="\/_astro\/|type="application\/ld\+json"/.test(tag[1]), f);
  if (html.includes('data-public-path=')) {
    const enabled = html.includes('data-direct-quotes="enabled"');
    direct ??= enabled;
    assert.equal(enabled, direct, f);
    for (const link of html.matchAll(/href="(\/quote(?:\?[^"]*)?)"/g))
      quotePaths.add(link[1].replaceAll('&amp;', '&'));
  }
}
assert.ok(quotePaths.size > 40);
process.env.OIS_QUOTZAL_PUBLIC_FORM_ENABLED = 'true';
process.env.OIS_QUOTZAL_AGENCY = 'original-insurance';
process.env.OIS_QUOTZAL_ORIGIN = 'https://quotzal.com';
delete process.env.OIS_QUOTZAL_PREVIEW_AGENCY;
const target = (url) => quotzalPublicQuoteRedirect({ url, method: 'GET' }).headers.get('location');
for (const engine of [chromium, webkit]) {
  const b = await engine.launch();
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    let errors = [],
      out = [],
      requests = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.addInitScript(() => {
      window.blocked = [];
      document.addEventListener('securitypolicyviolation', (e) =>
        window.blocked.push(e.violatedDirective),
      );
      localStorage.setItem('ois-measurement', 'off');
    });
    await p.route('**/*', async (route) => {
      const req = route.request(),
        u = new URL(req.url());
      if (req.method() !== 'GET') return route.abort();
      if (req.isNavigationRequest()) requests.push(u.href);
      if (u.origin !== origin) {
        if (u.origin === 'https://quotzal.com' && req.isNavigationRequest()) {
          out.push([u.href, req.headers().referer]);
          return route.fulfill({ body: 'Test form', contentType: 'text/plain' });
        }
        return route.abort();
      }
      if (u.pathname === '/quote')
        return route.fulfill({
          status: 307,
          headers: { Location: target(u.href), 'Referrer-Policy': 'no-referrer' },
        });
      if (!mime[extname(u.pathname)] && extname(u.pathname)) return route.abort();
      const file = resolve(root, '.' + u.pathname + (extname(u.pathname) ? '' : '/index.html'));
      assert.ok(file.startsWith(root + sep));
      let body = readFileSync(file);
      if (file.endsWith('.html'))
        body = body
          .toString()
          .replace(/ data-direct-quotes="enabled"/, '')
          .replace('<html ', '<html data-direct-quotes="enabled" ');
      return route.fulfill({ body, headers, contentType: mime[extname(file)] });
    });
    const journeys = [
      ['/', 'header a[data-quote]'],
      ['/es', 'a.mobile-quote'],
      ['/insurance/anaheim?coverage=life', '.city-hero .actions [data-quote]'],
      ['/es/servicios/seguro-de-auto?city=downey', '.opening .actions [data-quote]'],
      ['/services/auto', '.opening .actions [data-quote]'],
      [
        '/insurance/montebello?coverage=auto',
        '.takealong [data-quote]',
        '?type=life&city=montebello',
      ],
      [
        '/es/seguros/commerce?coverage=life',
        '.takealong [data-quote]',
        '?type=commercial&city=commerce&lang=es',
      ],
    ];
    for (const [path, selector, exampleQuery] of journeys) {
      if (exampleQuery) await p.setViewportSize({ width: 320, height: 640 });
      await p.goto(origin + path);
      await p.waitForLoadState('load');
      assert.deepEqual(await p.evaluate(() => window.blocked), [], path);
      assert.equal(await p.evaluate(() => document.documentElement.dataset.measurement), 'off');
      const a = p.locator(selector).first();
      await a.waitFor({ timeout: 4000 });
      const href = await a.evaluate((el) => el.href);
      const expected = target(href);
      if (exampleQuery) {
        assert.equal(new URL(expected).search, exampleQuery, path);
        const box = await a.boundingBox();
        assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= 320, path);
      }
      await a.evaluate((el) => {
        const url = new URL(el.href);
        url.searchParams.set('email', 'test-only');
        url.searchParams.set('redirect', 'test-only');
        el.href = url.href;
      });
      requests = [];
      out = [];
      await Promise.all([p.waitForURL(expected, { timeout: 6500 }), a.click({ timeout: 4500 })]);
      assert.deepEqual(requests, [expected], path);
      assert.equal(out.length, 1);
      assert.ok(!out[0][1], 'Unexpected referrer');
    }
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      journeys.length,
      'direct handoffs passed with no referrer or unapproved fields',
    );
  } finally {
    await b.close();
  }
}
console.log(
  publicPages.length,
  'documents checked for inline scripts,',
  quotePaths.size,
  'quote destinations. Build direct mode:',
  direct,
);
