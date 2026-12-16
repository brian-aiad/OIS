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
import mariana from '../assets/team/mariana-torres.webp';
import amira from '../assets/team/amira.webp';
import brian from '../assets/team/brian-aiad.webp';

export const owner = { photo: aiman, name: 'Aiman Makrum', role: 'Owner & Principal Broker' };

interface Department {
  id: string;
  name: string;
  link: string;
  description: string;
  icon: string;
  members: {
    photo: ImageMetadata;
    name: string;
    kind?: 'lead' | 'example';
    role: string;
    focus: string;
    question: string;
    path: string;
    action: string;
  }[];
}

export const departments: Department[] = [
  {
    id: 'sales',
    name: 'Personal lines',
    link: 'Personal insurance',
    description:
      'Buying a car, moving or planning for your family? Start here for auto, home, renters and life coverage.',
    icon: 'car',
    members: [
      {
        photo: gabriel,
        kind: 'lead',
        name: 'Gabriel Moreno',
        role: 'Personal Lines Manager',
        focus: 'Family policy reviews',
        question: 'How can I compare quotes for a household with several drivers?',
        path: '/auto-insurance-downey-ca',
        action: 'Compare auto coverage',
      },
      {
        photo: alyssa,
        name: 'Alyssa Kim',
        role: 'Home & Renters Specialist',
        focus: 'Homes and rentals',
        question: 'What should I check before I sign a new lease?',
        path: '/home-insurance-downey-ca',
        action: 'Explore home and renters coverage',
      },
      {
        photo: javier,
        name: 'Javier Beltran',
        role: 'Auto Insurance Specialist',
        focus: 'Vehicles and drivers',
        question: 'What information do I need to add a driver or replace a car?',
        path: '/services/used-car',
        action: 'See the vehicle checklist',
      },
      {
        photo: vanessa,
        name: 'Vanessa Castillo',
        role: 'Life Insurance Specialist',
        focus: 'Life insurance',
        question: 'How many years of support should I plan for?',
        path: '/services/life',
        action: 'Explore life insurance',
      },
    ],
  },
  {
    id: 'business',
    name: 'Commercial lines',
    link: 'Business insurance',
    description:
      'Bring the insurance section of your lease or contract. Ask about employees, vehicles and the documents your client needs.',
    icon: 'briefcase',
    members: [
      {
        photo: marcus,
        kind: 'lead',
        name: 'Marcus Sullivan',
        role: 'Commercial Lines Manager',
        focus: 'Contracts and renewals',
        question: 'My client sent over insurance requirements. What should I bring to a review?',
        path: '/services/business-renewal',
        action: 'Prepare for a renewal',
      },
      {
        photo: omar,
        name: 'Omar Nasser',
        role: 'Commercial Auto Specialist',
        focus: 'Vans and work trucks',
        question: 'Which vehicles do we need to list if employees drive to different jobs?',
        path: '/commercial-auto-insurance-downey',
        action: 'Review work vehicles',
      },
      {
        photo: elena,
        name: 'Elena Sandoval',
        role: 'Commercial Account Specialist',
        focus: 'Certificates of insurance',
        question: 'What information do you need for a certificate holder?',
        path: '/services/certificates',
        action: 'Prepare a certificate request',
      },
      {
        photo: brandon,
        name: 'Brandon Nguyen',
        role: 'Workers’ Compensation Specialist',
        focus: 'Employee coverage',
        question: 'How do I describe job duties when I’m hiring my first employee?',
        path: '/services/workers-comp',
        action: 'See the payroll checklist',
      },
    ],
  },
  {
    id: 'service',
    name: 'Client services',
    link: 'Policy help',
    description:
      'Start here for ID cards, billing, policy changes or help finding the right claims contact at your insurer.',
    icon: 'file',
    members: [
      {
        photo: mariana,
        name: 'Mariana Torres',
        kind: 'example',
        role: 'Client Service Manager',
        focus: 'Existing policy reviews',
        question: 'What should I have ready if my renewal price has changed?',
        path: '/services/policy-review',
        action: 'Plan a policy review',
      },
      {
        photo: rosa,
        name: 'Rosa Cabrera',
        role: 'Policy Service Coordinator',
        focus: 'Policy documents',
        question: 'How do I get a replacement insurance card before picking up my car?',
        path: '/services/proof',
        action: 'Request proof of insurance',
      },
      {
        photo: isabel,
        name: 'Isabel Navarro',
        role: 'Billing & Renewals Coordinator',
        focus: 'Payment questions',
        question: 'Where can I check my next payment date or ask about installments?',
        path: '/services/auto-payments',
        action: 'See payment questions',
      },
      {
        photo: luis,
        name: 'Luis Cardenas',
        role: 'Claims Support Coordinator',
        focus: 'Claim contacts',
        question: 'Who at my insurance company should I contact about an existing claim?',
        path: '/contact',
        action: 'Find contact options',
      },
    ],
  },
  {
    id: 'operations',
    name: 'Agency operations',
    link: 'Office & support',
    description: 'Plan an office visit, ask about a community event or get help using the website.',
    icon: 'pin',
    members: [
      {
        photo: amira,
        name: 'Amira Aiad',
        role: 'Head of Marketing',
        focus: 'Community inquiries',
        question: 'Who do I contact about a local event or a community partnership?',
        path: '/contact',
        action: 'Contact the office',
      },
      {
        photo: yolanda,
        kind: 'lead',
        name: 'Yolanda Castillo',
        role: 'Agency Operations Manager',
        focus: 'Office visits',
        question: 'What should I bring when I come to the Downey office?',
        path: '/locations',
        action: 'Plan a visit',
      },
      {
        photo: brian,
        name: 'Brian Aiad',
        role: 'Head of IT',
        focus: 'Website support',
        question: 'How can I report trouble using the website or quote form?',
        path: '/accessibility',
        action: 'Get website help',
      },
    ],
  },
];
