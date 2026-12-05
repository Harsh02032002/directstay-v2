import { Hotel as HotelType, Room, SystemWebsiteConfig, CustomPage } from '@directstay/shared/types/pms';
import { PublicSeoPageKey } from '../seoManager';
export { MobileSwipeGallery } from './components/MobileSwipeGallery';
export type { MobileSwipeGalleryProps } from './components/MobileSwipeGallery';
export * from './data';

export interface FrontWebsiteProps {
  onOnboardComplete: (newHotel: HotelType, generatedRooms: Room[]) => Promise<{ success: boolean; error?: string }> | void;
  onNavigateToLogin: () => void;
  systemWebsite?: SystemWebsiteConfig;
  heroImageReady?: boolean;
  customPages?: CustomPage[];
  activeSeoPage?: PublicSeoPageKey;
  activeBlogSlug?: string | null;
  onNavigateSeoPage?: (pageKey: PublicSeoPageKey, blogSlug?: string) => void;
}
export type Step = 'branding' | 'inventory' | 'payment' | 'processing';
