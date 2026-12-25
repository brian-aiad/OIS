import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve, sep, extname } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';

// Simulate a network round trip per uncached request, leaving Chrome's real cache enabled.
const delay = 150;
const root = resolve('dist');
const mime = {
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.html': 'text/html; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};
const requests = [];
const server = createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  const file = resolve(root, '.' + pathname, extname(pathname) ? '' : 'index.html');
  if (
    req.method !== 'GET' ||
    !file.startsWith(root + sep) ||
    !existsSync(file) ||
    !mime[extname(file)]
  )
    return res.writeHead(404).end();
  requests.push({
    url: req.url,
    referrer: req.headers.referer,
    dest: req.headers['sec-fetch-dest'],
  });
  const body = readFileSync(file);
  const compress = /\.(html|css|js|svg)$/.test(file);
  setTimeout(() => {
    res.writeHead(200, {
      'Content-Security-Policy':
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src 'none'; base-uri 'none'",
      'Content-Type': mime[extname(file)],
      'Cache-Control': pathname.startsWith('/_astro/')
        ? 'public, max-age=31536000, immutable'
        : 'public, max-age=0, must-revalidate',
      ...(compress ? { 'Content-Encoding': 'gzip' } : {}),
    });
    res.end(compress ? gzipSync(body) : body);
  }, delay);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const mobile of [true, false]) {
    for (const [home, first, next] of [
      ['/', '/services', '/contact'],
      ['/es', '/es/servicios', '/es/contacto'],
    ]) {
      const ctx = await browser.newContext({
        isMobile: mobile,
        hasTouch: mobile,
        viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      });
      const page = await ctx.newPage();
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'connection', {
          value: { saveData: false, effectiveType: '4g' },
        });
        addEventListener(
          'click',
          () => {
            sessionStorage.setItem('click', String(performance.timeOrigin + performance.now()));
          },
          true,
        );
        addEventListener('pagereveal', (e) => {
          if (e.viewTransition)
            window.finished = e.viewTransition.finished.then(() => performance.now());
        });
      });
      await page.goto(origin + home);
      for (const target of [first, next]) {
        const link = page.locator(
          (mobile ? '#mobile-nav nav' : '.desktop-nav') + ' a[href="' + target + '"]',
        );
        const start = requests.length;
        if (mobile) await page.locator('.menu-toggle').tap();
        else await link.hover();
        await page.waitForTimeout(400);
        const before = requests.length;
        const early = requests.slice(start, before);
        const styles = early.filter((r) => r.url.endsWith('.css'));
        assert.equal(styles.length, target === first ? 1 : 0, 'Only warm missing styles');
        assert.ok(
          early.every((r) => r.dest !== 'document'),
          'Never fetch another document on intent',
        );
        for (const style of styles) {
          assert.match(style.url, /^\/_astro\/[\w.-]+\.css$/);
          assert.equal(style.referrer, undefined, 'Omit referrer on stylesheet hint');
        }
        await Promise.all([page.waitForURL(origin + target), mobile ? link.tap() : link.click()]);
        await page.waitForFunction(
          () => performance.getEntriesByName('first-contentful-paint').length,
        );
        assert.ok(await page.locator('main h1').first().isVisible());
        const timing = await page.evaluate(async () => {
          const offset = performance.timeOrigin - Number(sessionStorage.getItem('click'));
          const fcp = performance.getEntriesByName('first-contentful-paint')[0].startTime;
          const finish = await window.finished;
          return {
            paint: Math.round(offset + fcp),
            settled: Math.round(offset + Math.max(fcp, finish ?? 0)),
            css: performance
              .getEntriesByType('resource')
              .filter((e) => e.name.endsWith('.css'))
              .map((e) => Math.round(e.duration)),
            ttfb: Math.round(performance.getEntriesByType('navigation')[0].responseStart),
          };
        });
        assert.equal(timing.settled, timing.paint, 'No blocking full-page fade');
        for (const style of styles) {
          assert.ok(
            !requests.slice(before).some((r) => r.url === style.url),
            'Use the warmed stylesheet',
          );
        }
        console.log(
          JSON.stringify({
            mobile,
            target,
            ...timing,
            early: styles.map((r) => r.url),
          }),
        );
      }
      await ctx.close();
    }
  }
  // Simulate opt-outs without disabling the HTTP cache via network interception.
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', {
      value: { saveData: location.pathname === '/', effectiveType: '4g' },
    });
  });
  page.setDefaultTimeout(5000);
  await page.goto(origin + '/?campaign=synthetic');
  const css = page.locator('link[rel="prefetch"]');
  const link = page.locator('.desktop-nav a[href="/services"]');
  const guarded = requests.length;
  await link.hover();
  await page.waitForTimeout(180);
  assert.equal(await css.count(), 0);
  await page.evaluate(() =>
    Object.assign(navigator.connection, { saveData: false, effectiveType: '3g' }),
  );
  await link.focus();
  await page.waitForTimeout(180);
  assert.equal(await css.count(), 0);
  await page.evaluate(() => (navigator.connection.effectiveType = '4g'));
  await page.locator('.nav-quote').hover();
  await page.waitForTimeout(180);
  assert.equal(await css.count(), 0);
  await page.context().setOffline(true);
  await link.hover();
  await page.waitForTimeout(180);
  assert.equal(await css.count(), 0);
  await page.context().setOffline(false);
  await link.blur();
  assert.ok(!requests.slice(guarded).some((r) => r.url.endsWith('.css') || r.dest === 'document'));
  await link.focus();
  await css.waitFor({ state: 'attached' });
  await page.waitForTimeout(250);
  const warmed = requests.slice(guarded).filter((r) => r.url.endsWith('.css'));
  assert.equal(warmed.length, 1);
  assert.equal(warmed[0].referrer, undefined);
  await page.keyboard.press('Enter');
  await page.waitForURL(origin + '/services');
  const guide = page.locator('main a[href^="/services/"][data-nav-style]:visible').first();
  const path = await guide.getAttribute('href');
  await guide.focus();
  await css.waitFor({ state: 'attached' });
  await page.keyboard.press('Enter');
  await page.waitForURL(origin + path);
  await page.goBack();
  assert.equal(page.url(), origin + '/services');

  // A Spanish local referral must survive landing-page and nested guide navigation.
  const businessPath = '/es/seguro-comercial-downey';
  await page.goto(origin + '/es/seguros/commerce');
  const businessLink = page.locator(`footer a[href^="${businessPath}"]`).first();
  assert.equal(
    new URL(await businessLink.getAttribute('href'), origin).searchParams.get('city'),
    'commerce',
  );
  await businessLink.click();
  for (const [guidePath, type, need] of [
    ['/es/servicios/seguro-para-contratistas', 'other', 'business'],
    ['/es/servicios/comparar-cotizaciones-comerciales', 'other', 'business'],
    ['/es/servicios/paquete-para-negocios', 'other', 'business-package'],
    ['/es/servicios/seguro-de-auto-comercial', 'commercial', null],
    ['/es/servicios/compensacion-laboral', 'other', 'workers-comp'],
  ]) {
    await page.locator(`.es-read-next a[href^="${guidePath}"]`).click();
    assert.equal(new URL(page.url()).searchParams.get('city'), 'commerce');
    const quote = new URL(await page.locator('.opening [data-quote]').getAttribute('href'), origin);
    assert.equal(quote.searchParams.get('type'), type);
    assert.equal(quote.searchParams.get('need'), need);
    assert.equal(quote.searchParams.get('city'), 'commerce');
    assert.equal(quote.searchParams.get('lang'), 'es');
    await page.goBack();
  }
  await page.close();

  const local = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  for (const [cityPath, directory, alternate, lang, group, tile, guide] of [
    [
      '/insurance/long-beach', '/services', '/es/servicios', 'es',
      'recreational', 'boat', 'seguro-de-embarcaciones',
    ],
    [
      '/es/seguros/montebello', '/es/servicios', '/services', 'en',
      'family', 'term-life', 'term-life',
    ],
  ]) {
    const city = cityPath.split('/').pop();
    await local.goto(origin + cityPath);
    await local.locator('.community aside a.text-link').click();
    await local.waitForURL(`${origin}${directory}?city=${city}`);
    const languageLinks = local.locator(`a[lang="${lang}"][href^="${alternate}?"]`);
    await local.locator(`#browse-group a[href="#${group}"]`).click();
    assert.deepEqual(
      await languageLinks.evaluateAll((links) => links.map((link) => link.getAttribute('href'))),
      Array(5).fill(`${alternate}?city=${city}#${group}`),
    );
    // A deep URL must restore the selected guide even before the first category interaction.
    await local.goto(`${origin}${directory}?city=${city}&private=synthetic#${tile}`);
    assert.deepEqual(
      await languageLinks.evaluateAll((links) => links.map((link) => link.getAttribute('href'))),
      Array(5).fill(`${alternate}?city=${city}#${tile}`),
    );
    await local.locator('button.menu-toggle').click();
    await local.locator(`#mobile-nav a[lang="${lang}"]`).click();
    await local.waitForURL(`${origin}${alternate}?city=${city}#${tile}`);
    const product = local.locator(`.coverage-tile#${tile}`);
    assert.ok(await product.isVisible());
    await product.locator(`a[href^="${alternate}/${guide}?"]`).click();
    await local.waitForURL(`${origin}${alternate}/${guide}?city=${city}`);
    const quote = new URL(await local.locator('.opening [data-quote]').getAttribute('href'), origin);
    assert.deepEqual(Object.fromEntries(quote.searchParams), {
      type: tile === 'boat' ? 'boat' : 'life',
      city,
      ...(lang === 'es' ? { lang } : {}),
    });
    const examplePath = `${lang === 'es' ? '/es/seguros/' : '/insurance/'}${city}#local-example`;
    await local.locator(`.guide-example a[href="${examplePath}"]`).click();
    await local.waitForURL(origin + examplePath);
    await local.waitForFunction(() => {
      const heading = document.querySelector('#local-example').getBoundingClientRect();
      const header = document.querySelector('.site-header').getBoundingClientRect();
      return heading.top >= header.bottom && heading.bottom < innerHeight;
    });
  }
  await local.close();

  const fallback = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  await fallback.goto(origin + '/es');
  await fallback.locator('[data-menu-fallback] summary').click();
  await fallback.locator('[data-menu-fallback] a[href="/es/servicios"]').click();
  assert.equal(fallback.url(), origin + '/es/servicios');
  assert.ok(await fallback.locator('main h1').isVisible());
  // Policy help should land at the Spanish contact form without loading the homepage.
  await fallback.goto(origin + '/es/servicios/comprobante-de-seguro');
  await fallback.locator('#overview .actions .button').click();
  assert.equal(fallback.url(), origin + '/es/contacto#request-documents');
  // Poll from Node because the page has no JavaScript timers. Let native fragment scrolling settle.
  const backup = fallback.locator('#contact-backup a[href^="tel:"]');
  const deadline = Date.now() + 5000;
  while (true) {
    const box = await backup.boundingBox();
    const header = await fallback.locator('header').first().boundingBox();
    if (box && header && box.y >= header.y + header.height && box.y + box.height <= 770) break;
    assert.ok(Date.now() < deadline, 'Spanish no-JS phone fallback outside mobile viewport');
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  await fallback.close();
  console.log('PASS: navigation, bilingual city referrals, local examples, keyboard, Back and no-JS menu.');
} finally {
  await browser.close();
  server.close();
}
