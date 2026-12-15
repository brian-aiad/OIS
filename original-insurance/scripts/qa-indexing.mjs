// Audit what crawlers receive, including generated pages outside pages.json.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const origin = 'https://originalinsurance.net';
const read = (file) => readFileSync(join('dist', file), 'utf8');
const urls = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const excluded = ['admin/index.html', 'quote/index.html', '404.html'];
const pages = new Map();
for (const file of readdirSync('dist', { recursive: true })) {
  const path = file.replaceAll('\\', '/');
  if (!/(^|\/)index\.html$/.test(path) || excluded.includes(path)) continue;
  const route = '/' + path.replace(/\/?index\.html$/, '');
  pages.set(origin + route, read(file));
}
assert.deepEqual(new Set(urls), new Set(pages.keys()), 'Sitemap must match all public HTML');
assert.equal(urls.length, pages.size, 'Repeated sitemap URL');
for (const path of excluded)
  assert.match(read(path), /<meta name="robots" content="noindex\b/, path);
const titles = new Set();
const descriptions = new Set();
const pairs = new Map();
const links = new Map();
for (const [url, html] of pages) {
  const { pathname } = new URL(url);
  const head = html.split('</head>')[0];
  const title = head.match(/<title>([^<]+)<\/title>/)?.[1];
  const desc = head.match(/<meta name="description" content="([^"]+)"/)?.[1];
  assert.ok(title?.trim() && !titles.has(title), 'Missing or duplicate title at ' + url);
  assert.ok(desc?.trim() && !descriptions.has(desc), 'Missing or duplicate description at ' + url);
  titles.add(title);
  descriptions.add(desc);
  assert.deepEqual(
    [...head.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((m) => m[1]),
    [url],
    url,
  );
  assert.match(head, /<meta name="robots" content="index, follow\b/, url);
  assert.doesNotMatch(head, /\b(?:noindex|nofollow)\b/, url);
  assert.equal(html.match(/<h1\b/g)?.length, 1, 'Expected one H1 at ' + url);
  assert.ok(head.includes('property="og:url" content="' + url + '"'), url);
  const image = head.match(/property="og:image" content="([^"]+)"/)?.[1];
  assert.ok(
    image?.startsWith(origin + '/') && existsSync(join('dist', new URL(image).pathname)),
    'Missing share image at ' + url,
  );
  assert.ok(head.includes('name="twitter:image" content="' + image + '"'), url);
  const nodes = [
    ...head.matchAll(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs),
  ].map((m) => JSON.parse(m[1]));
  const lang = /^\/es(?:\/|$)/.test(pathname) ? 'es' : 'en';
  assert.ok(head.includes('<html lang="' + lang + '"'), url);
  assert.ok(
    nodes.some((n) => n['@id'] === url + '#webpage' && n.url === url && n.inLanguage === lang),
    url,
  );
  const guide = pathname.startsWith('/services/') || pathname.startsWith('/es/servicios/');
  if (guide) {
    assert.ok(
      nodes.some((n) => n['@type'] === 'Service' && n.url === url),
      url,
    );
    assert.ok(
      nodes.some((n) => n['@type'] === 'BreadcrumbList'),
      url,
    );
  }
  const translations = Object.fromEntries(
    [...head.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => [
      m[1],
      m[2],
    ]),
  );
  if (
    guide ||
    ['/', '/es', '/services', '/es/servicios'].includes(pathname) ||
    /^\/(?:es\/)?blog(?:\/|$)/.test(pathname)
  ) {
    assert.equal(translations[lang], url, url);
    assert.equal(translations['x-default'], translations.en, url);
    assert.ok(
      translations.es?.startsWith(origin + '/es') &&
        translations.en &&
        translations.en !== translations.es,
      url,
    );
    pairs.set(url, translations);
  } else assert.deepEqual(translations, {}, url);
  const targets = new Set();
  for (const [, href] of html.matchAll(/<a\b[^>]*\shref="([^"]+)"/g)) {
    const target = new URL(href, url);
    if (target.origin === origin) targets.add(origin + target.pathname);
  }
  links.set(url, targets);
}
for (const [url, pair] of pairs) {
  for (const other of [pair.en, pair.es])
    assert.deepEqual(pairs.get(other), pair, 'Missing reciprocal language link at ' + url);
}
const reachable = new Set([origin + '/']);
for (const url of reachable)
  for (const link of links.get(url)) if (pages.has(link)) reachable.add(link);
assert.deepEqual(
  [...pages.keys()].filter((url) => !reachable.has(url)),
  [],
  'No crawlable links from homepage',
);
console.log(
  'Indexing checks passed for ' +
    pages.size +
    ' public pages, ' +
    pairs.size / 2 +
    ' language pairs and ' +
    excluded.length +
    ' exclusions.',
);
