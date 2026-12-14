// The website uses temporary WebP portraits. Replace each file with a square
// approved headshot in src/assets/team, retaining its filename.
import aiman from '../assets/team/aiman.webp';
import gabriel from '../assets/team/gabriel-moreno.webp';
import alyssa from '../assets/team/alyssa-kim.webp';
import javier from '../assets/team/javier-beltran.webp';
import yolanda from '../assets/team/yolanda.webp';
import rosa from '../assets/team/rosa-cabrera.webp';
import isabel from '../assets/team/isabel-navarro.webp';
import denise from '../assets/team/denise-walker.webp';
import amira from '../assets/team/amira.webp';
import brian from '../assets/team/brian-aiad.webp';

export const owner = { photo: aiman, name: 'Aiman', role: 'Owner & Principal Broker' };

export const departments = [
  {
    id: 'sales',
    name: 'Insurance sales',
    description:
      'Compare quotes for your car, home or business. We’ll walk you through the price, coverage and deductible for each option.',
    members: [
      { photo: gabriel, name: 'Gabriel Moreno', role: 'Sales Representative' },
      { photo: alyssa, name: 'Alyssa Kim', role: 'Sales Representative' },
      { photo: javier, name: 'Javier Beltran', role: 'Sales Representative' },
    ],
  },
  {
    id: 'service',
    name: 'Customer service',
    description:
      'Need an ID card, a policy change or help with a renewal? Our service team can also help you reach your insurer about a claim.',
    members: [
      { photo: yolanda, name: 'Yolanda', role: 'Customer Service Manager' },
      { photo: rosa, name: 'Rosa Cabrera', role: 'Customer Service Representative' },
      { photo: isabel, name: 'Isabel Navarro', role: 'Customer Service Representative' },
    ],
  },
  {
    id: 'operations',
    name: 'Office team',
    description:
      'Denise runs the office, Amira leads our marketing and Brian manages the technology we use to serve you.',
    members: [
      { photo: denise, name: 'Denise Walker', role: 'Office Manager' },
      { photo: amira, name: 'Amira', role: 'Head of Marketing' },
      { photo: brian, name: 'Brian Aiad', role: 'Head of IT' },
    ],
  },
];
