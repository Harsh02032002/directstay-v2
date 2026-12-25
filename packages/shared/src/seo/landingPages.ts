// Content of the public SEO landing pages of directstay.online.
// Used twice, so the HTML a crawler reads and the page a visitor sees say the same thing:
//  - the API renders it into the page HTML (readable without JavaScript, see publicSite.ts),
//  - the web app renders it on the same URL after it starts.
// Write only what DirectStay really does. Prices are never written here: `{PLANS}` in a FAQ answer is
// replaced with the plans configured in SuperAdmin (pricing cards).

export interface LandingFaq {
  q: string;
  a: string;
}

export interface LandingSection {
  h2: string;
  paragraphs: string[];
  bullets?: string[];
  h3s?: Array<{ h3: string; text: string }>;
}

export interface LandingPage {
  slug: string;
  title: string;
  description: string;
  h1: string;
  primaryKeyword: string;
  keywords: string[];
  breadcrumb: string;
  intro: string;
  sections: LandingSection[];
  faqs: LandingFaq[];
  /** Slugs of other landing pages to link to (internal linking). */
  related: string[];
}

export const LANDING_PAGES: LandingPage[] = [
  {
    slug: 'hotel-management-software-india',
    title: 'Hotel Management Software India | GST Billing, PMS & Channel Manager | DirectStay',
    description:
      'Cloud hotel management software built for Indian hotels: GST invoices, Aadhaar guest registration, UPI payments, POS, housekeeping and reports in one PMS.',
    h1: 'Hotel Management Software Built for Indian Hotels',
    primaryKeyword: 'Hotel Management Software India',
    keywords: [
      'Hotel Software India',
      'Hotel PMS India',
      'GST Hotel Billing Software',
      'Cloud Hotel Management System India',
    ],
    breadcrumb: 'Hotel Management Software India',
    intro:
      'DirectStay is a cloud hotel management software (PMS) made for how hotels in India actually work: GST tax invoices, guest ID verification with Aadhaar, payments by cash and UPI, and staff who run the front desk from a phone or a desktop browser.',
    sections: [
      {
        h2: 'Why Indian hotels need software made for India',
        paragraphs: [
          'Most hotel systems are built for other markets and leave GST, ID records and UPI to manual work. DirectStay handles them inside the normal check-in and check-out flow, so the receptionist does not keep a register, an Excel sheet and a billing book side by side.',
        ],
        bullets: [
          'GST tax invoices with CGST + SGST, IGST for other states, and the guest company GSTIN for B2B bills',
          'Guest Registration Card (GRC) with Aadhaar or passport photos captured from the camera',
          'Cash, UPI, card and bank transfer payments on one folio, with advances and part payments',
          'Your own invoice and GRC number series, for example a financial-year prefix',
          'Screens available in English, Hindi and other Indian languages',
        ],
      },
      {
        h2: 'Everything the front desk needs in one place',
        paragraphs: [
          'Reservations, walk-in check-ins, room status, restaurant orders and the final bill share the same data, so a food order or an extra bed added during the stay appears on the check-out bill without being typed again.',
        ],
        h3s: [
          { h3: 'Front desk and room rack', text: 'See every room as vacant, occupied, reserved or dirty, open the guest folio with one tap and check guests in or out.' },
          { h3: 'Restaurant POS and room service', text: 'Take table, takeaway and room service orders, print KOTs and post room service to the guest bill.' },
          { h3: 'Housekeeping, laundry and inventory', text: 'Track room cleaning, linen sent to the laundry, and stock of consumables.' },
          { h3: 'Reports and staff', text: 'Daily sales, collections by payment mode, occupancy, GST reports, expenses, staff attendance and salary.' },
        ],
      },
      {
        h2: 'Works on the devices your staff already use',
        paragraphs: [
          'DirectStay runs in any modern browser on Windows, macOS, Android or iPhone, and hotels can also use the DirectStay Android app. Data is stored in the cloud, so the owner can check today\u2019s collection from home.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Does DirectStay generate GST invoices for hotel rooms in India?',
        a: 'Yes. DirectStay calculates GST on room tariff and food, prints CGST and SGST (or IGST) on the tax invoice, and can show the guest company name and GSTIN for business travellers.',
      },
      {
        q: 'Can I store the guest Aadhaar card in the software?',
        a: 'Yes. At check-in the receptionist can take a photo of the Aadhaar card or passport with the phone camera or upload it, and the details fill into the Guest Registration Card.',
      },
      {
        q: 'How much does hotel management software cost in India with DirectStay?',
        a: '{PLANS}',
      },
      {
        q: 'Do I need to install anything?',
        a: 'No installation is needed. DirectStay is cloud software that opens in a web browser; you only need an internet connection.',
      },
    ],
    related: ['hotel-pms-for-small-hotels', 'hotel-billing-software', 'hotel-channel-manager', 'affordable-hotel-management-software'],
  },
  {
    slug: 'hotel-pms-for-small-hotels',
    title: 'Hotel PMS for Small Hotels & Lodges | Simple Cloud PMS | DirectStay',
    description:
      'A simple hotel PMS for small hotels, lodges and budget properties: reservations, check-in, GST bills and daily reports that one receptionist can run from a phone.',
    h1: 'A Simple Hotel PMS for Small Hotels',
    primaryKeyword: 'Hotel PMS for Small Hotels',
    keywords: ['Small Hotel Software', 'Lodge Management Software', 'Budget Hotel PMS', 'Simple Hotel Software'],
    breadcrumb: 'Hotel PMS for Small Hotels',
    intro:
      'Small hotels and lodges usually have one person at the reception and no IT staff. DirectStay keeps the daily work simple: book a room, check the guest in, add charges, print the bill and see the day\u2019s collection.',
    sections: [
      {
        h2: 'Made for properties with a small team',
        paragraphs: [
          'You do not need a server, a trained operator or a long setup. Add your rooms and room categories, set the tariff and tax, create staff logins, and the front desk can start the same day.',
        ],
        bullets: [
          'Room rack that shows which rooms are free, occupied or need cleaning',
          'Walk-in check-in with guest ID photos and a printed Guest Registration Card',
          'Extra bed, extra person, food, water and laundry charges added to the same bill',
          'Check-out with discount, part payment or balance due',
          'Staff logins with permissions, so housekeeping sees only housekeeping',
        ],
      },
      {
        h2: 'Know your numbers every evening',
        paragraphs: [
          'At the end of the day the owner can see room revenue, food sales, collections by cash and UPI, pending dues and expenses without counting registers. A daily sales report can also be emailed.',
        ],
      },
      {
        h2: 'Grow without changing software',
        paragraphs: [
          'When you are ready for online bookings, connect a channel manager for OTAs, publish your own booking website, or add the restaurant POS. The rooms, guests and bills you already have stay in the same system.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Is DirectStay suitable for a hotel with 10 rooms or fewer?',
        a: 'Yes. Plans are set by room count, and the screens are designed so one receptionist can run a small hotel or lodge from a phone or a single computer.',
      },
      {
        q: 'Can I try it before paying?',
        a: 'Yes. You can start a free trial, add your own rooms and test check-in, billing and reports before choosing a plan.',
      },
      {
        q: 'Do I need a computer at the reception?',
        a: 'No. DirectStay works on a mobile phone or tablet browser and on the DirectStay Android app, and also on any desktop or laptop.',
      },
    ],
    related: ['homestay-management-software', 'affordable-hotel-management-software', 'hotel-management-mobile-app', 'hotel-reservation-software'],
  },
  {
    slug: 'affordable-hotel-management-software',
    title: 'Affordable Hotel Management Software | No Booking Commission | DirectStay',
    description:
      'Affordable hotel management software with flat plans and no per-booking commission. Reservations, GST billing, POS and reports included. See plans and GST.',
    h1: 'Affordable Hotel Management Software With Flat Plans',
    primaryKeyword: 'Affordable Hotel Management Software',
    keywords: ['Low Cost Hotel Software', 'Cheap Hotel PMS India', 'Hotel Software Price', 'Hotel PMS Pricing'],
    breadcrumb: 'Affordable Hotel Management Software',
    intro:
      'DirectStay charges a flat subscription for your property. There is no commission on bookings and no charge per check-in, so the cost stays the same in a busy season.',
    sections: [
      {
        h2: 'What you pay for and what is included',
        paragraphs: [
          'Each plan includes the core PMS: reservations, front desk, room rack, guest registration, GST billing, payments, housekeeping and reports. GST is charged on the subscription as shown on the pricing page.',
        ],
        bullets: [
          'Flat price per plan, chosen by your number of rooms',
          'No commission on direct bookings',
          'Staff logins included',
          'Data export to Excel at any time, so your data stays yours',
        ],
      },
      {
        h2: 'Cheaper than registers and spreadsheets',
        paragraphs: [
          'Manual registers cost money in ways that are easy to miss: a room sold twice, an extra bed that never reached the bill, cash that does not match the book, or an evening spent preparing the GST summary. Software that prevents these mistakes usually pays for itself.',
        ],
      },
      {
        h2: 'Add modules only when you need them',
        paragraphs: [
          'Start with the PMS. Add the channel manager for OTAs, the booking engine for your own website, or the restaurant POS when your property needs them.',
        ],
      },
    ],
    faqs: [
      { q: 'What are the DirectStay plans and prices?', a: '{PLANS}' },
      {
        q: 'Does DirectStay take a commission on bookings?',
        a: 'No. DirectStay is a flat subscription. Bookings from your own website, walk-ins and phone calls carry no commission from DirectStay.',
      },
      {
        q: 'Is there a free trial?',
        a: 'Yes. You can register your property and use the software free during the trial period before you choose a plan.',
      },
    ],
    related: ['hotel-pms-for-small-hotels', 'hotel-management-software-india', 'homestay-management-software', 'hotel-booking-engine'],
  },
  {
    slug: 'hotel-channel-manager',
    title: 'Hotel Channel Manager Integrated With PMS | OTA Sync | DirectStay',
    description:
      'Connect your hotel to OTAs through a channel manager integrated with DirectStay PMS. Push rates and availability, receive OTA bookings in the PMS and avoid double bookings.',
    h1: 'Hotel Channel Manager Connected to Your PMS',
    primaryKeyword: 'Hotel Channel Manager',
    keywords: ['OTA Channel Manager', 'Hotel OTA Integration', 'PMS Channel Manager India', 'Room Inventory Sync'],
    breadcrumb: 'Hotel Channel Manager',
    intro:
      'Selling rooms on several online travel agencies by hand is how double bookings happen. DirectStay connects to a channel manager (Aiosell) so availability and rates go out from the PMS and OTA bookings come back into it.',
    sections: [
      {
        h2: 'How the channel manager works with DirectStay',
        paragraphs: [
          'Your room categories and rate plans in DirectStay are mapped to the channel manager once. After that, when a room is booked, checked in or released in the PMS, the updated availability is sent to the connected channels.',
        ],
        bullets: [
          'Map room categories and rate plans (for example room only or with breakfast)',
          'Push availability and rates from the PMS',
          'Receive OTA reservations, changes and cancellations in the PMS',
          'One room rack for walk-in, phone, website and OTA guests',
        ],
      },
      {
        h2: 'Fewer double bookings',
        paragraphs: [
          'The PMS checks room availability on the server before it confirms a booking, so the same room is not given to two guests for the same night, whichever screen the booking came from.',
        ],
      },
      {
        h2: 'Setup',
        paragraphs: [
          'The channel manager is offered as a PMS + Channel Manager plan. Our team completes the mapping with you, then you manage rooms and rates from DirectStay.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Which channel manager does DirectStay use?',
        a: 'DirectStay is integrated with the Aiosell channel manager, which connects to the major online travel agencies.',
      },
      {
        q: 'Do OTA bookings appear in DirectStay automatically?',
        a: 'Yes. Once your rooms and rate plans are mapped, new, modified and cancelled OTA reservations are received into DirectStay.',
      },
      {
        q: 'Can I use DirectStay without a channel manager?',
        a: 'Yes. The PMS works on its own; the channel manager is an add-on for properties that sell on OTAs.',
      },
    ],
    related: ['hotel-booking-engine', 'hotel-reservation-software', 'hotel-management-software-india', 'hotel-pms-for-small-hotels'],
  },
  {
    slug: 'hotel-billing-software',
    title: 'Hotel Billing and Invoice Software | GST Invoices | DirectStay PMS',
    description:
      'Hotel billing software for GST tax invoices, food and room bills, split payments, advances and discounts. Print A4 invoices or share PDFs from DirectStay PMS.',
    h1: 'Hotel Billing Software for Hotels',
    primaryKeyword: 'Hotel Billing Software',
    keywords: ['Hotel Invoice Software', 'GST Hotel Bill', 'Hotel Folio Billing', 'Hotel Check-Out Billing'],
    breadcrumb: 'Hotel Billing Software',
    intro:
      'A hotel bill collects charges from many places: room nights, extra beds, restaurant orders, laundry and late check-out. DirectStay keeps them on one guest folio and turns it into a GST invoice at check-out.',
    sections: [
      {
        h2: 'GST tax invoices that are correct by default',
        paragraphs: [
          'Set the GST rate for rooms and food once. DirectStay applies it to every bill, shows CGST and SGST or IGST, and numbers invoices in your own series.',
        ],
        bullets: [
          'Guest company name and GSTIN for B2B invoices',
          'Separate food bill when the guest or company needs one',
          'Night-wise tariff when the rate changes during the stay',
          'Extend stay and late check-out charges added to the same folio',
          'A4 print and PDF download',
        ],
      },
      {
        h2: 'Payments, advances and dues',
        paragraphs: [
          'Record an advance at booking, part payments during the stay and the final settlement at check-out by cash, UPI, card or bank transfer. If the guest pays later, the due stays visible until it is collected.',
        ],
      },
      {
        h2: 'Restaurant and room service on the same bill',
        paragraphs: [
          'Orders sent to a room from the POS are posted to that guest\u2019s folio, so nothing is missed at check-out.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Can DirectStay make a separate bill for food?',
        a: 'Yes. At check-out you can bill room and food together or create a separate food invoice.',
      },
      {
        q: 'Does the invoice show the guest company GST number?',
        a: 'Yes. For company bookings enter the company name and GSTIN and they are printed on the tax invoice.',
      },
      {
        q: 'Can a guest pay part now and the rest later?',
        a: 'Yes. Part payments are recorded against the stay and the remaining due is shown on the bill and in the dues list.',
      },
    ],
    related: ['hotel-pos-software', 'hotel-reservation-software', 'hotel-management-software-india', 'affordable-hotel-management-software'],
  },
  {
    slug: 'hotel-pos-software',
    title: 'Hotel Restaurant POS Software | KOT, Room Service & QR Menu | DirectStay',
    description:
      'Restaurant POS for hotels: dine-in, takeaway and room service orders, KOT printing, QR menu ordering and food GST bills linked to the guest folio.',
    h1: 'Restaurant POS Software for Hotels',
    primaryKeyword: 'Hotel POS Software',
    keywords: ['Hotel Restaurant POS', 'KOT Software', 'Room Service Billing', 'QR Menu Ordering'],
    breadcrumb: 'Hotel POS Software',
    intro:
      'DirectStay includes a restaurant POS that shares data with the front desk. Orders for in-house guests go to their room bill, and walk-in diners get their own food bill.',
    sections: [
      {
        h2: 'Take orders the way your restaurant works',
        paragraphs: ['Use one POS for the restaurant, takeaway counter and room service.'],
        bullets: [
          'Dine-in orders by table, takeaway and room service',
          'Kitchen order tickets (KOT) for the kitchen',
          'Edit an open order before billing',
          'Menu with categories, prices and GST',
          'QR code menu so guests can order from their phone',
        ],
      },
      {
        h2: 'Food bills with the details you need',
        paragraphs: [
          'Food invoices show GST and can carry the restaurant\u2019s own name, logo and FSSAI number. Room service orders can be paid at once or added to the guest folio.',
        ],
      },
      {
        h2: 'Daily restaurant reports',
        paragraphs: ['See food sales by day and payment mode alongside room revenue in the same reports.'],
      },
    ],
    faqs: [
      {
        q: 'Can room service be added to the guest\u2019s room bill?',
        a: 'Yes. Choose the room when placing the order and it is posted to that guest\u2019s folio for payment at check-out.',
      },
      {
        q: 'Does the POS print KOTs?',
        a: 'Yes. A kitchen order ticket can be printed when an order is sent to the kitchen.',
      },
      {
        q: 'Can guests order from a QR code?',
        a: 'Yes. DirectStay can generate a QR menu; guests scan it to see the menu and place an order.',
      },
    ],
    related: ['hotel-billing-software', 'hotel-management-software-india', 'hotel-management-mobile-app', 'homestay-management-software'],
  },
  {
    slug: 'hotel-booking-engine',
    title: 'Hotel Booking Engine & Website Builder | Commission-Free Direct Bookings | DirectStay',
    description:
      'Build a hotel website with a booking engine connected to your PMS. Guests book direct, availability comes from live inventory and bookings land in DirectStay.',
    h1: 'Hotel Booking Engine Connected to Your PMS',
    primaryKeyword: 'Hotel Booking Engine',
    keywords: ['Hotel Website Builder', 'Direct Booking Engine', 'Commission Free Hotel Booking', 'Hotel Booking Website'],
    breadcrumb: 'Hotel Booking Engine',
    intro:
      'Every booking that comes from your own website is a booking with no OTA commission. DirectStay lets you create a hotel website with a booking engine that reads availability from the PMS.',
    sections: [
      {
        h2: 'A hotel website without a developer',
        paragraphs: [
          'Choose a template, add your photos, room descriptions, location and policies, and publish. The website gets a DirectStay web address; our team can help you connect your own domain.',
        ],
        bullets: [
          'Ready templates that work on mobile',
          'Pages, blog, SEO title and description for each page',
          'Room categories, photos and rates taken from the PMS',
          'Draft and publish, with earlier versions kept',
        ],
      },
      {
        h2: 'Bookings go straight into the PMS',
        paragraphs: [
          'The guest picks dates and a room category. DirectStay checks live availability, assigns a room and records the booking, so the front desk sees it immediately and the room cannot be sold twice.',
        ],
      },
      {
        h2: 'Payment options',
        paragraphs: ['Guests can pay at the hotel or pay by UPI to the hotel.'],
      },
    ],
    faqs: [
      {
        q: 'Does the booking engine show real availability?',
        a: 'Yes. Availability is read from the DirectStay PMS when the guest searches, and the server checks again before confirming.',
      },
      {
        q: 'Can I use my own domain name?',
        a: 'Your website is published on a DirectStay web address. To use your own domain, our team helps you connect it.',
      },
      {
        q: 'Is there a commission on website bookings?',
        a: 'No. DirectStay does not charge a commission on bookings made through your website.',
      },
    ],
    related: ['hotel-channel-manager', 'hotel-reservation-software', 'affordable-hotel-management-software', 'homestay-management-software'],
  },
  {
    slug: 'homestay-management-software',
    title: 'Homestay Management Software | Guest House & B&B Software | DirectStay',
    description:
      'Homestay management software for guest houses and B&Bs: bookings, guest ID records, simple bills with food and extras, and a booking website, all from your phone.',
    h1: 'Homestay Management Software for Guest Houses and B&Bs',
    primaryKeyword: 'Homestay Management Software',
    keywords: ['Guest House Software', 'B&B Management Software', 'Homestay Booking Software', 'Homestay Billing'],
    breadcrumb: 'Homestay Management Software',
    intro:
      'Homestays are often run by the owner\u2019s family with a few rooms and many small charges: meals, bonfire, extra bed, transport. DirectStay keeps bookings, guest records and bills in one app on your phone.',
    sections: [
      {
        h2: 'Simple enough for a family-run homestay',
        paragraphs: ['Add your rooms, set a tariff and start taking bookings. No reception desk or computer is required.'],
        bullets: [
          'Advance bookings with the amount received',
          'Guest ID photos and registration card at check-in',
          'Meals, extra bed, water and other charges on the bill',
          'Bills with or without GST, based on your registration',
          'Day-wise collection report',
        ],
      },
      {
        h2: 'Take bookings directly',
        paragraphs: [
          'Publish a small website with your rooms and photos and accept direct bookings, or connect a channel manager if you also list on OTAs.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Can I run DirectStay for a homestay with 2 or 3 rooms?',
        a: 'Yes. The software works for any number of rooms and can be run fully from a mobile phone.',
      },
      {
        q: 'My homestay is not GST registered. Can I still make bills?',
        a: 'Yes. Tax can be set to zero so bills are made without GST.',
      },
      {
        q: 'Can I add meals and other extras to the guest bill?',
        a: 'Yes. Add food orders and extra charges during the stay and they appear on the final bill.',
      },
    ],
    related: ['hotel-pms-for-small-hotels', 'hotel-booking-engine', 'hotel-management-mobile-app', 'affordable-hotel-management-software'],
  },
  {
    slug: 'hotel-management-mobile-app',
    title: 'Hotel Management Mobile App | Run Your Hotel From Your Phone | DirectStay',
    description:
      'Manage your hotel from a phone: check guests in with camera ID capture, see the room rack, take POS orders and view daily reports in the DirectStay app.',
    h1: 'Hotel Management App for Your Phone',
    primaryKeyword: 'Hotel Management Mobile App',
    keywords: ['Hotel PMS App', 'Hotel Management App Android', 'Front Desk App', 'Hotel Owner App'],
    breadcrumb: 'Hotel Management Mobile App',
    intro:
      'Owners are not always at the hotel, and small properties often do not have a computer at the reception. DirectStay works on a phone, through the DirectStay Android app or any mobile browser.',
    sections: [
      {
        h2: 'What you can do from the app',
        paragraphs: ['The app uses the same account and data as the web version, so work done on a phone is visible on the desktop at once.'],
        bullets: [
          'Check guests in and capture Aadhaar or ID photos with the camera',
          'See vacant, occupied and dirty rooms on the room rack',
          'Extend a stay, add charges and check guests out',
          'Take restaurant and room service orders',
          'View today\u2019s collection, dues and reports',
        ],
      },
      {
        h2: 'Each staff member sees only their work',
        paragraphs: [
          'Logins follow the permissions set by the owner. For example, a housekeeping login can see room cleaning tasks without seeing billing or reports.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Is there a DirectStay app for Android?',
        a: 'Yes. Hotels can use the DirectStay Android app, and the software also works in any mobile browser on Android or iPhone.',
      },
      {
        q: 'Is data on the phone the same as on the computer?',
        a: 'Yes. The app and the web version use the same cloud account, so changes appear on all devices.',
      },
      {
        q: 'Can I check in a guest with the phone camera?',
        a: 'Yes. Take a photo of the guest\u2019s ID during check-in and it is saved with the Guest Registration Card.',
      },
    ],
    related: ['hotel-pms-for-small-hotels', 'homestay-management-software', 'hotel-pos-software', 'hotel-management-software-india'],
  },
  {
    slug: 'hotel-reservation-software',
    title: 'Hotel Reservation Management Software | DirectStay',
    description:
      'Hotel reservation software for advance bookings, walk-ins, room availability, deposits and check-in, with server-side checks that stop double bookings.',
    h1: 'Hotel Reservation Management Software',
    primaryKeyword: 'Hotel Reservation Software',
    keywords: ['Hotel Booking Management Software', 'Room Reservation System', 'Hotel Availability Calendar', 'Advance Booking Software'],
    breadcrumb: 'Hotel Reservation Software',
    intro:
      'DirectStay records every reservation in one place, whether it came from a phone call, a walk-in guest, your website or an OTA, and shows which rooms are free for any date.',
    sections: [
      {
        h2: 'Advance reservations and walk-ins',
        paragraphs: [
          'Create a reservation with dates, room category, guest details and the advance received. On arrival, convert it to a check-in without typing the details again.',
        ],
        bullets: [
          'Room availability by date and category',
          'Advance deposits recorded with the booking',
          'Edit dates or rooms before arrival',
          'Room transfer during the stay',
          'Extend a stay with availability checked first',
          'Guest self check-in by QR code',
        ],
      },
      {
        h2: 'No double bookings',
        paragraphs: [
          'Before a booking, check-in or stay extension is saved, the server checks that the room is free for those nights. If two people try to book the same room at the same time, only one succeeds.',
        ],
      },
      {
        h2: 'One list for every booking source',
        paragraphs: [
          'Bookings from the front desk, your booking engine and the channel manager appear in the same reservation list and room rack.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Does DirectStay prevent double bookings?',
        a: 'Yes. Room availability is checked on the server before a reservation, check-in or extension is saved.',
      },
      {
        q: 'Can I take an advance payment with a reservation?',
        a: 'Yes. Record the advance and payment mode when creating the reservation; it is carried to the guest bill at check-in.',
      },
      {
        q: 'Can a guest extend the stay?',
        a: 'Yes. Extend the stay from the in-house guest screen; DirectStay checks the room is free and adds the extra nights to the bill.',
      },
    ],
    related: ['hotel-booking-engine', 'hotel-channel-manager', 'hotel-billing-software', 'hotel-pms-for-small-hotels'],
  },
];

export const LANDING_PAGE_SLUGS = LANDING_PAGES.map((p) => p.slug);

export function findLandingPage(slug: string): LandingPage | undefined {
  return LANDING_PAGES.find((p) => p.slug === slug);
}
