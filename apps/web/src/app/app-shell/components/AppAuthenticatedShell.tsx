import React from 'react';
import Sidebar from '../../Sidebar';
import NotificationBellAndDrawer, { filterNotificationsForRoleAndHotel } from '../../../features/notifications/NotificationBellAndDrawer';
import { SupportChatWidget } from '../../../features/platform/SupportChatWidget';
import { HotelThemeLoader } from '../../../features/platform/ThemeSettingsCard';
import { PushPermissionPrompt } from '../../../features/platform/PushPermissionPrompt';
import WhatsAppSupportWidget, { DEFAULT_WHATSAPP_NUMBER, buildDirectStayWhatsappUrl } from '../../../shared/ui/WhatsAppSupportWidget';
import { resolvePosCapabilities } from '../../../features/pos/posConfigHelpers';
import { Shield, ChevronRight } from 'lucide-react';
import { getRoleBasePath } from '../routingAndSnapshots';
import { usePosQrOrderBeep } from '../../../features/notifications/usePosQrOrderBeep';
import { RenewalReminderBanner } from '../../../features/subscription/RenewalReminderBanner';
import { StandalonePosLayout } from '../lazyScreens';
import { useAppShell } from '../context';
import { AdminDesignSwitch } from '../../../shared/ui/AdminDesignSwitch';
import { AppToastOverlay } from './AppToastOverlay';
import { AppEmbeddedPublicBookingPage } from './AppEmbeddedPublicBookingPage';
import { AppTabContentPrimary } from './AppTabContentPrimary';
import { AppLegacyTabsA } from './AppLegacyTabsA';
import { AppLegacyTabsB } from './AppLegacyTabsB';

const AppTabContent: React.FC = () => {
  const { activeTab } = useAppShell();
  const primaryTabsA = new Set([
    'hotelOwnerHub',
    'pos',
    'inventory',
    'superAdminHub',
    'frontDesk',
    'dashboard',
    'todayBookings',
    'rooms',
    'housekeeping',
    'calendar',
    'bookings',
    'checkin',
    'invoice',
    'reports',
    'dailyReport',
    'policies',
    'expenses',
    'handover',
    'staff',
    'userList',
  ]);
  return (
    <AppTabContentPrimary
      fallback={primaryTabsA.has(activeTab) ? <AppLegacyTabsA /> : <AppLegacyTabsB />}
    />
  );
};

export const AppAuthenticatedShell: React.FC = () => {
  const {
    hotels,
    selectedHotelId,
    setSelectedHotelId,
    isStandalonePosMode,
    setIsStandalonePosMode,
    systemWebsite,
    superAdminSubTab,
    setSuperAdminSubTab,
    ownerSubTab,
    setOwnerSubTab,
    rawNotifications,
    publicHotelBookingId,
    setPublicHotelBookingId,
    loggedInUser,
    rawRolePermissions,
    rawPosItems,
    rawPosOrders,
    financeSubTab,
    setFinanceSubTab,
    frontDeskSubTab,
    setFrontDeskSubTab,
    roomSubTab,
    setRoomSubTab,
    housekeepingSubTab,
    setHousekeepingSubTab,
    posSubTab,
    setPosSubTab,
    inventorySubTab,
    setInventorySubTab,
    otaSubTab,
    setOtaSubTab,
    reportsSubTab,
    setReportsSubTab,
    staffSubTab,
    setStaffSubTab,
    invoiceSubTab,
    setInvoiceSubTab,
    profileSection,
    setProfileSection,
    activeTab,
    setActiveTab,
    currentRole,
    setCurrentRole,
    isLoadingNotifications,
    notificationError,
    isRealtimeConnected,
    refreshNotificationsFromServer,
    handleMarkNotificationAsRead,
    handleMarkAllNotificationsAsRead,
    handleLogout,
    effectiveTenantHotelId,
    staff,
    activeHotel,
    hotelSettings,
    handleNavigateNotificationLink,
    handleOpenSingleNotification,
    notificationBadge,
  } = useAppShell();
  const currentPortalLabel =
    currentRole === 'SuperAdmin'
      ? 'Super Admin Console'
      : currentRole === 'Owner'
      ? 'Hotel Owner Portal'
      : `${hotelSettings.name} PMS`;

  const superAdminSectionNames: Record<string, string> = {
    dashboard: 'SaaS Operations Dashboard',
    hotels: 'Hotel Properties',
    packages: 'Packages & Subscriptions',
    users: 'User Credentials',
    leads: 'Salesperson Lead Management & CRM',
    website: 'Website CMS',
    pages: 'Custom Pages'
  };

  const ownerSectionNames: Record<string, string> = {
    dashboard: 'Executive Overview',
    property: 'Property Details',
    bookings: 'Booking Registry',
    financials: 'Revenue & Expenses',
    occupancy: 'Financial & Occupancy Reports',
    staff: 'Staff Overview',
    subscription: 'Subscription & Billing',
    auditLogs: 'Security Audit Logs'
  };

  const adminSectionNames: Record<string, string> = {
    dashboard: 'Dashboard',
    calendar: 'Stay Overview',
    frontDesk: 'Front Office',
    invoice: 'Invoices & Billing',
    rooms: 'Property Setup',
    housekeeping: 'Housekeeping',
    pos: 'POS Terminal & Food',
    inventory: 'Inventory Store',
    otaManager: 'Channel Manager',
    bookingEngine: 'Booking Engine',
    websiteBuilder: 'Website Builder',
    finance: 'Finance Hub',
    reports: 'Reports & Graphs',
    staff: 'Administration & Users',
    userList: 'Guest Profiles',
    auditLogs: 'Audit Logs',
    notifications: 'Notifications Center',
    profile: 'Configuration & Profile'
  };

  const leavePublicBookingView = () => {
    if (publicHotelBookingId !== null) setPublicHotelBookingId(null);
  };

  const currentSectionLabel =
    publicHotelBookingId !== null
      ? 'Public Website (/)'
      : activeTab === 'profile'
      ? 'Profile Settings'
      : activeTab === 'notifications'
      ? 'Notifications Center'
      : currentRole === 'SuperAdmin'
      ? superAdminSectionNames[superAdminSubTab] || superAdminSubTab
      : currentRole === 'Owner'
      ? ownerSectionNames[ownerSubTab] || ownerSubTab
      : adminSectionNames[activeTab] || activeTab;

  const unreadRoleNotificationCount = filterNotificationsForRoleAndHotel(
    rawNotifications,
    currentRole,
    selectedHotelId
  ).filter((n) => !n.isRead).length;

  // On the POS screen, keep beeping while a guest's QR-menu order waits to be accepted or rejected.
  usePosQrOrderBeep(rawPosOrders, selectedHotelId, currentRole !== 'SuperAdmin' && activeTab === 'pos');

  const handleOpenPublicWebsitePreview = () => {
    const targetHotelId = selectedHotelId || hotels[0]?.id || 'hotel-1';
    setPublicHotelBookingId(targetHotelId);
    window.history.pushState({}, '', `/?hotelBooking=${encodeURIComponent(targetHotelId)}`);
  };

  if (isStandalonePosMode && activeTab === 'pos' && publicHotelBookingId === null) {
    const activePosHotelObj = hotels.find((h) => h.id === selectedHotelId) || hotels[0];
    const mergedPosHotelSettings = activePosHotelObj
      ? { ...hotelSettings, ...activePosHotelObj }
      : hotelSettings;
    const posCaps = resolvePosCapabilities(mergedPosHotelSettings, selectedHotelId);
    const scopedPosItems = rawPosItems.filter(
      (i) => (i.hotelId || 'hotel-1') === (selectedHotelId || 'hotel-1')
    );
    const scopedPosOrders = rawPosOrders.filter(
      (o) => (o.hotelId || 'hotel-1') === (selectedHotelId || 'hotel-1')
    );

    return (
      <>
        <StandalonePosLayout
          activeSubTab={posSubTab}
          onSelectSubTab={(sub) => setPosSubTab(sub)}
          hotels={hotels}
          selectedHotelId={selectedHotelId}
          onSelectHotel={(id) => {
            setSelectedHotelId(id);
            sessionStorage.setItem('pms_hotel_id', id);
            localStorage.setItem('pms_hotel_id', id);
          }}
          hotelName={activePosHotelObj?.name || hotelSettings.name || 'DirectStay Property'}
          posCapabilities={posCaps}
          posItems={scopedPosItems}
          posOrders={scopedPosOrders}
          loggedInUser={loggedInUser}
          currentRole={currentRole}
          onBackToPms={() => {
            setIsStandalonePosMode(false);
            setActiveTab('dashboard');
            const dest = getRoleBasePath(currentRole);
            window.history.pushState({}, '', dest);
          }}
          onLogout={handleLogout}
          notificationBellNode={
            <NotificationBellAndDrawer
              notifications={rawNotifications}
              currentRole={currentRole}
              selectedHotelId={selectedHotelId}
              onMarkAsRead={handleMarkNotificationAsRead}
              onMarkAllAsRead={handleMarkAllNotificationsAsRead}
              onNavigateLink={handleNavigateNotificationLink}
              onOpenNotification={handleOpenSingleNotification}
              isLoading={isLoadingNotifications}
              error={notificationError}
              isRealtimeConnected={isRealtimeConnected}
              badgeCount={notificationBadge}
              onRefresh={refreshNotificationsFromServer}
              beepOnNew
            />
          }
        >
          <AppTabContent />
        </StandalonePosLayout>
        <AppToastOverlay />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-luxury-beige-50 flex flex-col md:flex-row text-luxury-brown-950 font-sans selection:bg-luxury-gold-300 selection:text-luxury-brown-900">
      {/* Sidebar Navigation */}
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={(tab: any) => { leavePublicBookingView(); setActiveTab(tab); }} 
        superAdminSubTab={superAdminSubTab}
        onSelectSuperAdminSubTab={(t: any) => { leavePublicBookingView(); setSuperAdminSubTab(t); }}
        ownerSubTab={ownerSubTab}
        onSelectOwnerSubTab={(t: any) => { leavePublicBookingView(); setOwnerSubTab(t); }}
        financeSubTab={financeSubTab}
        onSelectFinanceSubTab={(t: any) => { leavePublicBookingView(); setFinanceSubTab(t); }}
        frontDeskSubTab={frontDeskSubTab}
        onSelectFrontDeskSubTab={(t: any) => { leavePublicBookingView(); setFrontDeskSubTab(t); }}
        roomSubTab={roomSubTab}
        onSelectRoomSubTab={(t: any) => { leavePublicBookingView(); setRoomSubTab(t); }}
        housekeepingSubTab={housekeepingSubTab}
        onSelectHousekeepingSubTab={(t: any) => { leavePublicBookingView(); setHousekeepingSubTab(t); }}
        posSubTab={posSubTab}
        onSelectPosSubTab={(t: any) => { leavePublicBookingView(); setPosSubTab(t); }}
        inventorySubTab={inventorySubTab}
        onSelectInventorySubTab={(t: any) => { leavePublicBookingView(); setInventorySubTab(t); }}
        otaSubTab={otaSubTab}
        onSelectOtaSubTab={(t: any) => { leavePublicBookingView(); setOtaSubTab(t); }}
        reportsSubTab={reportsSubTab}
        onSelectReportsSubTab={(t: any) => { leavePublicBookingView(); setReportsSubTab(t); }}
        staffSubTab={staffSubTab}
        onSelectStaffSubTab={(t: any) => { leavePublicBookingView(); setStaffSubTab(t); }}
        invoiceSubTab={invoiceSubTab}
        onSelectInvoiceSubTab={(t: any) => { leavePublicBookingView(); setInvoiceSubTab(t); }}
        profileSection={profileSection}
        onSelectProfileSection={(sec: any) => {
          leavePublicBookingView();
          setProfileSection(sec);
          try {
            sessionStorage.setItem('pms_profile_section', sec);
          } catch {}
        }}
        currentRole={currentRole} 
        setCurrentRole={(r: any) => { leavePublicBookingView(); setCurrentRole(r); }}
        hotels={hotels}
        selectedHotelId={selectedHotelId}
        onSelectHotel={(id: any) => {
          setSelectedHotelId(id);
          if (publicHotelBookingId !== null) {
            setPublicHotelBookingId(id);
            window.history.pushState({}, '', `/?hotelBooking=${encodeURIComponent(id)}`);
          }
        }}
        onLogout={handleLogout}
        isSuperAdminUser={loggedInUser === 'Super Admin'}
        loggedInUser={loggedInUser}
        unreadNotificationsCount={unreadRoleNotificationCount}
        onOpenPublicWebsite={handleOpenPublicWebsitePreview}
        staff={staff}
        rolePermissions={rawRolePermissions.filter(rp => !rp.hotelId || rp.hotelId === effectiveTenantHotelId)}
      />

      {/* Workspace Panel */}
      <div className="flex-1 flex flex-col md:overflow-y-auto md:h-screen relative min-w-0">
        {/* Upper Header bar - visible on desktop & tablet */}
        <header className="hidden md:flex justify-between items-center h-16 px-6 lg:px-8 bg-white border-b border-luxury-brown-100 shrink-0 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-2 text-xs text-luxury-brown-500 font-mono font-semibold truncate">
              <span className="w-2 h-2 bg-luxury-gold-500 rounded-full shrink-0" />
              {currentRole === 'Admin' || currentRole === 'Owner' ? (
                <button
                  type="button"
                  title="My properties: open another property of this account"
                  onClick={() => {
                    leavePublicBookingView();
                    setProfileSection('properties');
                    try {
                      sessionStorage.setItem('pms_profile_section', 'properties');
                    } catch {}
                    setActiveTab('profile');
                  }}
                  className="text-luxury-brown-900 font-bold truncate hover:text-luxury-gold-700 hover:underline cursor-pointer"
                >
                  {currentPortalLabel}
                </button>
              ) : (
                <span className="text-luxury-brown-900 font-bold truncate">{currentPortalLabel}</span>
              )}
              <ChevronRight className="w-3.5 h-3.5 text-luxury-brown-400 shrink-0" />
              <span className="px-2.5 py-1 bg-luxury-beige-100 text-luxury-brown-900 border border-luxury-brown-200/60 rounded-lg text-[11px] font-serif font-bold tracking-wide truncate">
                {currentSectionLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-luxury-brown-600 font-medium shrink-0">
            {(loggedInUser === 'Super Admin' || sessionStorage.getItem('pms_role') === 'SuperAdmin') && currentRole !== 'SuperAdmin' && (
              <button
                type="button"
                onClick={() => {
                  setCurrentRole('SuperAdmin');
                  setActiveTab('superAdminHub');
                }}
                className="flex items-center gap-1.5 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold px-3 py-1.5 rounded-xl text-xs transition-all shadow-xs cursor-pointer"
                title="Return to Super Admin SaaS Console"
              >
                ← Return to Super Admin
              </button>
            )}
            <AdminDesignSwitch />
            <button
              type="button"
              onClick={() => { leavePublicBookingView(); setActiveTab('profile'); }}
              className="flex items-center gap-2 bg-luxury-beige-50 hover:bg-luxury-beige-100 py-1.5 px-3 rounded-xl border border-luxury-brown-200/70 transition-colors cursor-pointer"
              title="View Account & Session Profile"
            >
              <Shield className="w-3.5 h-3.5 text-luxury-gold-600 shrink-0" />
              <span className="font-serif font-bold text-luxury-brown-950 truncate max-w-[130px]">
                {loggedInUser || currentRole}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-luxury-brown-900 text-luxury-gold-300 font-mono text-[10px] font-bold uppercase">
                {currentRole}
              </span>
            </button>

            <NotificationBellAndDrawer
              notifications={rawNotifications}
              currentRole={currentRole}
              selectedHotelId={selectedHotelId}
              onMarkAsRead={handleMarkNotificationAsRead}
              onMarkAllAsRead={handleMarkAllNotificationsAsRead}
              onNavigateLink={handleNavigateNotificationLink}
              onOpenNotification={handleOpenSingleNotification}
              isLoading={isLoadingNotifications}
              error={notificationError}
              isRealtimeConnected={isRealtimeConnected}
              badgeCount={notificationBadge}
              onRefresh={refreshNotificationsFromServer}
              beepOnNew={activeTab === 'pos'}
            />
          </div>
        </header>

        {/* Dynamic active viewport */}
        <main
          className={
            publicHotelBookingId !== null
              ? 'flex-1 md:overflow-y-auto overflow-x-hidden pb-24 md:pb-0'
              : 'flex-1 p-3 sm:p-4 pb-28 md:p-8 md:overflow-y-auto overflow-x-hidden'
          }
        >
          {publicHotelBookingId !== null ? (
            <AppEmbeddedPublicBookingPage />
          ) : (
            <div className="max-w-7xl mx-auto space-y-5 sm:space-y-6">
              {currentRole === 'Admin' && (
                <RenewalReminderBanner
                  hotel={hotels.find((h) => h.id === selectedHotelId)}
                  onRenew={() => {
                    // Settings → "SaaS Invoices & Renewal": plans, UPI QR and the UTR form.
                    try {
                      sessionStorage.setItem('pms_profile_section', 'renewal');
                    } catch {
                      /* private mode */
                    }
                    setActiveTab('profile');
                    window.dispatchEvent(new CustomEvent('directstay:profile-nav', { detail: { section: 'renewal' } }));
                  }}
                />
              )}
              <AppTabContent />
            </div>
          )}

          {/* DirectStay Unified Backend Footer: one aligned line (wraps on small screens); right padding keeps it
              clear of the floating WhatsApp Support button */}
          <footer className="max-w-7xl mx-auto mt-10 pt-4 pb-2 border-t border-luxury-brown-100 text-[11px] text-[#8C7355] no-print lg:pr-56">
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-3 gap-y-1.5 leading-none">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                {systemWebsite.logoUrl ? (
                  <img src={systemWebsite.logoUrl} alt="" className="w-4 h-4 object-cover rounded shrink-0" />
                ) : (
                  <span className="px-1 py-0.5 bg-luxury-gold-500 text-luxury-brown-950 rounded font-bold text-[8px] shrink-0">DS</span>
                )}
                <span className="font-serif font-bold text-luxury-brown-950">
                  {systemWebsite.businessName || 'DirectStay Luxury Cloud PMS'}
                </span>
              </span>
              <span className="font-mono font-semibold px-1.5 py-0.5 rounded-full bg-luxury-gold-500/10 border border-luxury-gold-500/30 text-luxury-brown-700 whitespace-nowrap">
                Software Version 3.0
              </span>
              <span className="text-luxury-brown-300" aria-hidden="true">•</span>
              <a
                href={`mailto:${systemWebsite.supportEmail || 'contact@directstay.online'}`}
                className="hover:text-luxury-brown-900 transition-colors whitespace-nowrap"
              >
                ✉ {systemWebsite.supportEmail || 'contact@directstay.online'}
              </a>
              {systemWebsite.supportPhone && (
                <>
                  <span className="text-luxury-brown-300" aria-hidden="true">•</span>
                  <a href={`tel:${systemWebsite.supportPhone}`} className="hover:text-luxury-brown-900 transition-colors whitespace-nowrap">
                    📞 {systemWebsite.supportPhone}
                  </a>
                </>
              )}
              {systemWebsite.hasWhatsapp !== false && (
                <>
                  <span className="text-luxury-brown-300" aria-hidden="true">•</span>
                  <a
                    href={buildDirectStayWhatsappUrl({
                      phone: systemWebsite.whatsappNumber || systemWebsite.supportPhone || DEFAULT_WHATSAPP_NUMBER,
                      context: 'dashboard',
                      hotelName: activeHotel?.name,
                      packageName: activeHotel?.subscriptionPlan,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-emerald-600 hover:text-emerald-700 transition-colors whitespace-nowrap"
                  >
                    💬 WhatsApp ({systemWebsite.whatsappNumber || DEFAULT_WHATSAPP_NUMBER})
                  </a>
                </>
              )}
              <span className="text-luxury-brown-300" aria-hidden="true">•</span>
              <span className="text-luxury-brown-400 whitespace-nowrap">© 2026 DirectStay. All rights reserved.</span>
            </div>
          </footer>
        </main>

        {/* Customer Dashboard Floating WhatsApp Support (+91 7978563771) */}
        {currentRole !== 'SuperAdmin' && systemWebsite.hasWhatsapp !== false && (
          <WhatsAppSupportWidget
            variant="floating"
            phone={systemWebsite.whatsappNumber || systemWebsite.supportPhone || DEFAULT_WHATSAPP_NUMBER}
            context="dashboard"
            hotelName={activeHotel?.name}
            packageName={activeHotel?.subscriptionPlan}
          />
        )}

        {currentRole !== 'SuperAdmin' && <SupportChatWidget hotelName={activeHotel?.name} userName={loggedInUser || currentRole} />}
        {currentRole !== 'SuperAdmin' && <HotelThemeLoader hotelId={activeHotel?.id} />}
        <PushPermissionPrompt userKey={`${currentRole}:${currentRole === 'SuperAdmin' ? 'SUPERADMIN' : activeHotel?.id || ''}:${loggedInUser || ''}`} />

        {/* Standardized Global Luxury Toast Stack */}
        <AppToastOverlay />
      </div>
    </div>
  );
};
