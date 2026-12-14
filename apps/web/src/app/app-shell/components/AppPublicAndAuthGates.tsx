import React from 'react';
import { savePmsData } from '../../../data/dummyData';
import { showToast } from '@directstay/shared/lib/toast';
import { Booking, HotelSettings, Hotel } from '@directstay/shared/types/pms';
import { PUBLIC_SEO_PAGES, trackSeoConversionEvent } from '../../../features/public-site/seoManager';
import { RefreshCw, AlertTriangle, ArrowLeft, Home } from 'lucide-react';
import { getRoleBasePath, isAccountDeletionPath } from '../routingAndSnapshots';
import { LoginView, FrontWebsite, FrontWebsitePrototype, HotelPublicBookingPage, DigitalMenuView, AccountDeletionPage } from '../lazyScreens';
import { useAppShell } from '../context';
import { AppToastOverlay } from './AppToastOverlay';

export function usePublicOrAuthGateElement(): React.ReactElement | null {
  const {
    hotels,
    packages,
    customPages,
    selectedHotelId,
    systemWebsite,
    publicWebsiteConfigReady,
    setOwnerSubTab,
    isNotFoundRoute,
    setIsNotFoundRoute,
    publicHotelBookingId,
    setPublicHotelBookingId,
    publicDigitalMenuHotelId,
    setPublicDigitalMenuHotelId,
    isPublicWebsiteForced,
    setIsPublicWebsiteForced,
    isPrototypeWebsite,
    portalLoginMode,
    setPortalLoginMode,
    isAuthenticated,
    isRedeemingPosHandoff,
    loggedInUser,
    unauthView,
    setUnauthView,
    publicSeoPage,
    setPublicSeoPage,
    selectedBlogSlug,
    setSelectedBlogSlug,
    rawRooms,
    rawBookings,
    setRawBookings,
    rawCheckins,
    setRawCheckins,
    rawPosItems,
    rawPosOrders,
    setRawPosOrders,
    setFrontDeskSubTab,
    setActiveTab,
    currentRole,
    emitNotification,
    syncStateFromLocation,
    handleLoginSuccess,
    handleOnboardComplete,
    hotelSettings,
    handleAddAuditLogDirectly,
    handleSwitchPortalLogin,
  } = useAppShell();

  // Public account & data deletion page (Google Play / App Store requirement).
  if (isAccountDeletionPath(window.location.pathname)) {
    return <AccountDeletionPage />;
  }

  if (isNotFoundRoute) {
    return (
      <div className="min-h-screen bg-[#1C140E] flex items-center justify-center p-6 text-luxury-beige-50 font-sans">
        <AppToastOverlay />
        <div className="max-w-lg w-full bg-[#241A13] border border-luxury-gold-500/20 rounded-3xl p-8 md:p-10 text-center shadow-2xl space-y-6">
          <div className="w-16 h-16 bg-luxury-gold-500/15 border border-luxury-gold-500/30 rounded-2xl flex items-center justify-center mx-auto text-luxury-gold-400">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <p className="text-[11px] font-mono uppercase tracking-[0.25em] text-luxury-gold-500 font-bold">Error 404 • Route Not Found</p>
            <h1 className="text-3xl font-serif font-bold text-white">Page Does Not Exist</h1>
            <p className="text-sm text-[#B8A590] leading-relaxed">
              The requested path <code className="px-2 py-0.5 bg-black/40 rounded text-luxury-gold-400 font-mono text-xs">{typeof window !== 'undefined' ? window.location.pathname : ''}</code> is not registered in the DirectStay PMS routing directory.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              onClick={() => {
                setIsNotFoundRoute(false);
                const dest = isAuthenticated ? getRoleBasePath(currentRole) : '/';
                window.history.pushState({}, '', dest);
                syncStateFromLocation(dest, isAuthenticated, currentRole);
              }}
              className="w-full sm:w-auto px-6 py-3 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs uppercase tracking-widest rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isAuthenticated ? `Return to ${currentRole} Portal` : 'Return to Public Website'}</span>
            </button>
            <button
              onClick={() => {
                setIsNotFoundRoute(false);
                setPortalLoginMode(null);
                if (isAuthenticated) {
                  setIsPublicWebsiteForced(true);
                } else {
                  setUnauthView('front-website');
                }
                window.history.pushState({}, '', '/');
              }}
              className="w-full sm:w-auto px-5 py-3 bg-white/5 hover:bg-white/10 text-luxury-beige-200 border border-white/10 font-bold text-xs uppercase tracking-widest rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Public Homepage (/)</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Dedicated Hotel-Specific Public Booking & Calendar Page (`/?hotelBooking=<id>` or `/book/<id>`)
  const renderPublicHotelBookingPage = (embedded = false) => {
    const targetHotel: Hotel =
      hotels.find(h => h.id === publicHotelBookingId) ||
      hotels.find(h => h.id === selectedHotelId) ||
      hotels[0] ||
      {
        id: publicHotelBookingId || selectedHotelId || 'hotel-1',
        name: 'Loading hotel...',
        address: '',
        gstNumber: '',
        phoneNumber: '',
        emailAddress: '',
        website: '',
        logoUrl: '',
      };
    const effectiveBookHotelId = targetHotel?.id || publicHotelBookingId || selectedHotelId || 'hotel-1';
    const hotelMatchingRooms = rawRooms.filter(r => r.hotelId === effectiveBookHotelId);
    const targetRooms = hotelMatchingRooms.length > 0 ? hotelMatchingRooms : rawRooms;
    const hotelMatchingBookings = rawBookings.filter(b => b.hotelId === effectiveBookHotelId);
    const targetBookings = hotelMatchingBookings.length > 0 ? hotelMatchingBookings : rawBookings;
    const _targetSettings: HotelSettings = targetHotel
      ? {
          id: targetHotel.id,
          logoUrl: targetHotel.logoUrl,
          name: targetHotel.name,
          address: targetHotel.address,
          gstNumber: targetHotel.gstNumber,
          phoneNumber: targetHotel.phoneNumber,
          emailAddress: targetHotel.emailAddress,
          website: targetHotel.website,
          checkInTime: targetHotel.checkInTime || '12:00 PM',
          checkOutTime: targetHotel.checkOutTime || '11:00 AM',
          isGstEnabled: targetHotel.isGstEnabled ?? true,
          defaultGstRate: targetHotel.defaultGstRate ?? 5,
        }
      : hotelSettings;

    return (
      <div className="relative">
        {!embedded && <AppToastOverlay />}
        {!embedded && isAuthenticated && (
          <div className="fixed bottom-6 left-6 z-[60] bg-[#1C140E]/95 backdrop-blur-md border border-luxury-gold-500/40 px-4 py-2.5 rounded-2xl shadow-2xl flex flex-wrap items-center gap-2.5 text-xs text-luxury-beige-100 no-print">
            <div className="flex items-center gap-2 font-mono">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>
                <strong>{loggedInUser}</strong> ({currentRole})
              </span>
            </div>
            <button
              onClick={() => {
                setPublicHotelBookingId(null);
                const dest = getRoleBasePath(currentRole);
                window.history.pushState({}, '', dest);
                syncStateFromLocation(dest, isAuthenticated, currentRole);
              }}
              className="px-3 py-1 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold rounded-lg transition-all cursor-pointer"
            >
              ← Return to {currentRole} PMS
            </button>
            <button
              onClick={() => {
                setPublicHotelBookingId(null);
                setIsPublicWebsiteForced(true);
                window.history.pushState({}, '', '/');
              }}
              className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-luxury-gold-300 border border-luxury-gold-500/30 font-bold rounded-lg transition-all cursor-pointer"
            >
              SaaS Homepage
            </button>
          </div>
        )}
        <HotelPublicBookingPage
          hotel={targetHotel}
          rooms={targetRooms}
          bookings={targetBookings}
          isAuthenticatedStaff={isAuthenticated}
          onBackToDashboard={() => {
            setPublicHotelBookingId(null);
            if (isAuthenticated) {
              const dest = getRoleBasePath(currentRole);
              window.history.pushState({}, '', dest);
              syncStateFromLocation(dest, isAuthenticated, currentRole);
            } else {
              setUnauthView('front-website');
              window.history.pushState({}, '', '/');
            }
          }}
          onOpenAdvanceBookings={() => {
            setPublicHotelBookingId(null);
            if (currentRole === 'Owner') {
              setActiveTab('hotelOwnerHub');
              setOwnerSubTab('bookings');
              window.history.pushState({}, '', '/hotelowner/bookings');
            } else {
              setActiveTab('frontDesk');
              setFrontDeskSubTab('reservations');
              window.history.pushState({}, '', '/admin/frontDesk/reservations');
            }
          }}
          onApprovePendingBooking={bkId => {
            const updatedBookings = rawBookings.map(b =>
              b.id === bkId
                ? {
                    ...b,
                    status: 'Confirmed' as const,
                    notes: b.notes
                      ? b.notes.replace('[Direct Guest Booking Link • Needs Hotel Approval]', '[Approved by Hotel]')
                      : 'Approved by Hotel',
                  }
                : b
            );
            setRawBookings(updatedBookings);
            savePmsData({ bookings: updatedBookings });
            const targetBk = rawBookings.find(b => b.id === bkId);
            if (targetBk) {
              handleAddAuditLogDirectly(
                'Guest Booking Approved',
                `Approved direct guest booking #${targetBk.id} for ${targetBk.guestName} (Room ${targetBk.roomNumber}, ${targetBk.checkInDate} → ${targetBk.checkOutDate}).`,
                effectiveBookHotelId
              );
            }
            showToast('Direct guest booking APPROVED & confirmed!', 'success');
          }}
          onRejectPendingBooking={bkId => {
            const updatedBookings = rawBookings.map(b =>
              b.id === bkId
                ? {
                    ...b,
                    status: 'Cancelled' as const,
                    cancellationReason: 'Rejected by Hotel',
                  }
                : b
            );
            setRawBookings(updatedBookings);
            savePmsData({ bookings: updatedBookings });
            const targetBk = rawBookings.find(b => b.id === bkId);
            if (targetBk) {
              handleAddAuditLogDirectly(
                'Guest Booking Rejected',
                `Rejected direct guest booking #${targetBk.id} for ${targetBk.guestName} (Room ${targetBk.roomNumber}).`,
                effectiveBookHotelId
              );
            }
            showToast('Direct guest booking rejected.', 'info');
          }}
          onSubmitGuestBooking={newBooking => {
            const bookingWithHotel: Booking = {
              ...newBooking,
              hotelId: effectiveBookHotelId,
              status: 'Pending',
              bookingSource: 'Guest Self Service',
            };
            const mergedBookings = [
              ...rawBookings.filter(b => b.id !== bookingWithHotel.id),
              bookingWithHotel,
            ];
            setRawBookings(mergedBookings);
            // Always persist to local and cloud PMS store so reception sees it immediately
            savePmsData({ bookings: mergedBookings });
            try {
              localStorage.setItem('GP_PMS_BOOKINGS', JSON.stringify(mergedBookings));
            } catch {}

            if (isAuthenticated) {
              handleAddAuditLogDirectly(
                'Direct Guest Booking Submitted (Pending Approval)',
                `Guest ${bookingWithHotel.guestName} (${bookingWithHotel.mobile}) submitted Direct Booking #${bookingWithHotel.id} for Room ${bookingWithHotel.roomNumber} (${bookingWithHotel.checkInDate} → ${bookingWithHotel.checkOutDate}). Awaiting hotel approval.`,
                effectiveBookHotelId
              );
              emitNotification({
                hotelId: effectiveBookHotelId,
                recipientRole: 'All',
                title: `New Direct Booking (Needs Approval): ${bookingWithHotel.guestName}`,
                message: `Direct guest booking #${bookingWithHotel.id} for Room ${bookingWithHotel.roomNumber} (${bookingWithHotel.checkInDate} → ${bookingWithHotel.checkOutDate}) awaits your approval in Advance Bookings.`,
                type: 'booking',
                severity: 'warning',
                linkPath: '/admin/frontDesk/reservations',
                entityId: bookingWithHotel.id,
                dedupeKey: `${effectiveBookHotelId}:booking:pending:${bookingWithHotel.id}`,
              });
            }
          }}
        />
      </div>
    );
  };

  // Standalone Direct Guest Digital Menu (`/?digitalMenu=<id>`, `/digital-menu/<id>`, `/menu/<id>`)
  if (publicDigitalMenuHotelId !== null) {
    const targetMenuHotel =
      hotels.find(h => h.id === publicDigitalMenuHotelId) ||
      hotels[0] || {
        id: publicDigitalMenuHotelId || selectedHotelId || 'hotel-1',
        name: hotelSettings.name || 'Hotel Room Service'
      };
    const menuHotelId = targetMenuHotel.id || publicDigitalMenuHotelId || 'hotel-1';
    const hotelMenuItems = rawPosItems.filter(
      i => (i.hotelId || 'hotel-1') === menuHotelId || !i.hotelId
    );
    const hotelRooms = rawRooms.filter(
      r => (r.hotelId || 'hotel-1') === menuHotelId || !r.hotelId
    );
    const hotelCheckins = rawCheckins.filter(
      c => (c.hotelId || 'hotel-1') === menuHotelId || !c.hotelId
    );
    const hotelOrders = rawPosOrders.filter(
      o => (o.hotelId || 'hotel-1') === menuHotelId || !o.hotelId
    );

    return (
      <div className="relative">
        <AppToastOverlay />
        <DigitalMenuView
          hotelId={menuHotelId}
          hotelName={targetMenuHotel.name || hotelSettings.name}
          items={hotelMenuItems}
          rooms={hotelRooms}
          checkins={hotelCheckins}
          orders={hotelOrders}
          isGstEnabled={(targetMenuHotel as any).isGstEnabled ?? hotelSettings?.isGstEnabled}
          foodGstRate={(targetMenuHotel as any).foodGstRate ?? hotelSettings?.foodGstRate}
          onUpdateOrders={updated => {
            const others = rawPosOrders.filter(o => (o.hotelId || 'hotel-1') !== menuHotelId);
            const merged = [...others, ...updated.map(o => ({ ...o, hotelId: menuHotelId }))];
            setRawPosOrders(merged);
            savePmsData({ posOrders: merged });
          }}
          onUpdateCheckins={updated => {
            const others = rawCheckins.filter(c => (c.hotelId || 'hotel-1') !== menuHotelId);
            const merged = [...others, ...updated.map(c => ({ ...c, hotelId: menuHotelId }))];
            setRawCheckins(merged);
            savePmsData({ checkins: merged });
          }}
          onBackToAdmin={
            isAuthenticated
              ? () => {
                  setPublicDigitalMenuHotelId(null);
                  const dest = getRoleBasePath(currentRole);
                  window.history.pushState({}, '', dest);
                }
              : undefined
          }
        />
      </div>
    );
  }

  // Standalone Direct Guest Booking & Check-In Portal (`/?hotelBooking=<id>` or `/book/<id>`)
  if (publicHotelBookingId !== null) {
    return renderPublicHotelBookingPage(false);
  }

  // Dedicated role-specific Login Page when visiting /superadmin, /admin, or /hotelowner without matching role session
  if (portalLoginMode !== null) {
    return (
      <div className="relative">
        <AppToastOverlay />
        <LoginView
          onLoginSuccess={handleLoginSuccess}
          portalMode={portalLoginMode}
          onSwitchPortal={handleSwitchPortalLogin}
          onAddAuditLog={handleAddAuditLogDirectly}
          packages={packages}
          systemWebsite={systemWebsite}
          activeSessionInfo={isAuthenticated ? { username: loggedInUser, role: currentRole } : null}
          onReturnToActiveSession={
            isAuthenticated
              ? () => {
                  setPortalLoginMode(null);
                  const dest = getRoleBasePath(currentRole);
                  window.history.pushState({}, '', dest);
                  syncStateFromLocation(dest, isAuthenticated, currentRole);
                }
              : undefined
          }
          onOnboardHotel={() => {
            setPortalLoginMode(null);
            if (isAuthenticated) {
              setIsPublicWebsiteForced(true);
            } else {
              setUnauthView('front-website');
            }
            setPublicSeoPage('home');
            window.history.pushState({}, '', '/?onboard=1');
          }}
        />
        <div className="absolute top-4 left-4 z-50">
          <button
            onClick={() => {
              setPortalLoginMode(null);
              if (isAuthenticated) {
                setIsPublicWebsiteForced(true);
              } else {
                setUnauthView('front-website');
              }
              window.history.pushState({}, '', '/');
            }}
            className="px-4 py-2 bg-[#1C140E] border border-luxury-gold-500/20 text-luxury-gold-400 font-bold text-xs rounded-xl hover:bg-black/80 transition-colors cursor-pointer"
          >
            ← Back to Public Website
          </button>
        </div>
      </div>
    );
  }

  if (isRedeemingPosHandoff) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center">
        <div className="text-center space-y-2">
          <RefreshCw className="w-7 h-7 text-[color:var(--ds-accent,#C49A3A)] animate-spin mx-auto" />
          <p className="text-xs font-bold text-[color:var(--ds-primary,#17120F)]">Opening DirectStay POS Terminal...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || (isPublicWebsiteForced && publicHotelBookingId === null)) {
    if (unauthView === 'front-website' || isPublicWebsiteForced) {
      return (
        <div className="relative">
          <AppToastOverlay />
          {isAuthenticated && isPublicWebsiteForced && (
            <div className="fixed bottom-6 left-6 z-[60] bg-[#1C140E]/95 backdrop-blur-md border border-luxury-gold-500/40 px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-3 text-xs text-luxury-beige-100">
              <div className="flex items-center gap-2 font-mono">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span><strong>{loggedInUser}</strong> ({currentRole})</span>
              </div>
              <button
                onClick={() => {
                  setIsPublicWebsiteForced(false);
                  const dest = getRoleBasePath(currentRole);
                  window.history.pushState({}, '', dest);
                  syncStateFromLocation(dest, isAuthenticated, currentRole);
                }}
                className="px-3 py-1 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold rounded-lg transition-all cursor-pointer"
              >
                Open {currentRole} Dashboard →
              </button>
            </div>
          )}

          {isPrototypeWebsite ? (
            <FrontWebsitePrototype
              onOnboardComplete={handleOnboardComplete}
              onNavigateToLogin={() => {
                setIsPublicWebsiteForced(false);
                setPortalLoginMode('general');
                setUnauthView('login');
                window.history.pushState({}, '', '/login');
              }}
              systemWebsite={systemWebsite}
              heroImageReady={isAuthenticated || publicWebsiteConfigReady}
              customPages={customPages}
              activeSeoPage={publicSeoPage}
              activeBlogSlug={selectedBlogSlug}
              onNavigateSeoPage={(pageKey, blogSlug) => {
                let targetPath = PUBLIC_SEO_PAGES[pageKey]?.path || '/';
                if (pageKey === 'blog-article' && blogSlug) {
                  targetPath = `/blog/${blogSlug}/`;
                  setSelectedBlogSlug(blogSlug);
                } else if (pageKey === 'blog') {
                  setSelectedBlogSlug(null);
                }
                setPublicSeoPage(pageKey);
                window.history.pushState({}, '', targetPath);
                if (!['features', 'pricing', 'about', 'contact'].includes(pageKey)) {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
                if (pageKey === 'pricing') {
                  trackSeoConversionEvent('pricing_page_view', { pagePath: targetPath });
                }
              }}
            />
          ) : (
            <FrontWebsite 
              onOnboardComplete={handleOnboardComplete} 
              onNavigateToLogin={() => {
                setIsPublicWebsiteForced(false);
                setPortalLoginMode('general');
                setUnauthView('login');
                window.history.pushState({}, '', '/login');
              }} 
              systemWebsite={systemWebsite}
              heroImageReady={isAuthenticated || publicWebsiteConfigReady}
              customPages={customPages}
              packages={packages}
              activeSeoPage={publicSeoPage}
              activeBlogSlug={selectedBlogSlug}
              onNavigateSeoPage={(pageKey, blogSlug) => {
                let targetPath = PUBLIC_SEO_PAGES[pageKey]?.path || '/';
                if (pageKey === 'blog-article' && blogSlug) {
                  targetPath = `/blog/${blogSlug}/`;
                  setSelectedBlogSlug(blogSlug);
                } else if (pageKey === 'blog') {
                  setSelectedBlogSlug(null);
                }
                setPublicSeoPage(pageKey);
                window.history.pushState({}, '', targetPath);
                window.scrollTo({ top: 0, behavior: 'smooth' });
                if (pageKey === 'pricing') {
                  trackSeoConversionEvent('pricing_page_view', { pagePath: targetPath });
                }
              }}
            />
          )}
        </div>
      );
    }
    return (
      <div className="relative">
        <AppToastOverlay />
        <LoginView
          onLoginSuccess={handleLoginSuccess}
          portalMode="general"
          onSwitchPortal={handleSwitchPortalLogin}
          onAddAuditLog={handleAddAuditLogDirectly}
          packages={packages}
          systemWebsite={systemWebsite}
          onOnboardHotel={() => {
            setPortalLoginMode(null);
            setUnauthView('front-website');
            setPublicSeoPage('home');
            window.history.pushState({}, '', '/?onboard=1');
          }}
        />
        <div className="absolute top-4 left-4 z-50">
          <button
            onClick={() => {
              setUnauthView('front-website');
              window.history.pushState({}, '', '/');
            }}
            className="px-4 py-2 bg-[#1C140E] border border-luxury-gold-500/20 text-luxury-gold-400 font-bold text-xs rounded-xl hover:bg-black/80 transition-colors cursor-pointer"
          >
            ← Back to Public Website
          </button>
        </div>
      </div>
    );
  }
  return null;
}
