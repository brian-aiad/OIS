// Audit what crawlers receive, including generated pages outside pages.json.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const origin = 'https://originalinsurance.net';
const read = (file) => readFileSync(join('dist', file), 'utf8');
const entries = [...read('sitemap.xml').matchAll(/<url>([\s\S]*?)<\/url>/g)];
const urls = entries.map(([, entry]) => entry.match(/<loc>([^<]+)<\/loc>/)[1]);
const leads = new Map();
for (const [i, [, entry]] of entries.entries()) {
  const matches = [...entry.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)];
  assert.ok(matches.length <= 1, urls[i]);
  if (matches.length) leads.set(urls[i], matches[0][1]);
}
const uniqueTopics = new Set();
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
// Pin the original separately from the corrected photo with old sign residue removed.
const storefront = readFileSync('src/assets/photos/downey-entrance-clean.webp');
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
assert.equal(
  sha256(readFileSync('../docs/brand-assets/ois-logo-sources/OIS STOREFRONT.png')),
  'a414a2fff71540f8787d5ef702afe62456714baad2edbd971b7e405322ffcf60',
  'Preserve the supplied Downey storefront source',
);
assert.equal(
  sha256(storefront),
  '27423900282e9ff4bab7705c9deb41c00934c3eb4944ade81d4c8bb13b3e0202',
  'Use the reviewed Downey storefront retouch with the original sign and entrance',
);
const agencyImages = new Set();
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
  const metadata = await sharp(join('dist', new URL(image).pathname)).metadata();
  for (const [field, value] of Object.entries({
    width: metadata.width,
    height: metadata.height,
    type: 'image/' + metadata.format,
  })) {
    assert.ok(
      head.includes('property="og:image:' + field + '" content="' + value + '"'),
      url + ' ' + field,
    );
  }
  const nodes = [
    ...head.matchAll(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs),
  ].map((m) => JSON.parse(m[1]));
  const primary = nodes.find((n) => n['@id'] === url + '#webpage')?.primaryImageOfPage?.url;
  const agency = nodes.find((n) => n['@type'] === 'InsuranceAgency');
  if (agency) agencyImages.add(agency.image?.[0]);
  assert.equal(leads.get(url), primary, 'Sitemap and page disagree at ' + url);
  const main = html.split('<main')[1].split('</main>')[0];
  if (/^\/(?:es\/)?(?:insurance|seguros|services|servicios)\/[^/]+$/.test(pathname)) {
    const sectionNav = main.match(/<nav class="section-links"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(sectionNav, 'Missing section navigation at ' + url);
    const targets = [...sectionNav.matchAll(/href="#([a-z-]+)"/g)].map((m) => m[1]);
    assert.equal(targets.length, 3, 'Expected three section links at ' + url);
    for (const target of targets) {
      assert.ok(main.includes('id="' + target + '"'), 'Missing section ' + target + ' at ' + url);
    }
  }
  assert.doesNotMatch(
    main,
    /illustrative (image|view)|photos (are illustrative|illustrate)|enhanced view|imagen (ilustrativa|retocada)|fotos son ilustrativas/i,
    url,
  );
  if (primary) {
    const asset = new URL(primary);
    assert.equal(asset.origin, origin);
    assert.ok(existsSync(join('dist', asset.pathname)), url);
    const expected =
      pathname === '/' || pathname === '/es'
        ? 'southern-california-auto-home-business-v3'
        : asset.pathname;
    // Contact pages can have small team portraits before the main consultation photo.
    const contact = pathname === '/contact' || pathname === '/es/contacto';
    const lead = contact
      ? main.match(/<figure class="page-hero-image"[^>]*>[^]*?<img\b[^>]*>/)?.[0]
      : main.match(/<img\b[^>]*>/)?.[0];
    if (contact) assert.match(expected, /\/downey-consultation\./, url);
    assert.ok(lead?.includes(expected), 'Wrong lead at ' + url);
  }
  if (/^\/(?:services|blog|insurance)\//.test(pathname) || pathname.includes('-downey')) {
    assert.ok(primary, 'Missing topical photograph at ' + url);
    if (!pathname.startsWith('/es/')) {
      const name = new URL(primary).pathname.split('/').pop().split('.')[0];
      assert.ok(!uniqueTopics.has(name), 'Duplicate topical photograph at ' + url);
      uniqueTopics.add(name);
    }
  }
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
  {
    assert.equal(translations[lang], url, url);
    assert.equal(translations['x-default'], translations.en, url);
    assert.ok(
      translations.es?.startsWith(origin + '/es') &&
        translations.en &&
        translations.en !== translations.es,
      url,
    );
    pairs.set(url, translations);
  }
  assert.equal(
    leads.get(translations.en),
    leads.get(translations.es),
    'Different language pair images at ' + url,
  );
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
assert.equal(agencyImages.size, 1, 'All agency pages must point to the same office photo');
const [storefrontUrl] = agencyImages;
assert.ok(storefrontUrl?.startsWith(origin + '/_astro/'), 'Missing agency photograph');
assert.ok(
  readFileSync(join('dist', new URL(storefrontUrl).pathname)).equals(storefront),
  'Use the cleaned Downey storefront photograph for the agency',
);
// Astro keeps the source's content hash in the names of resized and converted photos.
const storefrontBase = new URL(storefrontUrl).pathname.replace(/\.webp$/, '_');
const storefrontLeads = ['/locations', '/es/ubicacion', '/insurance/downey', '/es/seguros/downey'];
for (const path of ['/', '/es', '/about', ...storefrontLeads]) {
  const html = pages.get(origin + path);
  const photos = [...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)];
  assert.ok(
    photos.some(([, src]) => src.startsWith(storefrontBase)),
    'Missing storefront at ' + path,
  );
  if (storefrontLeads.includes(path)) {
    const share = html.match(/property="og:image" content="([^"]+)"/)?.[1];
    assert.ok(share?.startsWith(origin + storefrontBase), 'Wrong storefront preview at ' + path);
  }
}
console.log(
  'Indexing checks passed for ' +
    pages.size +
    ' public pages, ' +
    pairs.size / 2 +
    ' language pairs and ' +
    excluded.length +
    ' exclusions. Verified ' +
    leads.size +
    ' lead images and ' +
    uniqueTopics.size +
    ' distinct topic photos.',
);
