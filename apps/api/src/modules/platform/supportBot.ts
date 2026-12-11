// Rule-based help bot for hotel staff. It knows every /admin module and sub-module and answers
// "how do I" / "where is" questions in English or Hinglish. No external AI service is used, so
// answers are fixed and safe. When it cannot help it offers a live agent.

export interface BotReply {
  answer: string;
  matched: boolean;
  suggestions: string[];
}

interface KbEntry {
  /** Short question; shown as a suggestion chip and matched exactly when the chip is tapped. */
  q: string;
  /** Words or phrases (English / Hinglish / Hindi) that point to this entry. */
  k: string[];
  a: string;
}

// Paths use the /admin sidebar labels exactly as they appear on screen.
const KB: KbEntry[] = [
  // ---------------- Front desk: bookings and stays ----------------
  {
    q: 'How to check in a walk-in guest?',
    k: ['check in', 'walk in', 'walkin guest', 'new guest', 'guest aaya', 'room dena', 'room allot', 'चेक इन'],
    a: 'Walk-in check-in: Front Office → New Reservation. Choose "Check-in now", fill guest name, mobile and ID, pick room type and room, set the rate and nights, take the advance (Cash / UPI / Card, split allowed) and press Save & Check-in. The GRC is created automatically and the room turns Occupied.',
  },
  {
    q: 'How to make an advance reservation?',
    k: ['advance booking', 'advance reservation', 'reservation', 'future booking', 'booking kaise', 'new reservation', 'book room', 'pehle se booking', 'आरक्षण', 'बुकिंग'],
    a: 'Advance reservation: Front Office → New Reservation (or the + New Reservation button on the Dashboard). Choose "Advance / Reservation", enter guest details, check-in and check-out dates, room type (room can be assigned later), rate, booking source and any advance paid, then Save. It appears in Reservation List and on Stay Overview.',
  },
  {
    q: 'How to check in a reserved guest on arrival?',
    k: ['reservation check in', 'arrival', 'guest arrived', 'reserved guest', 'booking se check in', 'arrival report'],
    a: 'Reserved guest arriving: Front Office → Reservation List (or Availability → Arrival Report), open the booking and press Check-in. Assign the room if not done, add ID details and any extra guests, take the advance and save.',
  },
  {
    q: 'How to edit or cancel a reservation?',
    k: ['edit reservation', 'edit booking', 'cancel booking', 'cancel reservation', 'booking change', 'booking cancel', 'modify booking', 'date change', 'cancel', 'cancellation', 'cancel karna', 'reservation cancel', 'booking cancel karni'],
    a: 'Edit / cancel: Front Office → Reservation List, find the booking (search by name, phone or booking no.) and use Edit to change dates, room, rate or guest details, or the cancel / no-show action. Cancelled and no-show bookings show in Availability → No Show Report.',
  },
  {
    q: 'Where is the Reservation List?',
    k: ['reservation list', 'all bookings', 'booking list', 'sari booking', 'bookings dekhna'],
    a: 'Front Office → Reservation List shows every booking with List / Table / Grid views, filters (date, status, type, source), search, Excel export and Print. Group and Event bookings have their own tabs too.',
  },
  {
    q: 'How to make a group booking?',
    k: ['group booking', 'group', 'multiple rooms', 'many rooms', 'kai room', 'bulk booking'],
    a: 'Group booking: Front Office → Group Bookings → New Group Booking. Add the group / leader name, dates and several rooms in one booking, then save. Group rooms can be checked in together or one by one and billed on one folio.',
  },
  {
    q: 'How to make an event / banquet booking?',
    k: ['event booking', 'banquet', 'party', 'wedding', 'function', 'hall booking', 'shaadi'],
    a: 'Events: Front Office → Event Bookings → New Event Booking. Enter event name, date, hall / rooms, guests, packages and advance. Event bookings appear in Reservation List with the Event tag.',
  },
  {
    q: 'How to see guests currently in the hotel?',
    k: ['in house', 'inhouse', 'current guests', 'staying guests', 'kaun ruka hai', 'occupied rooms list'],
    a: 'In-house guests: Front Office → Guest Status → In House Guest. Each row has +1 Day (extend), Shift Rm (change room), + POS (food charge), Settle Now (take payment) and Check-Out.',
  },
  {
    q: 'How to extend a guest stay?',
    k: ['extend', 'extension', 'one more day', 'stay badhana', 'ek din aur', '+1 day', 'extend stay'],
    a: 'Extend stay: Front Office → Guest Status → In House Guest → +1 Day on the guest row (or edit the check-out date). The room charge for the extra night is added to the bill.',
  },
  {
    q: 'How to shift a guest to another room?',
    k: ['shift room', 'room change', 'change room', 'room shift', 'transfer room', 'room badalna'],
    a: 'Room shift: Front Office → Guest Status → In House Guest → Shift Rm. Pick the new vacant room and the reason; the old room goes to Dirty and the bill continues on the new room.',
  },
  {
    q: 'How to check out a guest?',
    k: ['checkout', 'check out', 'guest leaving', 'guest ja raha', 'room khali', 'departure', 'चेक आउट'],
    a: 'Checkout: Front Office → Guest Status → In House Guest (or Checkout Pending / Due Out Today) → Check-Out. Review the final bill (room, food, extras, GST, discount), take the balance (Cash / UPI / Card, split allowed) and press Complete Check-out. The invoice is generated and the room goes to Dirty.',
  },
  {
    q: 'How to edit a checkout or bill after checkout?',
    k: ['edit checkout', 'edit check out', 'bill change after checkout', 'checkout galat', 'revise bill', 'checkout edit', 'galat', 'mistake', 'sudhar'],
    a: 'Edit after checkout: Front Office → Guest Status → Checked Out Rooms → Edit Check-Out. Change charges, discount or payment split and save; the old invoice is marked Superseded and a new invoice number is issued. Reports update automatically.',
  },
  {
    q: 'How to undo a checkout?',
    k: ['undo checkout', 'undo', 'checkout wapas', 'reverse checkout', 'galti se checkout'],
    a: 'Undo checkout: Front Office → Guest Status → Checked Out Rooms → Undo on that guest. The guest goes back to In House and the room to Occupied (only if the room is still free).',
  },
  {
    q: 'How to take a payment / Settle Now?',
    k: ['settle', 'settle now', 'payment', 'take payment', 'collect', 'balance', 'due', 'paisa lena', 'payment lena', 'advance lena', 'भुगतान'],
    a: 'Take a payment: Front Office → Guest Status → In House Guest → Settle Now (or Settlement Pending, or the Dashboard). Enter amount and mode (Cash / UPI / Card / Bank), reference if any, and save. "Settle Full Due" fills the whole balance. It shows in the Collection Report straight away.',
  },
  {
    q: 'How to split a payment between Cash and UPI?',
    k: ['split payment', 'split', 'cash and upi', 'half cash', 'do mode', 'partial payment'],
    a: 'Split payment: on Check-in, Check-out or Settle Now, add a second payment line and choose another mode (e.g. Cash ₹2,000 + UPI ₹2,592). Each line is recorded separately in the Collection Report.',
  },
  {
    q: 'Which guests still have to pay?',
    k: ['settlement pending', 'pending payment', 'outstanding', 'unpaid', 'baki', 'bakaya', 'udhaar', 'dues'],
    a: 'Unpaid balances: Front Office → Guest Status → Settlement Pending lists every stay with money due; Opened Folio shows folios still open. Settle from there. Reports & Graphs → Outstanding Payments gives the full report.',
  },
  {
    q: 'How to add food or extra charges to a room bill?',
    k: ['add charge', 'extra charge', 'room service charge', 'food in bill', 'pos charge', 'laundry charge', 'add to bill', 'bill mein jodna'],
    a: 'Extra charges: In House Guest → + POS adds a food / POS charge to the room. Other extras (laundry, damage, early check-in, etc.) are added on the checkout bill or via Guest Services. POS room-service orders post to the guest bill automatically.',
  },
  {
    q: 'How to print the GRC (guest registration card)?',
    k: ['grc', 'registration card', 'guest card', 'c form print', 'police form'],
    a: 'GRC: it is created at check-in. Open the guest from In House Guest or Reservation List and use Print GRC. Police / C-Form data is in Reports & Graphs → Police Sarai / C-Form.',
  },
  {
    q: 'How to add extra guests or ID proof?',
    k: ['id proof', 'aadhar', 'aadhaar', 'passport', 'id upload', 'additional guest', 'extra guest', 'visa', 'document'],
    a: 'IDs: during check-in fill ID Type and number and upload the photo; add more guests with "Additional guests". Foreign guests also need passport and visa details. Later, edit from Guest Profiles. ID Type, Visa Type and Booking Source accept "Custom…" values.',
  },
  {
    q: 'Where are guest profiles and history?',
    k: ['guest profile', 'guest history', 'guest list', 'old guests', 'repeat guest', 'customer list', 'edit guest', 'guest details', 'guest detail'],
    a: 'Front Office → Guest Profiles lists every guest with contact, IDs, stays, spend and status. Search by name or mobile; open a guest to edit details or see past stays.',
  },
  {
    q: 'What is Guest Self Service / online check-in?',
    k: ['self service', 'self check in', 'online check in', 'pre arrival', 'prearrival', 'web check in', 'qr check in'],
    a: 'Front Office → Guest Self Service sends guests a pre-arrival / online check-in link (WhatsApp or e-mail). Guests fill their details and IDs before arrival; you review and approve them there, which speeds up check-in.',
  },
  {
    q: 'How to add services, water bottles or room requests?',
    k: ['guest services', 'service', 'water bottle', 'water', 'amenity request', 'room request', 'pani'],
    a: 'Front Office → Guest Services: add a service to an occupied room (charged or complimentary) and track the Water Bottle & Amenity log. Service types and prices are set in Property Setup → Services.',
  },
  {
    q: 'How to record lost and found items?',
    k: ['lost', 'found', 'lost and found', 'kho gaya', 'item mila', 'left behind'],
    a: 'Front Office → Lost & Found (also in Housekeeping): Register Lost Item or Register Found Item with room, category, description and photo. Mark Claimed / Returned when the guest takes it.',
  },
  {
    q: 'How to see availability and room status?',
    k: ['availability', 'vacant rooms', 'free room', 'khali room', 'room status', 'room board', 'which room free'],
    a: 'Availability → Room Status shows every room (Vacant, Occupied, Dirty, Clean, Out of Order, Inspected). Stay Overview shows the date-wise calendar. The Dashboard has a Room Status summary too.',
  },
  {
    q: 'How to block a room / out of order?',
    k: ['block room', 'blocked rooms', 'out of order', 'maintenance room', 'room band', 'ooo'],
    a: 'Availability → Blocked Rooms: block a room for dates with a reason (maintenance, owner use). Blocked / Out-of-Order rooms are not sold and are left out of RevPAR.',
  },
  {
    q: 'Where is the occupancy forecast?',
    k: ['forecast', 'occupancy forecast', 'future occupancy', 'aage ki occupancy'],
    a: 'Availability → Occupancy Forecast shows expected occupancy and revenue for coming dates based on reservations.',
  },
  {
    q: 'Where are arrivals, departures and no-shows today?',
    k: ['arrival report', 'due out', 'due out today', 'departures today', 'no show', 'noshow'],
    a: "Availability → Arrival Report (today's arrivals), Due Out Today (departures) and No Show Report. Guest Status → Checkout Pending lists stays past their check-out time.",
  },
  {
    q: 'How to do Night Audit / close the day?',
    k: ['night audit', 'close day', 'day close', 'din band', 'end of day', 'audit'],
    a: "Availability → Night Audit Process: review pending check-outs, unpaid folios and the day totals, then press Close Day. It posts room charges for the night and locks the day's figures.",
  },
  {
    q: 'What does the Stay Overview calendar show?',
    k: ['stay overview', 'calendar', 'timeline', 'tape chart', 'booking calendar'],
    a: 'Stay Overview is the booking calendar: rooms down the side, dates across. Switch Monthly / Daily / Seasonal view, see unallocated and no-show bookings, and click an empty cell to create a reservation.',
  },

  // ---------------- Invoices ----------------
  {
    q: 'How to print or send an invoice?',
    k: ['invoice', 'bill', 'print bill', 'pdf', 'send bill', 'whatsapp bill', 'email bill', 'tax invoice', 'बिल', 'invoice bhej', 'bill bhej', 'invoice share', 'bill share', 'bhejna', 'bhejo'],
    a: 'Front Office → Invoices & Billing lists every bill (All / Unpaid / GST). Open one to Print, download PDF, or send it by WhatsApp or e-mail. Hotel name, address and phone on the bill come from Administration → Profile Setup; the GST No. from Configuration → Tax Setup.',
  },
  {
    q: 'Why is the GST number not on the bill?',
    k: ['gst not showing', 'gst number bill', 'bill of supply', 'gstin missing', 'gst nahi aa raha'],
    a: 'The GST No. prints only on a Tax Invoice. Add it in Configuration → Tax Setup → Hotel GSTIN and Save. A "Bill of Supply" (no GST charged) does not show it.',
  },
  {
    q: 'How to make a B2B GST invoice for a company?',
    k: ['b2b', 'company invoice', 'company gst', 'corporate invoice', 'gst bill company'],
    a: 'B2B invoice: in Invoices & Billing open the bill and add the company name and its GSTIN (or link a Corporate Client set up in Property Setup → Corporate Client). The invoice then shows buyer GST details.',
  },
  {
    q: 'How to change hotel name, address or phone on the bill?',
    k: ['hotel name', 'address', 'phone on bill', 'bill header', 'profile setup', 'hotel details', 'logo'],
    a: 'Administration → Profile Setup (also Configuration → Master Setup): edit Hotel Name, Primary Contact Phone, Address and logo, then Save. Every bill uses these details.',
  },

  // ---------------- Housekeeping ----------------
  {
    q: 'How does housekeeping work?',
    k: ['housekeeping', 'cleaning', 'dirty room', 'clean room', 'safai', 'room ready', 'inspection'],
    a: "Housekeeping: Housekeeping Board shows each room's status; mark Dirty → Cleaning → Clean → Inspected. Assign Staff gives rooms to housekeepers; Task Queue tracks jobs. Rooms turn Dirty automatically on checkout (Auto-Dirty).",
  },
  {
    q: 'Where is laundry and linen stock?',
    k: ['laundry', 'linen', 'bedsheet', 'towel', 'dhulai'],
    a: 'Housekeeping → Laundry & Linen Stock: track linen sent to and received from laundry and current stock. Guest laundry charges go on the guest bill.',
  },

  // ---------------- Reports ----------------
  {
    q: 'Where are the reports?',
    k: ['report', 'reports', 'graph', 'mis', 'analysis', 'रिपोर्ट'],
    a: 'Reports & Graphs has every report, grouped: Front Office (Arrivals & Departures, Reservations, No-Shows, Checkouts), Occupancy, Room Operations (Room Status, Blocked, Housekeeping Pending, Water Bottle), Guest, Revenue, Tax (GSTR-1), Cashier (Daily Cash Book, Collection), Night Audit and Financial. Search at the top; star favourites. Each report has a date filter and Excel / Print.',
  },
  {
    q: "How to see today's collection?",
    k: ['collection', 'collection report', 'aaj ka paisa', 'cash received', 'kitna paisa aaya', 'today collection'],
    a: 'Front Office → Guest Status → Collection Report (or Reports & Graphs → Collection) shows every payment received for the date, split by Cash / UPI / Card / Bank. The mobile app home shows the same number.',
  },
  {
    q: 'Where is the daily sales / cash book report?',
    k: ['daily sales', 'sales report', 'cash book', 'daily report', 'sales'],
    a: 'Reports & Graphs → Daily Sales (GST & Payments) and Daily Cash Book. Choose the date; export to Excel or print.',
  },
  {
    q: 'How to get the daily sales report by e-mail?',
    k: ['sales email', 'report email', 'daily email', 'mail report', 'automatic report', 'email report', 'sales report email', 'email', 'mail', 'report bhej'],
    a: 'Configuration → Master Setup → Daily Automated Sales Report Email: tick Enable, choose the time (IST) and the e-mail addresses (comma separated), then Save Schedule. "Send Report Now" sends one immediately.',
  },
  {
    q: 'What are Revenue, ADR and RevPAR on the dashboard?',
    k: ['adr', 'revpar', 'revenue', 'dashboard numbers', 'kpi', 'today revenue'],
    a: "Dashboard: Today's Revenue = tonight's room share + food / services earned today (not cash received). ADR = room revenue ÷ occupied rooms (average rate sold). RevPAR = room revenue ÷ sellable rooms (blocked rooms excluded). Cash received is in the Collection Report.",
  },
  {
    q: 'Where is the GST / GSTR-1 report?',
    k: ['gstr', 'gstr1', 'gst report', 'tax report', 'gst return'],
    a: 'Reports & Graphs → GSTR-1 Tax report, and Financial Hub → P&L & 5% GST Summary for GST collected vs input credit.',
  },
  {
    q: 'Where is the police / C-Form report?',
    k: ['police', 'c form', 'cform', 'sarai', 'foreigner report'],
    a: 'Reports & Graphs → Police Sarai / C-Form report lists guest and ID details for the chosen dates, ready to print.',
  },

  // ---------------- Finance ----------------
  {
    q: 'What is in the Financial Hub?',
    k: ['finance', 'financial hub', 'accounts', 'accounting', 'hisaab', 'khata'],
    a: 'Financial Hub: Finance Overview (totals and day book), Income Ledger, Expense Register, Petty Cash Drawer, Cash & Bank A/c, Vouchers (Payment / Receipt), Vendor Payments, Owner/Director Payments, Staff Reimbursements, Daily Shift Closing and P&L & 5% GST Summary. Every page has a date filter.',
  },
  {
    q: 'How to add an expense?',
    k: ['expense', 'kharcha', 'add expense', 'spend', 'purchase', 'खर्च'],
    a: 'Financial Hub → Expense Register: choose category, department, vendor, amount, GST, payment status and source (Cash / Bank / Petty Cash), then save. Categories accept "Custom…".',
  },
  {
    q: 'How to add other income?',
    k: ['income', 'misc income', 'other income', 'aamdani'],
    a: 'Financial Hub → Income Ledger (or + Misc Income on the Finance page): category, amount, GST, mode and remarks. Room and POS income are added automatically.',
  },
  {
    q: 'How does petty cash work?',
    k: ['petty cash', 'cash drawer', 'float', 'chhota cash'],
    a: 'Financial Hub → Petty Cash Drawer: add a float first (Float Replenishment), then record small spends. Expenses paid "from Petty Cash" reduce the drawer; keep a float so it does not go negative.',
  },
  {
    q: 'How to add a bank account or move money?',
    k: ['bank', 'bank account', 'transfer', 'cash and bank', 'deposit'],
    a: 'Financial Hub → Cash & Bank A/c: + Register Account to add bank / cash accounts with opening balance; Transfer Funds to move money between them.',
  },
  {
    q: 'How to make a payment or receipt voucher?',
    k: ['voucher', 'payment voucher', 'receipt voucher', 'parchi'],
    a: 'Financial Hub → Vouchers → Payment Voucher (money paid out) or Receipt Voucher (money received). Fill party, amount, mode and narration; print the voucher.',
  },
  {
    q: 'How to pay a vendor?',
    k: ['vendor', 'supplier', 'vendor bill', 'vendor payment', 'payable'],
    a: 'Financial Hub → Vendor Payments: record the vendor bill (amount, GST, due date) and payments against it; the payable balance updates.',
  },
  {
    q: 'How to record owner drawings or capital?',
    k: ['owner', 'director', 'drawing', 'capital', 'malik'],
    a: 'Financial Hub → Owner/Director Payments: record owner withdrawals (drawings) or capital put in, with mode and reference.',
  },
  {
    q: 'How do staff reimbursements work?',
    k: ['reimbursement', 'staff claim', 'expense claim'],
    a: 'Financial Hub → Staff Reimbursements: submit a claim (staff, department, description, amount), then approve and pay it.',
  },
  {
    q: 'How to close a cashier shift?',
    k: ['shift closing', 'cash count', 'handover', 'drawer close', 'shift band'],
    a: 'Financial Hub → Daily Shift Closing: enter opening cash and the counted cash by denomination; the system shows expected cash and the difference, then save the handover.',
  },
  {
    q: 'Where is profit and loss?',
    k: ['profit', 'loss', 'p&l', 'pnl', 'munafa'],
    a: 'Financial Hub → P&L & 5% GST Summary shows revenue, expenses and net profit for the chosen dates, plus GST output vs input credit and GST payable.',
  },

  // ---------------- HRM ----------------
  {
    q: 'How to add a staff member and login?',
    k: ['add staff', 'new staff', 'staff login', 'employee', 'karmchari', 'onboarding', 'staff add'],
    a: 'HRM Module → Staff Directory & Onboarding → Register New Staff: name, mobile, department, role, salary and login ID / password. "Role Default" applies the modules that role has in Staff Roles & RBAC.',
  },
  {
    q: 'How to control what each staff role can see?',
    k: ['role', 'permission', 'rbac', 'access', 'module access', 'sub module', 'staff ko kya dikhe', 'restrict', 'dikhe', 'dikhna', 'sirf', 'hide module', 'chhupana', 'module band'],
    a: 'HRM Module → Staff Roles & RBAC: pick a role, tick / untick modules and their sub-modules (View, Create, Edit, Delete, Approve), then press Save Changes (Discard cancels). Staff still on the role default get the new access; hand-changed staff keep theirs.',
  },
  {
    q: 'How to reset a staff password?',
    k: ['password', 'reset password', 'forgot password', 'login problem', 'password bhool'],
    a: 'Staff password: HRM Module → Staff Directory → Edit the staff → set a new password and save. Admin password lost? Use "Forgot Password?" on the login page, or talk to a live agent and we will help.',
  },
  {
    q: 'How to mark attendance?',
    k: ['attendance', 'haziri', 'present', 'absent', 'punch'],
    a: "HRM Module → Staff Attendance & Daily Logs: Quick Punch to mark In / Out for a staff member and date, or view the day's attendance and status.",
  },
  {
    q: 'How to run payroll / pay salaries?',
    k: ['payroll', 'salary', 'tankhwah', 'vetan', 'pay staff'],
    a: 'HRM Module → Monthly Payroll & Salaries: choose the month, check each salary, then Mark Salary Paid. Totals show paid vs pending.',
  },
  {
    q: 'How to set the staff shift roster?',
    k: ['roster', 'shift roster', 'duty', 'schedule', 'shift timing'],
    a: 'HRM Module → Shift Roster & Timings: assign Morning / Evening / Night shifts per staff per day, then Publish Roster. Shift times are set in Configuration → Shift Setup.',
  },
  {
    q: 'How to approve leave?',
    k: ['leave', 'chutti', 'holiday request', 'leave request'],
    a: 'HRM Module → Leave Management: Apply Staff Leave, and Approve / Reject pending requests.',
  },

  // ---------------- POS ----------------
  {
    q: 'How to take a food order (POS)?',
    k: ['pos', 'food order', 'restaurant', 'kot', 'order', 'dine in', 'takeaway', 'room service', 'khana', 'menu order'],
    a: "Point of Sale opens the POS in a new tab. POS Billing Terminal → choose Dine-in, Takeaway or Room Service (room picks the in-house guest), add items, then send KOT / bill. Room-service orders post to the guest's room bill.",
  },
  {
    q: 'How to add menu items or categories?',
    k: ['menu', 'add item', 'menu item', 'category', 'dish', 'price change food'],
    a: 'POS → Menu & Categories: + Cat / Sub to add categories, + Menu to add an item with price, veg / non-veg, meal time and GST. Digital Menu QR gives guests a QR menu.',
  },
  {
    q: 'Where are kitchen orders (KOT)?',
    k: ['kitchen', 'kds', 'kot display', 'current orders', 'order history', 'kitchen display'],
    a: 'POS → Kitchen Display (KDS / KOT) for the kitchen, Current Orders for running orders, Order History for past orders, Restaurant Tables to manage tables, and F&B Sales Summary for food sales.',
  },
  {
    q: 'How to take an advance food booking?',
    k: ['advance food', 'food booking', 'party order', 'catering'],
    a: 'POS → Advance Food Booking: date, time, guest, items and advance; it appears in POS Reservations on that day.',
  },

  // ---------------- Inventory ----------------
  {
    q: 'How does inventory / stock work?',
    k: ['inventory', 'stock', 'store', 'stock in', 'stock out', 'item stock', 'saman'],
    a: 'Front Office → Inventory Management: add items (unit, reorder level, department), record Stock IN (purchases) and Stock OUT (issue / consumption) with reasons, raise Purchase Orders, and see low-stock alerts and valuation.',
  },

  // ---------------- Property setup ----------------
  {
    q: 'How to add rooms or room categories?',
    k: ['add room', 'room category', 'room type', 'new room', 'rooms', 'bed type', 'room add'],
    a: 'Property Setup → Rooms & Category: + Add Room (number, floor, category, bed type — "Custom…" allowed) or Bulk Add Rooms; Room Categories / Types to add categories with base rate, occupancy and extra-person fee.',
  },
  {
    q: 'How to change room rates / tariff?',
    k: ['rate', 'tariff', 'rate plan', 'price', 'room price', 'kiraya', 'season rate', 'weekend rate'],
    a: 'Property Setup → Room Rate Plan: set the rate per category (base, extra adult / child) and seasonal or weekend plans. Rates can still be changed per booking at check-in.',
  },
  {
    q: 'How to set amenities, packages and services?',
    k: ['amenities', 'amenity', 'package', 'packages', 'meal plan', 'services setup', 'early check in', 'late check out', 'check in time', 'check out time', 'early checkin charge'],
    a: 'Property Setup → Amenities (room features), Packages (meal plans / room packages, check-in & check-out times, early check-in rules) and Services (chargeable services and prices used in Guest Services).',
  },
  {
    q: 'How to add a corporate client?',
    k: ['corporate', 'company', 'corporate client', 'company rate'],
    a: 'Property Setup → Corporate Client: company name, GSTIN, contact and special rate. Pick it on a booking for company billing.',
  },
  {
    q: 'How to add a travel agent and commission?',
    k: ['travel agent', 'agent', 'commission', 'agency'],
    a: 'Property Setup → Travel Agent → Add Travel Agent with default commission. Choose the agent on a booking; commission earned and payouts are tracked there.',
  },
  {
    q: 'What is Business Source?',
    k: ['business source', 'booking source', 'source', 'ota source'],
    a: 'Property Setup → Business Source: the list of booking sources (Walk-in, Phone, OTA, Agent, etc.) used on reservations and in reports. "Custom…" is allowed on the booking form.',
  },
  {
    q: 'How to set buildings and floors?',
    k: ['building', 'floor', 'wing', 'tower'],
    a: 'Administration → Building & Floor: add buildings / wings and floors, or use Bulk Floor Room Generator; rooms are then grouped by floor on the boards.',
  },

  // ---------------- Configuration ----------------
  {
    q: 'Where do I add the GST number and tax rates?',
    k: ['gst', 'gts', 'gstin', 'tax setup', 'tax', 'pan', 'gst rate', 'tax rate', 'जीएसटी'],
    a: 'Configuration → Tax Setup: Hotel GSTIN, PAN, place of supply, room GST slab and restaurant / POS GST rate, then Save. The GSTIN prints on every Tax Invoice.',
  },
  {
    q: 'How to set payment modes / UPI QR?',
    k: ['payment mode', 'upi', 'qr', 'upi id', 'card machine', 'bank details', 'gateway'],
    a: 'Configuration → Payment Mode: turn Cash, UPI (UPI ID for the Scan & Pay QR), Card and Bank Transfer on / off, add custom tenders and bank details, then Save Payment Modes.',
  },
  {
    q: 'How to set up WhatsApp messages?',
    k: ['whatsapp', 'whatsapp message', 'sms', 'message template', 'notification guest'],
    a: 'Configuration → WhatsApp: set the hotel WhatsApp number, send a test, and turn on automatic messages (booking confirmation, check-in, invoice) with templates.',
  },
  {
    q: 'How to set departments and shifts?',
    k: ['department', 'shift setup', 'shift time'],
    a: 'Configuration → Department Setup for departments (Front Office, Housekeeping, Kitchen…) and Shift Setup for Morning / Evening / Night shift timings and cash handover rules.',
  },
  {
    q: 'How to create a coupon or discount?',
    k: ['coupon', 'discount', 'promo code', 'offer', 'chhoot'],
    a: 'Configuration → Coupons → Create Coupon: code, type (flat / %), value, minimum spend and channel (Front Desk / Web). Discounts can also be given on the checkout bill.',
  },
  {
    q: 'How to change the theme colours?',
    k: ['theme', 'color', 'colour', 'rang', 'design colour'],
    a: 'Configuration → Master Setup → Theme & Colours: pick a ready theme or set Main and Accent colours, check the preview, then Save colours. It applies to /admin and the mobile app (reopen the app).',
  },
  {
    q: 'What is in Master Setup?',
    k: ['master setup', 'settings', 'setting', 'configuration'],
    a: 'Configuration → Master Setup: hotel profile and contact details, logo, daily sales report e-mail schedule, and Theme & Colours. Other settings are in the Configuration and Administration menus.',
  },

  // ---------------- Administration ----------------
  {
    q: 'How to add a new property / hotel?',
    k: ['new property', 'add property', 'second hotel', 'another hotel', 'property request', 'switch property', 'dusra hotel'],
    a: 'Administration → Properties → Add New Property sends a request to DirectStay; it opens after approval. Then switch hotels from the Properties page or the hotel name at the top of the sidebar (same login).',
  },
  {
    q: 'Where are all users and logins?',
    k: ['users', 'all users', 'user list', 'logins'],
    a: 'Administration → Users lists every account: staff logins, guest accounts and agents, with role and status.',
  },
  {
    q: 'Where can I see who changed what?',
    k: ['audit log', 'audit logs', 'who changed', 'activity', 'history log', 'kisne kiya', 'kisne', 'kisne delete', 'kisne badla'],
    a: 'Administration → Audit Logs: every login and change with staff, module, action and time. Filter by date and module; export CSV.',
  },

  // ---------------- Online / channels ----------------
  {
    q: 'What is the Booking Engine?',
    k: ['booking engine', 'website booking', 'online booking', 'direct booking', 'booking link'],
    a: 'Booking Engine is your commission-free website booking page. Copy Booking Link to share it; live room categories, rates and availability come from the PMS.',
  },
  {
    q: 'How does the Channel Manager (OTA) work?',
    k: ['channel manager', 'ota', 'booking com', 'makemytrip', 'mmt', 'goibibo', 'agoda', 'airbnb', 'aiosell', 'sync'],
    a: 'Channel Manager connects OTAs through Aiosell: map room types and rate plans, push inventory and rates, and pull OTA bookings (they appear in Reservation List). Use Refresh / Push All Rates & Inventory after changes.',
  },

  // ---------------- General ----------------
  {
    q: 'How do I use the mobile app?',
    k: ['mobile app', 'app', 'apk', 'android', 'phone app'],
    a: "The DirectStay mobile app uses the same login. Home shows today's collection, arrivals, in-house and rooms; numbers match /admin because they come from the same server.",
  },
  {
    q: 'Where are notifications?',
    k: ['notification', 'bell', 'alert', 'alerts'],
    a: 'The bell at the top right shows notifications (new bookings, checkouts due, tasks, approvals). The Dashboard Alerts & Tasks card lists late check-outs, pending payments and maintenance.',
  },
  {
    q: 'How do I search for a guest or booking quickly?',
    k: ['search', 'find guest', 'dhundo', 'khojo', 'ctrl k'],
    a: 'Use the search bar at the top of the Dashboard (Ctrl/⌘ + K) to find guests, rooms or reservations by name, phone, room or booking number.',
  },
  {
    q: 'Can I add my own value in a dropdown?',
    k: ['custom', 'dropdown', 'option nahi hai', 'apna option', 'custom value'],
    a: 'Yes. Descriptive dropdowns (ID Type, Visa Type, Booking Source, bed type, expense categories, inventory unit, etc.) have "Custom…" — choose it and type your own value.',
  },
  {
    q: 'How to delete or restore something?',
    k: ['delete', 'recycle bin', 'restore', 'deleted', 'undo delete'],
    a: 'Deleted rooms, guests and records go to the Recycle Bin, where an admin can restore them. Deleting needs the Delete permission in Staff Roles & RBAC.',
  },
  {
    q: 'How to talk to a person?',
    k: ['live agent', 'human', 'support team', 'call me', 'baat karni', 'help chahiye', 'agent se baat'],
    a: 'Tap "Talk to a live agent" below. Your request goes to the DirectStay support team and the first free agent will reply here.',
  },
];

const STOP = new Set(
  (
    'a an the to do i my me we our is are was be in on of for at by with and or how where what which why when can could ' +
    'please pls plz kaise kese kaisa kya kyu kyun kahan kaha kidhar hai hain ho hota hoti karna karein karen karoon karu karo ' +
    'kare kar ka ki ke ko me mein se par pe aur ya bhi mujhe muje hum hame humko ye yeh wo woh kaun kitna sakte sakta ' +
    'chahiye chahte batao bataye bata raha rahi'
  ).split(' '),
);

const norm = (s: string) =>
  ` ${String(s || '')
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/[^a-z0-9&+\p{Script=Devanagari}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;
const squash = (s: string) => s.replace(/\s+/g, '');
const words = (s: string) => norm(s).trim().split(' ').filter((w) => w && !STOP.has(w));

// ---- spelling tolerance: map a misspelt word to the closest word the bot knows ----
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1); // swapped letters
      cur.push(v);
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}

let vocabCache: string[] | null = null;
function vocabulary(): string[] {
  if (!vocabCache) {
    const set = new Set<string>();
    for (const e of KB) for (const w of norm([...e.k, e.q].join(' ')).trim().split(' ')) if (/^[a-z]{4,}$/.test(w) && !STOP.has(w)) set.add(w);
    vocabCache = [...set];
  }
  return vocabCache;
}

/** Replace words the bot does not know with the nearest known word (1 typo for short words, 2 for long ones). */
export function fixTypos(text: string): string {
  const vocab = vocabulary();
  const known = new Set(vocab);
  return norm(
    text
      .trim()
      .split(' ')
      .map((w) => {
        if (w.length < 4 || !/^[a-z]+$/.test(w) || known.has(w) || STOP.has(w)) return w;
        const max = w.length >= 8 ? 2 : 1;
        let best = w;
        let bestD = max + 1;
        for (const v of vocab) {
          if (v[0] !== w[0] && max === 1) continue; // short words: first letter must match
          const d = editDistance(w, v, max);
          if (d < bestD || (d === bestD && Math.abs(v.length - w.length) < Math.abs(best.length - w.length))) {
            best = v;
            bestD = d;
          }
        }
        return bestD <= max ? best : w;
      })
      .join(' '),
  );
}

function score(entry: KbEntry, text: string, textSquashed: string, textWords: string[]): number {
  let total = 0;
  for (const kw of entry.k) {
    const k = norm(kw);
    if (text.includes(k) || (squash(k).length >= 5 && textSquashed.includes(squash(k)))) total += 3 + squash(k).length;
  }
  // light word overlap with the question title, so free-form questions still land somewhere sensible
  const qWords = new Set(words(entry.q));
  for (const w of textWords) if (w.length > 2 && qWords.has(w)) total += 2;
  return total;
}

const DEFAULT_SUGGESTIONS = [
  'How to check in a walk-in guest?',
  'How to make an advance reservation?',
  'How to take a payment / Settle Now?',
  'Where do I add the GST number and tax rates?',
];

export const SUPPORT_BOT_TOPICS = KB.map((e) => e.q);

function rank(text: string, original: string, skip?: KbEntry) {
  const ts = squash(text);
  const tw = words(original);
  return KB.filter((e) => e !== skip)
    .map((e) => ({ e, s: score(e, text, ts, tw) }))
    .filter((r) => r.s > 0)
    .sort((x, y) => y.s - x.s);
}

export function answerSupportQuestion(raw: unknown): BotReply {
  const original = String(raw || '').trim();
  const text = norm(original);
  if (!text.trim()) {
    return { answer: 'Hi! Ask me how to do anything in DirectStay, or talk to a live agent.', matched: false, suggestions: DEFAULT_SUGGESTIONS };
  }
  if (/^ (hi+|hello|hey|namaste|namaskar|hlo|helo|good (morning|afternoon|evening)) $/.test(text)) {
    return {
      answer: 'Namaste! How can I help you today? Ask about any module — bookings, check-in, billing, reports, finance, staff, POS or settings.',
      matched: true,
      suggestions: DEFAULT_SUGGESTIONS,
    };
  }
  if (/^ (ok |okay )?(thanks|thank you|thanku|thx|shukriya|dhanyavad)( .*)? $/.test(text)) {
    return { answer: 'You are welcome! Ask anytime.', matched: true, suggestions: [] };
  }

  // A tapped suggestion chip matches its question exactly.
  const exact = KB.find((e) => norm(e.q) === text);
  if (exact) {
    const rel = rank(norm(exact.k.join(' ')), exact.k.join(' '), exact).filter((r) => r.s >= 6).slice(0, 3);
    return { answer: exact.a, matched: true, suggestions: rel.map((r) => r.e.q) };
  }

  let ranked = rank(text, original);
  if (!ranked.length || ranked[0].s < 4) {
    const fixed = fixTypos(text);
    if (fixed !== text) ranked = rank(fixed, fixed);
  }
  if (ranked.length && ranked[0].s >= 4) {
    return { answer: ranked[0].e.a, matched: true, suggestions: ranked.slice(1, 4).filter((r) => r.s >= 4).map((r) => r.e.q) };
  }
  return {
    answer:
      'Sorry, I could not find that. Try asking with the module name (e.g. "checkout", "expense", "GST", "staff role"), pick a topic below, or tap "Talk to a live agent" and our team will reply here.',
    matched: false,
    suggestions: ranked.length ? ranked.slice(0, 3).map((r) => r.e.q) : DEFAULT_SUGGESTIONS,
  };
}
