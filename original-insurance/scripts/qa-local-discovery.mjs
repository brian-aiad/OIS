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
assert.ok(links.includes(origin + '/business-insurance-downey'));
const sitemap = publicFile('sitemap.xml');
for (const link of links) {
  const url = new URL(link);
  assert.equal(url.origin, origin);
  assert.equal(url.search + url.hash, '');
  assert.ok(sitemap.includes('<loc>' + link + '</loc>'), link + ' must be a public sitemap URL');
}
assert.equal(links.length, [...sitemap.matchAll(/<loc>/g)].length, 'Every public route needs a guide link');
assert.match(guide, /9907 Paramount Blvd, Suite B, Downey, CA 90240/);
assert.ok(guide.includes('contact@originalinsurance.net'));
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
    assert.doesNotMatch(html, /href="sms:|3109701200|1420 W Redondo|1332 W Rosecrans/i);
    const phones = [...html.matchAll(/href="tel:([^"]+)"/g)];
    assert.ok(phones.length > 0 && phones.every(([, phone]) => phone === '+13105388666'), link);
    assert.ok(html.includes('href="mailto:contact@originalinsurance.net"'), 'Missing office email on ' + link);
    assert.ok(html.includes('href="https://x.com/originalins"'), 'Missing agency X on ' + link);
    for (const block of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g))
      assert.doesNotMatch(block[1], /Gardena|Hawthorne/);
    assert.ok(html.includes('9907 Paramount Blvd, Suite B'), 'Office suite missing on ' + link);
    const card = html.match(/href="data:text\/vcard;charset=utf-8,([^"]+)"/);
    assert.ok(card, 'Missing office card on ' + link);
    const contactCard = decodeURIComponent(card[1]);
    assert.ok(contactCard.includes('TEL;TYPE=WORK,VOICE:+13105388666'), link);
    assert.ok(contactCard.includes('EMAIL;TYPE=WORK:contact@originalinsurance.net'), link);
    assert.ok(contactCard.includes('9907 Paramount Blvd\\, Suite B;Downey;CA;90240;USA'));
    for (const profile of [
      'facebook.com/profile.php?id=61597440817288',
      'instagram.com/original.insurance/',
      'linkedin.com/company/original-insurance-services/',
      'yelp.com/biz/original-insurance-services-downey-2',
    ]) {
      assert.ok(html.includes('href="https://www.' + profile + '"'), 'Missing verified profile on ' + link);
    }
    assert.ok(html.includes('rel="canonical" href="' + link + '"'), 'Canonical must match ' + link);
    assert.ok(html.includes('rel="describedby" href="' + origin + '/llms.txt"'), 'Missing guide link on ' + link);
  }
  assert.doesNotMatch(dist('quote/index.html'), /rel="describedby"/);
  for (const slug of ['locations', 'es']) {
    const page = dist(slug + '/index.html');
    assert.match(page, /Gardena/);
    assert.match(page, /Hawthorne/);
    assert.match(page, slug === 'es' ? /cerraron definitivamente/ : /permanently closed/);
  }
}
console.log('Local discovery guide: ' + links.length + ' public links and crawler rules verified.');
