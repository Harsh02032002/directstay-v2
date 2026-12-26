import { CustomPage } from '@directstay/shared/types/pms';

export const HOTEL_PMS_FAQS = [
  {
    q: 'How does the 7-day free trial of DirectStay PMS work?',
    a: 'You get full access to DirectStay Hotel Management Software for 7 days at ₹0 with no credit card required and zero setup charges. You can configure your hotel rooms, record reservations, test check-ins, and generate GST invoices before choosing a paid subscription.'
  },
  {
    q: 'How long does it take to set up DirectStay PMS for my hotel?',
    a: 'Initial property onboarding takes less than 5 minutes. Simply enter your hotel name, GSTIN, contact details, and room tier in our self-service onboarding wizard. Once approved, you can add room categories, base/max occupancy rules, and staff logins immediately.'
  },
  {
    q: 'What features are included in DirectStay Hotel Management Software?',
    a: 'DirectStay includes Hotel Reservation Management, Walk-In & Express Check-In with digital ID/Aadhaar archival (GRC), Room Availability Calendar, Housekeeping & Laundry tracking, Restaurant POS Terminal, Inventory Management, GST Billing & Tax Invoicing, and Daily Financial Reports.'
  },
  {
    q: 'What are the subscription pricing plans after the 7-day free trial?',
    a: 'We offer three yearly plans, all + 18% GST and with zero per-booking commission: Standard Plan – PMS at ₹5,999 for the first year (regular ₹6,999, annual renewal ₹6,999); Professional Plan – PMS + Channel Manager at ₹13,999 for the first year (regular ₹17,999, annual renewal ₹17,999); and Advanced Plan – PMS + Channel Manager with direct booking engine and hotel website at ₹24,000/year (annual renewal ₹24,000).'
  },
  {
    q: 'Is my hotel and guest data secure and isolated?',
    a: 'Yes. DirectStay uses strict multi-tenant data isolation, SHA-256 encrypted credentials, role-based access control (Owner, Admin, Manager, Reception, Accounts, Housekeeping), and append-only audit logs so your property records remain private and tamper-evident.'
  },
  {
    q: 'Do you provide product demos, onboarding help, and customer support?',
    a: 'Yes! You can book a free live product demonstration or contact our hospitality support desk via phone, WhatsApp, or email for assisted setup, staff training, and technical support.'
  }
];
export interface AdminGallerySlide {
  id: string;
  stepNumber: string;
  category: 'frontdesk' | 'checkin' | 'billing' | 'finance';
  categoryLabel: string;
  title: string;
  routeBadge: string;
  imageUrl: string;
  description: string;
  highlights: string[];
}
export const ADMIN_GALLERY_SLIDES_COUNT = 12;
export interface LifecycleReportTabItem {
  id: string;
  number: string;
  title: string;
  badge: string;
  summary: string;
  columns: string[];
  rows: string[][];
}
export const LIFECYCLE_REPORTS_DATA: LifecycleReportTabItem[] = [
  {
    id: 'advance',
    number: '8.1',
    title: 'Advance Reservations',
    badge: '3 Active Bookings',
    summary: 'All future & today’s confirmed advance bookings with room allocation, source, tariff, 5% GST, and advance collected.',
    columns: ['Booking ID', 'Guest & Mobile', 'Room & Category', 'Check-In → Check-Out', 'Source', 'Total (5% GST)', 'Advance Paid', 'Status'],
    rows: [
      ['#1003', 'Vikramaditya Rao (+91 98112 23344)', 'Room 201 • Executive Suite', '03 Nov → 06 Nov (3N)', 'Direct / Website', '₹17,600', '₹5,000 (UPI)', 'Confirmed'],
      ['#1004', 'Priyanka Mehta (+91 98223 34455)', 'Room 104 • Deluxe Room', '03 Nov → 05 Nov (2N)', 'MakeMyTrip (OTA)', '₹6,300', '₹2,000 (Card)', 'Confirmed'],
      ['#1005', 'Rohit Singhania (+91 98334 45566)', 'Room 102 • Deluxe Room', '04 Nov → 07 Nov (3N)', 'Corporate Desk', '₹9,450', '₹3,000 (NEFT)', 'Confirmed']
    ]
  },
  {
    id: 'arrivals',
    number: '8.2',
    title: 'Arrivals & Departures',
    badge: '2 Arrivals • 1 Departure',
    summary: 'Today’s & tomorrow’s expected arrivals with ETA, room readiness status, and scheduled departures.',
    columns: ['Type', 'Booking ID', 'Guest Name', 'Room', 'ETA / ETD', 'Room Readiness', 'Balance Due', 'Action Status'],
    rows: [
      ['Today Arrival', '#1003', 'Vikramaditya Rao (+1 Co-Guest)', 'Room 201', 'ETA 12:30 PM', '✓ Clean & Inspected', '₹12,600', 'Ready for Check-In'],
      ['Today Arrival', '#1004', 'Priyanka Mehta', 'Room 104', 'ETA 02:00 PM', '✓ Clean & Inspected', '₹4,300', 'Pre-Arrival Verified'],
      ['Today Departure', '#1001', 'Aarav Sharma (+1 Co-Guest)', 'Room 101', 'ETD 11:00 AM', 'Occupied → Checkout', '₹7,461.80', 'Invoice Preview Ready']
    ]
  },
  {
    id: 'inhouse',
    number: '8.3',
    title: 'In-House Guests',
    badge: '2 Occupied Rooms',
    summary: 'Currently checked-in guests with GRC ID verification, companion count, running POS/Laundry folio, and stay continuation status.',
    columns: ['Booking / GRC', 'Guest & Aadhaar ID', 'Occupants', 'Room', 'Check-In → Check-Out', 'POS & Laundry', 'Running Folio', 'Room Status'],
    rows: [
      ['#1001 (GRC-101)', 'Aarav Sharma • Aadhaar 8421-5920-1143', '2 Adults (Priya Sharma)', 'Room 101 Deluxe', '31 Oct → 03 Nov (3N)', 'POS ₹966 + Laundry ₹350', '₹11,461.80', 'Occupied'],
      ['#1002 (GRC-103)', 'Neha Verma • Aadhaar 7319-4420-8812', '2 Adults', 'Room 103 Executive', '01 Nov → 04 Nov (3N)', 'POS ₹580 + Water ₹60', '₹18,740.00', 'Occupied (Continued 12 PM)']
    ]
  },
  {
    id: 'noshows',
    number: '8.4',
    title: 'No-Shows & Cancellations',
    badge: '2 Logged Records',
    summary: 'Audit register of cancelled reservations and flagged no-shows with advance refund/retention settlement details.',
    columns: ['Booking ID', 'Guest & Mobile', 'Room', 'Original Dates', 'Event Type', 'Advance Collected', 'Refund / Retention', 'Audit By'],
    rows: [
      ['#998', 'Karanbir Kapoor (+91 98700 11223)', 'Room 202 Suite', '01 Nov → 03 Nov', 'Cancelled (Guest Request)', '₹4,000 (UPI)', '₹3,500 Refunded • ₹500 Fee', 'admin (Reception)'],
      ['#999', 'Deepak Chawla (+91 98100 99887)', 'Room 102 Deluxe', '02 Nov → 03 Nov', 'Flagged No-Show (After 6 PM)', '₹1,500 (UPI)', '₹1,500 Retained per Policy', 'admin (Night Audit)']
    ]
  },
  {
    id: 'advances',
    number: '8.5',
    title: 'Advance Collections',
    badge: '₹19,000 Collected',
    summary: 'Itemized advance deposit receipts collected during Advance Reservation and Check-In (never duplicated at Checkout).',
    columns: ['Receipt Ref', 'Booking ID', 'Guest Name', 'Room', 'Collection Stage', 'Payment Mode', 'Amount Collected', 'Carry-Forward Status'],
    rows: [
      ['ADV-RCP-1001', '#1001', 'Aarav Sharma', 'Room 101', 'Advance Booking', 'UPI QR (HDFC)', '₹4,000.00', 'Deducted on Invoice #DSG-INV-BL-BK1001'],
      ['ADV-RCP-1002', '#1002', 'Neha Verma', 'Room 103', 'Check-In Desk', 'Credit Card', '₹5,000.00', 'Active on Running Folio #1002'],
      ['ADV-RCP-1003', '#1003', 'Vikramaditya Rao', 'Room 201', 'Advance Booking', 'UPI QR', '₹5,000.00', 'Carried to Pre-Arrival / Check-In'],
      ['ADV-RCP-1004', '#1004', 'Priyanka Mehta', 'Room 104', 'Advance Booking', 'Debit Card', '₹2,000.00', 'Carried to Pre-Arrival / Check-In'],
      ['ADV-RCP-1005', '#1005', 'Rohit Singhania', 'Room 102', 'Advance Booking', 'Bank NEFT', '₹3,000.00', 'Carried to Future Reservation']
    ]
  },
  {
    id: 'outstanding',
    number: '8.6',
    title: 'Outstanding Payments',
    badge: '₹31,037.80 Pending',
    summary: 'Real-time receivable balance across In-House folios and Pre-Arrival reservations.',
    columns: ['Booking ID', 'Guest Name & Mobile', 'Room', 'Total Bill (Incl. GST)', 'Total Paid So Far', 'Net Outstanding Due', 'Booking Status', 'Payment Status'],
    rows: [
      ['#1001', 'Aarav Sharma (+91 98765 43210)', 'Room 101 Deluxe', '₹11,461.80', '₹4,000.00', '₹7,461.80', 'Checked-In (Checkout Prep)', 'Partial / Due'],
      ['#1002', 'Neha Verma (+91 98123 45678)', 'Room 103 Executive', '₹18,740.00', '₹12,064.00', '₹6,676.00', 'Checked-In (In-House)', 'Partial / Due'],
      ['#1003', 'Vikramaditya Rao (+91 98112 23344)', 'Room 201 Suite', '₹17,600.00', '₹5,000.00', '₹12,600.00', 'Confirmed (Arriving Today)', 'Advance Paid'],
      ['#1004', 'Priyanka Mehta (+91 98223 34455)', 'Room 104 Deluxe', '₹6,300.00', '₹2,000.00', '₹4,300.00', 'Confirmed (Arriving Today)', 'Advance Paid']
    ]
  },
  {
    id: 'checkouts',
    number: '8.7',
    title: 'Daily Checkouts',
    badge: '2 Completed Today',
    summary: 'Register of completed guest checkouts with final GST invoice numbers, split payment modes, and post-checkout room status.',
    columns: ['Invoice No.', 'Booking ID', 'Guest Name', 'Room', 'Nights', 'Final Bill (5% GST)', 'Settlement Breakdown', 'Post-Checkout Room Status'],
    rows: [
      ['DSG-INV-BL-BK1001', '#1001', 'Aarav Sharma', 'Room 101', '3 Nights', '₹11,461.80', '₹4,000 Adv + ₹4,000 UPI + ₹3,461.80 Card', 'Dirty / Cleaning Required → HK Queue'],
      ['DSG-INV-BL-BK1000', '#1000', 'devendra Singhania', 'Room 102', '2 Nights', '₹6,720.00', '₹2,000 Adv + ₹4,720 Cash', 'Inspected → Available / Clean']
    ]
  },
  {
    id: 'folios',
    number: '8.8',
    title: 'Guest Folios',
    badge: 'Itemized Ledger',
    summary: 'Complete itemized Guest Folio showing Room Tariff, POS orders, Laundry, Discount, 2.5% CGST + 2.5% SGST, Advance Paid, and Final Settlement.',
    columns: ['Folio Line Item', 'Date & Time', 'Reference', 'Category', 'Base Amount', 'GST (5%)', 'Line Total', 'Settlement Status'],
    rows: [
      ['Room 101 Deluxe Tariff (3 Nights × ₹3,200)', '31 Oct – 03 Nov', 'BK-1001-RM', 'Room Rent', '₹9,600.00', '₹480.00 (2.5%+2.5%)', '₹10,080.00', 'Posted to Folio'],
      ['Restaurant POS Order #POS-401 (Paneer Tikka, Naan, Dal)', '01 Nov • 08:45 PM', 'KOT-401', 'POS Room Service', '₹920.00', '₹46.00 (5% Food GST)', '₹966.00', 'Synced to Room 101'],
      ['Express Guest Laundry (4 Garments Steam Press)', '02 Nov • 10:15 AM', 'LND-209', 'Laundry Service', '₹350.00', '₹19.80', '₹369.80', 'Synced to Room 101'],
      ['Less: Advance Deposit Collected at Booking', '30 Oct • 11:20 AM', 'ADV-RCP-1001', 'Advance Receipt', '-₹4,000.00', '—', '-₹4,000.00', 'Carried Forward (No Duplication)'],
      ['Final Checkout Split Settlement (UPI + Visa Card)', '03 Nov • 10:55 AM', 'DSG-INV-BL-BK1001', 'Final Settlement', '₹7,461.80', 'Incl.', '₹0.00 Balance Due', 'Settled & Checked-Out ✓']
    ]
  },
  {
    id: 'housekeeping',
    number: '8.9',
    title: 'Housekeeping Pending',
    badge: '2 Pending • 1 Completed',
    summary: 'Live Post-Checkout Housekeeping turnaround queue enforcing room inspection before marking any room Available / Clean.',
    columns: ['Task ID', 'Room & Category', 'Trigger Source', 'Assigned Staff', 'Cleaning Instructions', 'Cleaning Status', 'Supervisor Inspection', 'Front Desk Rack Status'],
    rows: [
      ['HK-TSK-301', 'Room 202 • Executive Suite', 'Post-Checkout Auto-Trigger', 'Sunita Devi', 'Full linen change, sanitize minibar & bath', 'Pending', 'Awaiting Inspection', 'Blocked (Dirty / Cleaning Required)'],
      ['HK-TSK-302', 'Room 203 • Presidential Suite', 'Post-Checkout Auto-Trigger', 'Ramesh Kumar', 'Deep vacuum, replenish welcome tray & towels', 'In Progress', 'Inspection In Progress', 'Blocked (Cleaning In Progress)'],
      ['HK-TSK-300', 'Room 102 • Deluxe Room', 'Post-Checkout (#1000)', 'Sunita Devi', 'Standard checkout turnaround & UV sanitize', 'Completed ✓', 'Verified by Supervisor ✓', 'Available / Clean (Synced to Rack)']
    ]
  }
];
export const CRITICAL_SYSTEM_RULES_DATA = [
  {
    num: 'Rule 01',
    title: 'Never Allow Overlapping Reservations',
    desc: 'Strict date-range conflict engine blocks double-booking the same room across Advance Reservations, Walk-In Check-Ins, Room Shifts, and Stay Extensions.'
  },
  {
    num: 'Rule 02',
    title: 'Backend Availability Validation',
    desc: 'Every room allocation and reservation write is validated on the backend API against active bookings, occupied check-ins, and uncleaned rooms.'
  },
  {
    num: 'Rule 03',
    title: 'Complete Booking & Payment History',
    desc: 'Maintains a unified chronological ledger from Advance Deposit → Mid-Stay Folio Receipt → Split Checkout Settlement → Refund Voucher.'
  },
  {
    num: 'Rule 04',
    title: 'Zero Advance Payment Duplication',
    desc: 'Advance deposits collected at reservation are tagged as carried-forward credits and automatically deducted once during Checkout Calculation.'
  },
  {
    num: 'Rule 05',
    title: 'Hotel Check-In / Check-Out Night Rules',
    desc: 'Calculates stay nights using the property’s configured 12:00 PM Check-In / 11:00 AM Check-Out schedule with automated 12:00 PM stay continuation prompts.'
  },
  {
    num: 'Rule 06',
    title: 'Mandatory Post-Checkout Cleaning Lock',
    desc: 'Checkout automatically switches the room to Dirty / Cleaning Required and blocks re-allocation until Housekeeping completes cleaning & inspection.'
  },
  {
    num: 'Rule 07',
    title: 'Separate Booking & Payment Statuses',
    desc: 'Tracks Booking Lifecycle Status (Confirmed / Checked-In / Checked-Out / Cancelled / No-Show) independently from Payment Status (Paid / Partial / Due / Refunded).'
  },
  {
    num: 'Rule 08',
    title: 'Immutable User Activity Audit Logs',
    desc: 'Every reservation, GRC upload, room shift, discount, invoice generation, and housekeeping sign-off is logged with staff username, role, and timestamp.'
  },
  {
    num: 'Rule 09',
    title: 'Property-Level Access Permissions (RBAC)',
    desc: 'Enforces strict multi-tenant hotelId isolation and granular role permissions across Owner, Admin, Manager, Receptionist, Accountant, and Housekeeping.'
  }
];
export const DEFAULT_LEGAL_PAGES: Record<string, CustomPage> = {
  privacy: {
    id: 'legal-privacy-policy',
    title: 'Privacy Policy & Guest Data Protection',
    slug: 'privacy-policy',
    published: true,
    createdAt: '',
    content: `DirectStay PMS (https://directstay.online)

1. Overview & Commitment to Hospitality Privacy
DirectStay PMS ("we", "our", or "us") provides cloud-based Hotel Property Management Software to independent hotels, resorts, and boutique properties. We are committed to protecting the privacy of hotel owners, staff members, and their guests in accordance with applicable Indian data protection laws (including the Digital Personal Data Protection Act and IT Act).

2. Information Collected by Hotel Tenants
When a hotel uses DirectStay PMS, the property collects and manages operational data including:
• Hotel Identity: Property name, address, GSTIN, owner/admin contact numbers, and email addresses.
• Guest Registration Records (GRC): Guest names, phone numbers, check-in/check-out dates, room allocations, and statutory Government ID proofs (Aadhaar, Passport, Voter ID, Driving License) required under local Police Sarai compliance regulations.
• Billing & Financial Ledgers: Room tariffs, POS food orders, GST tax invoices, and payment mode references (Cash, UPI, Card, Bank Transfer).

3. Strict Multi-Tenant Data Isolation
Every onboarded hotel operates within an isolated tenant workspace. Your guest registry, financial ledgers, room rates, and invoices are strictly private to your property and are never shared with, sold to, or accessible by other hotels or third-party marketers.

4. How We Use Information
We process platform data solely to:
• Deliver real-time front-desk, reservation, POS, housekeeping, and GST billing services.
• Generate guest invoices and allow hotel staff to share bills via WhatsApp or print.
• Provide onboarding assistance, technical support, and system security audit logs.

5. Data Security & Retention
All passwords are encrypted using SHA-256 cryptographic hashing, and API transmissions occur over HTTPS/TLS encryption. Hotel owners retain full ownership of their property data and may export their ledgers (CSV/PDF) or request account deletion at any time by contacting contact@directstay.online or +91 79785 63771.

6. DirectStay Mobile App (Android & iOS)
The DirectStay Admin app is used only by hotel owners and hotel staff who have a DirectStay login. It is not a consumer app and is not meant for children. The app uses:
• Login details: your username and a session token are stored securely on your phone so you stay signed in. They are removed when you sign out.
• Camera and photos: only when you choose to capture or upload a guest ID proof, hotel logo or document. Photos are sent to your hotel's DirectStay workspace and are not used for any other purpose.
• Push notifications: if you allow notifications, the app registers a device token with Google Firebase Cloud Messaging (FCM) so we can alert you about bookings, check-ins, check-outs, payments and support replies. The token is deleted when you sign out. You can turn notifications off at any time in your phone settings.
• Files you share: invoices and GRC PDFs are created on your phone and shared only through the app you choose (WhatsApp, e-mail, print).
The app does not show advertisements, does not track you across other apps or websites, and does not sell any data.

7. Service Providers We Use
We share data only with providers needed to run the service, under confidentiality obligations:
• Cloud hosting and database (servers located in India or with equivalent safeguards).
• Google Firebase Cloud Messaging, only for delivering push notifications (device token and notification text).
• E-mail delivery (SMTP) for invoices, reports and account e-mails.
• WhatsApp and payment apps, only when a user chooses to share a bill or pay through them.
• Channel managers / OTAs (for example Aiosell), only for hotels that connect them, to sync rooms, rates and bookings.

8. Account & Data Deletion
A hotel owner or admin can ask for the hotel account and its data to be deleted:
• In the app: More → Profile → Delete account.
• On the web: https://directstay.online/delete-account/
• By e-mail: contact@directstay.online
We confirm the request with the registered phone or e-mail and complete deletion within 30 days. Login access, staff accounts, guest profiles, ID photos, rooms, rates and device tokens are deleted. GST tax invoices and payment records are kept for the period required by Indian tax law (up to 8 years) and are then deleted. A hotel staff member who only wants their own login removed can ask the hotel admin, who can delete the staff login from HRM → Staff.

9. Data Retention
Data is kept while the hotel account is active. After an account is closed or deleted, operational data is removed within 30 days and backups roll off within 90 days, except records we must keep by law.

10. Your Rights & Contact
You may ask to access, correct or delete your personal data, or withdraw consent for notifications, by writing to contact@directstay.online or calling +91 79785 63771. Guests of a hotel should first contact that hotel, which controls its guest records; we will assist the hotel in responding.

Last updated: 12 December 2026`
  },
  terms: {
    id: 'legal-terms-of-service',
    title: 'Terms & Conditions of SaaS Service',
    slug: 'terms-of-service',
    published: true,
    createdAt: '',
    content: `DirectStay PMS (https://directstay.online)

1. Acceptance of Terms
By registering for a 7-Day Free Trial or subscribing to a paid plan on DirectStay PMS, the hotel property ("Tenant", "You") agrees to abide by these Terms & Conditions.

2. 7-Day Free Trial & SaaS Subscriptions
• 7-Day Free Trial: New properties receive 7 days of full-feature access at ₹0 with no credit card required.
• Paid Subscription Plans: After or during the trial, properties may select the Standard Plan – PMS (₹5,999 for the first year, annual renewal ₹6,999), the Professional Plan – PMS + Channel Manager (₹13,999 for the first year, annual renewal ₹17,999) or the Advanced Plan – PMS + Channel Manager (₹24,000/year, annual renewal ₹24,000). 18% GST is added to all plan prices.
• Zero Commission Policy: DirectStay charges a flat SaaS subscription fee and takes 0% commission on your hotel room bookings or POS sales.

3. Account Approval & Authorized Use
• Newly registered tenant accounts undergo a standard Super Admin verification check to ensure authentic hotel onboarding.
• You are responsible for maintaining the confidentiality of your Admin, Hotel Owner, Receptionist, Accountant, and Housekeeping login credentials.

4. GST Invoicing & Statutory Compliance
DirectStay PMS provides configurable GST billing tools (including 2.5% CGST + 2.5% SGST = 5% GST slabs and B2B GSTIN fields) and digital Guest Registration Cards (GRC). The hotel management remains responsible for verifying guest ID documents and filing statutory tax returns according to local regulations.

5. Platform Availability & Support
We strive to maintain 99.9% cloud uptime along with dedicated WhatsApp, phone (+91 79785 63771), and email onboarding support.`
  },
  refund: {
    id: 'legal-refund-policy',
    title: 'Refund & Cancellation Policy',
    slug: 'refund-policy',
    published: true,
    createdAt: '',
    content: `DirectStay PMS (https://directstay.online)

1. Risk-Free 7-Day Free Trial First
We strongly encourage every hotel owner and manager to start with our 7-Day Free Trial (₹0, no credit card required). This allows your reception and accounting teams to thoroughly test Room Management, Walk-In Check-Ins, GST Invoicing, POS, and Reports before making any subscription payment.

2. Subscription Cancellation
• You may cancel your Monthly or Annual DirectStay PMS subscription at any time from your Hotel Owner Console or by contacting our support desk.
• Upon cancellation, your property workspace will remain active until the end of the current paid billing cycle, and no automatic recurring charges will be made.
• Before your subscription expires, you can export all your guest records, GST invoices, and financial ledgers in CSV/PDF format.

3. Refund Eligibility
• Duplicate or Accidental Charges: If a hotel is accidentally charged twice for the same subscription invoice via UPI/Card/NetBanking, 100% of the duplicate payment will be refunded within 5–7 business days.
• Initial 7-Day Satisfaction Window on Annual Plans: If you purchase an Annual plan directly and experience a critical technical issue that our engineering support team is unable to resolve within 7 days of activation, you may request a pro-rata refund.

4. How to Request Billing Support
For any subscription invoice, plan upgrade, or refund query, contact our Direct Desk at contact@directstay.online or call/WhatsApp +91 79785 63771 with your Hotel Name and Invoice Reference.`
  },
  security: {
    id: 'legal-data-security',
    title: 'Data Security, Multi-Tenant Isolation & RBAC',
    slug: 'security',
    published: true,
    createdAt: '',
    content: `DirectStay Cloud Security Architecture

1. Multi-Tenant Database Isolation
Every hotel property onboarded onto DirectStay PMS is assigned a unique cryptographic Hotel ID. All database queries, room inventories, guest folios, and financial vouchers are strictly scoped and validated against your active session token and tenant ID.

2. Role-Based Access Control (RBAC)
DirectStay separates operational duties from financial ownership:
• Hotel Owner Portal (/hotelowner): Full read visibility into daily revenue, occupancy, staff performance, subscription status, and tamper-evident audit logs.
• Hotel Admin & Reception (/admin): Day-to-day Front Desk check-ins, room rack, POS billing, housekeeping, and voucher entry.
• Granular Staff Permissions: Restrict unauthorized bill deletions, retrospective tariff edits, or unapproved expense payouts.

3. Immutable Security Audit Logs
Every login attempt, room status change, invoice generation, payment entry, and expense approval is recorded with a timestamp and user identity in the Audit Trail.`
  }
};
