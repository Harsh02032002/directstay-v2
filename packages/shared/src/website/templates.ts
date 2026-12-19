// The seven starter templates. A template is a theme plus a ready set of pages and sections, filled from the
// hotel's own PMS details so the first preview already shows the hotel's name, address, phone and rooms.
import {
  type PageKind,
  type SectionType,
  type TemplateId,
  type WebsiteContent,
  type WebsiteSection,
  type WebsiteTheme,
  newWebsiteId,
  normalizeWebsiteContent,
} from './model';

export type TemplateInfo = {
  id: TemplateId;
  name: string;
  description: string;
  bestFor: string;
  theme: WebsiteTheme;
  heroImage: string;
  galleryImages: string[];
};

// Royalty-free stock photos (Unsplash, https). Hotels replace them with their own photos in the builder.
const U = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1600&q=75`;

export const WEBSITE_TEMPLATES: TemplateInfo[] = [
  {
    id: 'heritage',
    name: 'Heritage Classic',
    description: 'Split hero with booking bar, ivory and black sections, serif headings with gold labels.',
    bestFor: 'City hotels that sell on clear tariffs and direct booking',
    theme: { primary: '#0F4C3A', accent: '#C9A86A', background: '#F9F7F3', text: '#171A19', headingFont: 'Cormorant Garamond', bodyFont: 'Plus Jakarta Sans', radius: 4, buttonStyle: 'solid', spacing: 'airy' },
    heroImage: U('photo-1566073771259-6a8506099945'),
    galleryImages: [U('photo-1582719478250-c89cae4dc85b'), U('photo-1590490360182-c33d57733427'), U('photo-1571896349842-33c89424de2d'), U('photo-1551882547-ff40c63fe5fa'), U('photo-1584132967334-10e028bd69f7'), U('photo-1578683010236-d716f9a3f461')],
  },
  {
    id: 'luxury',
    name: 'Luxury Hotel',
    description: 'Dark, elegant and spacious with serif headings and gold accents.',
    bestFor: '4–5 star hotels, heritage properties',
    theme: { primary: '#14213D', accent: '#C9A24A', background: '#FFFFFF', text: '#1B1F2A', headingFont: 'Cormorant Garamond', bodyFont: 'Lato', radius: 2, buttonStyle: 'outline', spacing: 'airy' },
    heroImage: U('photo-1566073771259-6a8506099945'),
    galleryImages: [U('photo-1582719478250-c89cae4dc85b'), U('photo-1590490360182-c33d57733427'), U('photo-1571896349842-33c89424de2d'), U('photo-1551882547-ff40c63fe5fa'), U('photo-1584132967334-10e028bd69f7'), U('photo-1578683010236-d716f9a3f461')],
  },
  {
    id: 'boutique',
    name: 'Boutique Hotel',
    description: 'Warm, stylish and modern with soft colours and rounded cards.',
    bestFor: 'Design hotels, city boutique stays',
    theme: { primary: '#3B2A1E', accent: '#D08C60', background: '#FFFBF6', text: '#2B2118', headingFont: 'DM Serif Display', bodyFont: 'Nunito', radius: 14, buttonStyle: 'pill', spacing: 'normal' },
    heroImage: U('photo-1618773928121-c32242e63f39'),
    galleryImages: [U('photo-1631049307264-da0ec9d70304'), U('photo-1611892440504-42a792e24d32'), U('photo-1615874959474-d609969a20ed'), U('photo-1560448204-e02f11c3d0e2'), U('photo-1564501049412-61c2a3083791'), U('photo-1596394516093-501ba68a0ba6')],
  },
  {
    id: 'budget',
    name: 'Budget Hotel',
    description: 'Clean, bright and simple. Rates and booking come first.',
    bestFor: 'Budget hotels, business stays, lodges',
    theme: { primary: '#0B5FA5', accent: '#F59E0B', background: '#FFFFFF', text: '#1F2937', headingFont: 'Poppins', bodyFont: 'Inter', radius: 8, buttonStyle: 'solid', spacing: 'compact' },
    heroImage: U('photo-1520250497591-112f2f40a3f4'),
    galleryImages: [U('photo-1505693416388-ac5ce068fe85'), U('photo-1522771739844-6a9f6d5f14af'), U('photo-1595576508898-0ad5c879a061'), U('photo-1540518614846-7eded433c457'), U('photo-1586105251261-72a756497a11'), U('photo-1560185007-cde436f6a4d0')],
  },
  {
    id: 'resort',
    name: 'Resort',
    description: 'Big photos, fresh greens and blues, made for experiences and packages.',
    bestFor: 'Resorts, beach and hill properties',
    theme: { primary: '#0F5257', accent: '#E9A23B', background: '#FFFFFF', text: '#17282A', headingFont: 'Playfair Display', bodyFont: 'Lato', radius: 16, buttonStyle: 'pill', spacing: 'airy' },
    heroImage: U('photo-1571003123894-1f0594d2b5d9'),
    galleryImages: [U('photo-1540541338287-41700207dee6'), U('photo-1582610116397-edb318620f90'), U('photo-1544161515-4ab6ce6db874'), U('photo-1573843981267-be1999ff37cd'), U('photo-1559599238-308793637427'), U('photo-1520483601560-389dff434fdf')],
  },
  {
    id: 'homestay',
    name: 'Homestay',
    description: 'Friendly and personal: hosts, home food, local tips and views.',
    bestFor: 'Homestays, farm stays, hill cottages',
    theme: { primary: '#2F4F3A', accent: '#D9A441', background: '#FBFAF5', text: '#24301F', headingFont: 'Lora', bodyFont: 'Nunito', radius: 12, buttonStyle: 'solid', spacing: 'normal' },
    heroImage: U('photo-1449158743715-0a90ebb6d2d8'),
    galleryImages: [U('photo-1464146072230-91cabc968266'), U('photo-1510798831971-661eb04b3739'), U('photo-1493809842364-78817add7ffb'), U('photo-1502672260266-1c1ef2d93688'), U('photo-1506126613408-eca07ce68773'), U('photo-1470770841072-f978cf4d019e')],
  },
  {
    id: 'guesthouse',
    name: 'Guest House',
    description: 'Simple and welcoming with clear contact details and house rules.',
    bestFor: 'Guest houses, PG stays, small lodges',
    theme: { primary: '#5E1B26', accent: '#D9A441', background: '#FFFFFF', text: '#2A1A1D', headingFont: 'Merriweather', bodyFont: 'Lato', radius: 10, buttonStyle: 'solid', spacing: 'compact' },
    heroImage: U('photo-1600585154340-be6161a56a0c'),
    galleryImages: [U('photo-1600607687939-ce8a6c25118c'), U('photo-1600566753190-17f0baa2a6c3'), U('photo-1600210492486-724fe5c67fb0'), U('photo-1600566753086-00f18fb6b3ea'), U('photo-1600047509807-ba8f99d2cdde'), U('photo-1600573472592-401b489a3cdc')],
  },
  {
    id: 'apartment',
    name: 'Apartment / Serviced Stay',
    description: 'Modern and minimal for long stays: kitchens, workspaces, weekly rates.',
    bestFor: 'Serviced apartments, long-stay suites',
    theme: { primary: '#1F2933', accent: '#4F8CF0', background: '#FFFFFF', text: '#1F2933', headingFont: 'Montserrat', bodyFont: 'Inter', radius: 6, buttonStyle: 'solid', spacing: 'normal' },
    heroImage: U('photo-1502672023488-70e25813eb80'),
    galleryImages: [U('photo-1502005229762-cf1b2da7c5d6'), U('photo-1493809842364-78817add7ffb'), U('photo-1522708323590-d24dbb6b0267'), U('photo-1484154218962-a197022b5858'), U('photo-1556909114-f6e7ad7d3136'), U('photo-1524758631624-e2822e304c36')],
  },
];

export function getTemplate(id: string): TemplateInfo {
  return WEBSITE_TEMPLATES.find((t) => t.id === id) || WEBSITE_TEMPLATES[1];
}

export type HotelBasics = {
  name?: string;
  address?: string;
  city?: string;
  phoneNumber?: string;
  whatsappNumber?: string;
  emailAddress?: string;
  logoUrl?: string;
  checkInTime?: string;
  checkOutTime?: string;
  upiId?: string;
};

const sec = (type: SectionType, props: Record<string, any>, style: Partial<WebsiteSection['style']> = {}): WebsiteSection => ({
  id: newWebsiteId('sec'),
  type,
  hidden: false,
  style: { background: 'default', paddingY: 'md', align: 'left', hideOnMobile: false, ...style },
  props,
});

const AMENITIES: Record<TemplateId, Array<[string, string]>> = {
  heritage: [['🍽️', 'In-house restaurant & room service'], ['🛎️', '24×7 reception'], ['❄️', 'Air-conditioned rooms'], ['📶', 'Free Wi-Fi'], ['🅿️', 'Parking'], ['🧺', 'Laundry service'], ['🔐', 'CCTV & secure stay'], ['🚕', 'Travel desk']],
  luxury: [['🛎️', '24×7 concierge'], ['🍽️', 'Fine dining'], ['🧖', 'Spa & wellness'], ['🏊', 'Swimming pool'], ['🚗', 'Valet parking'], ['📶', 'High-speed Wi-Fi'], ['🏋️', 'Fitness centre'], ['🛏️', 'Turn-down service']],
  boutique: [['📶', 'Free Wi-Fi'], ['☕', 'Café & bar'], ['❄️', 'Air conditioning'], ['🛎️', '24×7 front desk'], ['🧺', 'Laundry'], ['🚕', 'Airport pickup']],
  budget: [['📶', 'Free Wi-Fi'], ['❄️', 'AC rooms'], ['📺', 'LED TV'], ['🚿', 'Hot water'], ['🅿️', 'Parking'], ['🛎️', '24×7 check-in']],
  resort: [['🏊', 'Infinity pool'], ['🧖', 'Spa'], ['🍹', 'Pool bar'], ['🎾', 'Sports & games'], ['👨‍👩‍👧', 'Kids club'], ['🔥', 'Bonfire nights'], ['🚵', 'Adventure activities'], ['🍽️', 'Multi-cuisine restaurant']],
  homestay: [['🍲', 'Home-cooked meals'], ['🏞️', 'Mountain views'], ['🔥', 'Bonfire'], ['🚶', 'Guided walks'], ['📶', 'Wi-Fi'], ['🅿️', 'Parking']],
  guesthouse: [['📶', 'Free Wi-Fi'], ['🚿', 'Hot water'], ['🧺', 'Laundry'], ['🅿️', 'Parking'], ['🛎️', 'Friendly staff'], ['🔒', 'Safe & secure']],
  apartment: [['🍳', 'Fully equipped kitchen'], ['💻', 'Work desk'], ['📶', 'Fast Wi-Fi'], ['🧺', 'Washing machine'], ['🧹', 'Weekly housekeeping'], ['🏋️', 'Gym access']],
};

const ABOUT: Record<TemplateId, string> = {
  heritage: 'Clean, comfortable rooms, fresh in-house dining and warm service. Book direct for our published tariffs with no booking fees.',
  luxury: 'An address of quiet elegance. Every stay is shaped around you, with gracious service, refined rooms and dining worth travelling for.',
  boutique: 'A small hotel with a big heart. Thoughtfully designed rooms, warm hosts and the best of the neighbourhood right outside the door.',
  budget: 'Clean rooms, friendly service and honest prices. Everything you need for a comfortable stay, close to everything you came for.',
  resort: 'Wake up to open skies and spend your days by the pool, at the spa or out exploring. Your getaway starts here.',
  homestay: 'Stay with a local family, share home-cooked meals and discover the hidden corners only locals know.',
  guesthouse: 'A simple, safe and welcoming place to stay, run by people who care about your comfort.',
  apartment: 'Spacious serviced apartments with a kitchen, workspace and housekeeping. Ideal for longer stays, families and business trips.',
};

/** Builds a complete, publishable website for a hotel from a template. */
export function buildTemplateContent(templateId: TemplateId, hotel: HotelBasics = {}): WebsiteContent {
  const t = getTemplate(templateId);
  const name = String(hotel.name || 'Our Hotel').trim();
  const city = String(hotel.city || '').trim();
  const address = String(hotel.address || '').trim();
  const phone = String(hotel.phoneNumber || '').trim();
  const whatsapp = String(hotel.whatsappNumber || hotel.phoneNumber || '').trim();
  const mapQuery = [name, address || city].filter(Boolean).join(', ');
  const amenities = AMENITIES[t.id].map(([icon, label]) => ({ icon, label }));
  const gallery = t.galleryImages.map((src, i) => ({ src, alt: `${name} photo ${i + 1}` }));
  const heroStyle = { background: 'dark' as const, paddingY: 'lg' as const, align: 'center' as const };

  const page = (kind: PageKind, title: string, sections: WebsiteSection[], extra: Record<string, any> = {}) => ({
    id: newWebsiteId('pg'),
    kind,
    slug: kind === 'home' ? '' : extra.slug || '',
    title,
    navLabel: extra.navLabel || title,
    showInNav: extra.showInNav ?? true,
    showInFooter: true,
    navParentId: '',
    status: 'published',
    sections,
    seo: { title: '', description: '', keyword: '', ogImage: '', noindex: false },
  });

  const contactSections = [
    sec('contact', { heading: 'Get in touch', intro: 'Call, WhatsApp or send us a message. We usually reply within an hour.', showForm: true, showDetails: true }),
    sec('map', { heading: 'How to reach us', address, query: mapQuery, height: 360 }, { background: 'muted' }),
  ];

  const policy = (title: string, body: string) => [sec('text', { heading: title, body })];

  const heritage = t.id === 'heritage';
  const heritageHome = [
    sec('hero', {
      eyebrow: city || 'Welcome',
      heading: 'Stay comfortably. Feel at home.',
      subheading: `Clean rooms and fresh in-house dining${city ? ` in ${city}` : ''}.`,
      image: t.heroImage,
      imageAlt: name,
      ctaLabel: 'Reserve your stay',
      ctaHref: '#booking',
      overlay: 0,
      height: 'lg',
      showBookingBar: true,
    }),
    sec('offers', { eyebrow: 'Book direct privileges', heading: 'Why reserve directly with us', items: [
      { title: 'Official published tariffs', description: 'Transparent room rates with no OTA commission and no booking fees.' },
      { title: 'Prime location', description: city ? `Easy access to the best of ${city}.` : 'Close to everything you came for.' },
      { title: 'Fresh in-house dining', description: 'Breakfast, lunch and dinner from our own kitchen.' },
      { title: 'Pay at the hotel', description: 'No advance needed. Pay by cash, card or UPI at check-in.' },
    ] }, { align: 'center' }),
    sec('rooms', { eyebrow: 'Published room tariff', heading: 'Comfortable rooms & family stays', intro: 'Live rates and availability from our front desk. GST extra as applicable.', showRates: true, layout: 'grid' }, { background: 'muted' }),
    sec('offers', { eyebrow: 'Curated experiences', heading: 'Special offers & stay packages', items: [
      { title: 'EP Plan — Room only', description: 'Room with Wi-Fi, parking and 24×7 reception.', price: 'Best rate', ctaLabel: 'Reserve package' },
      { title: 'CP Plan — Room with breakfast', description: 'Daily breakfast for two with your stay.', price: 'Ask for price', ctaLabel: 'Reserve package' },
      { title: 'MAP Plan — Breakfast & dinner', description: 'Breakfast and dinner for two every day.', price: 'Ask for price', ctaLabel: 'Reserve package' },
      { title: 'Corporate stay plan', description: 'Work desk, Wi-Fi, breakfast and GST invoice for business travellers.', price: 'Ask for price', ctaLabel: 'Reserve package' },
    ] }, { background: 'dark' }),
    sec('restaurant', { eyebrow: 'Food & beverage', heading: 'In-house restaurant & dining', body: '<p>Fresh breakfast, and veg and non-veg meals for lunch and dinner, served in the restaurant or in your room.</p>', timings: '7:00 AM – 10:30 PM', image: gallery[1]?.src || '', imageAlt: `${name} dining`, imagePosition: 'left' }),
    sec('amenities', { eyebrow: 'Comfort & convenience', heading: 'Hotel amenities', intro: '', items: amenities }, { background: 'muted' }),
    sec('reviews', { eyebrow: 'Verified stays', heading: 'Guest impressions', items: [
      { name: 'Family traveller', rating: 5, text: 'Spacious, clean rooms and a very helpful 24×7 reception. Will stay again.', source: 'Google' },
      { name: 'Business guest', rating: 5, text: 'Great location, good food and quick check-in. Ideal for work trips.', source: 'Direct' },
      { name: 'Couple', rating: 5, text: 'Comfortable stay and friendly staff. Booking direct was simple.', source: 'Google' },
    ] }),
    sec('attractions', { eyebrow: 'Neighbourhood', heading: 'Nearby attractions', items: [
      { name: 'Local landmark', distance: '2 km · 5 mins drive', description: 'Add places near your hotel in the website builder.', image: '' },
      { name: 'Railway station', distance: '5 km · 15 mins drive', description: '', image: '' },
      { name: 'Airport', distance: '15 km · 30 mins drive', description: '', image: '' },
    ] }, { background: 'muted' }),
    ...contactSections.map((s) => ({ ...s, id: newWebsiteId('sec') })),
  ];

  const pages = [
    ...(heritage ? [page('home', 'Home', heritageHome)] : []),
    ...(heritage ? [] : [page('home', 'Home', [
      sec('hero', {
        heading: name,
        subheading: city ? `${t.name === 'Resort' ? 'Your escape' : 'Your stay'} in ${city}` : t.description,
        image: t.heroImage,
        imageAlt: name,
        ctaLabel: 'Book your stay',
        ctaHref: '#booking',
        overlay: 45,
        height: t.id === 'budget' || t.id === 'guesthouse' ? 'md' : 'lg',
        showBookingBar: true,
      }, heroStyle),
      sec('about', { heading: `Welcome to ${name}`, body: `<p>${ABOUT[t.id]}</p>`, image: gallery[0]?.src || '', imageAlt: name, imagePosition: 'right' }),
      sec('rooms', { heading: 'Rooms & suites', intro: 'Live rates and availability, straight from our front desk.', showRates: true, layout: 'grid' }, { background: 'muted' }),
      sec('amenities', { heading: 'Facilities', intro: '', items: amenities }),
      ...(t.id === 'resort' || t.id === 'luxury' || t.id === 'boutique'
        ? [sec('offers', { heading: 'Packages & offers', items: [
            { title: 'Weekend getaway', description: '2 nights with breakfast and late check-out.', price: 'Ask for best price', validTill: '', image: gallery[2]?.src || '', ctaLabel: 'Enquire' },
            { title: 'Stay longer, save more', description: 'Book 3 nights or more and get special rates.', price: '', validTill: '', image: gallery[3]?.src || '', ctaLabel: 'Enquire' },
          ] }, { background: 'muted' })]
        : []),
      sec('gallery', { heading: 'Gallery', columns: 3, images: gallery }),
      sec('reviews', { heading: 'What our guests say', items: [
        { name: 'Happy guest', rating: 5, text: 'Lovely stay, very clean rooms and helpful staff. Will come again!', source: 'Google' },
        { name: 'Family traveller', rating: 5, text: 'Great location and excellent service. Highly recommended.', source: 'Direct' },
      ] }, { background: 'muted' }),
      sec('cta', { heading: 'Book direct, get the best price', text: 'No booking fees. Pay at the hotel.', ctaLabel: 'Check availability', ctaHref: '#booking' }, { background: 'primary', align: 'center' }),
      ...contactSections,
    ])]),
    page('about', 'About Us', [
      sec('about', { heading: `About ${name}`, body: `<p>${ABOUT[t.id]}</p><p>We look forward to welcoming you.</p>`, image: gallery[1]?.src || '', imageAlt: name, imagePosition: 'left' }),
      sec('amenities', { heading: 'Why guests choose us', intro: '', items: amenities.slice(0, 6) }, { background: 'muted' }),
    ], { slug: 'about', navLabel: 'About' }),
    page('rooms', 'Rooms', [
      sec('booking', { heading: 'Check availability', note: '' }, { background: 'muted' }),
      sec('rooms', { heading: 'Our rooms', intro: 'Choose your room. Prices are for the whole room per night.', showRates: true, layout: 'list' }),
    ], { slug: 'rooms-and-rates', navLabel: 'Rooms' }),
    page('facilities', 'Facilities', [sec('amenities', { heading: 'Facilities & amenities', intro: '', items: amenities })], { slug: 'facilities' }),
    page('gallery', 'Gallery', [sec('gallery', { heading: 'Photo gallery', columns: 3, images: gallery })], { slug: 'gallery' }),
    page('offers', 'Offers', [sec('offers', { heading: 'Packages & offers', items: [
      { title: 'Direct booking offer', description: 'Best rate guaranteed when you book on our website.', price: '', validTill: '', image: '', ctaLabel: 'Book now' },
    ] })], { slug: 'offers', showInNav: t.id !== 'budget' && t.id !== 'guesthouse' }),
    ...(heritage
      ? [
          page('custom', 'Dining', [sec('restaurant', { eyebrow: 'Food & beverage', heading: 'In-house restaurant & dining', body: '<p>Fresh breakfast, and veg and non-veg meals for lunch and dinner.</p>', timings: '7:00 AM – 10:30 PM', image: gallery[1]?.src || '', imageAlt: `${name} dining`, imagePosition: 'left' })], { slug: 'dining' }),
          page('custom', 'Explore', [sec('attractions', { eyebrow: 'Neighbourhood', heading: 'Nearby attractions', items: [{ name: 'Local landmark', distance: '2 km', description: '', image: '' }] })], { slug: 'attractions', navLabel: 'Explore' }),
        ]
      : []),
    page('contact', 'Contact Us', contactSections.map((s) => ({ ...s, id: newWebsiteId('sec') })), { slug: 'contact', navLabel: 'Contact' }),
    page('privacy', 'Privacy Policy', policy('Privacy Policy', `<p>${name} collects only the details needed to manage your booking: name, mobile number, email and ID proof at check-in, as required by law. We never sell your data. Contact us to view or delete your details.</p>`), { slug: 'privacy-policy', showInNav: false }),
    page('cancellation', 'Cancellation Policy', policy('Cancellation Policy', '<p>Free cancellation up to 24 hours before check-in. Late cancellations and no-shows may be charged one night. Please contact the hotel for group bookings.</p>'), { slug: 'cancellation-policy', showInNav: false }),
    page('terms', 'Terms & Conditions', policy('Terms & Conditions', '<p>Valid government photo ID is required for all guests at check-in. Check-in and check-out times are as per hotel policy. The hotel reserves the right of admission.</p>'), { slug: 'terms-and-conditions', showInNav: false }),
  ];

  if (heritage) {
    const order = ['home', 'rooms', 'offers', 'dining', 'facilities', 'gallery', 'attractions', 'about', 'contact'];
    const rank = (p: any) => {
      const i = order.indexOf(p.kind === 'custom' ? p.slug : p.kind);
      return i < 0 ? 99 : i;
    };
    pages.sort((x: any, y: any) => rank(x) - rank(y));
    pages.forEach((p: any) => {
      if (p.kind === 'facilities') p.navLabel = 'Amenities';
    });
  }

  return normalizeWebsiteContent({
    templateId: t.id,
    theme: t.theme,
    settings: {
      hotelName: name,
      // A style name like "Heritage Classic" is not a kind of stay, so it never goes into the hotel's tagline/title.
      tagline: ((kind) => (city ? `${kind} in ${city}` : kind))(t.id === 'heritage' ? 'Hotel' : t.name),
      logo: /^\/api\/media\/|^https:\/\//.test(String(hotel.logoUrl || '')) ? hotel.logoUrl : '',
      phone,
      email: hotel.emailAddress || '',
      whatsapp,
      address,
      mapQuery,
      checkInTime: hotel.checkInTime || '12:00',
      checkOutTime: hotel.checkOutTime || '11:00',
      cancellationPolicy: 'Free cancellation up to 24 hours before check-in.',
      payment: { payAtHotel: true, showUpi: Boolean(hotel.upiId), upiId: hotel.upiId || '', note: 'No advance needed. Pay at the hotel by cash, card or UPI.' },
      cookieNotice: { enabled: false, text: 'We use cookies to improve your experience.' },
      whatsappButton: { enabled: Boolean(whatsapp), message: `Hi ${name}, I would like to book a room.` },
      footerText: '',
      navLinks: [],
      footerColumns: [],
      announcement: { enabled: false, text: '', linkLabel: '', url: '', style: 'primary' },
    },
    seo: {
      titleSuffix: name,
      defaultDescription: `${name}${city ? ` in ${city}` : ''}. Book direct for the best rates. ${ABOUT[t.id]}`.slice(0, 170),
      redirects: [],
    },
    pages,
    posts: [],
  });
}

/** Applies another template's look to an existing site without touching its pages and posts. */
export function applyTemplateTheme(content: WebsiteContent, templateId: TemplateId): WebsiteContent {
  const t = getTemplate(templateId);
  return normalizeWebsiteContent({ ...content, templateId: t.id, theme: t.theme });
}
