// A conservative floor, verified Dec 14, 2026 against the public Downey listing and agency profile.
// Recheck before raising it. Keep ratings and counts out of structured data.
export const reviewMilestone = '100+';
export const origin = 'https://originalinsurance.net';
export const agencyLicense = {
  name: 'Original Group, Inc.',
  number: '0E08517',
  lookup: 'https://cdicloud.insurance.ca.gov/cal/LicenseNumberSearch',
};
export const quoteUrl = '/quote';
const street = '9907 Paramount Blvd, Suite B';
const address = `${street}, Downey, CA 90240`;
export const contact = {
  phone: '(310) 538-8666',
  phoneHref: 'tel:+13105388666',
  yelpProfile: 'https://www.yelp.com/biz/original-insurance-services-downey-2',
  instagramProfile: 'https://www.instagram.com/original.insurance/',
  facebookProfile: 'https://www.facebook.com/profile.php?id=61597440817288',
  xProfile: 'https://x.com/originalins',
  googleProfile:
    'https://www.google.com/maps/place/Original+Insurance+Services/data=!4m2!3m1!1s0x0:0x9813f5f469ddd619',
  email: 'contact@originalinsurance.net',
  emailHref: 'mailto:contact@originalinsurance.net',
  street,
  address,
  maps: 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(address),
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
    image: 'ois-auto-coverage.webp',
    alt: 'Navy crossover traveling along a palm-lined residential street',
  },
  {
    key: 'home',
    name: 'Home & renters',
    path: '/home-insurance-downey-ca',
    short: 'For the place you live.',
    description: 'Review coverage for your home or rental, belongings, and personal liability.',
    image: 'ois-home-coverage.webp',
    alt: 'Single-story stucco home with a front lawn and palm trees',
  },
  {
    key: 'commercial',
    name: 'Commercial auto',
    path: '/commercial-auto-insurance-downey',
    short: 'For vehicles used for work.',
    description:
      'Coverage for work trucks, vans, and business vehicles, based on how you use them.',
    image: 'ois-commercial-coverage.webp',
    alt: 'A business owner loading a white work van outside a warehouse',
  },
  {
    key: 'sr22',
    name: 'SR-22 filing',
    path: '/sr22-insurance-downey',
    short: 'A clearer next step.',
    description: 'Understand the policy, the insurer’s filing, and your DMV requirements.',
    image: 'ois-sr22-coverage.webp',
    alt: 'Driver reading a notice during a phone call',
  },
  {
    key: 'no-license',
    name: 'No-license & foreign-license options',
    path: '/no-license-auto-insurance-downey',
    short: 'Let’s understand your situation.',
    description:
      'Carrier-specific options for foreign-license holders and non-driving vehicle owners.',
    image: 'ois-no-license-coverage.webp',
    alt: 'Vehicle keys on a folder with a car parked outside',
  },
];
// The homepage and primary navigation share one ordered set of choices.
export const featuredCoverage = [
  {
    ...coverage[0],
    icon: 'car',
    topics: ['Liability limits', 'Your vehicle', 'Drivers & use'],
    link: 'Auto insurance options',
  },
  {
    ...coverage[1],
    icon: 'home',
    topics: ['Your property', 'Your belongings', 'Personal liability'],
    link: 'Home and renters insurance',
  },
  {
    key: 'life',
    name: 'Life insurance',
    short: 'For the people who count on you.',
    path: '/services/life',
    icon: 'heart',
    image: 'ois-life-coverage.webp',
    alt: 'Father and adult daughter sharing a moment on the porch',
    description:
      'Who relies on your income, and for how long? Compare term and whole life options with a broker who can walk you through the costs.',
    topics: ['Coverage amount', 'Time frame', 'Budget'],
    link: 'Explore life insurance',
  },
  {
    key: 'business',
    name: 'Business insurance',
    short: 'For your shop, crew or contracts.',
    path: '/business-insurance-downey',
    icon: 'briefcase',
    image: 'ois-business-coverage.webp',
    alt: 'A baker holding a tray of conchas outside her shop',
    description:
      'Opening a shop, hiring your first employee or bidding on a job? Bring your lease or contract so we can review the insurance it calls for.',
    topics: ['Liability', 'Business property', 'Workers’ comp'],
    link: 'Explore business coverage',
  },
  {
    ...coverage[2],
    icon: 'van',
    topics: ['Work vehicles', 'Business use', 'Your drivers'],
    link: 'Commercial auto coverage',
  },
];

export const coverageMenu = [...featuredCoverage, ...coverage.slice(3)];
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
    name: 'Proof for vehicle registration',
    text: 'Check insurance paperwork with us. Confirm registration services and locations with the DMV.',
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
