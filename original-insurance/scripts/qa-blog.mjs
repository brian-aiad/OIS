import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve, join } from 'node:path';
import { quotzalPublicQuoteRedirect } from '../src/server/quotzal-routing.js';
const root = resolve('dist');
const pages = JSON.parse(readFileSync('src/data/pages.json', 'utf8'));
const productPaths = readdirSync('dist/services', { withFileTypes: true })
  .filter((f) => f.isDirectory())
  .map((f) => '/services/' + f.name);
const server = createServer((req, res) => {
  let file = resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
  if (!file.startsWith(root)) {
    res.writeHead(400);
    res.end();
    return;
  }
  if (!extname(file)) file = join(file, 'index.html');
  if (!existsSync(file)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader(
    'content-type',
    {
      '.html': 'text/html; charset=utf-8',
      '.css': 'text/css',
      '.js': 'text/javascript',
      '.woff2': 'font/woff2',
    }[extname(file)] || 'application/octet-stream',
  );
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  await context.route('**/*', (route) =>
    route
      .request()
      .url()
      .startsWith(base + '/') && route.request().resourceType() !== 'image'
      ? route.continue()
      : route.abort(),
  );
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.events = [];
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (v) => (window.copied = v) },
    });
    window.addEventListener('ois:conversion', (e) => window.events.push(e.detail));
    document.addEventListener('click', (e) => {
      if (e.target.closest('a[data-quote]')) e.preventDefault();
    });
  });
  process.env.OIS_QUOTZAL_PUBLIC_FORM_ENABLED = 'true';
  process.env.OIS_QUOTZAL_AGENCY = 'original-insurance';
  const checkUrl = (url) => {
    const req = new URL(url, base);
    const result = quotzalPublicQuoteRedirect({ url: req.href, method: 'GET' });
    const dest = new URL(result.headers.get('Location'));
    assert.equal(dest.host, 'quotzal.com');
    assert.equal(dest.search, req.search);
    assert.equal(result.status, 307);
  };
  for (const path of ['/blog', '/es/blog']) {
    await page.goto(base + path);
    const years = await page.locator('.journal-year strong').allTextContents();
    assert.deepEqual(years, ['2026', '2025', '2024', '2023', '2022', '2021', '2020']);
    for (const [topic, total] of Object.entries({ life: 2, work: 2, home: 4, auto: 2, all: 10 })) {
      const control = page.locator('[data-filter="' + topic + '"]');
      await control.click();
      assert.equal(await control.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('.journal-row:visible').count(), total);
    }
    const urls = await page.locator('.journal-year').evaluateAll((a) => a.map((el) => el.href));
    for (const [i, link] of urls.entries()) {
      await page.goto(link);
      assert.ok(
        (await page.locator('#archive-note:target strong').textContent()).includes(years[i]),
      );
      assert.ok(
        (await page.locator('#archive-note .archive-source').getAttribute('href')).startsWith(
          'https://',
        ),
      );
    }
  }
  const articles = pages.filter((p) => p.article && p.article !== 'index');
  for (const item of articles) {
    await page.goto(base + item.path + '?private=test123');
    if (item.article === 'term-life') {
      const sources = page.locator('.journal-source a');
      assert.equal(await sources.count(), 3);
      for (const url of await sources.evaluateAll((nodes) => nodes.map((node) => node.href))) {
        assert.match(url, /^https:\/\/(www|banks\.data|edie)\.fdic\.gov\//);
      }
      assert.match(await page.locator('.journal-help [data-quote]').innerText(), /life|vida/i);
    }
    await page.locator('[data-copy]').click();
    await page.locator('.journal-checklist input').first().check();
    assert.equal(
      await page.evaluate(() => window.copied),
      'https://originalinsurance.net' + item.path,
    );
    await page.locator('.mobile-actions [data-quote]').click();
    const events = await page.evaluate(() => window.events);
    for (const name of ['article_share', 'quote_open']) {
      const group = events.filter((e) => e.name === name);
      assert.equal(group.length, 1);
      assert.equal(group[0].parameters.article_id, item.article);
    }
    assert.ok(!JSON.stringify(events).includes('test123'));
    const quotes = await page
      .locator('[data-quote]')
      .evaluateAll((nodes) => nodes.map((a) => a.href));
    assert.equal(new Set(quotes).size, 1);
    checkUrl(quotes[0]);
    await page.locator('.journal-nav a[lang]').click();
    assert.equal(
      new URL(page.url()).pathname,
      pages.find((p) => p.article === item.article && p.path !== item.path).path,
    );
  }
  console.log(
    articles.length +
      ' articles: translation, checklist, canonical sharing, event isolation, matching quote intent and Quotzal redirects passed.',
  );
  const translations = JSON.parse(readFileSync('src/data/guides-es.json'));
  let quoted = 0;
  page.setDefaultTimeout(6500);
  await page.goto(base + '/es/servicios');
  for (const [term, id] of [
    ['seguro de vida', 'life'],
    ['camioneta', 'commercial'],
    ['inquilinos', 'renters'],
    ['sr 22', 'sr22'],
    ['compensacion laboral', 'workers-comp'],
  ]) {
    await page.fill('#find-insurance', term);
    const first = page.locator('#service-matches [data-keywords]:visible').first();
    assert.equal(await first.getAttribute('href'), '/es/servicios/' + translations[id].slug, term);
  }
  await page.locator('#find-insurance').press('Escape');
  await page.selectOption('#browse-group', 'family');
  assert.equal(await page.locator('.directory-group:visible').count(), 1);
  assert.equal(await page.locator('.directory-group:visible').getAttribute('id'), 'family');
  for (const route of productPaths) {
    const translation = translations[route.split('/').pop()];
    const translated = '/es/servicios/' + translation.slug;
    await page.goto(base + route);
    assert.equal(await page.locator('.language-switch').getAttribute('href'), translated, route);
    assert.equal(await page.locator('.read-guide').getAttribute('href'), translated, route);
    const es = page.locator('.language a:not(.read-guide)');
    assert.equal(await es.count(), 1);
    const spanishUrl = await es.getAttribute('href');
    const primary = page.locator('#overview .actions [data-quote]');
    if (spanishUrl.startsWith('/quote')) {
      assert.equal(spanishUrl, (await primary.getAttribute('href')) + '&lang=es');
      checkUrl(spanishUrl);
      quoted++;
    } else {
      assert.equal(spanishUrl, '/es#ayuda');
      assert.equal(await page.locator('[data-quote]').count(), 0, route);
    }
    await page.locator('.read-guide').click();
    assert.equal(new URL(page.url()).pathname, translated);
    assert.equal(await page.locator('.language-switch').getAttribute('href'), route);
    assert.equal(await page.locator('h1').innerText(), translation.title);
    const quoteLinks = await page
      .locator('[data-quote]')
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href')));
    if (spanishUrl.startsWith('/quote')) {
      assert.ok(quoteLinks.length >= 3, translated);
      assert.ok(
        quoteLinks.every((url) => url === spanishUrl),
        translated,
      );
    } else {
      assert.equal(quoteLinks.length, 0, translated);
      assert.equal(await page.locator('.mobile-quote').getAttribute('href'), '/es#office-message');
    }
    const fields = page.locator('.ready-list input');
    assert.equal(await fields.count(), 3);
    await fields.first().check();
    assert.match(await page.locator('.guide-actions [role=status]').innerText(), /1 de 3/);
    await page.locator('details.call-notes summary').click();
    const pending = await page.locator('[data-pending]').innerText();
    assert.ok(
      pending.includes(translation.ready[1]) && !pending.includes(translation.ready[0]),
      translated,
    );
    await page.locator('[data-reset-list]').click();
    assert.equal(await page.locator('.ready-list input:checked').count(), 0);
    assert.match(await page.locator('.guide-actions [role=status]').innerText(), /0 de 3/);
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      translated + ' overflow',
    );
  }
  const staticPage = await browser.newPage({ javaScriptEnabled: false });
  await staticPage.route('**/*', (route) =>
    route
      .request()
      .url()
      .startsWith(base + '/') && route.request().resourceType() !== 'image'
      ? route.continue()
      : route.abort(),
  );
  await staticPage.goto(base + '/es/servicios');
  const plainLinks = staticPage.locator('.coverage-links a[href^="/es/servicios/"]:visible');
  assert.equal(await plainLinks.count(), productPaths.length);
  await plainLinks.first().click();
  assert.equal(await staticPage.locator('.ready-list input:visible').count(), 3);
  await staticPage.close();
  console.log(
    productPaths.length +
      ' service pages: ' +
      quoted +
      ' Spanish quote handoffs and ' +
      (productPaths.length - quoted) +
      ' assistance routes validated.',
  );
  const cases = {
    '/auto-insurance-downey-ca': ['auto'],
    '/home-insurance-downey-ca': ['home'],
    '/commercial-auto-insurance-downey': ['commercial'],
    '/services/life': ['life'],
    '/business-insurance-downey': ['other', 'business'],
    '/sr22-insurance-downey': ['auto', 'sr22'],
    '/no-license-auto-insurance-downey': ['auto', 'license'],
  };
  for (const route of pages.filter((p) => p.path.startsWith('/insurance/')))
    cases[route.path] = ['auto', null, route.path.split('/')[2]];
  for (const [path, [type, need, city]] of Object.entries(cases)) {
    await page.goto(base + '/es?from=' + encodeURIComponent(path));
    const a = await page.locator('[data-start-es]').evaluate((e) => e.href);
    const dest = new URL(a);
    checkUrl(a);
    const route = dest.searchParams;
    assert.equal(route.get('type'), type, path + ' at ' + a);
    assert.equal(route.get('need'), need ?? null, path);
    assert.equal(route.get('lang'), 'es', path);
    assert.equal(route.get('city'), city ?? null, path);
  }
  console.log(
    'All ' + Object.keys(cases).length + ' Spanish city and coverage transitions passed.',
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
