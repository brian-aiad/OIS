import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';
import './qa-local-discovery.mjs';
import { coveragePaths } from '../src/server/coverage-routing.js';
const root = resolve(import.meta.dirname, '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const pages = JSON.parse(read('src/data/pages.json'));
const config = JSON.parse(read('vercel.json'));
const sitemap = read('public/sitemap.xml');
const origin = 'https://originalinsurance.net';
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const stories = JSON.parse(read('src/data/blog.json'));
const blogPaths = [];
for (const root of ['/blog', '/es/blog']) {
  for (const id of ['index', ...stories.map((p) => p.id)]) {
    const matches = pages.filter(
      (p) => p.article === id && (id === 'index' ? p.path === root : p.path.startsWith(root + '/')),
    );
    assert.equal(matches.length, 1, 'Missing or duplicate translation for ' + root + '/' + id);
    blogPaths.push(matches[0].path);
  }
}
const expected = [
  ...blogPaths,
  ...pages.filter((p) => p.path.startsWith('/es/') && p.alternate).map((p) => p.path),
  '/',
  '/services',
  '/es/servicios',
  '/insurance-markets',
  '/es',
  '/locations',
  '/about',
  '/team',
  '/contact',
  '/faq',
  '/privacy',
  '/accessibility',
  '/auto-insurance-downey-ca',
  '/home-insurance-downey-ca',
  '/sr22-insurance-downey',
  '/no-license-auto-insurance-downey',
  '/commercial-auto-insurance-downey',
  '/business-insurance-downey',
  ...[
    'downey',
    'norwalk',
    'bellflower',
    'lynwood',
    'cerritos',
    'whittier',
    'lakewood',
    'paramount',
    'south-gate',
    'pico-rivera',
    'montebello',
    'commerce',
    'long-beach',
    'santa-fe-springs',
    'garden-grove',
    'la-mirada',
    'anaheim',
    'fullerton',
    'santa-ana',
    'huntington-beach',
  ].map((c) => '/insurance/' + c),
];
assert.deepEqual(new Set(pages.map((p) => p.path)), new Set(expected), 'Route inventory changed');
assert.equal(pages.length, expected.length);
const summaries = JSON.parse(read('src/data/service-seo.json'));
const guidesEs = JSON.parse(read('src/data/guides-es.json'));
const examples = JSON.parse(read('src/data/guide-examples.json'));
assert.deepEqual(new Set(Object.keys(examples)), new Set(Object.keys(summaries)));
const exampleCopy = new Set();
for (const [id, pair] of Object.entries(examples)) {
  for (const lang of ['en', 'es']) {
    const { heading, points } = pair[lang];
    assert.equal(points.length, 2, id + ' ' + lang);
    for (const text of [heading, ...points]) {
      assert.ok(text.trim(), id + ' ' + lang);
      assert.ok(!exampleCopy.has(text), 'Repeated guide copy for ' + id + ' ' + lang);
      assert.notEqual(text, summaries[id].description);
      assert.notEqual(text, guidesEs[id].description);
      exampleCopy.add(text);
    }
  }
}
assert.deepEqual(new Set(Object.keys(guidesEs)), new Set(Object.keys(summaries)));
const spanishPaths = Object.values(guidesEs).map((guide) => {
  assert.match(guide.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.equal(guide.ready.length, 3);
  for (const text of [
    guide.title,
    guide.description,
    guide.alt,
    guide.intro,
    guide.question,
    ...guide.ready,
  ])
    assert.ok(text?.trim(), guide.slug);
  return '/es/servicios/' + guide.slug;
});
assert.ok(
  config.redirects.some(
    (r) =>
      r.source === '/es/servicios/:product/' &&
      r.destination === '/es/servicios/:product' &&
      r.permanent,
  ),
  'Spanish guide slash redirect missing',
);
const indexable = [...expected, ...coveragePaths, ...spanishPaths];
assert.equal(new Set(indexable).size, indexable.length, 'Duplicate public URL');
assert.deepEqual(
  new Set(coveragePaths),
  new Set(Object.keys(summaries).map((id) => '/services/' + id)),
);
assert.ok(
  config.redirects.some(
    (r) =>
      r.source === '/services/:product/' && r.destination === '/services/:product' && r.permanent,
  ),
  'Missing guide redirect',
);
assert.equal(urls.length, indexable.length);
assert.deepEqual(
  new Set(urls),
  new Set(indexable.map((p) => origin + p)),
  'Sitemap and route manifest differ',
);
assert.equal(new Set(pages.map((p) => p.title)).size, expected.length, 'Duplicate titles');
assert.equal(
  new Set(pages.map((p) => p.description)).size,
  expected.length,
  'Duplicate descriptions',
);
for (const page of pages) {
  if (!page.article && !['/', '/es', '/services', '/es/servicios'].includes(page.path)) {
    const pair = pages.find((p) => p.path === page.alternate);
    assert.equal(pair?.alternate, page.path, 'Broken translation for ' + page.path);
  }
  assert.ok(page.title && page.description, 'Missing metadata: ' + page.path);
  assert.ok(page.path === '/' || !page.path.endsWith('/'), 'Trailing slash canonical');
  if (page.path !== '/')
    assert.ok(
      config.redirects.some(
        (r) => r.source === page.path + '/' && r.destination === page.path && r.permanent,
      ),
      'Missing redirect: ' + page.path,
    );
}
for (const [from, to] of [
  ['/index.html', '/'],
  ['/SITEMAP.XML', '/sitemap.xml'],
  ['/security.txt', '/.well-known/security.txt'],
])
  assert.ok(
    config.redirects.some((r) => r.source === from && r.destination === to && r.permanent),
    'Missing legacy redirect: ' + from,
  );
assert.equal(config.ignoreCommand, 'exit 0', 'Git deployments must remain disabled');
assert.equal(config.framework, 'astro');
assert.equal(config.outputDirectory, 'dist');
assert.ok(
  !config.cleanUrls && !('trailingSlash' in config) && !config.routes,
  'Unsafe global routing configuration',
);
assert.ok(
  !config.rewrites.some((r) => r.source === '/(.*)' && r.destination === '/index.html'),
  'Soft-404 rewrite',
);
assert.ok(
  config.rewrites.some(
    (r) => r.source === '/cdn-cgi/l/email-protection' && r.destination === '/api/gone',
  ),
);
for (const r of config.redirects)
  assert.notEqual(r.source.split('?')[0], r.destination.split('?')[0], 'Redirect loop');
const middleware = read('middleware.js');
assert.ok(
  middleware.includes('searchParams.delete("q")') &&
    middleware.includes('Response.redirect(url, 308)'),
  'Query cleanup missing',
);
assert.ok(read('api/gone.js').includes('status(410)'), 'Gone endpoint status');
assert.ok(read('public/robots.txt').includes('Disallow: /*?q='));
assert.ok(read('public/robots.txt').includes('Sitemap: ' + origin + '/sitemap.xml'));
const base = read('src/layouts/Base.astro');
assert.ok(
  base.includes('application/ld+json') &&
    base.includes('WebSite') &&
    base.includes('InsuranceAgency') &&
    base.includes('BreadcrumbList'),
  'Missing server-rendered schema',
);
assert.ok(base.includes('rel="canonical"') && base.includes('max-image-preview:large'));
assert.ok(read('src/pages/404.astro').includes('noindex'), '404 must be noindex');
assert.ok(
  read('src/pages/[...path].astro').includes('getStaticPaths'),
  'Routes must generate static HTML',
);
const files = [];
function walk(dir) {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name);
    if (ent.isDirectory()) walk(p);
    else if (/\.(astro|ts|json)$/.test(p)) files.push(p);
  }
}
walk(join(root, 'src'));
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  assert.ok(
    !/SearchAction|search_term_string|"@type"\s*:\s*"(?:FAQPage|Review|AggregateRating)"/.test(
      text,
    ),
    'Forbidden schema: ' + file,
  );
  assert.ok(
    !/client:(?:load|only)|ReactDOM|createRoot\(/.test(text),
    'Unexpected full-page client application: ' + file,
  );
  assert.ok(!/href=["']\/[^"']+\/["']/.test(text), 'Trailing slash internal link: ' + file);
}
const preferred = origin + '/images/southern-california-insurance-v3.webp';
assert.ok(sitemap.includes('<image:loc>' + preferred + '</image:loc>'));
assert.ok(
  existsSync(join(root, 'public/images/southern-california-insurance-v3.webp')) &&
    ['index', 'es'].every((file) => read('src/pages/' + file + '.astro').includes('<HomeIntro')) &&
    read('src/components/HomeIntro.astro').includes('southern-california-auto-home-business-v3.png'),
);
const security = read('public/.well-known/security.txt');
const expiry = Date.parse(security.match(/^Expires:\s*(.+)$/m)?.[1]);
assert.ok(expiry > Date.now() && expiry < Date.now() + 366 * 86400000, 'security.txt expiry');
assert.ok(security.includes('Contact: mailto:contact@originalinsurance.net'));
assert.ok(existsSync(join(root, '../.vercel/project.json')), 'Vercel project link missing');
console.log(
  `SEO source checks passed: all ${indexable.length} routes, metadata, sitemap, static architecture, ${indexable.length - 1} slash redirects, legacy redirects, query cleanup, 410, 404, schema safeguards, images, and security.txt.`,
);
