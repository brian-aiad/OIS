import fs from 'node:fs';
import { dirname } from 'node:path';
import { chromium } from 'playwright';
import { createHash } from 'node:crypto';

// After scripts/deploy.sh: compare the live release to the static build from that deployment.
// Never submit forms or follow quote redirects. Only fetch same-site resources.

const origin = 'https://originalinsurance.net';
const out = process.argv[2] || '../output/live-audit.json';
fs.mkdirSync(dirname(out), { recursive: true });
const urls = (xml) => [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
const expected = urls(fs.readFileSync('dist/sitemap.xml', 'utf8')).sort();
const failures = [],
  pages = {},
  assets = new Set(),
  quotes = new Set(),
  outbound = new Set(),
  links = new Map(),
  hosts = {};
const get = async (url) => {
  for (let n = 0; n < 3; n++) {
    try {
      const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(18000) });
      if ((r.status < 500 && r.status !== 429) || n === 2) return r;
      await r.body?.cancel();
    } catch (error) {
      if (n === 2) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 1200 * (n + 1)));
  }
};
async function pool(list, fn, count = 5) {
  const queue = [...list];
  await Promise.all(
    Array.from({ length: count }, async () => {
      while (queue.length) {
        const item = queue.shift();
        try {
          await fn(item);
        } catch (error) {
          failures.push([item, String(error)]);
        }
      }
    }),
  );
}
const live = urls(await (await get(origin + '/sitemap.xml')).text()).sort();
if (
  !expected.length ||
  JSON.stringify(live) !== JSON.stringify(expected) ||
  new Set(expected).size !== expected.length
)
  throw Error('Live sitemap differs from the local release');
const browser = await chromium.launch({ channel: 'chrome' });
const tab = await browser.newPage({ javaScriptEnabled: false });
await tab.route('**/*', (r) => r.abort());
try {
  await pool(expected, async (url) => {
    const r = await get(url),
      html = await r.text(),
      path = new URL(url).pathname;
    if (r.status !== 200 || /noindex/i.test(r.headers.get('x-robots-tag') || ''))
      failures.push([path, r.status]);
    const p = await tab.evaluate((s) => {
      const doc = new DOMParser().parseFromString(s, 'text/html');
      const attr = (e, k) => doc.querySelector(e)?.getAttribute(k);
      const all = (e, k) => [...doc.querySelectorAll(e)].map((t) => t.getAttribute(k));
      return {
        canonical: attr('link[rel=canonical]', 'href'),
        lang: doc.documentElement.lang,
        languageSwitch: attr('footer a.footer-switch', 'href'),
        description: attr('meta[name=description]', 'content'),
        robots: attr('meta[name=robots]', 'content'),
        title: doc.title,
        h1: doc.querySelectorAll('h1').length,
        headings: doc.querySelectorAll('main h1,main h2').length,
        images: doc.images.length,
        schema: doc.querySelectorAll('script[type="application/ld+json"]').length,
        quotes: doc.querySelectorAll('a[href^="/quote"]').length,
        card: !!doc.querySelector('footer a[download][href^="data:text/vcard"]'),
        hours: !!doc.querySelector('footer .footer-opening')?.textContent.includes('5:30'),
        en: attr('link[hreflang=en]', 'href') || attr('link[hreflang="en-US"]', 'href'),
        es: attr('link[hreflang=es]', 'href') || attr('link[hreflang="es-US"]', 'href'),
        ids: all('[id]', 'id'),
        links: all('a[href]', 'href'),
        media: [
          ...all('img[src],script[src]', 'src'),
          ...all('link[rel="stylesheet"],link[rel="preload"]', 'href'),
          ...all('meta[property="og:image"]', 'content'),
          ...all('source[srcset],img[srcset]', 'srcset').flatMap((t) =>
            t.split(',').map((w) => w.trim().split(' ')[0]),
          ),
        ],
        contact:
          s.includes('3105388666') &&
          s.includes('contact@originalinsurance.net') &&
          s.includes('9907 Paramount') &&
          s.includes('0E08517'),
        social: !!doc.querySelector('footer [data-profile="X"]'),
      };
    }, html);
    const lang = /^\/es(\/|$)/.test(path) ? 'es' : 'en';
    for (const [k, test] of Object.entries({
      canonical: p.canonical === url,
      lang: p.lang === lang,
      heading: p.h1 === 1,
      title: !!p.title,
      index: /\bindex\b/i.test(p.robots) && !/noindex/i.test(p.robots),
      contact: p.contact,
      social: p.social,
      card: p.card,
      hours: p.hours,
      self: p[lang] === url,
      alternate: !!p.en && !!p.es,
    }))
      if (!test) failures.push([path, k]);
    for (const src of p.media) {
      if (!src || src.startsWith('data:')) continue;
      const a = new URL(src, url);
      if (a.origin === origin) assets.add(a.href);
    }
    for (const a of p.links) {
      if (!a || /^(data|mailto|tel):/.test(a)) continue;
      const u = new URL(a, url);
      if (u.origin !== origin) {
        outbound.add(u.href);
        continue;
      }
      if (u.pathname === '/quote') {
        if (lang === 'es' && u.searchParams.get('lang') !== 'es')
          failures.push([path, 'Spanish quote without language']);
        quotes.add(u.href);
        continue;
      }
      if (!links.has(u.pathname + u.hash)) links.set(u.pathname + u.hash, new Set());
      links.get(u.pathname + u.hash).add(path);
    }
    const sha = (s) => createHash('sha256').update(s).digest('hex');
    const file = 'dist' + (path === '/' ? '' : path) + '/index.html';
    pages[path] = {
      ...p,
      media: undefined,
      links: undefined,
      status: r.status,
      hash: sha(html),
      match: fs.existsSync(file) && sha(html) === sha(fs.readFileSync(file)),
    };
  });
} finally {
  await browser.close();
}
for (const [path, p] of Object.entries(pages)) {
  const pair = p.lang === 'en' ? p.es : p.en;
  if (!pair || pages[new URL(pair).pathname]?.[p.lang] !== origin + path)
    failures.push([path, 'reciprocity']);
  p.incoming = 0;
}
const descriptions = new Set();
for (const [path, p] of Object.entries(pages)) {
  const other = p.lang === 'en' ? 'es' : 'en';
  if (!p.languageSwitch || new URL(p.languageSwitch, origin + path).href !== p[other])
    failures.push([path, 'footer language switch']);
  if (!p.description || descriptions.has(p.description))
    failures.push([path, 'missing or repeated page description']);
  descriptions.add(p.description);
}
const adjacency = new Map();
const visits = {};
for (const [address, sources] of links) {
  const u = new URL(address, origin),
    p = pages[u.pathname];
  if (!p) {
    assets.add(origin + u.pathname);
    continue;
  }
  if (u.hash && !p.ids.includes(decodeURIComponent(u.hash.slice(1))))
    failures.push([address, 'fragment', [...sources][0]]);
  const set = (visits[u.pathname] ??= new Set());
  for (const s of sources) {
    if (s === u.pathname) continue;
    set.add(s);
    if (pages[s]?.lang !== p.lang) continue;
    if (!adjacency.has(s)) adjacency.set(s, new Set());
    adjacency.get(s).add(u.pathname);
  }
  p.incoming = set.size;
}
for (const [path, p] of Object.entries(pages)) {
  if (p.lang !== 'es' && p.lang !== 'en') failures.push([path, 'unsupported language']);
  if (!p.match) failures.push([path, 'Release differs from dist']);
  if (!p.incoming) failures.push([path, 'orphan']);
  delete p.ids;
}
// A pair of orphaned pages could link to one another. Start a fresh walk at each homepage.
const depths = {};
for (const [lang, root] of [
  ['en', '/'],
  ['es', '/es'],
]) {
  if (pages[root]?.lang !== lang) {
    failures.push([root, 'missing language home']);
    continue;
  }
  const queue = [root];
  pages[root].depth = 0;
  for (const path of queue) {
    for (const dest of adjacency.get(path) ?? []) {
      if (pages[dest].depth !== undefined) continue;
      pages[dest].depth = pages[path].depth + 1;
      queue.push(dest);
    }
  }
  depths[lang] = { pages: queue.length, maximum: Math.max(...queue.map((p) => pages[p].depth)) };
}
for (const [path, p] of Object.entries(pages)) {
  if (p.depth === undefined) failures.push([path, 'unreachable in its own language']);
}
const check = async (url) => {
  let r = await get(url);
  if (quotes.has(url)) {
    const target = new URL(r.headers.get('location') || url, url);
    hosts[target.host] = (hosts[target.host] || 0) + 1;
    const original = new URL(url);
    const preserved = [...original.searchParams].every(
      ([k, v]) => target.searchParams.get(k) === v,
    );
    if (
      r.status !== 307 ||
      target.origin + target.pathname !== 'https://quotzal.com/f/original-insurance' ||
      !preserved
    )
      failures.push([url, r.status, target.href]);
  } else if (r.status !== 200 || !(await r.arrayBuffer()).byteLength)
    failures.push([url, r.status]);
  await r.body?.cancel().catch(() => {});
};
console.log(
  'Read',
  Object.keys(pages).length,
  'pages. Checking',
  assets.size,
  'assets and',
  quotes.size,
  'quote URLs.',
  failures.length,
  failures.slice(0, 3),
);
fs.writeFileSync(out + '.links', JSON.stringify([...outbound]));
await pool([...assets, ...quotes], check);
const summary = {
  date: new Date().toISOString(),
  count: Object.keys(pages).length,
  exact: Object.values(pages).filter((p) => p.match).length,
  links: links.size,
  depths,
  assets: assets.size,
  quotes: quotes.size,
  hosts,
  external: outbound.size,
  errors: failures.length,
};
fs.writeFileSync(out, JSON.stringify({ summary, pages, failures }, null, 2));
console.log(summary, failures.slice(0, 6));
if (failures.length) process.exitCode = 1;
