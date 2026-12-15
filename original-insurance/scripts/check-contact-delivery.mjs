import { readFileSync } from 'node:fs';

// A release must not disable the existing channel before the new inbox is available.
const endpoint = 'https://quotzal.com/api/forms/original-insurance/contact';
for (const path of ['contact', 'es', 'es/contacto']) {
  const html = readFileSync(new URL('../dist/' + path + '/index.html', import.meta.url), 'utf8');
  const form = html.match(/<form\b[^>]*\bid="contact-form"[^>]*>[\s\S]*?<\/form>/)?.[0];
  if (
    !form?.includes('action="' + endpoint + '"') ||
    !form.includes('method="POST"') ||
    /access_key|web3forms/i.test(form) ||
    ['name', 'phone', 'email', 'topic', 'message', 'language', 'consent'].some(
      (key) => !form.includes('name="' + key + '"'),
    )
  )
    throw Error('Incorrect office message configuration at /' + path);
}
for (const origin of ['https://originalinsurance.net', 'https://www.originalinsurance.net']) {
  const response = await fetch(endpoint, {
    method: 'GET',
    headers: { Origin: origin },
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  const result = response.ok ? await response.json() : null;
  if (
    response.headers.get('access-control-allow-origin') !== origin ||
    result?.ready !== true ||
    result.form !== 'website-message' ||
    result.revision !== 1
  )
    throw Error(
      'OIS inbox or email routing is unavailable. Release Quotzal and verify the OIS channel first.',
    );
}
console.log(
  'All three contact forms target the published OIS inbox with staff notifications configured.',
);
