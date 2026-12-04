import { Booking, Room, UserRole } from '@directstay/shared/types/pms';

// Interfaces representing Database Tables (Simulation / Sandbox Mode)
export interface OtaProvider {
  id: string;
  name: string;
  icon: string;
  category: string;
  status: 'Simulated (Sandbox)' | 'Disconnected' | 'Pending';
  apiVersion: string;
  authType: 'API Key + Hotel ID' | 'OAuth 2.0 Client Credentials' | 'Username + Password' | 'Partner ID + Cert' | 'Bearer Token';
  rateLimit: string;
  supportInstantSync: boolean;
  latency: string;
  guideUrl: string;
}
export interface ApiLog {
  id: string;
  otaName: string;
  endpoint: string;
  request: string;
  response: string;
  status: number;
  executionTime: string;
  createdAt: string;
  retryCount: number;
}
export interface WebhookLog {
  id: string;
  otaName: string;
  eventType: 'New Booking' | 'Cancellation' | 'Booking Update' | 'Rate Update' | 'Inventory Update';
  payload: string;
  receivedAt: string;
  pmsSynced: boolean;
}
export interface SyncJob {
  id: string;
  otaName: string;
  type: 'Inventory' | 'Rates' | 'Restrictions';
  payload: string;
  attempts: number;
  lastError?: string;
  status: 'Pending' | 'Failed' | 'Completed';
}
export interface OtaManagerViewProps {
  selectedHotelId?: string;
  bookings: Booking[];
  rooms: Room[];
  currentRole: UserRole;
  onUpdateBookings: (updater: Booking[] | ((prev: Booking[]) => Booking[])) => void;
  onUpdateRooms: (updater: Room[] | ((prev: Room[]) => Room[])) => void;
  onAddAuditLog: (action: string, details: string) => void;
}
export const INITIAL_OTA_PROVIDERS: OtaProvider[] = [
  { id: 'booking', name: 'Booking.com', icon: '🏨', category: 'Global OTA', status: 'Disconnected', apiVersion: 'v3.2', authType: 'API Key + Hotel ID', rateLimit: '120 req/min', supportInstantSync: true, latency: 'N/A', guideUrl: 'https://developers.booking.com/pms' },
  { id: 'expedia', name: 'Expedia', icon: '✈️', category: 'Global OTA', status: 'Disconnected', apiVersion: 'v4.0', authType: 'OAuth 2.0 Client Credentials', rateLimit: '90 req/min', supportInstantSync: true, latency: 'N/A', guideUrl: 'https://developer.expediagroup.com' },
  { id: 'agoda', name: 'Agoda', icon: '🏷️', category: 'Regional APAC', status: 'Disconnected', apiVersion: 'v2.1', authType: 'API Key + Hotel ID', rateLimit: '60 req/min', supportInstantSync: true, latency: 'N/A', guideUrl: 'https://ycs.agoda.com/developers' },
  { id: 'airbnb', name: 'Airbnb', icon: '🏡', category: 'Homestays/Villas', status: 'Disconnected', apiVersion: 'v1.5', authType: 'Bearer Token', rateLimit: '45 req/min', supportInstantSync: true, latency: 'N/A', guideUrl: 'https://airbnb.com/partner/api' },
  { id: 'hotels', name: 'Hotels.com', icon: '🛎️', category: 'Global OTA', status: 'Disconnected', apiVersion: 'v3.0', authType: 'API Key + Hotel ID', rateLimit: '120 req/min', supportInstantSync: false, latency: 'N/A', guideUrl: 'https://developer.expediagroup.com' },
  { id: 'trip', name: 'Trip.com', icon: '🌏', category: 'APAC Major', status: 'Disconnected', apiVersion: 'v1.2', authType: 'OAuth 2.0 Client Credentials', rateLimit: '60 req/min', supportInstantSync: true, latency: 'N/A', guideUrl: 'https://open.trip.com' },
  { id: 'makemytrip', name: 'MakeMyTrip', icon: '🇮🇳', category: 'Indian Regional', status: 'Disconnected', apiVersion: 'v4.1', authType: 'Partner ID + Cert', rateLimit: '150 req/min', supportInstantSync: true, latency: 'N/A', guideUrl: 'https://developer.makemytrip.com' },
  { id: 'goibibo', name: 'Goibibo', icon: '🍊', category: 'Indian Regional', status: 'Disconnected', apiVersion: 'v3.0', authType: 'Partner ID + Cert', rateLimit: '100 req/min', supportInstantSync: false, latency: 'N/A', guideUrl: 'https://developer.goibibo.com' },
  { id: 'oyo', name: 'OYO', icon: '🔴', category: 'Budget Hotels', status: 'Disconnected', apiVersion: 'v2.0', authType: 'Bearer Token', rateLimit: '120 req/min', supportInstantSync: true, latency: 'N/A', guideUrl: 'https://partner.oyorooms.com' },
  { id: 'yatra', name: 'Yatra', icon: '🚕', category: 'Indian Regional', status: 'Disconnected', apiVersion: 'v1.8', authType: 'API Key + Hotel ID', rateLimit: '60 req/min', supportInstantSync: false, latency: 'N/A', guideUrl: 'https://developer.yatra.com' },
  { id: 'easemytrip', name: 'EaseMyTrip', icon: '🔵', category: 'Indian Regional', status: 'Disconnected', apiVersion: 'v2.5', authType: 'Username + Password', rateLimit: '80 req/min', supportInstantSync: false, latency: 'N/A', guideUrl: 'https://easemytrip.com/api' },
  { id: 'cleartrip', name: 'Cleartrip', icon: '🌤️', category: 'Indian Regional', status: 'Disconnected', apiVersion: 'v2.0', authType: 'OAuth 2.0 Client Credentials', rateLimit: '80 req/min', supportInstantSync: false, latency: 'N/A', guideUrl: 'https://developer.cleartrip.com' },
  { id: 'hostelworld', name: 'Hostelworld', icon: '🎒', category: 'Hostels', status: 'Disconnected', apiVersion: 'v1.1', authType: 'API Key + Hotel ID', rateLimit: '40 req/min', supportInstantSync: true, latency: 'N/A', guideUrl: 'https://api.hostelworld.com' },
  { id: 'googlehotels', name: 'Google Hotels', icon: '🔍', category: 'Metasearch Direct', status: 'Disconnected', apiVersion: 'v1.0', authType: 'Partner ID + Cert', rateLimit: '200 req/min', supportInstantSync: true, latency: 'N/A', guideUrl: 'https://developers.google.com/hotels' },
  { id: 'vrbo', name: 'VRBO', icon: '🏖️', category: 'Homestays/Villas', status: 'Disconnected', apiVersion: 'v2.0', authType: 'Bearer Token', rateLimit: '50 req/min', supportInstantSync: false, latency: 'N/A', guideUrl: 'https://developer.vrbo.com' }
];
