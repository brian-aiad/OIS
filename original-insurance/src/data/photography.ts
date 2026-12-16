import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';

const photos = import.meta.glob<{ default: ImageMetadata }>('../assets/photos/*', { eager: true });
export const photoByName = (name: string) => photos['../assets/photos/' + name]?.default;
export const officeViews = {
  entrance: 'downey-entrance.webp',
  workspace: 'downey-office.webp',
  consultation: 'downey-consultation.webp',
};
export const cityPhoto = (slug: string) =>
  slug === 'downey' ? officeViews.entrance : 'place-' + slug + '.webp';

// Preserve the full scene for search. Share previews use a separate landscape crop.
export async function pageImages(name: string, maxWidth: number) {
  const src = photoByName(name);
  if (!src) throw new Error('Missing lead photograph: ' + name);
  const primary = await getImage({ src, format: 'webp', width: Math.min(src.width, maxWidth) });
  // A thumbnail and a tall photograph need a layout that preserves the subject.
  if (name === 'place-commerce.webp' || name === 'place-santa-fe-springs.webp') {
    return {
      primary: primary.src,
      social: '/images/social/' + name.replace('.webp', '.jpg'),
      width: 1200,
      height: 630,
    };
  }
  const width = Math.min(1200, src.width, Math.floor((src.height * 1200) / 630));
  const height = Math.round((width * 630) / 1200);
  const social = await getImage({ src, width, height, format: 'jpeg', fit: 'cover', quality: 85 });
  return { primary: primary.src, social: social.src, width, height };
}
