import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { createServer } from 'node:http';
import assert from 'node:assert/strict';
import queryMiddleware from '../middleware.js';

const app = resolve(import.meta.dirname, '..');
const out = resolve(app, '../output/playwright');
mkdirSync(out, { recursive: true });
const config = JSON.parse(readFileSync(resolve(app, 'vercel.json')));
const pages = JSON.parse(readFileSync(resolve(app, 'src/data/pages.json')));
const productPaths = new Set(
  readdirSync(resolve(app, 'dist/services'), { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() && existsSync(resolve(app, 'dist/services', entry.name, 'index.html')),
    )
    .map((entry) => '/services/' + entry.name),
);
assert.ok(productPaths.size >= 45, 'Product guides are missing');
const esGuides = JSON.parse(readFileSync(resolve(app, 'src/data/guides-es.json')));
assert.equal(Object.keys(esGuides).length, productPaths.size);
for (const { slug } of Object.values(esGuides)) {
  assert.ok(existsSync(resolve(app, 'dist/es/servicios', slug, 'index.html')), slug);
  productPaths.add('/es/servicios/' + slug);
}
const englishPaths = new Set([...productPaths].filter((path) => path.startsWith('/services/')));
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
};
const dist = resolve(app, 'dist');
const server = createServer((req, res) => {
  const url = new URL(req.url, base);
  const redirect = config.redirects.find((r) => r.source === url.pathname);
  if (redirect) {
    res.writeHead(308, { Location: redirect.destination + url.search });
    res.end();
    return;
  }
  const query = queryMiddleware({ url: url.href });
  if (query) {
    res.writeHead(query.status, { Location: query.headers.get('location') });
    res.end();
    return;
  }
  if (url.pathname === '/cdn-cgi/l/email-protection') {
    res.writeHead(410, { 'X-Robots-Tag': 'noindex, nofollow' });
    res.end('Gone');
    return;
  }
  let file = resolve(dist, '.' + decodeURIComponent(url.pathname));
  if (!file.startsWith(dist)) {
    res.writeHead(403);
    res.end();
    return;
  }
  if (existsSync(file) && statSync(file).isDirectory()) file = resolve(file, 'index.html');
  let status = 200;
  if (!existsSync(file)) {
    file = resolve(dist, '404.html');
    status = 404;
  }
  res.writeHead(status, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
await context.route('**/*', (route) => {
  const u = new URL(route.request().url());
  return u.origin === base || u.protocol === 'data:' ? route.continue() : route.abort();
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => {
  // Chromium can report a cancelled native cross-document transition during rapid QA navigation.
  // This browser-generated cancellation is not a script exception; retain all other errors.
  if (
    e.message === 'Transition was aborted because of invalid state. ViewTransition opt-in disabled'
  )
    return;
  errors.push(e.message);
});
const checks = [];
const widths = [320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920, 2560];
try {
  for (const item of pages) {
    const response = await page.goto(base + item.path, { waitUntil: 'load' });
    assert.equal(response.status(), 200, item.path);
    await page.evaluate(() => document.fonts.ready);
    const meta = await page.evaluate(() => ({
      title: document.title,
      description: document.querySelector('meta[name="description"]')?.content,
      canonical: [...document.querySelectorAll('link[rel="canonical"]')].map((e) => e.href),
      h1: document.querySelectorAll('h1').length,
      main: document.querySelectorAll('main').length,
      noindex: document.querySelector('meta[name="robots"]')?.content.includes('noindex'),
      links: [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')),
    }));
    assert.ok(meta.title && meta.description);
    assert.equal(meta.h1, 1, item.path + ' h1');
    assert.equal(meta.main, 1);
    assert.equal(meta.noindex, false);
    assert.deepEqual(meta.canonical, ['https://originalinsurance.net' + item.path]);
    const lookup = page.locator('footer .agency-license');
    assert.equal(
      await lookup.getAttribute('href'),
      'https://cdicloud.insurance.ca.gov/cal/LicenseNumberSearch',
    );
    assert.match(await lookup.innerText(), /0E08517/);
    assert.match(
      await lookup.innerText(),
      item.path === '/es' || item.path.startsWith('/es/') ? /Ver licencia/ : /Check CA license/,
    );
    if (item.path === '/') {
      assert.equal(
        await page.locator('.hero-proof .agency-license').getAttribute('href'),
        await lookup.getAttribute('href'),
      );
      assert.equal(await page.getByRole('link', { name: /Downey\s*Our office city/i }).count(), 1);
    }
    if (item.path === '/') {
      const urls = await page
        .locator('.quote-start [data-quote]')
        .evaluateAll((links) => links.map((a) => a.getAttribute('href')));
      assert.deepEqual(urls, [
        '/quote?type=auto',
        '/quote?type=home',
        '/quote?type=life',
        '/quote?type=other&need=business',
      ]);
    }
    if (item.path === '/es') {
      assert.equal(await page.locator('[data-start-es]').getAttribute('href'), '/quote?lang=es');
      assert.deepEqual(
        await page
          .locator('.quote-start [data-quote]')
          .evaluateAll((links) => links.map((a) => a.getAttribute('href'))),
        [
          '/quote?type=auto&lang=es',
          '/quote?type=home&lang=es',
          '/quote?type=life&lang=es',
          '/quote?type=other&need=business&lang=es',
        ],
      );
      assert.deepEqual(
        await page
          .locator('[data-scene]')
          .evaluateAll((links) => links.map((a) => a.getAttribute('href'))),
        [
          '/es/seguro-de-vivienda-downey',
          '/es/seguro-de-auto-downey',
          '/es/seguro-comercial-downey',
        ],
      );
    }
    if (item.path === '/' || item.path === '/contact') {
      assert.equal(await page.locator('main .team-link[href="/team"] img').count(), 3);
    }
    if (item.path === '/business-insurance-downey') {
      for (const id of ['general-liability', 'business-package', 'workers-comp']) {
        const link = page.locator('#' + id + ' a[data-quote]');
        assert.equal(await link.getAttribute('href'), '/quote?type=other&need=' + id);
      }
    }
    if (item.path === '/es') {
      const choices = page.locator('#opciones a[data-quote]');
      assert.equal(await choices.count(), 8);
      const links = await choices.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href')));
      assert.ok(
        links.every(
          (link) =>
            new URL(link, 'https://originalinsurance.net').searchParams.get('lang') === 'es',
        ),
      );
      assert.ok(links.includes('/quote?type=life&lang=es'));
      assert.ok(links.includes('/quote?type=other&need=business&lang=es'));
    }
    if (item.article) {
      const es = item.path.startsWith('/es/');
      const sibling = pages.find((p) => p.article === item.article && p.path !== item.path);
      assert.equal(await page.locator('html').getAttribute('lang'), es ? 'es' : 'en');
      assert.equal(await page.locator('.language-switch').getAttribute('href'), sibling.path);
      assert.equal(await page.locator('.journal-nav a[lang]').getAttribute('href'), sibling.path);
      for (const variant of [item, sibling]) {
        const lang = variant.path.startsWith('/es/') ? 'es' : 'en';
        assert.equal(
          await page.locator('link[hreflang="' + lang + '"]').getAttribute('href'),
          'https://originalinsurance.net' + variant.path,
        );
      }
      if (item.article !== 'index') {
        const quotes = await page
          .locator('[data-quote]')
          .evaluateAll((nodes) => nodes.map((a) => a.href));
        assert.equal(
          new Set(quotes).size,
          1,
          'Article quote links should preserve the same intent',
        );
        const params = new URL(quotes[0]).searchParams;
        assert.ok(params.has('type'));
        assert.equal(params.get('lang'), es ? 'es' : null);
        assert.equal(await page.locator('.journal-checklist input').count(), 3);
        assert.equal(await page.locator('[data-copy]').isVisible(), true);
      }
    }
    if (item.path === '/team' || item.path === '/es/equipo') {
      const es = item.path.startsWith('/es/');
      assert.deepEqual(await page.locator('#operations h3').allTextContents(), [
        'Amira Aiad',
        'Yolanda Castillo',
        'Brian Aiad',
      ]);
      assert.match(await page.locator('[data-dept="operations"]').innerText(), /Yolanda Castillo/);
      assert.match(await page.locator('[data-dept="service"]').innerText(), /Mariana Torres/);
      assert.equal(
        await page.locator('#operations .department-manager .role').textContent(),
        es ? 'Gerente de operaciones de la agencia' : 'Agency Operations Manager',
      );
      const serviceLead = page.locator('#service .department-manager');
      assert.equal(await serviceLead.locator('h3').innerText(), 'Mariana Torres');
      assert.equal(
        await serviceLead.locator('.role').innerText(),
        es ? 'Gerente de atención al cliente' : 'Client Service Manager',
      );
      assert.doesNotMatch(
        await page.locator('.directory').innerText(),
        /Example profile|Perfil de ejemplo/i,
      );
      const accents = await page
        .locator('.team-owner img, .members .department-manager img')
        .evaluateAll((images) => images.map((image) => getComputedStyle(image).boxShadow));
      assert.equal(accents.length, 5);
      assert.notEqual(accents[0], 'none');
      assert.equal(new Set(accents).size, 1);
      const sizes = await page
        .locator('.team-owner img, .members img')
        .evaluateAll((images) => images.map((image) => image.offsetWidth));
      assert.equal(sizes.length, 16);
      const responsivePortraits = await page
        .locator('.team-owner img, .members img')
        .evaluateAll((images) =>
          images.every((image) => image.sizes && image.srcset.includes('224w')),
        );
      assert.ok(responsivePortraits, 'Provide a small, sharp portrait for phones');
      assert.ok(
        Math.min(...sizes) > 0 && Math.max(...sizes) - Math.min(...sizes) <= 1,
        'The owner and all four departments use the same portrait widths',
      );
    }
    if (item.path === '/team') {
      assert.equal(
        await page.locator('.team-hero a[href^="tel:"]').getAttribute('href'),
        'tel:+13105388666',
      );
      assert.equal(await page.locator('.team-hero a[href="/contact#office-message"]').count(), 1);
      const profiles = page.locator('main .team-owner, main .members li');
      assert.equal(await profiles.count(), 16);
      const names = await profiles.locator('h2, h3').allTextContents();
      assert.equal(new Set(names).size, 16, 'Each team member appears once');
      assert.equal(
        new Set(await profiles.locator('img').evaluateAll((imgs) => imgs.map((img) => img.src)))
          .size,
        16,
      );
      assert.equal(await profiles.filter({ hasText: 'Head of Marketing' }).count(), 1);
      for (const [section, name, role] of [
        ['.team-owner', 'Aiman Makrum', 'Owner & Principal Broker'],
        ['#operations li', 'Amira Aiad', 'Head of Marketing'],
        ['#operations li', 'Brian Aiad', 'Head of IT'],
      ]) {
        const member = page
          .locator(section)
          .filter({ has: page.getByRole('heading', { name, exact: true }) });
        assert.equal(await member.locator('.role').innerText(), role);
      }
      assert.equal(new Set(await profiles.locator('.role').allTextContents()).size, 16);
      for (const [id, person, title] of [
        ['sales', 'Gabriel Moreno', 'Personal Lines Manager'],
        ['business', 'Marcus Sullivan', 'Commercial Lines Manager'],
        ['service', 'Mariana Torres', 'Client Service Manager'],
        ['operations', 'Yolanda Castillo', 'Agency Operations Manager'],
      ]) {
        const lead = page.locator('#' + id + ' .department-manager');
        assert.equal(await lead.locator('h3').innerText(), person);
        assert.equal(await lead.locator('.role').innerText(), title);
      }
      assert.equal(await page.locator('.members details').count(), 15);
      assert.deepEqual(
        await page
          .locator('.directory section')
          .evaluateAll((groups) =>
            groups.map((group) => [group.id, group.querySelectorAll('li').length]),
          ),
        [
          ['sales', 4],
          ['business', 4],
          ['service', 4],
          ['operations', 3],
        ],
      );
      assert.equal(await page.locator('#business a[href="/business-insurance-downey"]').count(), 1);
      assert.equal(await page.locator('#sales a[data-quote]').count(), 1);
      assert.equal(await page.locator('#service a[href="/contact#office-message"]').count(), 1);
      assert.equal(await page.locator('#operations a[href="/about"]').count(), 1);
    }
    if (item.path === '/' || item.path === '/services') {
      const search = page.locator('#find-insurance');
      const matches = page.locator('#service-matches [data-keywords]');
      assert.equal(await matches.count(), englishPaths.size);
      assert.deepEqual(
        new Set(await matches.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href')))),
        englishPaths,
      );
      for (const [query, slug] of [
        ['work van', 'commercial'],
        ['inquilinos', 'renters'],
        ['sr 22', 'sr22'],
        ['proof', 'proof'],
        ['seguro de vida', 'life'],
        ['تأمين سيارات', 'auto'],
        ['workers comp', 'workers-comp'],
        ['insurance card', 'proof'],
      ]) {
        await search.fill(query);
        assert.ok(
          await page.locator('#service-matches a[href="/services/' + slug + '"]').isVisible(),
          query,
        );
      }
      for (const [text, id] of [
        ['quiero seguro de vida', 'life'],
        ['تأمين سيارات', 'auto'],
        ['تأمين حياة', 'life'],
        ['business insurance', 'business'],
      ]) {
        await search.fill(text);
        assert.equal(
          await page
            .locator('#service-matches [data-keywords]:visible')
            .first()
            .getAttribute('href'),
          '/services/' + id,
        );
      }
      await search.fill('life insurance');
      await search.press('ArrowDown');
      assert.equal(
        await page.evaluate(() => document.activeElement?.getAttribute('href')),
        '/services/life',
      );
      await page.keyboard.press('ArrowDown');
      assert.notEqual(
        await page.evaluate(() => document.activeElement?.getAttribute('href')),
        '/services/life',
      );
      await page.keyboard.press('Escape');
      assert.equal(await search.inputValue(), '');
      await search.fill('zzzz');
      assert.ok(await page.locator('.finder-fallback').isVisible());
      await search.press('Escape');
      assert.ok(await page.locator('#service-matches').isHidden());
    }
    for (const slug of item.path === '/' ? ['commercial', 'renters', 'life'] : []) {
      assert.equal(
        await page.locator('#service-matches a[href="/services/' + slug + '"]').count(),
        1,
      );
    }
    for (const link of meta.links.filter((l) => l.startsWith('/') && !l.startsWith('//'))) {
      const target = new URL(link, base + item.path).pathname;
      assert.ok(
        target === '/quote' || productPaths.has(target) || pages.some((p) => p.path === target),
        item.path + ' broken link ' + link,
      );
    }
    const layout = [];
    for (const width of widths) {
      await page.setViewportSize({ width, height: width === 1024 ? 768 : 900 });
      const overflow = await page.evaluate(() => ({
        w: innerWidth,
        scroll: document.documentElement.scrollWidth,
        bad: [...document.querySelectorAll('main *,header *,footer *')]
          .filter((e) => e.getBoundingClientRect().right > innerWidth + 2)
          .slice(0, 5)
          .map((e) => e.tagName + '.' + e.className),
      }));
      assert.ok(
        overflow.scroll <= width + 2,
        item.path + ' ' + width + 'px overflow ' + JSON.stringify(overflow),
      );
      layout.push(width);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    // Measure contrast after entrance animations reach their final visual state.
    await page.waitForTimeout(2000);
    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'wcag22aa'])
      .analyze();
    const violations = axe.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      description: v.description,
      nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
    }));
    checks.push({ path: item.path, widths: layout, violations });
    if (
      [
        '/',
        '/about',
        '/team',
        '/contact',
        '/services',
        '/locations',
        '/faq',
        '/privacy',
        '/auto-insurance-downey-ca',
        '/home-insurance-downey-ca',
        '/sr22-insurance-downey',
        '/no-license-auto-insurance-downey',
        '/commercial-auto-insurance-downey',
        '/insurance/norwalk',
      ].includes(item.path)
    ) {
      const slug = item.path === '/' ? 'home' : item.path.slice(1).replaceAll('/', '-');
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += 650) {
            window.scrollTo({ top: y, behavior: 'instant' });
            await new Promise((r) => setTimeout(r, 25));
          }
          window.scrollTo({ top: 0, behavior: 'instant' });
        });
        await page.evaluate(async () => {
          await Promise.all(
            [...document.images]
              .filter((i) => i.closest('main,header,footer'))
              .map((i) =>
                i.complete
                  ? Promise.resolve()
                  : new Promise((resolve) => {
                      i.addEventListener('load', resolve, { once: true });
                      i.addEventListener('error', resolve, { once: true });
                      setTimeout(resolve, 5000);
                    }),
              ),
          );
        });
        await page.waitForTimeout(850);
        assert.deepEqual(
          await page
            .locator('main img')
            .evaluateAll((images) =>
              images.filter((i) => i.complete && !i.naturalWidth).map((i) => i.src),
            ),
          [],
          item.path + ' broken images',
        );
        await page.screenshot({ path: resolve(out, `after-${slug}-${width}.png`), fullPage: true });
      }
    }
    console.log(item.path + ' — 11 widths; ' + violations.length + ' accessibility findings');
  }
  // Routing is verified against the exact deployment config and middleware locally.
  for (const item of pages.filter((p) => p.path !== '/')) {
    const r = await fetch(base + item.path + '/', { redirect: 'manual' });
    assert.equal(r.status, 308);
    assert.equal(r.headers.get('location'), item.path);
  }
  for (const path of ['/faq?q=test', '/faq/?q=test']) {
    const r = await fetch(base + path);
    assert.equal(r.status, 200);
    assert.equal(new URL(r.url).pathname, '/faq');
    assert.equal(new URL(r.url).search, '');
  }
  // The contact bar must leave the interactive home illustration usable on phones.
  for (const home of ['/', '/es']) {
    await page.goto(base + home);
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of [
      [320, 568],
      [375, 667],
      [390, 844],
      [430, 932],
    ]) {
      await page.setViewportSize({ width, height });
      const visible = await page.locator('[data-scene]').evaluateAll((links) => {
        const bar = document.querySelector('.mobile-actions')?.getBoundingClientRect();
        const bottom = bar?.height ? bar.top : innerHeight;
        return (
          links.every((a) => {
            const r = a.getBoundingClientRect();
            return (
              r.width > 0 &&
              r.height > 0 &&
              r.left >= 0 &&
              r.right <= innerWidth &&
              r.bottom <= bottom
            );
          }) && links.length === 3
        );
      });
      assert.ok(visible, home + ' coverage markers obscured at ' + width + 'px');
    }
  }
  // Follow a customer task from each interactive surface, without submitting any data.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base);
  for (const id of ['auto', 'home', 'business']) {
    await page.locator('[data-scene="' + id + '"]').click();
    assert.equal(await page.locator('#coverage-tab-' + id).getAttribute('aria-selected'), 'true');
  }
  const vcard = decodeURIComponent(await page.locator('.office-save').getAttribute('href'));
  assert.ok(vcard.includes('TEL;TYPE=WORK,VOICE:+13105388666'));
  assert.ok(vcard.includes('ADR;TYPE=WORK:;;9907 Paramount Blvd\\, Suite B;Downey;CA;90240;USA'));
  for (const [home, alternate] of [
    ['/', '/es'],
    ['/es', '/'],
  ]) {
    await page.goto(base + home);
    for (const width of [320, 390, 562]) {
      await page.setViewportSize({ width, height: 844 });
      const choices = page.locator('.footer-sections button');
      const language = page.locator('footer .footer-switch');
      await choices.first().waitFor();
      assert.equal(await choices.count(), 4);
      assert(await page.locator('#footer-office').isVisible());
      const reviews = page.locator('.customer-stories');
      const controls = await reviews.locator('.review-controls').boundingBox();
      const ratings = await reviews.locator('.ratings').boundingBox();
      const heading = await reviews.locator('.customer-stories-heading').boundingBox();
      assert(
        controls.height >= 44 && controls.y + controls.height < heading.y + heading.height - 8,
      );
      assert(ratings.x + ratings.width <= controls.x - 6 && Math.abs(controls.y - ratings.y) <= 1);
      const social = await page
        .locator('footer [data-profile]')
        .evaluateAll((links) => links.map((link) => link.getBoundingClientRect().top));
      assert.equal(social.length, 7);
      assert.equal(new Set(social).size, 1);
      assert(
        await page
          .locator('footer [data-profile]')
          .evaluateAll((links) =>
            links.every(
              (link) =>
                getComputedStyle(link).backgroundColor === 'rgba(0, 0, 0, 0)' &&
                link.offsetWidth >= 38 &&
                link.offsetHeight >= 44,
            ),
          ),
      );
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
        await new Promise(requestAnimationFrame);
      });
      // A breakpoint must not animate the height of every city row above the footer.
      assert.deepEqual(
        await page
          .locator('.area-city-links a')
          .evaluateAll((links) =>
            links
              .filter((link) => /padding|^all$/.test(getComputedStyle(link).transitionProperty))
              .map((link) => link.pathname),
          ),
        [],
        'City links must not animate their padding during a resize',
      );
      const footerStart = (await page.locator('footer').boundingBox()).height;
      for (const index of [1, 2, 3, 0]) {
        await choices.nth(index).click();
        const visible = page.locator('.footer-index > :is(nav,.footer-office):visible');
        assert.equal(await visible.count(), 1);
        assert.equal(
          await visible.getAttribute('id'),
          await choices.nth(index).getAttribute('aria-controls'),
        );
        assert.equal(await choices.nth(index).getAttribute('aria-pressed'), 'true');
        const menu = await page.locator('footer').boundingBox();
        const legal = await page.locator('.footer-legal').boundingBox();
        const dock = await page.locator('.mobile-actions').boundingBox();
        assert(Math.abs(menu.height - footerStart) <= 1, 'Footer topics should stay in place');
        assert(legal.y + legal.height <= dock.y, 'The contact bar must clear the legal links');
        assert.equal(await language.getAttribute('href'), alternate);
        assert((await language.isVisible()) && (await language.innerText()).trim().length > 0);
      }
      assert((await page.locator('.site-footer').boundingBox()).height < 540);
    }
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.locator('.footer-sections').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('.footer-index nav:visible').count(), 3);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + '/team');
  await page.locator('[data-dept="business"]').click();
  await page.locator('#business .department-manager summary').click();
  assert.ok(await page.locator('#business .department-manager .answer a').isVisible());
  await page.goto(base + '/services');
  await page.locator('#browse-group a').first().click();
  await page.locator('#browse-group a[aria-current]').waitFor({ state: 'attached' });
  assert.equal(await page.locator('.directory-group:visible').count(), 1);
  await page.locator('.directory-group:visible [data-all-groups]').click();
  await page.waitForURL('**/services#directory');
  await page.locator('.directory-group:visible').first().waitFor({ state: 'hidden' });
  await page.locator('#browse-group .browse-everything').click();
  await page.locator('.directory-group:visible').nth(1).waitFor();
  assert.equal(
    await page.locator('.directory-group:visible').count(),
    await page.locator('#browse-group a:not(.browse-everything)').count(),
  );
  assert.equal(await page.locator('.coverage-tile:visible').count(), 45);
  for (const route of ['/services', '/es/servicios']) {
    await page.goto(base + route);
    const search = page.locator('#find-insurance');
    const clear = page.locator('.guide-finder [data-clear-search]');
    await search.fill('vida');
    const first = page.locator('#service-matches [data-keywords]:visible').first();
    await search.press('ArrowDown');
    assert.equal(await first.evaluate((node) => node === document.activeElement), true);
    await page.keyboard.press('ArrowUp');
    assert.equal(await search.evaluate((node) => node === document.activeElement), true);
    await search.fill('unknown-987');
    assert.ok(await page.locator('.finder-fallback').isVisible());
    await clear.click();
    assert.equal(await search.inputValue(), '');
    assert.equal(await search.evaluate((node) => node === document.activeElement), true);
    assert.ok(await page.locator('#service-matches').isHidden());
    await search.fill('vida');
    const href = await first.getAttribute('href');
    await search.press('Enter');
    await page.keyboard.press('Enter');
    await page.waitForURL(base + href);
  }
  for (const route of ['/faq', '/es/preguntas']) {
    await page.goto(base + route);
    const search = page.locator('#faq-search');
    await search.fill(route === '/faq' ? 'Downey insurance cost' : 'Downey seguro cuesta');
    assert.equal(await page.locator('.faq-list details:visible').count(), 1);
    assert.match(
      await page.locator('#faq-search-status').innerText(),
      route === '/faq' ? /1 matching answer\./ : /Una respuesta/,
    );
    const first = page.locator('.information-answers details:visible > summary').first();
    await search.press('ArrowDown');
    assert.equal(await first.evaluate((node) => node === document.activeElement), true);
    await page.keyboard.press('Enter');
    assert.equal(await first.evaluate((node) => node.parentElement.open), true);
    await page.keyboard.press('Escape');
    assert.equal(await search.inputValue(), '');
    assert.equal(await search.evaluate((node) => node === document.activeElement), true);
    await search.fill('noresultxyz');
    assert.equal(await page.locator('.expand-answers').isVisible(), false);
    await page.locator('.faq-search [data-clear-search]').click();
    assert.equal(await search.inputValue(), '');
    assert.equal(await page.locator('.information-group:visible').count(), 4);
    await search.fill('???');
    assert.equal(await page.locator('.information-group:visible').count(), 0);
    await search.fill('SR‑22');
    await page.locator('.expand-answers').click();
    assert.ok((await page.locator('.faq-list details[open]:visible').count()) >= 5);
    await page.locator('#faq-search').fill('');
    assert.equal(await page.locator('.information-group:visible').count(), 4);
  }
  for (const route of ['/about', '/es/nosotros']) {
    await page.goto(base + route);
    await page.locator('.call-plan label').nth(2).click();
    assert.ok(await page.locator('.brief-2').isVisible());
    await page.keyboard.press('ArrowLeft');
    assert.ok(await page.locator('.brief-1').isVisible());
  }
  for (const path of ['/locations', '/es/ubicacion']) {
    await page.goto(base + path);
    assert.equal(await page.locator('.hours-list dt').count(), 7);
    assert.match(
      await page.locator('.visit-at-a-glance address').innerText(),
      /9907 Paramount Blvd/,
    );
    const map = page.locator('.office-map iframe');
    assert.ok(await map.isVisible(), path);
    assert.equal(await map.getAttribute('loading'), 'eager');
    assert.equal(await map.getAttribute('referrerpolicy'), 'no-referrer');
    assert.equal(await page.locator('[data-load-map]').count(), 0);
    const src = new URL(await map.getAttribute('src'));
    assert.equal(src.origin + src.pathname, 'https://www.google.com/maps');
    assert.equal(src.searchParams.get('output'), 'embed');
    assert.equal(src.searchParams.get('hl'), path === '/locations' ? 'en' : 'es');
    const address = await page.locator('.visit-at-a-glance address').innerText();
    assert.equal(src.searchParams.get('q'), address);
    assert.equal((await page.locator('.locations-map-caption').innerText()).trim(), address);
    assert.ok(await page.locator('.locations-map-external').isVisible());
    await page.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text) => {
            if (!text.includes('9907 Paramount Blvd')) throw new Error('Missing address');
          },
        },
      }),
    );
    await page.locator('[data-copy-address]').click();
    assert.equal(
      await page.locator('#copy-status').innerText(),
      path === '/locations' ? 'Address copied.' : 'Dirección copiada.',
    );
  }
  await page.goto(base + '/services/life');
  await page.locator('.ready-list input').first().check();
  await page.locator('[data-reset-list]').click();
  assert.equal(await page.locator('.ready-list input:checked').count(), 0);
  await page.goto(base + '/insurance-markets');
  await page.locator('#market-name').fill('progressive');
  const progressive = page.locator('[data-company="Progressive"]:visible img[alt="Progressive"]');
  await progressive.scrollIntoViewIfNeeded();
  await progressive.evaluate((image) => image.decode());
  assert.ok(await progressive.isVisible());
  await page.locator('#market-name').fill('unknown-987');
  assert.equal(await page.locator('[data-company]:visible').count(), 0);
  await page.goto(base + '/auto-insurance-downey-ca');
  await page.locator('[data-marker="1"]').click();
  assert.ok(await page.locator('.diagram-explanations details:nth-child(2) p').isVisible());
  await page.locator('.diagram-explanations summary').first().click();
  await page.locator('[data-marker="0"][aria-expanded="true"]').waitFor();
  assert.equal(await page.locator('[data-marker="1"]').getAttribute('aria-expanded'), 'false');

  const notFound = await page.goto(base + '/does-not-exist');
  assert.equal(notFound.status(), 404);
  assert.ok(
    await page
      .locator('meta[name="robots"]')
      .getAttribute('content')
      .then((v) => v.includes('noindex')),
  );
  assert.equal((await fetch(base + '/cdn-cgi/l/email-protection')).status, 410);
  // Keyboard menu, native dialog focus restoration, and no eager third-party iframe.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base);
  assert.equal(await page.locator('#quote-dialog').count(), 0);
  await page.locator('.menu-toggle').click();
  assert.equal(await page.locator('#mobile-nav').evaluate((d) => d.open), true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#mobile-nav').evaluate((d) => d.open), false);
  assert.equal(
    await page.locator('.menu-toggle').evaluate((e) => e === document.activeElement),
    true,
  );
  await page.locator('.nav-quote').click();
  await page.waitForURL(base + '/quote');
  assert.equal(await page.locator('main iframe').count(), 0);
  assert.equal(await page.locator('#quote-root').count(), 1);
  assert.ok(
    (await page.locator('meta[name="robots"]').getAttribute('content')).includes('noindex'),
  );
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));
  }
  await page.goto(base + '/faq');
  const faq = page.locator('.faq-list details').first();
  await faq.locator('summary').click();
  assert.equal(await faq.evaluate((d) => d.open), true);
  await page.goto(base);
  const review = page.locator('[data-review-gallery]');
  await review.locator('[data-review-next]').click();
  assert.equal(await review.locator('[data-review-count]').innerText(), '02 / 04');
  await review.locator('[data-review-prev]').click();
  assert.equal(await review.locator('[data-review-count]').innerText(), '01 / 04');
  // Coverage choices work with click, arrow keys, and direct guide links.
  const explorer = page.locator('[data-coverage-explorer]');
  const tabs = explorer.getByRole('tab');
  await tabs.nth(0).focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await tabs.nth(1).getAttribute('aria-selected'), 'true');
  assert.equal(await tabs.nth(1).evaluate((el) => el === document.activeElement), true);
  assert.equal(await explorer.locator('[role="tabpanel"]:visible').count(), 1);
  assert.equal(
    await explorer.locator('[role="tabpanel"]:visible .text-link').getAttribute('href'),
    '/home-insurance-downey-ca',
  );
  await page.keyboard.press('End');
  assert.equal(await tabs.count(), 5);
  assert.equal(await tabs.last().getAttribute('aria-selected'), 'true');
  await page.keyboard.press('Home');
  assert.equal(await tabs.nth(0).getAttribute('aria-selected'), 'true');
  for (const [key, path, href] of [
    ['life', '/services/life', '/quote?type=life'],
    ['business', '/business-insurance-downey', '/quote?type=other&need=business'],
    ['commercial', '/commercial-auto-insurance-downey', '/quote?type=commercial'],
  ]) {
    await explorer.locator('#coverage-tab-' + key).click();
    const panel = explorer.locator('[role="tabpanel"]:visible');
    assert.equal(await panel.locator('.text-link').getAttribute('href'), path);
    assert.equal(await panel.locator('[data-quote]').getAttribute('href'), href);
    for (const menu of ['.desktop-nav', '#mobile-nav']) {
      assert.equal(await page.locator(menu + ' details').count(), 0);
      assert.equal(await page.locator(menu + ' a[href="/services"]').count(), 1);
    }
    for (const menu of [
      '.footer-coverage',
      '[data-coverage-explorer] .explorer-panels .explorer-actions',
    ]) {
      assert.equal(await page.locator(menu + ' a[href="' + path + '"]').count(), 1);
    }
  }
  for (let i = 0; i < 4; i++) {
    const visibleReviews = await review.locator('figure:visible blockquote').allTextContents();
    assert.equal(visibleReviews.length, 3);
    assert.equal(
      new Set(visibleReviews).size,
      3,
      'Featured review must not repeat in supporting reviews',
    );
    await review.locator('[data-review-next]').click();
  }
  // Shortcuts should change the topic without losing unfinished text or sending a message.
  for (const path of ['/contact', '/es/contacto']) {
    await page.goto(base + path);
    const choices = page.locator('[data-help-topic]');
    assert.equal(await choices.count(), 3);
    await page.locator('#message').fill('Unsent draft');
    for (const choice of await choices.all()) {
      await choice.click();
      assert.equal(
        await page.locator('#topic').inputValue(),
        await choice.getAttribute('data-help-topic'),
      );
      assert.equal(await page.locator('#message').inputValue(), 'Unsent draft');
      assert.equal(
        await page.locator('#message-heading').innerText(),
        (await choice.innerText()).trim(),
      );
      assert.equal(await page.locator('[data-help-topic][aria-current]').count(), 1);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'office-message');
    }
    await page.locator('#topic').selectOption('General question');
    assert.equal(await page.locator('[data-help-topic][aria-current]').count(), 0);
  }
  // Form validation, mocked success/failure. No real customer messages are sent.
  await page.goto(base + '/contact');
  await page.locator('button[type="submit"]').click();
  assert.equal(await page.locator('#name').evaluate((e) => e.validity.valueMissing), true);
  await page.locator('#name').fill('QA Test');
  await page.locator('#email').fill('qa@example.com');
  await page.locator('#topic').selectOption('General question');
  await page.locator('#message').fill('Mocked browser test, never sent.');
  await page.locator('input[name=consent]').check();
  let receipt;
  let requestCount = 0;
  await page.route('https://quotzal.com/api/forms/original-insurance/contact', async (route) => {
    requestCount++;
    const payload = route.request().postDataJSON();
    receipt = payload.id;
    assert.equal(payload.consent, true);
    assert.equal(payload.language, 'English');
    assert.equal(payload.locale, 'en');
    assert.equal(payload.email, 'qa@example.com');
    assert.equal(payload.topic, 'General question');
    assert.equal(payload.message, 'Mocked browser test, never sent.');
    await route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ success: false }),
    });
  });
  await page.locator('button[type="submit"]').click();
  await page.locator('#form-status[data-state="error"]').waitFor();
  assert.equal(
    await page.locator('#contact-backup a:visible').getAttribute('href'),
    'tel:+13105388666',
  );
  assert.equal(await page.locator('#message').inputValue(), 'Mocked browser test, never sent.');
  assert.equal(await page.locator('#email').inputValue(), 'qa@example.com');
  assert.equal(
    await page.locator('.contact-email-option a').getAttribute('href'),
    'mailto:contact@originalinsurance.net',
  );
  await page.unroute('https://quotzal.com/api/forms/original-insurance/contact');
  await page.route('https://quotzal.com/api/forms/original-insurance/contact', async (route) => {
    requestCount++;
    assert.equal(route.request().postDataJSON().id, receipt);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, reference: receipt }),
    });
  });
  await page.locator('#contact-form').evaluate((form) => {
    form.requestSubmit();
    form.requestSubmit();
  });
  await page.locator('#form-status[data-state="success"]').waitFor();
  assert.equal(await page.locator('#name').inputValue(), '');
  assert.equal(await page.locator('#contact-backup').isHidden(), true);
  assert.equal(requestCount, 2);
  await page.unroute('https://quotzal.com/api/forms/original-insurance/contact');
  await page.goto(base + '/es#office-message');
  await page.route('https://quotzal.com/api/forms/original-insurance/contact', async (route) => {
    requestCount++;
    const data = route.request().postDataJSON();
    assert.equal(data.language, 'Spanish');
    assert.equal(data.locale, 'es');
    assert.notEqual(data.id, receipt);
    await route.fulfill({ json: { success: true, reference: data.id } });
  });
  await page.locator('#name').fill('Prueba local');
  await page.locator('#email').fill('qa@example.com');
  await page.locator('#topic').selectOption('General question');
  await page.locator('#message').fill('Mensaje de prueba local.');
  await page.locator('input[name=consent]').check();
  await page.locator('#contact-form button[type=submit]').click();
  await page.locator('#form-status[data-state="success"]').waitFor();
  assert.equal(requestCount, 3);
  // Reduced motion, 200%-equivalent layout, and no-JavaScript navigation/content.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(base);
  assert.equal(
    await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior),
    'auto',
  );
  await page.setViewportSize({ width: 640, height: 400 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));
  const nojs = await browser.newContext({ javaScriptEnabled: false });
  const staticPage = await nojs.newPage();
  await staticPage.goto(base + '/auto-insurance-downey-ca');
  assert.equal(await staticPage.locator('h1').count(), 1);
  assert.ok(
    await staticPage
      .locator('main')
      .innerText()
      .then((t) => t.length > 1000),
  );
  await staticPage.goto(base);
  assert.equal(await staticPage.locator('[data-coverage-panel]:visible').count(), 5);
  assert.equal(await staticPage.locator('[data-review]:visible').count(), 4);
  assert.equal(await staticPage.locator('.review-support:visible').count(), 0);
  const example = pages.find((p) => p.article === 'delivery' && p.path.startsWith('/es/'));
  await staticPage.goto(base + example.path);
  assert.equal(await staticPage.locator('article h2').first().isVisible(), true);
  assert.equal(await staticPage.locator('.journal-tools').isHidden(), true);
  assert.equal(
    await staticPage.locator('.journal-help [data-quote]').getAttribute('href'),
    '/quote?type=commercial&lang=es',
  );
  for (const path of ['/contact', '/es', '/es/contacto']) {
    await staticPage.goto(base + path + '#contact-form');
    assert.equal(await staticPage.locator('#contact-form button').isVisible(), false);
    assert.equal(
      await staticPage.locator('#contact-backup a:visible').getAttribute('href'),
      'tel:+13105388666',
    );
    assert.equal(
      await staticPage.locator('.contact-email-option a:visible').getAttribute('href'),
      'mailto:contact@originalinsurance.net',
    );
  }
  await nojs.close();
  assert.equal(errors.length, 0, 'Browser errors: ' + errors.join('; '));
  writeFileSync(
    resolve(out, 'qa-results.json'),
    JSON.stringify(
      {
        pages: checks,
        errors,
        interactions: 'passed',
        routing: 'passed',
        noJavaScript: 'passed',
        form: 'mocked success and failure passed',
      },
      null,
      2,
    ),
  );
  const findings = checks.reduce((sum, c) => sum + c.violations.length, 0);
  assert.equal(findings, 0, 'Accessibility findings must be resolved; see saved report.');
  console.log(
    `Completed ${pages.length} routes × 11 widths. ${findings} accessibility findings. Interaction, routing, reduced-motion, no-JS and mocked form checks passed.`,
  );
  if (findings) process.exitCode = 1;
} catch (error) {
  writeFileSync(
    resolve(out, 'qa-results.json'),
    JSON.stringify({ pages: checks, errors, failure: String(error) }, null, 2),
  );
  throw error;
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
}
