import type { AdminGallerySlide } from './data';

export const ADMIN_GALLERY_SLIDES: AdminGallerySlide[] = [
  {
    id: 'step-0-hotel-onboarding',
    stepNumber: '00',
    category: 'frontdesk',
    categoryLabel: 'Hotel Onboarding',
    title: 'Hotel Onboarding: Setup Your New Property, GSTIN & Room Tiers',
    routeBadge: '/onboard-hotel',
    imageUrl: '/gallery/step0-hotel-onboarding.webp',
    description:
      'Start your hotel journey in 2 minutes. Filled with real property data: Owner Name (Rajeshwar Singhania), Property Name (Grand Pavilion Resort & Spa), Email (gm@grandpavilion.in), Mobile (+91 79785 63771), City (Puri, Odisha), 15-Digit GSTIN (21AABCG1234F1Z5), Street Address (Marine Drive Road, Golden Beach), and Admin Username (grandpavilion_admin).',
    highlights: [
      'Self-service Hotel Property Onboarding with Owner Name, Property Name, City, Country & 15-Digit GSTIN',
      'Creates isolated multi-tenant workspace with Admin & Hotel Owner login credentials',
      'Automatically provisions Room Categories, 5% GST Billing Engine & Front Desk Console'
    ]
  },
  {
    id: 'step-1-advance-reservation',
    stepNumber: '01A',
    category: 'frontdesk',
    categoryLabel: 'Advance Booking',
    title: 'Create Advance Reservation — Dates, Room, Guest, Source, Tariff, 5% GST & Advance',
    routeBadge: '/admin/reservations',
    imageUrl: '/gallery/step1-advance-reservation.webp',
    description:
      'Create connected advance bookings that automatically carry forward to Pre-Arrival, Check-In, In-House Management, Billing, and Checkout. Populated with Guest Siddharth Malhotra (9829054321, Aadhaar 4829-7731-9012), Room 102 Deluxe, Additional Occupants, Booking Source (Direct / Website), Room Tariff ₹3,200, Discount -₹200, 5% GST ₹150, Total ₹3,150, and Advance Payment ₹1,500 via UPI QR (Balance Due ₹1,650).',
    highlights: [
      'Select check-in/out dates & available room (Room 102 Deluxe) with backend overlap validation',
      'Enter guest info, additional occupants, booking source & room tariff (₹3,200) - discount (₹200) + 5% GST (₹150)',
      'Record Advance Payment (₹1,500 via UPI QR) & auto-calculate Net Balance Due (₹1,650)'
    ]
  },
  {
    id: 'step-1b-booking-confirmation',
    stepNumber: '01B',
    category: 'frontdesk',
    categoryLabel: 'Confirmation & Refund',
    title: 'Booking ID Confirmation, Edit, Cancellation & Authorized Refund Workflows',
    routeBadge: '/admin/reservations',
    imageUrl: '/gallery/step1b-booking-confirmation.webp',
    description:
      'Every reservation generates a unique Booking ID (#1003 Vikramaditya Rao Room 201 Executive Suite, #1004 Priyanka Mehta Room 301 Presidential Villa, #1006 Karanvir Singh Refunded ₹3,000) with instant confirmation badge, Edit Reservation, and the full Cancellation & Authorized Refund Desk (showing Total Package ₹29,925, Advance Paid ₹15,000, Authorized Refund ₹15,000 via UPI Refund UTR-99887766, and 1-click Confirm & Authorize Refund).',
    highlights: [
      'Generates unique Booking ID (#1003, #1004, #1006) & instant reservation confirmation badge (✓ Confirmed)',
      'Full Cancellation & Authorized Refund Desk: calculates Advance Paid vs. Authorized Refund & Cancellation Fee',
      'Supports UPI / Cash / Bank / Card Refund with UTR Reference (UTR-99887766) or 1-click Edit Reservation Instead'
    ]
  },
  {
    id: 'step-2-pre-arrival',
    stepNumber: '02',
    category: 'frontdesk',
    categoryLabel: 'Pre-Arrival Desk',
    title: 'Pre-Arrival Queue — Today’s & Tomorrow’s Arrivals, ETA, Room Prep & No-Shows',
    routeBadge: '/admin/pre-arrival',
    imageUrl: '/gallery/step2-pre-arrival.webp',
    description:
      'Monitor today’s and tomorrow’s arrivals (#1003 Vikramaditya Rao ETA 12:30 PM, #1004 Priyanka Mehta ETA 02:00 PM) from the Pre-Arrival queue. Shows pending confirmations and payments (₹5,000 Paid / ₹12,600 Due), tracks expected arrival time, verifies room preparation (✓ Room Clean & Ready), verifies guest details, and flags no-shows.',
    highlights: [
      'Shows Today’s & Tomorrow’s Arrivals with pending confirmations and advance payment balances',
      'Tracks Expected Arrival Time (ETA), Room Preparation status (✓ Room Clean & Ready) & guest verification',
      'Identifies and processes No-Shows with full booking & audit log history'
    ]
  },
  {
    id: 'step-3-checkin-grc',
    stepNumber: '03',
    category: 'checkin',
    categoryLabel: 'Check-In & GRC',
    title: 'Retrieve Reservation, Verify Guest & Companion ID Proofs, Allocate Room & Check-In',
    routeBadge: '/admin/check-in',
    imageUrl: '/gallery/step3-checkin-grc.webp',
    description:
      'Retrieve existing reservation (#1003 Vikramaditya Rao, Room 201 Executive Suite) with all advance booking data carried forward automatically. Verify primary guest Aadhaar (4589-7412-9630, DOB 15-06-1991) + Co-Guest #2 Ananya Rao Aadhaar (6712-8834-1920, DOB 08-11-1994), confirm room allocation, record additional payments, generate GRC registration documents, complete check-in, and update room status to Occupied.',
    highlights: [
      'Retrieves existing reservation (#1003) & carries forward dates, room tariff & ₹5,000 advance automatically',
      'Verifies Primary Guest & Additional Occupant ID proofs (Aadhaar/Passport) & generates GRC registration card',
      'Confirms Room 201 allocation, records check-in payment & updates room status to Occupied'
    ]
  },
  {
    id: 'step-4-inhouse-management',
    stepNumber: '04',
    category: 'checkin',
    categoryLabel: 'In-House Management',
    title: 'In-House Guests — POS/Laundry Charges, Room Change, Stay Extension & Running Folio',
    routeBadge: '/admin/inhouse',
    imageUrl: '/gallery/step4-inhouse-management.webp',
    description:
      'Manage active in-house guests (#1001 Aarav Sharma in Room 101 Deluxe, #1002 Neha Verma in Room 103 Executive). Add Restaurant POS food orders (₹966), laundry (₹350), and extra service charges, record mid-stay payments, allow room changes with live availability validation (Shift Room), allow stay extensions (+1 Day) or early departure, and maintain a running guest folio.',
    highlights: [
      'Displays current in-house guest details (#1001 Aarav Sharma Room 101 & #1002 Neha Verma Room 103)',
      'Posts Restaurant POS, Laundry & additional service charges + records mid-stay payments on the running folio',
      'Supports Room Changes with availability validation (Shift Room), Stay Extension (+1 Day) & Early Departure'
    ]
  },
  {
    id: 'step-5-checkout-preparation',
    stepNumber: '05',
    category: 'billing',
    categoryLabel: 'Checkout Preparation',
    title: 'Checkout Preparation — Room & Extra Charges, 5% GST, Advance Deduction & Invoice Preview',
    routeBadge: '/admin/check-out',
    imageUrl: '/gallery/step5-checkout-preparation.webp',
    description:
      'Prepare checkout for #1001 Aarav Sharma (Room 101 Deluxe, 3 Nights): calculates Room Charges (₹9,600.00), Extra Service Charges ([LAUNDRY] ₹350.00 + [ROOM SERVICE POS] ₹966.00 = ₹1,316.00), applies Discounts & 5% GST (₹545.80), shows Advance Payments (-₹4,000.00 without duplication), Total Amount Paid (₹4,000.00), Net Outstanding Balance (₹7,461.80), and opens Invoice Preview.',
    highlights: [
      'Calculates Room Charges (3 Nights = ₹9,600), Laundry (₹350), POS Food (₹966) & 5% GST (₹545.80)',
      'Shows Advance Payments (-₹4,000.00) & Total Amount Paid without ever duplicating advance receipts',
      'Displays exact Outstanding Balance (₹7,461.80) & 1-click Preview Final GST Invoice button'
    ]
  },
  {
    id: 'step-6-guest-checkout-invoice',
    stepNumber: '06',
    category: 'billing',
    categoryLabel: 'Guest Checkout & Invoice',
    title: 'Final Bill Review, Split Payments, Refunds, GST Invoice & Room Dirty Trigger',
    routeBadge: '/admin/invoice',
    imageUrl: '/gallery/step6-guest-checkout-invoice.webp',
    description:
      'Review final GST Tax Invoice (DSG-INV-BL-BK1001 for Aarav Sharma, Room 101), record Cash, UPI, Card, or Bank payments, support multi-mode Split Payments (₹4,000 UPI + ₹3,461.80 Card), record authorized refunds, and generate the final printable/PDF/WhatsApp invoice. Completing checkout updates booking status to Checked-out and changes room status to Dirty / Cleaning Required.',
    highlights: [
      'Reviews final bill (₹11,461.80 total) & records Cash, UPI, Card, Bank or multi-mode Split Payments',
      'Supports authorized refunds & generates final A4/Thermal GST Invoice (Print / PDF / WhatsApp)',
      'Completes checkout: marks booking Checked-Out & changes Room 101 status to Dirty / Cleaning Required'
    ]
  },
  {
    id: 'step-7-post-checkout-housekeeping',
    stepNumber: '07',
    category: 'checkin',
    categoryLabel: 'Post-Checkout Housekeeping',
    title: 'Auto Housekeeping Task, Cleaning Assignment, Room Inspection & Mark Available',
    routeBadge: '/admin/housekeeping',
    imageUrl: '/gallery/step7-post-checkout-housekeeping.webp',
    description:
      'Post-checkout automatically creates a Housekeeping task (Pending Tasks: 2 | Clean Rooms: 6/8) and prevents immediate room re-allocation while cleaning is pending. Assign staff (Sunita Devi — Room 202 Pending, Ramesh Kumar — Room 203 In Progress), perform supervisor room inspection, mark room Available / Clean after inspection (Room 102 Completed & Synced to Room Rack), and save guest history.',
    highlights: [
      'Auto-creates housekeeping task on checkout & blocks room availability until cleaning is completed',
      'Records staff cleaning assignment (Sunita Devi / Ramesh Kumar) & supervisor room inspection checklist',
      'Marks room Available / Clean after inspection (Synced to Room Rack) & archives guest stay history'
    ]
  },
  {
    id: 'step-8-lifecycle-reports',
    stepNumber: '08',
    category: 'finance',
    categoryLabel: 'Lifecycle Reports',
    title: 'Complete Booking-to-Checkout Operational & Financial Reports',
    routeBadge: '/admin/reports',
    imageUrl: '/gallery/step8-lifecycle-reports.webp',
    description:
      'Complete Lifecycle Reports suite with all 9 required registers: 1. Advance Reservations, 2. Arrivals and Departures, 3. In-House Guests, 4. No-Shows and Cancellations, 5. Advance Collections, 6. Outstanding Payments, 7. Daily Checkouts, 8. Guest Folios, and 9. Housekeeping Pending—populated with real booking data and 1-click CSV/PDF export.',
    highlights: [
      'Advance Reservations, Arrivals & Departures, In-House Guests, No-Shows & Cancellations',
      'Advance Collections, Outstanding Payments, Daily Checkouts, Guest Folios',
      'Housekeeping Pending queue report + Date-to-Date filter & CSV/Excel/PDF export'
    ]
  },
  {
    id: 'step-9-critical-system-rules',
    stepNumber: '09',
    category: 'frontdesk',
    categoryLabel: 'System Guardrails',
    title: 'System Guardrails — Anti-Overlap Guard, Separate Statuses & Audit Logs',
    routeBadge: '/admin/rooms',
    imageUrl: '/gallery/step9-room-availability-rules.webp',
    description:
      'Enforces all 9 Critical System Rules across UI and backend: Never allow overlapping reservations for the same room, Validate availability on backend, Maintain complete booking & payment history, Never duplicate advance payments during checkout, Calculate nights using hotel check-in/out rules, Do not mark room available immediately after checkout if cleaning is pending, Keep booking status and payment status separate, Maintain user activity logs, Enforce property-level access permissions.',
    highlights: [
      'Backend & UI anti-overlap guard: never allows overlapping reservations for the same room',
      'Keeps Booking Status & Payment Status separate + never duplicates advance payments at checkout',
      'Enforces hotel check-in/out night rules, post-checkout cleaning lock, RBAC & immutable activity logs'
    ]
  },
  {
    id: 'step-10-complete-lifecycle-overview',
    stepNumber: '10',
    category: 'finance',
    categoryLabel: 'Dashboard Overview',
    title: 'Complete Connected Flow — Advance Booking → Check-In → Checkout → Room Available',
    routeBadge: '/admin/dashboard',
    imageUrl: '/gallery/step10-complete-lifecycle-overview.webp',
    description:
      'Unified command dashboard proving the complete end-to-end tested workflow: Advance Booking → Confirmation → Arrival → Check-In → In-House Charges → Checkout Calculation → Payment → Final Invoice → Housekeeping → Room Available (8 Rooms: 2 Available, 2 Occupied, 2 Booked, 2 Dirty/Cleaning • Total Revenue ₹81,980 • Collected ₹51,825 • Pending Dues ₹31,037).',
    highlights: [
      'Verified flow: Advance Booking → Confirmation → Arrival → Check-In → In-House Charges',
      'Verified settlement: Checkout Calculation → Split Payment → Final Invoice → Housekeeping → Room Available',
      'Reuses existing database tables, APIs & workflows with zero duplicate booking or payment modules'
    ]
  }
];
