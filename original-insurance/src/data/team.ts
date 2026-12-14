// Swap the temporary portraits for approved square WebPs in src/assets/team.
// Keep each filename so the directory and homepage previews stay in sync.
import aiman from '../assets/team/aiman.webp';
import gabriel from '../assets/team/gabriel-moreno.webp';
import alyssa from '../assets/team/alyssa-kim.webp';
import javier from '../assets/team/javier-beltran.webp';
import vanessa from '../assets/team/vanessa-castillo.webp';
import marcus from '../assets/team/marcus-sullivan.webp';
import omar from '../assets/team/omar-nasser.webp';
import elena from '../assets/team/elena-sandoval.webp';
import brandon from '../assets/team/brandon-nguyen.webp';
import yolanda from '../assets/team/yolanda.webp';
import rosa from '../assets/team/rosa-cabrera.webp';
import isabel from '../assets/team/isabel-navarro.webp';
import luis from '../assets/team/luis-cardenas.webp';
import denise from '../assets/team/denise-walker.webp';
import amira from '../assets/team/amira.webp';
import brian from '../assets/team/brian-aiad.webp';

export const owner = { photo: aiman, name: 'Aiman', role: 'Owner & Principal Broker' };

export const departments = [
  {
    id: 'sales',
    name: 'Personal insurance',
    description:
      'Our sales team compares auto, home and renters insurance. Ask us how a different deductible would change your price.',
    members: [
      { photo: gabriel, name: 'Gabriel Moreno', role: 'Sales Representative' },
      { photo: alyssa, name: 'Alyssa Kim', role: 'Sales Representative' },
      { photo: javier, name: 'Javier Beltran', role: 'Sales Representative' },
      { photo: vanessa, name: 'Vanessa Castillo', role: 'Sales Representative' },
    ],
  },
  {
    id: 'business',
    name: 'Business insurance',
    description:
      'Talk to us about coverage for your business, employees or work vehicles. We also help with renewals and certificates of insurance.',
    members: [
      { photo: marcus, name: 'Marcus Sullivan', role: 'Account Manager' },
      { photo: omar, name: 'Omar Nasser', role: 'Sales Representative' },
      { photo: elena, name: 'Elena Sandoval', role: 'Account Manager' },
      { photo: brandon, name: 'Brandon Nguyen', role: 'Sales Representative' },
    ],
  },
  {
    id: 'service',
    name: 'Customer service',
    description:
      'Need an ID card, a policy change or help with a bill? We can also put you in touch with your insurer about a claim.',
    members: [
      { photo: yolanda, name: 'Yolanda', role: 'Customer Service Lead' },
      { photo: rosa, name: 'Rosa Cabrera', role: 'Customer Service Representative' },
      { photo: isabel, name: 'Isabel Navarro', role: 'Customer Service Representative' },
      { photo: luis, name: 'Luis Cardenas', role: 'Claims Support' },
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
