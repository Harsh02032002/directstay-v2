import { lazyScreen, lazyNamed } from '../../shared/lib/lazyScreen';

// [v2] Modules are downloaded when their tab is first opened (code splitting); see shared/lib/lazyScreen.tsx.
export const DashboardModule = lazyNamed(() => import('../../features/dashboard/DashboardModule'), 'DashboardModule');
export const FrontDeskModule = lazyNamed(() => import('../../features/front-desk/FrontDeskModule'), 'FrontDeskModule');
export const InvoiceModule = lazyNamed(() => import('../../features/billing/InvoiceModule'), 'InvoiceModule');
export const RoomManagementModule = lazyNamed(() => import('../../features/rooms/RoomManagementModule'), 'RoomManagementModule');
export const PosModule = lazyNamed(() => import('../../features/pos/PosModule'), 'PosModule');
export const InventoryModule = lazyNamed(() => import('../../features/inventory/InventoryModule'), 'InventoryModule');
export const OtaManagerModule = lazyNamed(() => import('../../features/ota/OtaManagerModule'), 'OtaManagerModule');
export const FinanceModule = lazyNamed(() => import('../../features/finance/FinanceModule'), 'FinanceModule');
export const ReportsModule = lazyNamed(() => import('../../features/reports/ReportsModule'), 'ReportsModule');
export const StaffModule = lazyNamed(() => import('../../features/staff/StaffModule'), 'StaffModule');
export const AuditLogsModule = lazyNamed(() => import('../../features/audit-logs/AuditLogsModule'), 'AuditLogsModule');
export const ServerAuditLogsPanel = lazyNamed(() => import('../../features/audit-logs/ServerAuditLogsPanel'), 'ServerAuditLogsPanel');
export const WebsiteBuilderModule = lazyNamed(() => import('../../features/website-builder/WebsiteBuilderModule'), 'WebsiteBuilderModule');
export const PublicBookingModule = lazyNamed(() => import('../../features/public-booking/PublicBookingModule'), 'PublicBookingModule');
export const HousekeepingModule = lazyNamed(() => import('../../features/housekeeping/HousekeepingModule'), 'HousekeepingModule');
export const InventoryView = lazyScreen(() => import('../../features/inventory/InventoryView'));
export const CalendarBookingView = lazyScreen(() => import('../../features/front-desk/CalendarBookingView'));
export const RoomManagementView = lazyScreen(() => import('../../features/rooms/RoomManagementView'));
