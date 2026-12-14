export const catalog = [
  {
    id: 'commercial',
    title: 'Commercial Auto Insurance',
    image: 'ois-commercial-coverage.webp',
    alt: 'A business owner loading a white work van outside a warehouse',
    description:
      'Who drives your work vehicles, and where do they go? Bring a list of drivers, vehicles and typical routes. We’ll compare available commercial auto options for your pickup, delivery van or fleet.',
    intent: 'commercial',
    route: '/commercial-auto-insurance-downey',
  },
  {
    id: 'auto-payments',
    title: 'Auto Insurance Payment Options',
    image: 'ois-auto-payments-coverage.webp',
    alt: 'Driver looking over payment figures at home',
    description:
      'A lower first payment can change what you pay later. Ask our Downey brokers to compare the amount due today, installment fees and the total over the policy term. Plans vary by insurer.',
    intent: 'auto',
    route: '/auto-insurance-downey-ca',
  },
  {
    id: 'condo',
    title: 'Condo Insurance',
    image: 'ois-condo-coverage.webp',
    alt: 'Modern condo homes with balconies and palm trees',
    description:
      'Where does your association’s master policy stop? Bring its insurance summary so we can compare it with options for your unit’s interior, belongings, liability and loss assessments.',
    intent: 'home',
    route: '/home-insurance-downey-ca',
  },
  {
    id: 'renters',
    title: 'Renters Insurance',
    image: 'ois-renters-coverage.webp',
    alt: 'A couple unpacking records and boxes in a new apartment',
    description:
      'Moving into a rental? Tell us what you own and what your lease requires. We can compare personal property limits, liability options and deductibles, then explain how to request proof for your landlord.',
    intent: 'home',
    route: '/home-insurance-downey-ca',
  },
  {
    id: 'business',
    title: 'Small Business Insurance',
    image: 'ois-business-coverage.webp',
    alt: 'A baker holding a tray of conchas outside her shop',
    description:
      'Opening a shop or signing a lease? Tell us about your customers, space, equipment and employees. We’ll review your requirements and compare available liability, property and business owners policies.',
    intent: 'other',
    route: '/business-insurance-downey',
  },
  {
    id: 'sr22',
    title: 'SR-22 Filing Assistance',
    image: 'ois-sr22-coverage.webp',
    alt: 'Driver reading a notice during a phone call',
    description:
      'Received a California DMV notice? Have the dates and wording ready. We can explain what an insurer files, discuss available auto policies and help you identify what to confirm with the DMV. The filing itself does not authorize driving.',
    intent: 'auto&need=sr22',
    route: '/sr22-insurance-downey',
  },
  {
    id: 'motorcycle',
    title: 'Motorcycle Insurance',
    image: 'ois-motorcycle-coverage.webp',
    alt: 'Black cruiser with leather saddlebags near the coast',
    description:
      'How often do you ride? Share the year, make and model of your bike. Compare available liability, collision and comprehensive options, and ask about limits for custom parts and riding gear.',
    intent: 'motorcycle',
    route: '/services#motorcycle',
  },
  {
    id: 'final-expense',
    title: 'Final Expense Life Insurance',
    image: 'ois-final-expense-coverage.webp',
    alt: 'Two generations of a family looking at a framed photo',
    description:
      'Ask how the benefit, monthly premium and any waiting period fit your plans. Our brokers explain how to compare available final expense life insurance options and name a beneficiary.',
    intent: 'life',
    route: '/services#final-expense',
  },
  {
    id: 'auto-review',
    title: 'Auto Insurance Coverage Review',
    image: 'ois-auto-review-coverage.webp',
    alt: 'Two drivers talking in a parked car',
    description:
      'What do you mean by “full coverage”? Bring your current declarations page. We’ll review liability limits, collision, comprehensive and deductibles separately so you can see what you’re comparing.',
    intent: 'auto',
    route: '/auto-insurance-downey-ca',
  },
  {
    id: 'workers-comp',
    title: 'Workers’ Compensation Insurance',
    image: 'ois-workers-comp-coverage.webp',
    alt: 'Two workers measuring timber at a residential building site',
    description:
      'Hiring your first employee or expanding a crew? Gather job duties, estimated payroll and work locations. Our brokers can help you prepare a workers’ compensation quote request for your California business.',
    intent: 'other',
    route: '/business-insurance-downey#workers-comp',
  },
  {
    id: 'term-life',
    title: 'Term Life Insurance',
    image: 'ois-term-life-coverage.webp',
    alt: 'A father holding his laughing son in the yard',
    description:
      'How many years would your family need support? Consider the mortgage, childcare and income others rely on. Compare available term lengths, benefit amounts and premiums with a broker.',
    intent: 'life',
    route: '/services#term-life',
  },
  {
    id: 'auto',
    title: 'Auto Insurance',
    image: 'ois-auto-coverage.webp',
    alt: 'Navy crossover traveling along a palm-lined residential street',
    description:
      'Buying a car, adding a driver or comparing a renewal? Bring the vehicle details and current policy. We’ll compare available auto quotes using the same limits and deductibles so the price differences make sense.',
    intent: 'auto',
    route: '/auto-insurance-downey-ca',
  },
  {
    id: 'home',
    title: 'Homeowners Insurance',
    image: 'ois-home-coverage.webp',
    alt: 'Single-story stucco home with a front lawn and palm trees',
    description:
      'Has your roof, plumbing or living space changed? Bring your renewal and any upgrade details. Compare dwelling limits, deductibles and exclusions, and ask which options are available for your property.',
    intent: 'home',
    route: '/home-insurance-downey-ca',
  },
  {
    id: 'no-license',
    title: 'Auto Insurance for Non-Driving Owners',
    image: 'ois-no-license-coverage.webp',
    alt: 'Vehicle keys on a folder with a car parked outside',
    description:
      'Own a car someone else drives? Tell us who owns it, where it’s kept and who will drive. We’ll check which insurers may consider your situation. Eligibility varies. Insurance does not give an unlicensed person permission to drive.',
    intent: 'auto&need=license',
    route: '/no-license-auto-insurance-downey',
  },
  {
    id: 'general-liability',
    title: 'General Liability Insurance',
    image: 'ois-general-liability-coverage.webp',
    alt: 'Bike shop owner working on a bicycle',
    description:
      'Does a client or landlord require liability insurance? Bring the exact contract language, requested limits and deadline. We’ll compare available options for your work and explain how to request a certificate of insurance.',
    intent: 'other',
    route: '/business-insurance-downey#general-liability',
  },
  {
    id: 'life',
    title: 'Life Insurance',
    image: 'ois-life-coverage.webp',
    alt: 'Father and adult daughter sharing a moment on the porch',
    description:
      'Start with who depends on your income. Talk through the years of support, expenses and budget you have in mind before comparing life insurance options.',
    intent: 'life',
    route: '/services#life',
  },
  {
    id: 'whole-life',
    title: 'Whole Life Insurance',
    image: 'ois-whole-life-coverage.webp',
    alt: 'Two women at home with a small dog',
    description:
      'Compare long-term premiums and benefits with term life insurance. Ask which values are guaranteed, which can change and what keeps a policy in force.',
    intent: 'life',
    route: '/services#whole-life',
  },
  {
    id: 'rv',
    title: 'RV Insurance',
    image: 'ois-rv-coverage.webp',
    alt: 'Motorhome parked near the Pacific at sunset',
    description:
      'Do you drive, tow or store your RV? Tell us where you travel, how often you use it and whether you live in it full time.',
    intent: 'rv',
    route: '/services#rv',
  },
  {
    id: 'boat',
    title: 'Boat Insurance',
    image: 'ois-boat-coverage.webp',
    alt: 'White and blue boat tied up at a sunny marina',
    description:
      'Ask about your boat, motor, trailer and navigation area. We can review how storage and use affect available options.',
    intent: 'boat',
    route: '/services#boat',
  },
  {
    id: 'contractors',
    title: 'Contractor Insurance',
    image: 'ois-contractors-coverage.webp',
    alt: 'Contractor reading plans on a building site',
    description:
      'Bidding on a job? Bring the insurance requirements and a description of the work you and your subcontractors do. We’ll help you compare the requested limits with your options.',
    intent: 'other',
    route: '/business-insurance-downey',
  },
  {
    id: 'business-package',
    title: 'Business Owner’s Policy',
    image: 'ois-business-package-coverage.webp',
    alt: 'Pet groomer working with a golden retriever',
    description:
      'Describe your premises, equipment and inventory. Ask which property and liability coverages can fit into a single policy and what needs separate protection.',
    intent: 'other',
    route: '/business-insurance-downey#business-package',
  },
  {
    id: 'flood',
    title: 'Flood Insurance',
    image: 'ois-flood-coverage.webp',
    alt: 'A house and palm trees reflected on a wet street',
    description:
      'Did your lender request flood insurance? Bring the letter and property address so we can review the requirement and check availability.',
    intent: 'other',
    route: '/services#flood',
  },
  {
    id: 'umbrella',
    title: 'Umbrella Insurance',
    image: 'ois-umbrella-coverage.webp',
    alt: 'Two people walking with their dog in a neighborhood',
    description:
      'Bring your current auto and home liability limits. We can discuss the underlying coverage an insurer requires and check whether an umbrella policy is available.',
    intent: 'other',
    route: '/services#umbrella',
  },
  {
    id: 'foreign-license',
    title: 'Foreign License Auto Insurance',
    image: 'ois-foreign-license-coverage.webp',
    alt: 'A driver beside a parked car',
    description:
      'Have a license issued outside the United States? We can check which insurers may consider it and what documents they need. Confirm driving privileges directly with the DMV.',
    intent: 'auto&need=license',
    route: '/no-license-auto-insurance-downey',
  },
  {
    id: 'certificates',
    title: 'Certificates of Insurance',
    image: 'ois-certificates-coverage.webp',
    alt: 'Small business owner talking on the phone at a desk',
    description:
      'Have the certificate holder’s full name, address, requested wording and deadline ready. We’ll review the request against your policy. A certificate does not change coverage.',
    intent: 'call',
    route: '/business-insurance-downey',
  },
] as const;
