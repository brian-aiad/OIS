import { guidePath, productLink } from './service-links';
import stories from './blog.json';
import { catalog } from './coverage-catalog';
import { pages } from './content';

export type Language = 'en' | 'es';
export const blogRoot = (lang: Language) => (lang === 'es' ? '/es/blog' : '/blog');

export function blogPage(id: string, lang: Language) {
  const root = blogRoot(lang);
  const page = pages.find(
    (p) => p.article === id && (p.path === root || p.path.startsWith(root + '/')),
  );
  if (!page) throw new Error('Missing blog page for ' + id + ' in ' + lang);
  return page;
}

export const blogDate = (iso: string, lang: Language) =>
  new Intl.DateTimeFormat(lang === 'es' ? 'es-US' : 'en-US', {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(iso));

export function articles(lang: Language) {
  return stories
    .map((story) => {
      const product = catalog.find((p) => p.id === story.id);
      if (!product || product.intent === 'call')
        throw new Error('Missing quote product for ' + story.id);
      const page = blogPage(story.id, lang);
      const modified =
        'modified' in story && typeof story.modified === 'string' ? story.modified : undefined;
      return {
        ...story[lang],
        id: story.id,
        source: story.source,
        group: story.group,
        archiveSource: story.archiveSource,
        year: story.year,
        published: story.published,
        modified,
        title: page.title.split(' | ')[0],
        path: page.path,
        description: page.description,
        image: product.image,
        guide: guidePath(product.id, lang === 'es'),
        quote: productLink(product, lang === 'es')!,
      };
    })
    .sort((a, b) => (b.modified ?? b.published).localeCompare(a.modified ?? a.published));
}
export type Article = ReturnType<typeof articles>[number];
