import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';

const photos = import.meta.glob<{ default: ImageMetadata }>('../assets/photos/*', { eager: true });
export const photoByName = (name: string) => photos['../assets/photos/' + name]?.default;
export const officeViews = {
  entrance: 'downey-entrance-clean.webp',
  workspace: 'downey-office.webp',
  consultation: 'downey-consultation.webp',
};
export const cityPhoto = (slug: string) =>
  slug === 'downey' ? officeViews.entrance : 'place-' + slug + '.webp';

// Preserve faces and the action together where a wide preview would cut one off.
export const fullFramePhotos = new Set([
  'guide-certificates.webp',
  'guide-proof.webp',
  'ois-contractors-coverage.webp',
  'ois-notary-coverage.webp',
  'ois-workers-comp-coverage.webp',
  'ois-umbrella-coverage.webp',
  'ois-business-renewal-coverage.webp',
  'ois-sr22-coverage.webp',
]);

// Preserve the full scene for search. Most share previews use a landscape crop.
export async function pageImages(name: string, maxWidth: number) {
  const src = photoByName(name);
  if (!src) throw new Error('Missing lead photograph: ' + name);
  const primary = await getImage({ src, format: 'webp', width: Math.min(src.width, maxWidth) });
  // Keep the sign and door together at the original photo's native resolution.
  if (name === officeViews.entrance) {
    const social = await getImage({ src, format: 'jpeg', quality: 90 });
    return { primary: primary.src, social: social.src, width: src.width, height: src.height };
  }
  // These city previews use the credited sharing cards in public/images/social.
  if (name === 'place-commerce.webp' || name === 'place-santa-fe-springs.webp') {
    return {
      primary: primary.src,
      social: '/images/social/' + name.replace('.webp', '.jpg'),
      width: 1200,
      height: 630,
    };
  }
  const width = Math.min(1200, src.width, Math.floor((src.height * 1200) / 630));
  const ratio = fullFramePhotos.has(name) ? src.height / src.width : 630 / 1200;
  const height = Math.round(width * ratio);
  const social = await getImage({
    src,
    width,
    height,
    format: 'jpeg',
    fit: 'cover',
    ...(name === 'ois-renters-coverage.webp' && { position: 'north' }),
    quality: 85,
  });
  return { primary: primary.src, social: social.src, width, height };
}
