import type { catalog, coverageGroups } from './coverage-catalog';
import translations from './guides-es.json';

type Product = (typeof catalog)[number];

export const guidePath = (id: Product['id'], spanish = false) =>
  spanish ? '/es/servicios/' + translations[id].slug : '/services/' + id;

export function productLink(product: Product, spanish = false) {
  if (product.intent === 'call') return undefined;
  return '/quote?type=' + product.intent + (spanish ? '&lang=es' : '');
}

export const topics = [
  ['personal', 'car', 'Auto', 'Auto'],
  ['housing', 'home', 'Home & renters', 'Vivienda'],
  ['family', 'heart', 'Life', 'Vida'],
  ['work', 'briefcase', 'Business', 'Negocios'],
  ['commercial-vehicles', 'van', 'Commercial auto', 'Auto comercial'],
  ['industries', 'shop', 'By industry', 'Por actividad'],
  ['business-help', 'file', 'Business help', 'Trámites de negocio'],
  ['recreational', 'boat', 'Moto, RV & boat', 'Moto, RV y barco'],
  ['drivers', 'idcard', 'SR-22 & licenses', 'SR-22 y licencias'],
  ['policy-help', 'shield', 'Policy help', 'Mi póliza'],
  ['office-services', 'pin', 'Office services', 'En la oficina'],
] as const satisfies readonly [(typeof coverageGroups)[number]['id'], string, string, string][];

export const groupNames = {
  personal: 'Seguros de auto',
  housing: 'Vivienda y pertenencias',
  work: 'Seguros para negocios',
  industries: 'Seguros por actividad',
  'business-help': 'Trámites para empresas',
  'commercial-vehicles': 'Vehículos de trabajo',
  family: 'Seguros de vida',
  recreational: 'Motos, casas rodantes y embarcaciones',
  drivers: 'SR-22 y licencias',
  'policy-help': 'Ayuda con su póliza',
  'office-services': 'Servicios de oficina',
} satisfies Record<(typeof coverageGroups)[number]['id'], string>;

export const guideChoices = {
  auto: {
    ids: ['auto-payments', 'auto-review'],
    en: 'Compare price and protection',
    es: 'Compare el precio y la cobertura',
  },
  home: {
    ids: ['condo', 'renters'],
    en: 'Do you own a condo or rent your home?',
    es: '¿Es dueño de un condominio o alquila su vivienda?',
  },
  commercial: {
    ids: ['contractors', 'general-liability'],
    en: 'Insurance for the rest of your business',
    es: 'Otras coberturas para su negocio',
  },
} as const;

// Match the next question a visitor is likely to have, irrespective of directory order.
export const relatedGuides = {
  auto: ['used-car', 'auto-review', 'non-owner'],
  'used-car': ['auto', 'registration', 'proof'],
  'non-owner': ['sr22', 'auto', 'foreign-license'],
  'auto-review': ['auto-payments', 'lapse', 'auto'],
  'auto-payments': ['lapse', 'auto-review', 'policy-review'],
  lapse: ['proof', 'auto-payments', 'auto-review'],
  home: ['earthquake', 'flood', 'umbrella'],
  condo: ['property', 'earthquake', 'flood'],
  renters: ['property', 'condo', 'earthquake'],
  landlord: ['renters', 'property', 'umbrella'],
  property: ['home', 'condo', 'landlord'],
  earthquake: ['home', 'condo', 'renters'],
  flood: ['home', 'renters', 'landlord'],
  umbrella: ['auto', 'home', 'landlord'],
  commercial: ['delivery', 'contractors', 'certificates'],
  delivery: ['commercial', 'auto', 'general-liability'],
  business: ['business-package', 'general-liability', 'workers-comp'],
  'general-liability': ['certificates', 'professional', 'business-package'],
  'workers-comp': ['business-renewal', 'contractors', 'certificates'],
  'business-package': ['general-liability', 'commercial-insurance', 'business-quotes'],
  'commercial-insurance': ['business', 'business-package', 'professional'],
  professional: ['general-liability', 'business-quotes', 'business-renewal'],
  contractors: ['certificates', 'workers-comp', 'commercial'],
  restaurant: ['business-package', 'workers-comp', 'delivery'],
  retail: ['business-package', 'general-liability', 'commercial-insurance'],
  certificates: ['general-liability', 'business-renewal', 'contractors'],
  'business-quotes': ['business', 'commercial-insurance', 'business-renewal'],
  'business-renewal': ['business-quotes', 'certificates', 'workers-comp'],
  life: ['term-life', 'whole-life', 'final-expense'],
  'term-life': ['life', 'whole-life', 'policy-review'],
  'whole-life': ['term-life', 'final-expense', 'life'],
  'final-expense': ['whole-life', 'life', 'term-life'],
  motorcycle: ['riding-gear', 'proof', 'registration'],
  'riding-gear': ['motorcycle', 'property', 'policy-review'],
  rv: ['auto', 'property', 'registration'],
  boat: ['property', 'umbrella', 'rv'],
  sr22: ['non-owner', 'lapse', 'proof'],
  'foreign-license': ['auto', 'translation', 'no-license'],
  'no-license': ['foreign-license', 'registration', 'non-owner'],
  'policy-review': ['auto-review', 'business-renewal', 'paperwork'],
  proof: ['registration', 'paperwork', 'certificates'],
  paperwork: ['proof', 'policy-review', 'translation'],
  registration: ['proof', 'used-car', 'paperwork'],
  notary: ['translation', 'paperwork', 'registration'],
  translation: ['notary', 'foreign-license', 'paperwork'],
} as const satisfies Record<Product['id'], readonly Product['id'][]>;
