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
  const noJs = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const menuStaticPage = await noJs.newPage();
  for (const path of ['/', '/es', '/services', '/es/servicios', '/insurance/anaheim', '/es/seguros/anaheim']) {
    await menuStaticPage.goto(base + path);
    const fallback = menuStaticPage.locator('[data-menu-fallback]');
    assert.ok(await fallback.isVisible(), path);
    await fallback.locator('summary').click();
    assert.ok(await fallback.locator('nav a').first().isVisible(), path);
    assert.equal(await menuStaticPage.locator('button.menu-toggle:visible').count(), 0, path);
  }
  for (const path of ['/blog', '/es/blog']) {
    await menuStaticPage.goto(base + path);
    const column = menuStaticPage.locator('[data-column]');
    const latest = await column.getAttribute('data-last');
    const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Los_Angeles' }).format();
    assert(latest && latest <= date, path);
    assert.equal(await column.locator('[data-featured] time').getAttribute('datetime'), latest);
    assert(await column.locator('[data-featured] article').isVisible());
    assert.equal(await column.locator('[data-featured] time').evaluate(el => getComputedStyle(el).fontSize), '14px');
    assert.equal(await column.locator('[data-featured] article').evaluate(el => getComputedStyle(el).paddingBottom), '12px');
    const dates = await column.locator('article time').evaluateAll(nodes => nodes.map(n => n.dateTime));
    assert.deepEqual(dates, [...new Set(dates)].sort().reverse());
    assert(dates.every(d => d <= latest));
  }
  await noJs.close();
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
    assert.deepEqual(years, [
      '2026',
      '2025',
      '2024',
      '2023',
      '2022',
      '2021',
      '2020',
      '2019',
      '2018',
    ]);
    for (const [topic, total] of Object.entries({ life: 2, work: 2, home: 5, auto: 3, all: 12 })) {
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
  for (const path of ['/', '/es']) {
    await page.goto(base + path);
    const inputs = page.locator('.compare-fields input');
    await inputs.first().fill('780');
    assert.match(await page.locator('.difference').innerText(), /equal|mismo/);
    await inputs.nth(1).fill('1680');
    assert.match(await page.locator('.difference').innerText(), /10[.,]00/);
    assert.equal(await page.locator('footer .networks a svg').count(), 7);
  }
  const local = pages.filter(
    (p) => p.path.startsWith('/insurance/') || p.path.startsWith('/es/seguros/'),
  );
  assert.equal(local.length, 40);

  const localQuotes = {
    downey: 'type=auto',
    norwalk: 'type=auto',
    bellflower: 'type=home&need=renters',
    lynwood: 'type=auto',
    cerritos: 'type=auto',
    whittier: 'type=other&need=business',
    lakewood: 'type=home&need=homeowners',
    'pico-rivera': 'type=home&need=renters',
    montebello: 'type=life',
    commerce: 'type=commercial',
    'long-beach': 'type=boat',
    'santa-fe-springs': 'type=other&need=business-package',
    'garden-grove': 'type=other&need=general-liability',
    anaheim: 'type=other&need=business',
    fullerton: 'type=auto',
    'huntington-beach': 'type=home&need=condo',
    'santa-ana': 'type=other&need=business',
  };
  let localExamples = 0;
  for (const { path, alternate } of local) {
    await page.goto(base + path);
    const example = page.locator('.takealong a[data-quote][data-focus]');
    const slug = path.split('/').pop();
    const exampleParams = localQuotes[slug];
    const directory = path.startsWith('/es/') ? '/es/servicios' : '/services';
    assert.equal(
      await page.locator('.community aside a.text-link').getAttribute('href'),
      directory + '?city=' + slug,
      path,
    );
    const target =
      '/quote?' + exampleParams + '&city=' + slug + (path.startsWith('/es/') ? '&lang=es' : '');
    assert.equal(await example.count(), exampleParams ? 1 : 0, path);
    if (exampleParams) {
      assert.equal(await example.getAttribute('href'), target, path);
      assert.match(await example.innerText(), path.startsWith('/es/') ? /^Cotizar / : /^Get /);
      checkUrl(target);
      localExamples++;
    }
    const generic = await page
      .locator('a[data-quote]:not([data-focus])')
      .evaluateAll((nodes) => nodes.map((a) => a.href));
    assert(generic.length >= 3);
    assert.equal(await page.locator('.mobile-quote[data-quote]').count(), 1, path);
    for (const link of generic) {
      const params = new URL(link).searchParams;
      assert.equal(params.get('city'), path.split('/').pop());
      assert.equal(params.get('lang'), path.startsWith('/es/') ? 'es' : null);
      assert(!params.has('type') && !params.has('need'), 'City must not preselect a policy');
    }
    assert.deepEqual(
      await page
        .locator('.city-choices a')
        .evaluateAll((nodes) => nodes.map((a) => a.dataset.focus)),
      ['auto', 'home', 'life', 'business'],
    );
    // The city and language should be obvious before the photo, even on a small phone.
    await page.evaluate(() => document.fonts.ready);
    const cityLayout = await page.locator('.city-hero').evaluate((hero) => {
      const box = (selector) => hero.querySelector(selector).getBoundingClientRect();
      return {
        alternate: hero.querySelector('.city-trail a[lang]').pathname,
        titleFirst: box('h1').bottom <= box('img').top,
        aligned: Math.abs(box('[data-quote]').top - box('.call').top) < 5,
        overflow: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
    assert.deepEqual(
      cityLayout,
      { alternate, titleFirst: true, aligned: true, overflow: false },
      path,
    );
    await page.goto(base + path + '?coverage=life&email=test123');
    if (exampleParams) assert.equal(await example.getAttribute('href'), target, path);
    const es = path.startsWith('/es/');
    const city = path.split('/').pop();
    const photo = await page.locator('.city-hero img').getAttribute('src');
    assert.ok(photo.includes(city === 'downey' ? 'downey-entrance' : 'place-' + city), path);
    assert.match(await page.locator('h1').innerText(), es ? /Vida/ : /Life/);
    assert.equal(
      new URL(await page.locator('.language-switch').evaluate((a) => a.href)).pathname,
      alternate,
    );
    assert.equal(
      new URL(await page.locator('.language-switch').evaluate((a) => a.href)).search,
      '?coverage=life',
    );
    const links = await page
      .locator('a[data-quote][data-focus], .city-hero .actions [data-quote]')
      .evaluateAll((nodes) => nodes.map((a) => a.href));
    assert.equal(links.length, exampleParams ? 12 : 11);
    for (const [index, href] of links.entries()) {
      checkUrl(href);
      const q = new URL(href).searchParams;
      assert.equal(q.get('city'), city);
      assert.equal(q.get('lang'), es ? 'es' : null);
      if (index === 0) assert.equal(q.get('type'), 'life');
      assert.ok(!href.includes('test123'));
    }
    await page.locator('.city-hero .actions [data-quote]').click();
    const clicks = await page.evaluate(() => window.events.filter((e) => e.name === 'quote_open'));
    assert.equal(clicks.length, 1);
    assert.equal(clicks[0].parameters.source_page, path);
    assert.equal(clicks[0].parameters.coverage, 'life');
    assert.ok(!JSON.stringify(clicks).includes('test123'));
    const guides = await page
      .locator('.community aside .place-guide')
      .evaluateAll((nodes) => nodes.map((a) => a.href));
    assert.equal(guides.length, 3);
    assert.ok(guides.every((url) => new URL(url).searchParams.get('city') === city));
  }

  console.log(
    `City photos, language switches, 40 general city pages and 440 campaign links plus ${localExamples} local example quotes verified.`,
  );
  const articles = pages.filter((p) => p.article && p.article !== 'index');
  for (const item of articles) {
    await page.goto(base + item.path + '?private=test123');
    if (item.article === 'term-life') {
      const sources = page.locator('.journal-source a');
      assert.equal(await sources.count(), 3);
      const pdf = sources.last();
      const spanish = item.path.startsWith('/es/');
      assert.ok(
        (await pdf.getAttribute('href')).endsWith(spanish ? '-spanish.pdf' : '-english.pdf'),
      );
      assert.ok((await pdf.innerText()).includes(spanish ? 'PDF en español' : '(PDF)'));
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
      assert.equal(group[0].parameters.source_page, item.path);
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
  // Follow both directories through an actual guide, including a language change.
  for (const es of [false, true]) {
    const directory = es ? '/es/servicios' : '/services';
    await page.goto(base + directory + '?city=montebello&private=test123');
    await page.locator('[data-featured="life"]').click();
    for (const spanish of [es, !es]) {
      await page.waitForLoadState('load');
      const expected = spanish ? '/es/servicios/' + translations.life.slug : '/services/life';
      assert.equal(page.url(), base + expected + '?city=montebello');
      const link = new URL(
        await page.locator('#overview .actions [data-quote]').getAttribute('href'),
        base,
      );
      assert.deepEqual(Object.fromEntries(link.searchParams), {
        type: 'life',
        city: 'montebello',
        ...(spanish ? { lang: 'es' } : {}),
      });
      if (spanish === es) await page.locator('.read-guide').click();
    }
  }
  const examples = JSON.parse(readFileSync('src/data/guide-examples.json'));
  assert.deepEqual(new Set(productPaths), new Set(Object.keys(examples).map((id) => '/services/' + id)));
  let quoted = 0;
  page.setDefaultTimeout(6500);
  for (const [directory, es] of [['/services', false], ['/es/servicios', true]]) {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(base + directory);
    const shortcuts = page.locator('.highlight-grid a:visible');
    await shortcuts.first().waitFor();
    const featured = await shortcuts.evaluateAll((links) =>
      links.map((link) => [link.dataset.featured, link.pathname]),
    );
    assert.equal(new Set(featured.map(([, path]) => path)).size, 6, directory);
    for (const [id, path] of featured) {
      assert.equal(path, directory + '/' + (es ? translations[id].slug : id), directory);
    }
    await page.locator('#browse-group a[href="#family"]').click();
    await page.locator('#family').waitFor({ state: 'visible' });
    assert.equal(await shortcuts.count(), 0, directory);
    await page.locator('#family [data-all-groups]').click();
    await shortcuts.first().waitFor();
    await page.locator('.browse-everything').click();
    await page.locator('.directory-group:visible').nth(1).waitFor();
    assert.equal(await shortcuts.count(), 0, directory);
    assert.equal(await page.locator('.coverage-tile:visible').count(), productPaths.length, directory);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [directory, prefix, terms] of [
    ['/services', '/services/', [['landlord insurance', 'landlord'], ['coverage for renters', 'renters'], ['home owners insurance', 'home'], ['motor home insurance', 'rv'], ['motor cycle', 'motorcycle']]],
    ['/es/servicios', '/es/servicios/', [['seguro para mi carro', 'auto'], ['seguro de mi casa', 'home'], ['quiero cotizar mi auto', 'auto']]],
  ]) {
    await page.goto(base + directory);
    for (const [term, id] of terms) {
      await page.fill('#find-insurance', term);
      const expected = directory.startsWith('/es') ? prefix + translations[id].slug : prefix + id;
      assert.equal(await page.locator('#service-matches [data-keywords]:visible').first().getAttribute('href'), expected, term);
    }
  }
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
  await page.locator('#browse-group a[href="#family"]').click();
  await page.locator('#browse-group a[aria-current]').waitFor({ state: 'attached' });
  assert.equal(await page.locator('.directory-group:visible').count(), 1);
  assert.equal(await page.locator('.directory-group:visible').getAttribute('id'), 'family');
  // Exercise both versions at the narrowest supported layout, including the
  // extra space required by the Spanish labels and checklist controls.
  const checkGuideLayout = async (route, example) => {
    await page.waitForLoadState('load');
    await page.locator('.guide-actions').waitFor({ state: 'visible' });
    assert.equal(await page.locator('.guide-example h2:visible').innerText(), example.heading, route);
    assert.deepEqual(await page.locator('.guide-example li:visible').allInnerTexts(), example.points, route);
    const description = await page.locator('meta[name="description"]').getAttribute('content');
    assert.ok(!(await page.locator('.call-notes').textContent()).includes(description), route);
    const issues = await page.evaluate(async () => {
      await document.fonts.ready;
      const failures = [];
      const box = (selector) => document.querySelector(selector).getBoundingClientRect();
      const center = (rect) => rect.top + rect.height / 2;
      if (document.documentElement.scrollWidth > innerWidth + 1) failures.push('overflow');
      if (box('h1').bottom > box('.opening .photo').top) failures.push('heading order');
      for (const row of ['.guide-trail', '.opening .actions', '.guide-actions']) {
        const children = Array.from(document.querySelector(row).children);
        if (
          children.some((el) => Math.abs(center(el.getBoundingClientRect()) - center(box(row))) > 3)
        )
          failures.push(row + ' wrapped');
      }
      for (const link of document.querySelectorAll('.related a, .reading a')) {
        const arrow = link.querySelector('svg').getBoundingClientRect();
        const row = link.getBoundingClientRect();
        if (Math.abs(row.right - arrow.right) > 2 || Math.abs(center(row) - center(arrow)) > 2)
          failures.push('misaligned link arrow');
      }
      return failures;
    });
    assert.deepEqual(issues, [], route);
  };
  await page.setViewportSize({ width: 320, height: 640 });
  for (const [path, guide] of [
    ['/accessibility', '/services/renters'],
    ['/es/accesibilidad', '/es/servicios/' + translations.renters.slug],
  ]) {
    await page.goto(base + path);
    const instructions = await page.locator('#information-1').innerText();
    await page.keyboard.press('Tab');
    assert.ok(await page.locator('.skip-link:focus').count(), path);
    assert.ok(instructions.includes((await page.locator('.skip-link').innerText()).trim()), path);
    await page.keyboard.press('Enter');
    await page.waitForURL(base + path + '#main-content');
    assert.equal(await page.locator('#main-content').count(), 1);
    assert.equal(await page.locator('#information-contact a[href^="tel:"]').count(), 1);
    await page.goto(base + guide);
    const item = page.locator('.ready-list input').first();
    await item.press('Space');
    assert.ok(await item.isChecked(), guide);
    const notes = page.locator('.call-notes summary');
    assert.ok(instructions.includes((await notes.innerText()).trim()), guide);
    await notes.press('Enter');
    assert.ok(await page.locator('.call-notes[open]').count(), guide);
  }
  for (const route of productPaths) {
    const translation = translations[route.split('/').pop()];
    const example = examples[route.split('/').pop()];
    const translated = '/es/servicios/' + translation.slug;
    await page.goto(base + route);
    await checkGuideLayout(route, example.en);
    assert.equal(await page.locator('.language-switch').getAttribute('href'), translated, route);
    assert.equal(await page.locator('.read-guide').getAttribute('href'), translated, route);
    assert.equal(await page.locator('.language a[href^="tel:"]').count(), 1);
    const es = page.locator('.language a[lang="es"]');
    assert.equal(await es.count(), 1);
    const supportUrl = ['/services/proof', '/services/certificates'].includes(route)
      ? '/es/contacto#request-documents'
      : '/es/contacto#office-message';
    const spanishUrl = await es.getAttribute('href');
    const primary = page.locator('#overview .actions [data-quote]');
    if (spanishUrl.startsWith('/quote')) {
      assert.equal(spanishUrl, (await primary.getAttribute('href')) + '&lang=es');
      checkUrl(spanishUrl);
      quoted++;
    } else {
      assert.equal(spanishUrl, supportUrl);
      assert.equal(await page.locator('[data-quote]').count(), 0, route);
    }
    await page.locator('.read-guide').click();
    assert.equal(new URL(page.url()).pathname, translated);
    await checkGuideLayout(translated, example.es);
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
      const visit = ['/services/notary', '/services/translation'].includes(route);
      assert.equal(
        await page.locator('#overview .actions .button').getAttribute('href'),
        visit ? '/es/ubicacion' : supportUrl,
        translated,
      );
      assert.equal(
        await page.locator('.mobile-quote').getAttribute('href'),
        '/es/contacto#office-message',
      );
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
    await fields.nth(1).check();
    await fields.nth(2).check();
    assert.match(await page.locator('[data-pending]').innerText(), /lista está completa/);
    await page.evaluate(() => {
      window.print = () => {
        window.printRequested = true;
      };
    });
    await page.locator('.print-list').click();
    assert.ok(await page.evaluate(() => window.printRequested), translated);
    await page.locator('[data-reset-list]').click();
    assert.ok(await fields.first().evaluate((field) => field === document.activeElement));
    assert.equal(await page.locator('.ready-list input:checked').count(), 0);
    assert.match(await page.locator('.guide-actions [role=status]').innerText(), /0 de 3/);
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      translated + ' overflow',
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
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
  for (const route of pages.filter((p) => p.path.startsWith('/insurance/'))) {
    const city = route.path.split('/')[2];
    cases[route.path] = [null, null, city];
  }
  for (const [path, [type, need, city]] of Object.entries(cases)) {
    await page.goto(base + '/es?from=' + encodeURIComponent(path));
    const a = await page.locator('[data-start-es]').evaluate((e) => e.href);
    const shared = await page
      .locator('.nav-quote, #mobile-nav [data-quote], footer [data-quote]')
      .evaluateAll((links) => links.map((link) => link.href));
    assert.ok(
      shared.length >= 3 && shared.every((href) => href === a),
      'Inconsistent Spanish entry at ' + path,
    );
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
  for (const [date, count] of [
    ['2026-12-14T07:59:59Z', 0],
    ['2026-12-21T07:59:59Z', 1],
    ['2026-12-21T08:00:00Z', 2],
    ['2027-02-01T09:00:00Z', 8],
  ]) {
    await page.clock.setFixedTime(new Date(date));
    for (const path of ['/blog', '/es/blog']) {
      await page.goto(base + path);
      assert.equal(await page.locator('.field-note article').count(), count);
      assert.equal(await page.locator('.field-note [data-featured] article').count(), count ? 1 : 0);
    }
  }
  console.log('Scheduled columns verified across the midnight Pacific boundary.');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
