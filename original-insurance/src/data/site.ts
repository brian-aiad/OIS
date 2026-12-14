export const origin = 'https://originalinsurance.net';
export const agencyLicense = {
  name: 'Original Group, Inc.',
  number: '0E08517',
  lookup: 'https://cdicloud.insurance.ca.gov/cal/LicenseNumberSearch',
};
export const quoteUrl = '/quote';
export const contact = {
  phone: '(310) 538-8666',
  phoneHref: 'tel:+13105388666',
  yelpProfile: 'https://www.yelp.com/biz/original-insurance-services-downey-2',
  googleProfile:
    'https://www.google.com/maps/place/Original+Insurance+Services/data=!4m2!3m1!1s0x0:0x9813f5f469ddd619',
  email: 'contact@originalinsurance.net',
  emailHref: 'mailto:contact@originalinsurance.net',
  address: '9907-B Paramount Blvd, Downey, CA 90240',
  maps: 'https://maps.google.com/maps?q=9907B+PARAMOUNT+BLVD,+DOWNEY,+CA+90240',
};
export const cities = [
  { slug: 'downey', name: 'Downey' },
  { slug: 'norwalk', name: 'Norwalk' },
  { slug: 'bellflower', name: 'Bellflower' },
  { slug: 'lynwood', name: 'Lynwood' },
  { slug: 'cerritos', name: 'Cerritos' },
  { slug: 'whittier', name: 'Whittier' },
  { slug: 'lakewood', name: 'Lakewood' },
  { slug: 'paramount', name: 'Paramount' },
  { slug: 'south-gate', name: 'South Gate' },
  { slug: 'pico-rivera', name: 'Pico Rivera' },
  { slug: 'montebello', name: 'Montebello' },
  { slug: 'commerce', name: 'Commerce' },
];
export const coverage = [
  {
    key: 'auto',
    name: 'Auto insurance',
    path: '/auto-insurance-downey-ca',
    short: 'For everyday driving.',
    description:
      'Compare liability, comprehensive, collision, and available discounts around the way you drive.',
    image: 'auto-coverage-editorial-v4.png',
    alt: 'Conceptual illustration of a silver crossover viewed from behind on a California residential street',
  },
  {
    key: 'home',
    name: 'Home & renters',
    path: '/home-insurance-downey-ca',
    short: 'For the place you live.',
    description: 'Review coverage for your home or rental, belongings, and personal liability.',
    image: 'home-coverage-editorial-v3.png',
    alt: 'Conceptual illustration of a California bungalow',
  },
  {
    key: 'commercial',
    name: 'Commercial auto',
    path: '/commercial-auto-insurance-downey',
    short: 'For vehicles used for work.',
    description:
      'Coverage for work trucks, vans, and business vehicles, based on how you use them.',
    image: 'commercial-coverage-editorial-v3.png',
    alt: 'Conceptual illustration of a work van and pickup outside a workshop',
  },
  {
    key: 'sr22',
    name: 'SR-22 filing',
    path: '/sr22-insurance-downey',
    short: 'A clearer next step.',
    description: 'Understand the policy, the insurer’s filing, and your DMV requirements.',
    image: 'coverage-documents-illustration.png',
    alt: 'Editorial illustration of a policy folder and car keys on a desk',
  },
  {
    key: 'no-license',
    name: 'No-license & foreign-license options',
    path: '/no-license-auto-insurance-downey',
    short: 'Let’s understand your situation.',
    description:
      'Carrier-specific options for foreign-license holders and non-driving vehicle owners.',
    image: 'coverage-documents-illustration.png',
    alt: 'Editorial illustration of documents prepared for a coverage review',
  },
];
export const additional = [
  {
    id: 'life',
    name: 'Life insurance',
    text: 'Discuss term and whole life options for the people who depend on you.',
  },
  {
    id: 'motorcycle',
    name: 'Motorcycle insurance',
    text: 'Review your bike, riding habits, and available gear and accessory coverage.',
  },
  {
    id: 'recreational',
    name: 'RV & boat insurance',
    text: 'Explore coverage for recreational vehicles, boats, and your time away.',
  },
  {
    id: 'business',
    name: 'Business insurance',
    text: 'Ask about general liability, business owners policies, and workers’ compensation.',
  },
  {
    id: 'notary',
    name: 'Notary public',
    text: 'Contact the office about notarization and the identification you should bring.',
  },
  {
    id: 'registration',
    name: 'Registration services',
    text: 'Get help with vehicle renewals, title transfers, and plates. Call for requirements.',
  },
  {
    id: 'translation',
    name: 'Document translation',
    text: 'Ask about document translation in English, Spanish, and Arabic.',
  },
];
export const resources = [
  { name: 'California insurance license lookup', url: 'https://cdicloud.insurance.ca.gov/cal/' },
  {
    name: 'California auto insurance guide',
    url: 'https://www.insurance.ca.gov/01-consumers/105-type/95-guides/01-auto/auto101.cfm',
  },
  {
    name: 'California home & renters guide',
    url: 'https://www.insurance.ca.gov/01-consumers/105-type/95-guides/03-res/res-ins-guide.cfm',
  },
  {
    name: 'California driver licensing',
    url: 'https://www.dmv.ca.gov/portal/driver-licenses-identification-cards/driver-licenses-dl/',
  },
];

/** Existing physical-access copy retained pending direct business confirmation. */
export const officeVisit = {
  weekdayHours: '10:00 AM–5:30 PM',
  timeZone: 'Pacific',
  parkingAndAccess:
    'Free on-site parking and street parking on Paramount Boulevard. The office has a wheelchair-accessible entrance, parking, and seating.',
  accessVerification: 'Business confirmation pending',
} as const;
