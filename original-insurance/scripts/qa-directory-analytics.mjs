// Exercise the bundled measurement source with a local stub. No network requests or customer data.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const measurement = readFileSync(new URL('../src/scripts/measurement.js', import.meta.url), 'utf8');
const cases = [
  ['?utm_source=linkedin&utm_medium=organic_social&utm_campaign=downey_office&utm_content=renewal_check', 'downey_office'],
  ['?utm_source=linkedin&utm_campaign=untrusted', 'linkedin_page'],
  ['?utm_source=google&utm_campaign=ois_coverage', 'ois_coverage'],
  ['?utm_source=bing&utm_campaign=bing_places', 'bing_places'],
  ['?utm_source=untrusted&utm_campaign=untrusted', undefined],
  ['?utm_source=facebook&utm_medium=organic_social&utm_campaign=ois_profile', 'ois_profile'],
  ['?utm_source=facebook&utm_medium=organic_social&utm_campaign=ois_downey_winter&utm_content=untrusted', 'ois_downey_winter'],
  ['?utm_source=instagram&utm_medium=organic_social&utm_campaign=ois_profile', 'ois_profile'],
  ['?utm_source=facebook&utm_medium=organic_social&utm_campaign=untrusted', undefined],
  ['?utm_source=instagram&utm_medium=untrusted&utm_campaign=ois_profile', undefined],
  ['?utm_source=untrusted&utm_medium=organic_social&utm_campaign=ois_profile', undefined],
  ['', undefined],
];
for (const [query, campaign] of cases) {
  const loaded = [];
  const pageLocation = 'https://originalinsurance.net/locations';
  const scope = {
    URL, URLSearchParams,
    location: { hostname: 'originalinsurance.net', search: query + (query ? '&' : '?') + 'secret=untrusted' },
    document: {
      querySelector: (selector) => selector === 'link[rel="canonical"]' ? {href:pageLocation} : null,
      referrer: 'https://example.org/untrusted?secret=untrusted',
      readyState: 'complete',
      createElement: () => ({}),
      head: { appendChild: (el) => loaded.push(el.src) },
    },
  };
  scope.window = scope;
  runInNewContext(measurement, scope);
  for (const event of ['phone_click', 'directions_click']) scope.gtag('event', event, { source_page: '/locations' });
  const queue = scope.dataLayer;
  assert.equal(loaded.length, 1);
  assert.deepEqual(Array.from(queue, x => x[0]), ['set', 'js', 'config', 'event', 'event']);
  assert.ok(queue.every(x => Object.prototype.toString.call(x) === '[object Arguments]'));
  const config = queue[2][2];
  assert.equal(config.campaign_name, campaign);
  if (campaign === 'ois_downey_winter' || campaign === 'ois_profile') {
    assert.equal(config.campaign_source, new URLSearchParams(query).get('utm_source'));
    assert.equal(config.campaign_medium, 'organic_social');
  }
  assert.equal(config.page_location, pageLocation);
  assert.equal(config.page_referrer, 'https://example.org');
  assert.equal(config.allow_google_signals, false);
  assert.equal(config.allow_ad_personalization_signals, false);
  assert.ok(!JSON.stringify(queue).includes('untrusted'));
}
console.log(cases.length + ' campaign and privacy cases passed for phone and directions events.');
