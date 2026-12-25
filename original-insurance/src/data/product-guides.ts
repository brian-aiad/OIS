import type { catalog } from './coverage-catalog';
type ProductGuide = { ready: [string, string, string]; question: string; es: string };
export const productGuides = {
  commercial: {
    ready: ['Vehicle list and ownership', 'Drivers and work duties', 'Usual routes and mileage'],
    question: 'What changes if an employee takes a work van home?',
    es: 'Revisemos quién maneja los vehículos de tu negocio y para qué los usa.',
  },
  'auto-payments': {
    ready: ['Amount due at signing', 'Installment dates and fees', 'Total for the full term'],
    question: 'How much would I pay in total under each plan?',
    es: 'Comparemos el pago inicial, las cuotas y el costo total del seguro.',
  },
  condo: {
    ready: [
      'Association insurance summary',
      'Interior improvements',
      'Value of personal belongings',
    ],
    question: 'Who insures the cabinets and floors I upgraded?',
    es: 'Veamos qué cubre la asociación y qué necesitas para tu condominio.',
  },
  renters: {
    ready: ['Move-in date', 'Lease insurance clause', 'Estimate of belongings'],
    question: 'Can the proof of insurance show my landlord’s requested wording?',
    es: 'Revisemos los requisitos de tu contrato de alquiler.',
  },
  business: {
    ready: ['Work you perform', 'Locations and equipment', 'Staffing and annual sales'],
    question: 'Which coverages would I need before I sign this lease?',
    es: 'Cuéntanos cómo funciona tu negocio y qué te pide el arrendador.',
  },
  sr22: {
    ready: ['Notice wording', 'Requested filing date', 'Whether you own a car'],
    question: 'How will I know when the insurer sends the filing?',
    es: 'Podemos revisar contigo el aviso del DMV y el trámite del SR-22.',
  },
  motorcycle: {
    ready: ['Bike year, make and model', 'Mileage and storage', 'Modifications or accessories'],
    question: 'Which parts would I need to list separately?',
    es: 'Dinos cómo usas tu moto y qué accesorios le agregaste.',
  },
  'final-expense': {
    ready: ['Expenses to plan for', 'Monthly budget', 'Proposed beneficiary'],
    question: 'Would the full benefit be available from the first day?',
    es: 'Hablemos de tu presupuesto y de cualquier período de espera.',
  },
  'auto-review': {
    ready: ['Current declarations page', 'Drivers or vehicles to change', 'Current deductibles'],
    question: 'Can we compare two quotes with identical liability limits?',
    es: 'Trae tu póliza para comparar los límites y deducibles.',
  },
  'workers-comp': {
    ready: ['Duties by job role', 'Estimated payroll by role', 'Job locations'],
    question: 'How should I describe workers who split time between tasks?',
    es: 'Revisemos las tareas y la nómina de tu equipo.',
  },
  'term-life': {
    ready: ['Years of income to replace', 'Mortgage or childcare costs', 'Target monthly premium'],
    question: 'What are my options when the initial term ends?',
    es: 'Comparemos distintos plazos para proteger a tu familia.',
  },
  auto: {
    ready: ['Cars and typical mileage', 'Household drivers', 'Current insurance summary'],
    question: 'What would changing my deductible do to the quote?',
    es: 'Compara opciones de seguro para tu auto con un agente en español.',
  },
  home: {
    ready: ['Roof and major updates', 'Home size and features', 'Renewal or lender request'],
    question: 'How did the insurer estimate the cost to rebuild my home?',
    es: 'Cuéntanos qué mejoras has hecho en tu casa.',
  },
  'no-license': {
    ready: ['Registered owner', 'Regular drivers', 'Where the car is kept'],
    question: 'How would the policy list me as an owner who does not drive?',
    es: 'Si otra persona maneja tu auto, podemos revisar tus opciones como propietario.',
  },
  'general-liability': {
    ready: ['Contract insurance wording', 'Services you perform', 'Required limits and deadline'],
    question: 'Does this proposal address the exact work in my contract?',
    es: 'Revisemos los límites de responsabilidad civil que pide tu cliente.',
  },
  life: {
    ready: ['Who depends on your income', 'Years of family expenses', 'Existing life coverage'],
    question: 'How do the options change if I want a longer period of protection?',
    es: 'Hablemos de las personas que dependen de tus ingresos.',
  },
  'whole-life': {
    ready: ['Long-term budget', 'Desired death benefit', 'Illustration if available'],
    question: 'Which figures in this illustration are guaranteed?',
    es: 'Veamos qué valores están garantizados en la propuesta de seguro de vida entera.',
  },
  rv: {
    ready: ['Motorhome or trailer details', 'Travel and storage plans', 'Days occupied per year'],
    question: 'How does the quote change if I live in the RV seasonally?',
    es: 'Cuéntanos si usas tu casa rodante para viajar o para vivir.',
  },
  boat: {
    ready: ['Hull and motor details', 'Trailer and storage', 'Waters you navigate'],
    question: 'Does this quote include my trailer and outboard motor?',
    es: 'Revisemos tu embarcación, el motor y las zonas donde navegas.',
  },
  contractors: {
    ready: ['Trade and typical jobs', 'Subcontracted work', 'Project requirements'],
    question: 'What do I need to show the general contractor before work starts?',
    es: 'Trae los requisitos del proyecto y cuéntanos qué trabajos realizas.',
  },
  'business-package': {
    ready: [
      'Lease and building details',
      'Equipment and stock values',
      'Current separate policies',
    ],
    question: 'What would still need separate coverage if I chose this package?',
    es: 'Veamos si te conviene combinar varias coberturas en una póliza.',
  },
  flood: {
    ready: ['Lender letter', 'Property location and use', 'Requested start date'],
    question: 'What limits apply separately to the building and its contents?',
    es: 'Podemos revisar contigo la carta del banco sobre el seguro contra inundaciones.',
  },
  umbrella: {
    ready: ['Auto liability limits', 'Home or renters policy', 'Other properties and vehicles'],
    question: 'Would I need to change any existing limits before adding an umbrella?',
    es: 'Revisemos los límites de tus pólizas antes de solicitar cobertura adicional.',
  },
  'foreign-license': {
    ready: [
      'Country that issued the license',
      'License expiration date',
      'Car and driving history',
    ],
    question: 'Which documents would the insurer accept for this quote?',
    es: 'Podemos consultar opciones con tu licencia extranjera.',
  },
  certificates: {
    ready: [
      'Certificate holder and address',
      'Contract wording',
      'Due date and delivery instructions',
    ],
    question: 'Does the request also require a change to my policy?',
    es: 'Revisemos el nombre del destinatario y el texto que pide para el certificado.',
  },
  property: {
    ready: ['Who uses the property', 'Building or belongings to insure', 'Changes in occupancy'],
    question: 'What should I review before someone else moves into the property?',
    es: 'Cuéntanos quién ocupa la propiedad y qué deseas asegurar.',
  },
  'commercial-insurance': {
    ready: ['Typical business day', 'Vehicles and portable equipment', 'Work sites and events'],
    question: 'What should I check when my equipment moves between locations?',
    es: 'Revisemos dónde trabajas y cómo transportas tu equipo.',
  },
  'business-quotes': {
    ready: ['Business operations', 'Annual sales estimate', 'Number of employees'],
    question: 'Can we compare the exclusions side by side before I choose?',
    es: 'Comparemos las exclusiones y los deducibles de las propuestas para tu negocio.',
  },
  'business-renewal': {
    ready: ['Renewal date', 'Changes to payroll or sales', 'New locations or equipment'],
    question: 'Does the renewal reflect everything I added this year?',
    es: 'Repasemos los cambios de tu negocio antes de renovar.',
  },
  'policy-review': {
    ready: ['Current declarations page', 'Recent changes', 'Renewal deadline'],
    question: 'Which names, addresses or limits should I double-check?',
    es: 'Te ayudamos a revisar los datos de tu póliza antes de renovar.',
  },
  'riding-gear': {
    ready: [
      'Accessories and custom parts',
      'Receipts or value estimates',
      'Existing motorcycle policy',
    ],
    question: 'Does the accessories limit apply to my helmet and jacket too?',
    es: 'Revisemos el equipo y los accesorios que agregaste a tu moto.',
  },
  proof: {
    ready: [
      'Policyholder and person or company requesting proof',
      'Vehicle or property to show',
      'Deadline and requested start date',
    ],
    question: 'What date and time does my insurer show as the start of coverage?',
    es: 'Dinos quién necesita el comprobante de seguro y para cuándo.',
  },
  lapse: {
    ready: [
      'Date prior coverage ended',
      'Cancellation or expiration notice',
      'Requested new start date',
    ],
    question: 'When would the new policy actually take effect?',
    es: 'Revisemos las fechas de tu seguro anterior y las opciones disponibles.',
  },
  paperwork: {
    ready: ['Sender and date of notice', 'Requested action', 'Response deadline'],
    question: 'How can I confirm the insurer received my response?',
    es: 'Ten a la mano la carta de la aseguradora y la fecha límite.',
  },
  notary: {
    ready: ['Document type', 'Number of signers', 'Recipient instructions and preferred visit time'],
    question: 'What ID should each signer bring, and when should they sign?',
    es: 'Llama antes de venir para confirmar disponibilidad y requisitos de identificación.',
  },
  translation: {
    ready: ['Source and target languages', 'Recipient and page count', 'Format and deadline'],
    question: 'What format does the recipient require, and must the translation be certified?',
    es: 'Consulta los requisitos de traducción de la institución que recibirá el documento.',
  },
  registration: {
    ready: ['Insurance request on the notice', 'Vehicle details', 'Insurer’s evidence of coverage'],
    question: 'Do the vehicle details on my proof match the notice?',
    es: 'Te ayudamos con el comprobante de seguro. Confirma los trámites de registro con el DMV.',
  },
  'used-car': {
    ready: ['Year, make and VIN', 'Dealer or private sale', 'Lender and pickup time'],
    question: 'Can I confirm the start time before I pick up the keys?',
    es: 'Revisemos cuándo empezaría el seguro antes de recoger tu auto usado.',
  },
  restaurant: {
    ready: [
      'Cooking methods and equipment',
      'Dine-in, delivery or catering',
      'Staff and lease requirements',
    ],
    question: 'How would a temporary closure affect my restaurant under this proposal?',
    es: 'Cuéntanos cómo funciona tu restaurante y si ofreces entregas o servicio para eventos.',
  },
  delivery: {
    ready: ['Vehicle owner and drivers', 'Goods and delivery platform', 'Daily stops and mileage'],
    question: 'What happens between deliveries or while I wait for an order?',
    es: 'Dinos qué entregas haces y si trabajas por medio de una aplicación.',
  },
  'non-owner': {
    ready: ['How often you borrow a car', 'Vehicles in your household', 'Any filing request'],
    question: 'Would regularly borrowing the same vehicle change my eligibility?',
    es: 'Si manejas un auto prestado, consultemos qué opciones hay sin tener uno propio.',
  },
  earthquake: {
    ready: [
      'Home policy summary',
      'Existing earthquake offer',
      'Building and belongings estimates',
    ],
    question: 'What would the quoted deductible be in dollars for my home?',
    es: 'Podemos calcular contigo cuánto sería el deducible por terremoto en dólares.',
  },
  landlord: {
    ready: ['Number of rental units', 'Lease length and occupancy', 'Building updates and rent'],
    question: 'What would I need to review if a unit sits vacant between tenants?',
    es: 'Revisemos cómo alquilas tu propiedad y cuánto tiempo se queda cada inquilino.',
  },
  professional: {
    ready: ['Services and deliverables', 'Client contract clause', 'Existing coverage dates'],
    question: 'How does this proposal treat work I finished before the start date?',
    es: 'Revisemos si hay opciones de seguro de errores y omisiones para tu profesión.',
  },
  retail: {
    ready: ['Peak inventory value', 'Fixtures and improvements', 'Lease requirements'],
    question: 'How would a seasonal increase in inventory affect my limits?',
    es: 'Hablemos del valor de tu inventario durante la temporada de más ventas.',
  },
} satisfies Record<(typeof catalog)[number]['id'], ProductGuide>;
