import { chromium } from 'playwright';
import fs from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const pages = JSON.parse(fs.readFileSync('src/data/pages.json'));
const summaries = JSON.parse(fs.readFileSync('src/data/service-seo.json'));
for (const [id, summary] of Object.entries(summaries)) {
  pages.push({
    path: '/services/' + id,
    title: summary.title + ' | Original Insurance',
    description: summary.description,
  });
}
for (const item of Object.values(JSON.parse(fs.readFileSync('src/data/guides-es.json')))) {
  pages.push({
    path: '/es/servicios/' + item.slug,
    title: item.title + ' | Original Insurance',
    description: item.description,
  });
}
const files = new Map(pages.map(({ path }) => [path, join('dist', path, 'index.html')]));
fs.mkdirSync('../output/playwright', { recursive: true });
const server = createServer((req, res) => {
  const file = files.get(new URL(req.url, 'http://localhost').pathname);
  if (!file || !fs.existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(fs.readFileSync(file));
});
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage();
try {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  await p.route('**/*', (route) =>
    route
      .request()
      .url()
      .startsWith(base + '/') && ['document', 'fetch'].includes(route.request().resourceType())
      ? route.continue()
      : route.abort(),
  );
  await p.goto(base + '/');
  const audit = await p.evaluate(async (pages) => {
    const entries = await Promise.all(
      pages.map(async (item) => {
        const r = await fetch(item.path);
        const text = await r.text();
        return [
          item.path,
          { item, status: r.status, doc: new DOMParser().parseFromString(text, 'text/html') },
        ];
      }),
    );
    const docs = new Map(entries);
    const targets = new Map();
    for (const [from, { doc }] of docs) {
      for (const a of doc.querySelectorAll('a[href]')) {
        const url = new URL(a.getAttribute('href'), 'https://originalinsurance.net' + from);
        if (
          url.origin !== 'https://originalinsurance.net' ||
          url.pathname === from ||
          !docs.has(url.pathname)
        )
          continue;
        if (!targets.has(url.pathname)) targets.set(url.pathname, new Set());
        targets.get(url.pathname).add(from);
      }
    }
    return entries.map(([route, { item, status, doc }]) => {
      const spanish = doc.documentElement.lang === 'es';
      const pair = doc
        .querySelector('link[hreflang="' + (spanish ? 'en' : 'es') + '"]')
        ?.getAttribute('href');
      const alternate = pair ? new URL(pair).pathname : null;
      const quotes = [...doc.querySelectorAll('a[href^="/quote"]')];
      const wrongLang =
        spanish &&
        quotes.some(
          (a) => new URL(a.getAttribute('href'), location.origin).searchParams.get('lang') !== 'es',
        );
      const guideLinks = [...doc.querySelectorAll('.related a[href]')].map((a) =>
        a.getAttribute('href'),
      );
      const suggestedGuides = [
        ...doc.querySelectorAll(
          '.es-read-next a[href^="/es/servicios/"], .guide-choices a[href^="/es/servicios/"]',
        ),
      ].map((a) => a.getAttribute('href'));
      const guide = /^\/(services|es\/servicios)\//.test(route);
      const form = doc.querySelector('#office-message form');
      const privacy = form?.querySelector('a[href$="privacidad"],a[href$="privacy"]');
      const profiles = [...doc.querySelectorAll('footer .networks a[data-profile]')];
      const templateProblems = [
        doc.querySelector(':is(div,span)[aria-label]:not([role],[hidden])')
          ? 'generic container with unsupported accessible name'
          : '',
        profiles.length !== 7 ||
        new Set(profiles.map((a) => a.href)).size !== 7 ||
        profiles.some(
          (a) =>
            !a.querySelector('svg') ||
            !a.getAttribute('aria-label') ||
            a.protocol !== 'https:' ||
            !a.relList.contains('noopener'),
        )
          ? 'footer profiles'
          : '',
        new Set([...doc.querySelectorAll('[id]')].map((el) => el.id)).size !==
        doc.querySelectorAll('[id]').length
          ? 'duplicate ID'
          : '',
        doc.documentElement.dataset.publicPath !== route ? 'analytics page path' : '',
        !doc.querySelector('main') || !doc.querySelector('header') || !doc.querySelector('footer')
          ? 'page landmarks'
          : '',
        !targets.has(route) ? 'no incoming link' : '',
        !alternate ||
        !docs.has(alternate) ||
        ![...doc.querySelectorAll('a[lang]')].some((a) => a.getAttribute('href') === alternate)
          ? 'language switch'
          : '',
        wrongLang ? 'Spanish quote language' : '',
        guide &&
        (guideLinks.length !== 3 ||
          new Set(guideLinks).size !== 3 ||
          guideLinks.includes(route) ||
          guideLinks.some((href) => !href.startsWith(spanish ? '/es/servicios/' : '/services/')))
          ? 'related guides'
          : '',
        new Set(suggestedGuides).size !== suggestedGuides.length
          ? 'duplicate suggested guides'
          : '',
        form && privacy?.getAttribute('href') !== (spanish ? '/es/privacidad' : '/privacy')
          ? 'privacy language'
          : '',
        !quotes.length && !doc.querySelector('a[href$="#office-message"],a[href$="#contact-form"]')
          ? 'no action'
          : '',
      ].filter(Boolean);
      const broken = [];
      for (const a of doc.querySelectorAll('a[href^="/"]')) {
        const url = new URL(a.getAttribute('href'), location.origin);
        if (['/quote', '/admin'].includes(url.pathname)) continue;
        const target = docs.get(url.pathname);
        if (!target) broken.push(a.getAttribute('href'));
        else if (url.hash && !target.doc.getElementById(decodeURIComponent(url.hash.slice(1))))
          broken.push(a.getAttribute('href'));
      }
      const levels = [...doc.querySelectorAll('main h1,main h2,main h3,main h4')].map(
        (h) => +h.tagName.slice(1),
      );
      return {
        route,
        status,
        title: doc.title,
        description: doc.querySelector('meta[name=description]')?.content,
        alternate,
        linkingPages: targets.get(route)?.size ?? 0,
        action: form || !quotes.length ? 'Office' : 'Quote',
        templateProblems,
        titleMatches: item.title === doc.title,
        descriptionMatches:
          doc.querySelector('meta[name=description]')?.content === item.description,
        h1: [...doc.querySelectorAll('h1')].map((h) => h.textContent.trim()),
        lang: doc.documentElement.lang,
        canonical: doc.querySelector('link[rel=canonical]')?.href,
        brokenLinks: broken,
        headingJumps: levels.filter((n, i) => i && n > levels[i - 1] + 1),
        missingAlt: [...doc.images].filter((i) => !i.hasAttribute('alt')).length,
        schema: [...doc.querySelectorAll('script[type="application/ld+json"]')].map(
          (s) => JSON.parse(s.textContent)['@type'],
        ),
      };
    });
  }, pages);
  fs.writeFileSync(
    '../output/playwright/acquisition-seo-audit.json',
    JSON.stringify(audit, null, 2),
  );
  const failures = audit.filter(
    (r) =>
      r.status !== 200 ||
      !r.titleMatches ||
      !r.descriptionMatches ||
      r.h1.length !== 1 ||
      r.brokenLinks.length ||
      r.templateProblems.length ||
      r.headingJumps.length ||
      r.missingAlt,
  );
  assert.deepEqual(
    failures.map((r) => r.route),
    [],
    'Check output/playwright/acquisition-seo-audit.json',
  );
  for (const r of audit) {
    assert.equal(r.lang, r.route === '/es' || r.route.startsWith('/es/') ? 'es' : 'en', r.route);
    assert.equal(r.canonical, 'https://originalinsurance.net' + r.route, r.route);
  }
  assert.equal(audit.find((p) => p.route === '/es').lang, 'es');
  assert.equal(new Set(audit.map((p) => p.title)).size, pages.length);
  assert.equal(
    new Set(audit.map((p) => p.description)).size,
    pages.length,
    'Duplicate description',
  );
  assert.equal(new Set(audit.map((p) => p.h1[0])).size, pages.length, 'Duplicate H1');
  console.log(
    `PASS: ${audit.length} production pages; exact metadata, unique titles, one H1, heading order, internal paths and anchors, alt attributes, Spanish language and schema inventory.`,
  );
} finally {
  server.close();
  await b.close();
}
