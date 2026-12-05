import { Hotel as HotelType, Room, SystemWebsiteConfig, CustomPage, SaaSPackage } from '@directstay/shared/types/pms';
import { PublicSeoPageKey } from '../seoManager';

export interface FrontWebsiteProps {
  onOnboardComplete: (newHotel: HotelType, generatedRooms: Room[]) => Promise<{ success: boolean; error?: string }> | void;
  onNavigateToLogin: () => void;
  systemWebsite?: SystemWebsiteConfig;
  heroImageReady?: boolean;
  customPages?: CustomPage[];
  packages?: SaaSPackage[];
  activeSeoPage?: PublicSeoPageKey;
  activeBlogSlug?: string | null;
  onNavigateSeoPage?: (pageKey: PublicSeoPageKey, blogSlug?: string) => void;
}
export type Step = 'branding' | 'inventory' | 'payment' | 'processing';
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
    a: 'We offer transparent, flat-rate plans: Monthly Pack at ₹1,899/month (₹2,241 with 18% GST), Annual Pack – Special Offer at ₹5,999/year (50% OFF from ₹11,999; ₹7,079 with 18% GST), and Premium Property Pack with OTA Connectivity at ₹17,000/year (₹17,850 with 5% GST). There are zero per-booking commissions.'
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
