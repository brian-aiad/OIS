// Previously shared links point at broad guides. Accept only the registered path and campaign pair.
const sources = new Map(
  Object.entries({
    commercial: '/commercial-auto-insurance-downey',
    'auto-payments': '/auto-insurance-downey-ca',
    condo: '/home-insurance-downey-ca',
    renters: '/home-insurance-downey-ca',
    business: '/business-insurance-downey',
    sr22: '/sr22-insurance-downey',
    motorcycle: '/services',
    'final-expense': '/services',
    'auto-review': '/auto-insurance-downey-ca',
    'workers-comp': '/business-insurance-downey',
    'term-life': '/services',
    auto: '/auto-insurance-downey-ca',
    home: '/home-insurance-downey-ca',
    'no-license': '/no-license-auto-insurance-downey',
    'general-liability': '/business-insurance-downey',
    life: '/services',
    'whole-life': '/services',
    rv: '/services',
    boat: '/services',
    contractors: '/business-insurance-downey',
    'business-package': '/business-insurance-downey',
    flood: '/contact',
    umbrella: '/contact',
    'foreign-license': '/no-license-auto-insurance-downey',
    certificates: '/business-insurance-downey',
    property: '/home-insurance-downey-ca',
    'commercial-insurance': '/business-insurance-downey',
    'business-quotes': '/business-insurance-downey',
    'business-renewal': '/business-insurance-downey',
    'policy-review': '/contact',
    'riding-gear': '/services',
    proof: '/contact',
    lapse: '/auto-insurance-downey-ca',
    paperwork: '/contact',
    notary: '/services',
    translation: '/services',
    registration: '/services',
    'used-car': '/auto-insurance-downey-ca',
    restaurant: '/business-insurance-downey',
    delivery: '/commercial-auto-insurance-downey',
    'non-owner': '/auto-insurance-downey-ca',
    earthquake: '/home-insurance-downey-ca',
    landlord: '/home-insurance-downey-ca',
    professional: '/business-insurance-downey',
    retail: '/business-insurance-downey',
  }),
);

// Keep conversion source pages limited to the same public guides as the directory links.
export const coveragePaths = Array.from(sources.keys(), (id) => '/services/' + id);

export function coverageRedirect(request) {
  if (!['GET', 'HEAD'].includes(request.method)) return;
  const url = new URL(request.url);
  const query = url.searchParams;
  const id = query.get('utm_content');
  if (
    query.get('utm_campaign') !== 'ois_coverage' ||
    query.get('utm_source') !== 'google' ||
    query.get('utm_medium') !== 'organic' ||
    sources.get(id) !== url.pathname ||
    query.has('q')
  )
    return;
  const next = new URL('/services/' + id, url.origin);
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'])
    next.searchParams.set(key, query.get(key));
  // Replace obsolete section fragments inherited by the browser on a redirect.
  next.hash = 'overview';
  return Response.redirect(next, 307);
}
