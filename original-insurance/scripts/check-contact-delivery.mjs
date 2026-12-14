import { readFileSync } from 'node:fs';

const key = process.env.PUBLIC_WEB3FORMS_KEY?.trim();
if (!key || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(key)) {
  throw Error('Set the OIS production PUBLIC_WEB3FORMS_KEY before publishing.');
}

const html = readFileSync(new URL('../dist/contact/index.html', import.meta.url), 'utf8');
const form = html.match(/<form\b[^>]*\bid="contact-form"[^>]*>[\s\S]*?<\/form>/)?.[0];
const access = form?.match(/<input\b[^>]*\bname="access_key"[^>]*>/g);
if (
  !form?.includes('action="https://api.web3forms.com/submit"') ||
  !form.includes('method="POST"') ||
  access?.length !== 1 ||
  !access[0].includes(`value="${key}"`) ||
  !form.includes('name="email"') ||
  !form.includes('name="message"')
) {
  throw Error('Contact form does not match production delivery settings. Deployment stopped.');
}
console.log('Contact form endpoint and rendered routing key match production.');
