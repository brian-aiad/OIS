import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Astro's fingerprinted image paths are available only after the static build.
export function addPageImages({ dir }) {
  const root = fileURLToPath(dir);
  const file = join(root, 'sitemap.xml');
  const xml = readFileSync(file, 'utf8');
  let count = 0;
  const enriched = xml.replace(/<url>[\s\S]*?<\/url>/g, (entry) => {
    const url = new URL(entry.match(/<loc>([^<]+)<\/loc>/)[1]);
    const html = readFileSync(join(root, url.pathname, 'index.html'), 'utf8');
    const nodes = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)];
    const lead = nodes
      .map((match) => JSON.parse(match[1]))
      .find((n) => n['@id'] === url.href + '#webpage')?.primaryImageOfPage?.url;
    if (!lead) return entry;
    const image = new URL(lead);
    assert.equal(image.origin, url.origin, url.href);
    assert.ok(existsSync(join(root, image.pathname)), 'Missing lead image at ' + url.href);
    count++;
    if (entry.includes('<image:loc>')) {
      assert.ok(entry.includes('<image:loc>' + lead + '</image:loc>'), url.href);
      return entry;
    }
    const tag = '<image:image><image:loc>' + lead + '</image:loc></image:image>';
    return entry.replace('</url>', '  ' + tag + '\n  </url>');
  });
  writeFileSync(file, enriched);
  console.log('Sitemap includes lead images for ' + count + ' pages.');
}
