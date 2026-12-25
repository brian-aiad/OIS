import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { resolve, sep, extname } from 'node:path';
import { chromium, webkit } from 'playwright';
import { quotzalPublicQuoteRedirect } from '../src/server/quotzal-routing.js';

// Only inert GET fixtures. A redirected request can bypass Playwright's route,
// so a native 307 must never carry a real provider host in this test.
const publicSite = 'https://originalinsurance.net',
  provider = 'https://quotzal.com',
  root = resolve('dist');
const marker = 'synthetic-private-value';
const errors = [];
const journeys = [
  ['/', 'header a[data-quote]', {}, false],
  ['/es', 'header a[data-quote]', { lang: 'es' }, false],
  [
    '/insurance/anaheim?coverage=auto',
    '.city-hero .actions [data-quote]',
    { type: 'auto', city: 'anaheim' },
    true,
  ],
  [
    '/es/servicios/seguro-de-auto?city=anaheim',
    '.opening .actions [data-quote]',
    { type: 'auto', city: 'anaheim', lang: 'es' },
    true,
  ],
];
Object.assign(process.env, {
  OIS_QUOTZAL_PUBLIC_FORM_ENABLED: 'true',
  OIS_QUOTZAL_AGENCY: 'original-insurance',
  OIS_QUOTZAL_ORIGIN: provider,
});
delete process.env.OIS_QUOTZAL_PREVIEW_AGENCY;
let current;
const check = (pass, why) => {
  if (!pass) errors.push([current.label, why]);
};
function record(url, referrer, method) {
  const u = new URL(url);
  check(method === 'GET' && u.pathname === '/f/original-insurance', 'destination');
  check(!referrer && !url.includes(marker) && !u.hash, 'destination privacy');
  check(
    JSON.stringify(Object.fromEntries([...u.searchParams].sort())) ===
      JSON.stringify(Object.fromEntries(Object.entries(current.intent).sort())) &&
      u.searchParams.size === Object.keys(current.intent).length,
    'intent ' + u.search,
  );
  current.hits++;
}
// WebKit cannot synthesize a redirect via route.fulfill. Serve the real status
// and headers from loopback, replacing only the validated destination origin.
const gateway = createServer((req, res) => {
  const u = new URL(req.url, gatewayOrigin);
  if (u.pathname !== '/quote' || req.method !== 'GET') {
    res.writeHead(404);
    return res.end();
  }
  current.redirects++;
  check(!u.href.includes(marker), 'private quote URL');
  const response = quotzalPublicQuoteRedirect({ url: u.href, method: 'GET' });
  const target = new URL(response.headers.get('location'));
  assert.equal(response.status, 307);
  assert.equal(target.origin, provider);
  const headers = Object.fromEntries(response.headers);
  headers.location = local + target.pathname + target.search + target.hash;
  res.writeHead(307, headers);
  res.end();
});
await new Promise((ok) => gateway.listen(0, '127.0.0.1', ok));
const gatewayOrigin = 'http://127.0.0.1:' + gateway.address().port;
const server = createServer((req, res) => {
  if (!req.url.startsWith('/f/original-insurance')) {
    res.writeHead(404);
    return res.end();
  }
  record(new URL(req.url, local).href, req.headers.referer, req.method);
  res.writeHead(current.code, { 'content-type': 'text/html', 'cache-control': 'no-store' });
  res.end(current.body);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const local = 'http://127.0.0.1:' + server.address().port;
try {
  for (const engine of [chromium, webkit]) {
    const b = await engine.launch(
      engine === chromium
        ? {
            channel: 'chromium',
            ignoreDefaultArgs: ['--disable-back-forward-cache'],
            args: ['--enable-features=BackForwardCache'],
          }
        : {},
    );
    try {
      for (const direct of [true, false])
        for (const [path, selector, intent, mobile] of journeys)
          for (const code of [404, 503, 200]) {
            const site = direct ? publicSite : gatewayOrigin;
            const label = [engine.name(), direct ? 'direct' : '307', path, code].join(' ');
            current = {
              label,
              code,
              intent,
              hits: 0,
              redirects: 0,
              events: [],
              body:
                code === 200
                  ? '<!doctype html><body></body>'
                  : '<!doctype html><h1>Local fixture ' + code + '</h1>',
            };
            const run = current;
            const ctx = await b.newContext({
              serviceWorkers: 'block',
              viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
              hasTouch: mobile,
              isMobile: mobile,
              reducedMotion: 'reduce',
            });
            try {
              await ctx.route('**/*', async (r) => {
                const req = r.request(),
                  u = new URL(req.url());
                if (req.method() !== 'GET') {
                  errors.push([label, 'non GET']);
                  return r.abort();
                }
                if (u.origin === local) return r.continue();
                if (u.origin === provider && u.pathname === '/f/original-insurance') {
                  check(direct, 'unrouted');
                  record(u.href, req.headers().referer, req.method());
                  return r.fulfill({
                    status: code,
                    contentType: 'text/html',
                    headers: { 'cache-control': 'no-store' },
                    body: run.body,
                  });
                }
                if (u.origin !== site || u.pathname.startsWith('/_vercel/')) return r.abort();
                if (u.pathname === '/quote') return direct ? r.abort() : r.continue();
                const file = resolve(
                  root,
                  '.' + u.pathname,
                  extname(u.pathname) ? '' : 'index.html',
                );
                if (!file.startsWith(root + sep) || !existsSync(file)) return r.abort();
                return r
                  .fulfill({ path: file, headers: { 'cache-control': 'private,max-age=60' } })
                  .catch(() => {});
              });
              const p = await ctx.newPage();
              if (engine === chromium) {
                const cd = await ctx.newCDPSession(p);
                await cd.send('Network.setCacheDisabled', { cacheDisabled: false });
              }
              p.on('pageerror', (e) => errors.push([label, e.message]));
              await p.addInitScript((enabled) => {
                window.shows = [];
                addEventListener('pageshow', (e) => window.shows.push(e.persisted));
                // Browser consoles replay entries on cache restore. Count actual dispatches in
                // this isolated test tab instead. Never copy page URLs or input values.
                addEventListener('ois:conversion', (e) => {
                  const seen = JSON.parse(sessionStorage.getItem('fixture-events') || '[]');
                  seen.push(e.detail);
                  sessionStorage.setItem('fixture-events', JSON.stringify(seen));
                });
                document.addEventListener(
                  'DOMContentLoaded',
                  () =>
                    (document.documentElement.dataset.directQuotes = enabled
                      ? 'enabled'
                      : 'disabled'),
                );
              }, direct);
              const start = new URL(path, site);
              start.searchParams.set('utm_content', marker);
              await p.goto(start.href);
              const a = p.locator(selector).first();
              const state = async () => {
                await a.waitFor();
                await p.waitForFunction(
                  () => window.shows?.length && document.readyState === 'complete',
                );

                await p.evaluate(
                  () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
                );
                const phone = await p.evaluate(() =>
                  [...document.querySelectorAll('a[href="tel:+13105388666"]')].some((el) => {
                    const r = el.getBoundingClientRect();
                    return (
                      r.width &&
                      r.height &&
                      r.top >= 0 &&
                      r.bottom <= innerHeight &&
                      el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
                    );
                  }),
                );
                check(phone, 'phone not in view');
                check(
                  (await p.locator('#quote-recovery').isHidden()) &&
                    !(await p.locator('dialog[open]').count()),
                  'stuck overlay',
                );
                check(await p.evaluate(() => navigator.onLine), 'offline');
                const href = new URL(await a.getAttribute('href'), site);
                check(
                  href.origin === site && href.pathname === '/quote' && !href.href.includes(marker),
                  'stale href',
                );
                check(p.url() === start.href, 'unexpected return URL');
              };
              await state();
              for (let i = 1; i <= 2; i++) {
                const [response] = await Promise.all([
                  p.waitForResponse(
                    (r) =>
                      r.request().isNavigationRequest() &&
                      r.url().startsWith((direct ? provider : local) + '/f/'),
                  ),
                  mobile ? a.tap() : a.click(),
                ]);
                assert.equal(response.status(), code);
                await p.waitForURL(response.url(), { waitUntil: 'load' });
                await p.waitForFunction(
                  () => document.readyState === 'complete' && window.shows?.length,
                );
                await p.waitForTimeout(100);
                await p.goBack({ waitUntil: 'commit' });
                await state();
                await p.waitForTimeout(i === 2 && code === 503 && path === '/' ? 4200 : 80);
                check(await p.locator('#quote-recovery').isHidden(), 'late recovery');
                run.events = await p.evaluate(() =>
                  JSON.parse(sessionStorage.getItem('fixture-events') || '[]'),
                );
                check(run.hits === i && run.redirects === (direct ? 0 : i), 'automatic retry');
                check(
                  run.events.filter((e) => e.name === 'quote_open').length === i &&
                    !run.events.some((e) => /submit|message_sent/.test(e.name)) &&
                    !JSON.stringify(run.events).includes(marker),
                  'conversion',
                );
              }
              console.log(
                label,
                run.hits,
                run.redirects,
                run.events.map((e) => e.name).join(','),
                await p.evaluate(() => window.shows),
                errors.filter((e) => e[0] === label).map((x) => x[1]),
              );
            } finally {
              await ctx.close();
            }
          }
    } finally {
      await b.close();
    }
  }
} finally {
  gateway.close();
  server.close();
}
assert.deepEqual(errors, []);
