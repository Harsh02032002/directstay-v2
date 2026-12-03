import React from 'react';
import { savePmsData } from '../../../data/dummyData';
import { showToast } from '@directstay/shared/lib/toast';
import { Booking, HotelSettings, Hotel } from '@directstay/shared/types/pms';
import { HotelPublicBookingPage } from '../lazyScreens';
import { getRoleBasePath } from '../routingAndSnapshots';
import { useAppShell } from '../context';
import { AppToastOverlay } from './AppToastOverlay';

export const AppEmbeddedPublicBookingPage: React.FC = () => {
  const {
    hotels,
    selectedHotelId,
    setOwnerSubTab,
    publicHotelBookingId,
    setPublicHotelBookingId,
    setIsPublicWebsiteForced,
    isAuthenticated,
    loggedInUser,
    setUnauthView,
    rawRooms,
    rawBookings,
    setRawBookings,
    setFrontDeskSubTab,
    setActiveTab,
    currentRole,
    emitNotification,
    syncStateFromLocation,
    hotelSettings,
    handleAddAuditLogDirectly,
  } = useAppShell();
  const embedded = true;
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
    void _targetSettings;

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
