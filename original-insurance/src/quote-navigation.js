// One public parameter policy for both the browser and the /quote redirect.
// Never transfer a raw query string, application answers or a user-supplied destination.
const allowed = {
  type: ['auto', 'home', 'commercial', 'motorcycle', 'rv', 'boat', 'life', 'other'],
  need: [
    'sr22',
    'license',
    'homeowners',
    'renters',
    'condo',
    'business',
    'general-liability',
    'workers-comp',
    'business-package',
  ],
  city: [
    'downey',
    'norwalk',
    'bellflower',
    'lynwood',
    'cerritos',
    'whittier',
    'lakewood',
    'paramount',
    'south-gate',
    'pico-rivera',
    'montebello',
    'commerce',
    'long-beach',
    'santa-fe-springs',
    'garden-grove',
    'la-mirada',
    'anaheim',
    'fullerton',
    'santa-ana',
    'huntington-beach',
  ],
  lang: ['es'],
  article: ['sr22-checklist-downey', 'weekend-work-truck-bellflower', 'home-renewal-bell-gardens'],
};

export function publicQuoteParams(input) {
  const result = new URLSearchParams();
  for (const [key, values] of Object.entries(allowed)) {
    const value = input.get(key);
    if (value && values.includes(value)) result.set(key, value);
  }
  return result;
}
