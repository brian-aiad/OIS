import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Use the actual public build graph. A hint is inert data, never a URL to visit.
// Skip ambiguous cases if Astro changes the bundle shape.
export function addNavigationStyles({ dir }) {
  const root = fileURLToPath(dir);
  const sitemap = readFileSync(join(root, 'sitemap.xml'), 'utf8');
  const pages = new Map();
  for (const [, url] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const { pathname } = new URL(url);
    const file = join(root, pathname, 'index.html');
    const html = readFileSync(file, 'utf8');
    const styles = [
      ...html.matchAll(/<link rel="stylesheet" href="(\/_astro\/[\w.-]+\.css)"/g),
    ].map(([, href]) => href);
    pages.set(pathname, { file, html, styles });
  }
  for (const { file, html, styles } of pages.values()) {
    const output = html.replace(/<a\b[^>]*?\shref="(\/[\w/-]*)"/g, (tag, path) => {
      const missing = pages.get(path)?.styles.filter((href) => !styles.includes(href));
      return missing?.length === 1 ? tag + ' data-nav-style="' + missing[0] + '"' : tag;
    });
    if (output !== html) writeFileSync(file, output);
  }
}
