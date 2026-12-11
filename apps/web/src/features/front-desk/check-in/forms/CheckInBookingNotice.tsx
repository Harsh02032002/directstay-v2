import React from 'react';
import { showToast } from '@directstay/shared/lib/toast';
import { formatDdmmyyyy } from '../utils/checkInDates';
import type { ScreenModel } from '../types';

export default function CheckInBookingNotice({ model }: { model: ScreenModel }) {
  const {
    inlineBookingSuccess, onSwitchTab, activeSessionBookingId, checkInIntentRef,
    setActiveSessionBookingId, activeSessionCategoryRef, setSelectedBooking, setInlineBookingSuccess,
    setWalkInIdSeed,
  } = model;

  return (
    <>
              {inlineBookingSuccess && (
                <div className="bg-emerald-50 border-2 border-emerald-400 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs animate-fade-in no-print">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-mono font-bold uppercase">
                        ✓ Confirmed by Server
                      </span>
                      <span className="text-sm font-serif font-bold text-emerald-950">
                        {inlineBookingSuccess.actionLabel} — #{inlineBookingSuccess.id}
                      </span>
                    </div>
                    <p className="text-xs text-emerald-900 font-mono">
                      Guest: <strong>{inlineBookingSuccess.guestName}</strong> • Room(s):{' '}
                      <strong>{inlineBookingSuccess.roomsLabel}</strong> • Stay:{' '}
                      <strong>
                        {formatDdmmyyyy(inlineBookingSuccess.checkInDate)} → {formatDdmmyyyy(inlineBookingSuccess.checkOutDate)}
                      </strong>{' '}
                      • Total: <strong>₹{inlineBookingSuccess.totalAmount.toLocaleString('en-IN')}</strong> • Paid:{' '}
                      <strong>₹{inlineBookingSuccess.paidAmount.toLocaleString('en-IN')}</strong> ({inlineBookingSuccess.status})
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {onSwitchTab && (
                      <button
                        type="button"
                        onClick={() => {
                          const isEventCat = inlineBookingSuccess.bookingCategory === 'event';
                          const isGroupCat = inlineBookingSuccess.bookingCategory === 'group';
                          if (inlineBookingSuccess.status === 'Checked-In' && !isEventCat && !isGroupCat) {
                            onSwitchTab('inhouse');
                            try {
                              window.history.pushState({}, '', '/admin/frontDesk/inhouse');
                            } catch {}
                            return;
                          }
                          const targetSeg = isEventCat ? 'Event / Banquet' : isGroupCat ? 'Group' : 'All';
                          try {
                            sessionStorage.setItem('pms_reservation_segment', targetSeg);
                            window.dispatchEvent(
                              new CustomEvent('directstay:reservation-nav', {
                                detail: { openModal: false, segment: targetSeg },
                              })
                            );
                            window.history.pushState({}, '', '/admin/frontDesk/reservations');
                          } catch {}
                          onSwitchTab('reservations');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[color:var(--ds-primary,#17120F)] text-[#F3D078] border border-[color:var(--ds-accent,#C49A3A)]/60 text-xs font-bold hover:bg-[#2A201A] cursor-pointer shadow-xs"
                      >
                        {inlineBookingSuccess.bookingCategory === 'event'
                          ? 'View in Event Bookings →'
                          : inlineBookingSuccess.bookingCategory === 'group'
                          ? 'View in Group Bookings →'
                          : inlineBookingSuccess.status === 'Checked-In'
                          ? 'View in In-House Guests →'
                          : 'View in Reservation List →'}
                      </button>
                    )}
                    {activeSessionBookingId && inlineBookingSuccess.status !== 'Checked-In' && (
                      <button
                        type="button"
                        onClick={() => {
                          checkInIntentRef.current = null;
                          setActiveSessionBookingId(null);
                          activeSessionCategoryRef.current = '';
                          setSelectedBooking(null);
                          setInlineBookingSuccess(null);
                          setWalkInIdSeed(Number(String(Date.now()).slice(-6)) + 1);
                          showToast('Started a fresh booking session. Previous Draft/Waitlist stays saved.', 'info');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#FDF8ED] border border-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-accent-dark,#8B691E)] text-xs font-bold hover:bg-[#F6E9C8] cursor-pointer"
                      >
                        + Start Fresh Booking
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setInlineBookingSuccess(null)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-900 text-xs font-bold hover:bg-emerald-100 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}
    </>
  );
}
