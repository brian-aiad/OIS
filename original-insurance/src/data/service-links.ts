import type { catalog, coverageGroups } from './coverage-catalog';
import translations from './guides-es.json';

type Product = (typeof catalog)[number];

export const guidePath = (id: Product['id'], spanish = false) =>
  spanish ? '/es/servicios/' + translations[id].slug : '/services/' + id;

export function productLink(product: Product, spanish = false) {
  if (product.intent === 'call') return undefined;
  return '/quote?type=' + product.intent + (spanish ? '&lang=es' : '');
}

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
