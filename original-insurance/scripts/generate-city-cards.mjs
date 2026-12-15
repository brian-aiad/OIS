// Keep the complete Commerce thumbnail and the upright Santa Fe Springs photograph.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const file = (path) => fileURLToPath(new URL('../' + path, import.meta.url));
const logo = await sharp(file('src/assets/logo-badge.webp')).resize(100).png().toBuffer();
for (const [slug, city] of [
  ['commerce', 'Commerce'],
  ['santa-fe-springs', 'Santa Fe Springs'],
]) {
  const image = await sharp(file('src/assets/photos/place-' + slug + '.webp'))
    .resize(494, slug === 'commerce' ? 330 : 540, { fit: 'contain', background: '#102942' })
    .png()
    .toBuffer();
  const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <rect width="1200" height="630" fill="#102942"/>
    <path d="M62 205h510" stroke="#849db7"/>
    <g font-family="Arial, sans-serif" fill="white">
      <text x="184" y="109" font-weight="700" font-size="32" letter-spacing="3">ORIGINAL</text>
      <text x="184" y="146" font-size="21" letter-spacing="2">INSURANCE SERVICES</text>
      <text x="60" y="330" font-size="60" font-weight="700">${city}</text>
      <text x="62" y="393" fill="#f3ce85" font-size="38">California</text>
      <text x="62" y="553" font-size="28">originalinsurance.net</text>
    </g>
    ${slug === 'commerce' ? '<text x="907" y="544" text-anchor="middle" fill="#dbe7f1" font-family="Arial, sans-serif" font-size="18">Photo © Hikki Nagasaki · CC BY-SA 4.0</text>' : ''}
  </svg>`;
  await sharp(Buffer.from(card))
    .composite([
      { input: logo, left: 60, top: 66 },
      { input: image, left: 660, top: slug === 'commerce' ? 150 : 45 },
    ])
    .jpeg({ quality: 90, mozjpeg: true })
    .toFile(file('public/images/social/place-' + slug + '.jpg'));
}
