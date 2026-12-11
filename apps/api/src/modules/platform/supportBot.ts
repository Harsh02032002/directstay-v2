// Rule-based help bot for hotel staff. It answers common "how do I" questions and offers a live agent
// when it cannot help. No external AI service is used, so answers are fixed and safe.

export interface BotReply {
  answer: string;
  matched: boolean;
  suggestions: string[];
}

interface FaqEntry {
  keywords: string[];
  answer: string;
}

const FAQ: FaqEntry[] = [
  {
    keywords: ['check in', 'checkin', 'check-in', 'walk in', 'walkin', 'walk-in'],
    answer:
      'Check-in: Front Office → Walk-in (or open a reservation and press Check-in). Fill guest details and ID, pick the room, take the advance and save. The GRC is created automatically.',
  },
  {
    keywords: ['checkout', 'check out', 'check-out'],
    answer:
      'Checkout: Front Office → In House → Check-Out. Review the final bill, take the balance (Cash / UPI / Card) and press Complete Check-out. The room goes to Dirty for housekeeping.',
  },
  {
    keywords: ['settle', 'payment', 'due', 'balance', 'collect'],
    answer:
      'Take a payment: In House → Settle Now (or Settlement Pending). Enter the amount and mode and save. It shows in the Collection Report straight away.',
  },
  {
    keywords: ['gst', 'gstin', 'tax'],
    answer:
      'GST number: Configuration → Tax Setup → Hotel GSTIN, then Save. It prints on every Tax Invoice. Room and food GST rates are set on the same page.',
  },
  {
    keywords: ['invoice', 'bill', 'print'],
    answer:
      'Invoices: Invoices & Billing lists every bill. Open one to Print, download PDF, or send it by WhatsApp / e-mail. Hotel name, address and phone on the bill come from Profile Setup.',
  },
  {
    keywords: ['password', 'login', 'forgot', 'reset'],
    answer:
      'Password: a hotel admin can reset a staff password from HRM → Staff → Edit. If the admin password is lost, ask for a live agent below and we will reset it.',
  },
  {
    keywords: ['room', 'add room', 'rate', 'tariff', 'category'],
    answer:
      'Rooms and rates: Property Setup → Rooms & Category to add rooms, and Room Rate Plan to change tariffs.',
  },
  {
    keywords: ['staff', 'role', 'permission', 'rbac', 'access'],
    answer:
      'Staff access: HRM → Staff to add a login; HRM → Roles & RBAC to choose which modules and sub-modules each role sees. Press Save Changes after ticking.',
  },
  {
    keywords: ['report', 'collection', 'sales', 'night audit'],
    answer:
      'Reports: Reports & Graphs has all reports (Daily Sales, Cash Book, Collection, GST). Night Audit closes the day. The daily sales e-mail is set in Configuration → Master Setup.',
  },
  {
    keywords: ['pos', 'food', 'kot', 'restaurant', 'order'],
    answer:
      'Food orders: POS → New Order. Choose Dine-in, Takeaway or Room Service, add items and send the KOT. Room-service orders go to the guest bill.',
  },
  {
    keywords: ['theme', 'color', 'colour'],
    answer: 'Colours: Configuration → Theme & Colours. Pick a theme for your hotel; it applies to /admin and the mobile app.',
  },
];

const DEFAULT_SUGGESTIONS = ['How to check in a guest?', 'How to take a payment?', 'Where do I add the GST number?'];

export function answerSupportQuestion(raw: unknown): BotReply {
  const text = String(raw || '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (!text) {
    return { answer: 'Hi! Ask me how to do something in DirectStay, or talk to a live agent.', matched: false, suggestions: DEFAULT_SUGGESTIONS };
  }
  if (/^(hi|hello|hey|namaste|hii+)\b/.test(text)) {
    return { answer: 'Namaste! How can I help you today?', matched: true, suggestions: DEFAULT_SUGGESTIONS };
  }
  let best: FaqEntry | null = null;
  let bestScore = 0;
  for (const entry of FAQ) {
    const score = entry.keywords.reduce((s, k) => (text.includes(k) ? s + k.length : s), 0);
    if (score > bestScore) {
      best = entry;
      bestScore = score;
    }
  }
  if (best) return { answer: best.answer, matched: true, suggestions: [] };
  return {
    answer: "Sorry, I don't know that one yet. Tap \"Talk to a live agent\" and our support team will reply here.",
    matched: false,
    suggestions: DEFAULT_SUGGESTIONS,
  };
}
