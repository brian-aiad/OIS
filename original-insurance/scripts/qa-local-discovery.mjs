import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const origin = 'https://originalinsurance.net';
const publicFile = (name) => readFileSync(join('public', name), 'utf8');
const guide = publicFile('llms.txt');
assert.match(guide, /^# Original Insurance Services\r?\n\r?\n> /);
const links = [...guide.matchAll(/^\s*- \[[^\]]+\]\((https:\/\/[^)]+)\): .+$/gm)].map((match) => match[1]);
assert.ok(links.length >= 10);
assert.equal(new Set(links).size, links.length);
assert.ok(links.includes(origin + '/insurance/lynwood'));
assert.ok(links.includes(origin + '/insurance/pico-rivera'));
const sitemap = publicFile('sitemap.xml');
for (const link of links) {
  const url = new URL(link);
  assert.equal(url.origin, origin);
  assert.equal(url.search + url.hash, '');
  assert.ok(sitemap.includes('<loc>' + link + '</loc>'), link + ' must be a public sitemap URL');
}
const robots = publicFile('robots.txt');
for (const expected of ['User-agent: *', 'Allow: /', 'Disallow: /admin', 'Disallow: /api/intake']) {
  assert.ok(robots.includes(expected), 'Preserve robots rule: ' + expected);
}
if (process.argv.includes('--dist')) {
  const dist = (path) => readFileSync(join('dist', path), 'utf8');
  assert.equal(dist('llms.txt'), guide);
  for (const link of links) {
    const path = new URL(link).pathname.slice(1);
    const html = dist(join(path, 'index.html'));
    assert.ok(html.includes('rel="canonical" href="' + link + '"'), 'Canonical must match ' + link);
    assert.ok(html.includes('rel="describedby" href="' + origin + '/llms.txt"'), 'Missing guide link on ' + link);
  }
  assert.doesNotMatch(dist('quote/index.html'), /rel="describedby"/);
}
console.log('Local discovery guide: ' + links.length + ' public links and crawler rules verified.');
