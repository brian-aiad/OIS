import { publicQuoteParams } from '../quote-navigation.js';

export const quotzalLocal = () => process.env.INTAKE_LOCAL_MODE === 'true' && !process.env.VERCEL && process.env.NODE_ENV !== 'production';
// Pause the old writer independently before enabling new intake or staff routing.
export const quotzalLegacyWritesPaused = () => process.env.OIS_QUOTZAL_LEGACY_WRITES_PAUSED === 'true' || process.env.OIS_QUOTZAL_STAFF_REDIRECT_ENABLED === 'true';
export function quotzalTargetOrigin() {
  const origin = process.env.OIS_QUOTZAL_ORIGIN || 'https://quotzal.com';
  const url = new URL(origin);
  const reviewedPreview = process.env.VERCEL_ENV === 'preview' && origin === process.env.OIS_QUOTZAL_PREVIEW_ORIGIN && /^https:\/\/quotzal-[a-z0-9]+-aiadcollc\.vercel\.app$/.test(origin);
  if (url.origin !== origin || !(origin === 'https://quotzal.com' || reviewedPreview || (quotzalLocal() && url.protocol === 'http:' && ['127.0.0.1','localhost'].includes(url.hostname)))) throw new Error('Invalid migration destination');
  return origin;
}
function quotzalAgencySlug() {
  if ((process.env.VERCEL_ENV === 'preview'||quotzalLocal()) && ['ois-practice', 'qa-release'].includes(process.env.OIS_QUOTZAL_PREVIEW_AGENCY)) return process.env.OIS_QUOTZAL_PREVIEW_AGENCY;
  // A server setting selects the clean pilot; customer query strings cannot change it.
  return process.env.OIS_QUOTZAL_AGENCY === 'original-insurance' ? 'original-insurance' : 'ois';
}

/** OIS owns only this fixed link. Forms, settings and accepted records live in Quotzal. */
export function quotzalPublicQuoteRedirect(req) {
  const input = new URL(req.url);
  if (process.env.OIS_QUOTZAL_PUBLIC_FORM_ENABLED !== 'true' || !['/quote', '/quote/'].includes(input.pathname)) return null;
  if (!['GET', 'HEAD'].includes(req.method || 'GET')) return new Response('Method not allowed', {status:405, headers:{Allow:'GET, HEAD','Cache-Control':'no-store'}});
  try {
    const destination = new URL('/f/' + quotzalAgencySlug(), quotzalTargetOrigin());
    destination.search = publicQuoteParams(input.searchParams).toString();
    return new Response(null, {status:307, headers:{Location:destination.href,'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'}});
  } catch { return new Response('The quote form is temporarily unavailable. Call Original Insurance at (310) 538-8666.', {status:503, headers:{'Cache-Control':'no-store'}}); }
}

/** Independent, reversible staff-entry switch; public quote receipts stay on OIS. */
/** @param {{url: string, method?: string}} req */
export function quotzalStaffRedirect(req) {
  const input=new URL(req.url);
  if(process.env.OIS_QUOTZAL_STAFF_REDIRECT_ENABLED!=='true' || !['/admin','/admin/','/admin/forms','/admin/forms/','/admin/form-studio','/admin/form-studio/'].includes(input.pathname))return null;
  if(!['GET','HEAD'].includes(req.method || 'GET'))return new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD','Cache-Control':'no-store'}});
  try {
    const destination=new URL('/a/' + quotzalAgencySlug() + '/login',quotzalTargetOrigin());
    if(['/admin/forms','/admin/form-studio'].includes(input.pathname.replace(/\/$/,'')) || input.searchParams.get('returnTo')==='forms')destination.searchParams.set('returnTo','forms');
    return new Response(null,{status:307,headers:{Location:destination.href,'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}});
  }catch{return new Response('Employee sign-in is temporarily unavailable.',{status:503,headers:{'Cache-Control':'no-store'}});}
}
