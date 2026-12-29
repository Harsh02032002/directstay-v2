import { Hotel, Room, Booking, Invoice, UserRole, SystemWebsiteConfig, Staff, SaaSPackage, CustomPage } from '@directstay/shared/types/pms';

export interface HotelAdminUser {
  id: string;
  name: string;
  username: string;
  password?: string;
  email: string;
  mobile: string;
  hotelId: string | null;
  hotelName: string;
  status: 'Approved' | 'Pending' | 'Suspended' | 'Active' | 'Rejected';
  role: string;
}

export interface SuperAdminHubProps {
  hotels: Hotel[];
  packages?: SaaSPackage[];
  onUpdatePackages?: (updated: SaaSPackage[]) => void;
  customPages?: CustomPage[];
  onUpdateCustomPages?: (updatedPages: CustomPage[]) => void;
  activeSubTab?: 'dashboard' | 'hotels' | 'packages' | 'users' | 'leads' | 'website' | 'blogs' | 'pages' | 'banners' | 'support' | 'push' | 'hotelWebsites' | 'coupons';
  onSubTabChange?: (tab: 'dashboard' | 'hotels' | 'packages' | 'users' | 'leads' | 'website' | 'blogs' | 'pages' | 'banners' | 'support' | 'push' | 'hotelWebsites' | 'coupons') => void;
  rawRooms: Room[];
  rawBookings: Booking[];
  rawInvoices: Invoice[];
  rawStaff?: Staff[];
  onUpdateStaff?: (updatedStaff: Staff[]) => void;
  selectedHotelId: string;
  onSelectHotel: (id: string) => void;
  onAddHotel: (newHotel: Hotel, template: 'Boutique' | 'Luxury' | 'Budget') => void;
  onDeleteHotel: (id: string) => void;
  setCurrentRole: (role: UserRole) => void;
  setActiveTab: (tab: string) => void;
  systemWebsite: SystemWebsiteConfig;
  onUpdateSystemWebsite: (updated: SystemWebsiteConfig) => void;
  onUpdateHotels?: (updatedHotels: Hotel[]) => void;
}
