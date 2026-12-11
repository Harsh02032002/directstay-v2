import React, { useMemo } from 'react';
import { Booking } from '@directstay/shared/types/pms';
import { Trash2, Check, Printer, Receipt, Mail, Sparkles, Edit, Building2, Users, Globe, MoreVertical, LogIn, LogOut, ArrowLeftRight, CreditCard, Ban, UserX, Eye, Briefcase, UserCheck } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import { CanonicalReservationStatus, canPerformReservationAction, EnrichedReservationItem, formatShortHumanDate, getReservationRoomNumbers, getStatusPillClasses, OTA_BOOKING_SOURCES, ReservationSegment, resolveCanonicalStatus } from '../../reservationHelpers';
import { getTodayDateStr, getFutureDateStr } from '../utils/reservationDates';
import type { createReservationPaymentActions } from '../utils/createReservationPaymentActions';
import { openReservationEdit } from '../utils/openReservationEdit';

export function useReservationPresentation(model: ReturnType<typeof createReservationPaymentActions>) {
  const {
    noShowModalTarget, currentRole, setNoShowModalTarget, noShowReasonInput, bookings, onUpdateBookings,
    onUpdateRooms, rooms, onAddAuditLog, openMenuId, onCheckIn, onCascadeDeleteGuest, setOpenMenuId,
    setDeleteGuestTarget, setViewingReservationItem, handleEditClick, handleQuickConfirmStatus,
    executeCheckInWithHousekeepingGuard, handleOpenCheckOutAction, handleOpenRoomChangeModal,
    handleOpenPaymentModal, handleGenerateOrViewInvoice, handlePrintFilledGrc,
    handleSendBookingEmailAction, setNoShowReasonInput, handleCancelReservation, onMoveToDeletedFolder,
    onUpdateCheckins, checkins, dateFilterType, filterSingleDate, filterStartDate, filterEndDate,
    roomType,
  } = model;

  const handleConfirmMarkNoShow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noShowModalTarget) return;
    const item = noShowModalTarget;
    const bk = item.booking;
    if (!canPerformReservationAction('noShow', item.canonicalStatus, currentRole)) {
      showToast(`Cannot mark a ${item.canonicalStatus} booking as No-Show.`, 'error');
      setNoShowModalTarget(null);
      return;
    }

    const todayStr = getTodayDateStr();
    const updatedBk: Booking = {
      ...bk,
      status: 'No-Show',
      isCheckedIn: false,
      noShowReason: noShowReasonInput.trim() || 'Guest did not arrive',
      noShowMarkedAt: new Date().toISOString(),
      notes: `${bk.notes ? bk.notes + ' • ' : ''}[No-Show: ${noShowReasonInput.trim() || 'Did not arrive'}]`,
    };
    const updatedList = bookings.map(b => (b.id === bk.id ? updatedBk : b));
    onUpdateBookings(updatedList);

    if (item.roomNumbers.length > 0) {
      onUpdateRooms(
        rooms.map(r => {
          const rNum = String(r.number).trim();
          if (!item.roomNumbers.includes(rNum)) return r;
          const stillReserved = updatedList.some(
            other =>
              other.id !== bk.id &&
              !['Cancelled', 'No-Show', 'Checked-Out'].includes(resolveCanonicalStatus(other, undefined, todayStr)) &&
              getReservationRoomNumbers(other).includes(rNum) &&
              other.checkInDate <= todayStr &&
              (other.checkOutDate || getFutureDateStr(1, other.checkInDate)) > todayStr
          );
          if (!stillReserved && r.status === 'Reserved') {
            return { ...r, status: 'Available' as const };
          }
          return r;
        })
      );
    }

    onAddAuditLog?.(
      'Marked No-Show',
      `Marked reservation #${bk.id} (${bk.guestName}, Room ${item.roomNumbers.join(', ')}) as No-Show. Reason: ${noShowReasonInput}`
    );
    showToast(`Reservation #${bk.id} marked as No-Show and room availability released.`, 'success');
    setNoShowModalTarget(null);
  };

  const renderSourceIconBadge = (source: string, primarySegment: ReservationSegment) => {
    const lower = String(source || '').toLowerCase();
    if (primarySegment === 'Event / Banquet') {
      return (
        <div className="w-7 h-7 rounded-lg bg-purple-900 text-[#F3D078] flex items-center justify-center shrink-0 shadow-2xs">
          <Sparkles className="w-3.5 h-3.5" />
        </div>
      );
    }
    if (primarySegment === 'Corporate' || lower === 'corporate') {
      return (
        <div className="w-7 h-7 rounded-lg bg-[#1E1610] text-[#F3D078] flex items-center justify-center shrink-0 shadow-2xs">
          <Building2 className="w-3.5 h-3.5" />
        </div>
      );
    }
    if (primarySegment === 'Travel Agent' || lower === 'travel agent') {
      return (
        <div className="w-7 h-7 rounded-lg bg-[#1E1610] text-[#F3D078] flex items-center justify-center shrink-0 shadow-2xs">
          <Briefcase className="w-3.5 h-3.5" />
        </div>
      );
    }
    if (primarySegment === 'OTA' || OTA_BOOKING_SOURCES.some(o => o.toLowerCase() === lower) || lower === 'website') {
      return (
        <div className="w-7 h-7 rounded-lg bg-[#1E1610] text-[#F3D078] flex items-center justify-center shrink-0 shadow-2xs">
          <Globe className="w-3.5 h-3.5" />
        </div>
      );
    }
    if (primarySegment === 'Group') {
      return (
        <div className="w-7 h-7 rounded-lg bg-[#1E1610] text-[#F3D078] flex items-center justify-center shrink-0 shadow-2xs">
          <Users className="w-3.5 h-3.5" />
        </div>
      );
    }
    return (
      <div className="w-7 h-7 rounded-lg bg-[#1E1610] text-white flex items-center justify-center shrink-0 shadow-2xs">
        <UserCheck className="w-3.5 h-3.5" />
      </div>
    );
  };

  const renderStatusPill = (status: CanonicalReservationStatus) => {
    const cls = getStatusPillClasses(status);
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-bold border whitespace-nowrap ${cls.badge}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${cls.dot}`} />
        {status}
      </span>
    );
  };

  const renderActionDropdownMenu = (item: EnrichedReservationItem) => {
    const bk = item.booking;
    const st = item.canonicalStatus;
    const isOpen = openMenuId === bk.id;
    const canCheckIn = canPerformReservationAction('checkIn', st, currentRole) && Boolean(onCheckIn);
    const canCheckOut = canPerformReservationAction('checkOut', st, currentRole);
    const canRoomChange = canPerformReservationAction('roomChange', st, currentRole);
    const canPay = canPerformReservationAction('payment', st, currentRole);
    const canCancel = canPerformReservationAction('cancel', st, currentRole);
    const canNoShow = canPerformReservationAction('noShow', st, currentRole);

    const canDirectDelete =
      Boolean(onCascadeDeleteGuest) &&
      (currentRole === 'Admin' || currentRole === 'SuperAdmin' || currentRole === 'Manager');

    return (
      <div className="relative inline-flex items-center gap-1 text-left" data-res-action-menu>
        {canDirectDelete && (
          <button
            type="button"
            onClick={e => {
              e.stopPropagation();
              setOpenMenuId(null);
              setDeleteGuestTarget({
                bookingId: bk.id,
                checkinId: item.linkedCheckin?.id,
                bookingRef: bk.id,
                guestName: bk.guestName,
                mobile: bk.mobile,
                roomNumbers: getReservationRoomNumbers(bk),
                contextLabel:
                  item.primarySegment === 'Event / Banquet'
                    ? 'Event Booking & Guest Data'
                    : item.primarySegment === 'Group'
                    ? 'Group Booking & Guest Data'
                    : 'Reservation & Guest Data',
              });
            }}
            className="w-8 h-8 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 hover:border-rose-600 flex items-center justify-center transition-colors cursor-pointer"
            title="Delete Booking Permanently"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={e => {
            e.stopPropagation();
            setOpenMenuId(isOpen ? null : bk.id);
          }}
          className="w-8 h-8 rounded-lg hover:bg-luxury-beige-100 border border-transparent hover:border-luxury-brown-200 flex items-center justify-center text-luxury-brown-700 transition-colors cursor-pointer"
          title="Reservation Actions"
        >
          <MoreVertical className="w-4 h-4" />
        </button>

        {isOpen && (
          <div
            onClick={e => e.stopPropagation()}
            className="absolute right-0 mt-1.5 w-52 bg-white rounded-xl shadow-2xl border border-luxury-brown-200/80 py-1.5 z-50 text-xs font-semibold text-slate-700 animate-fadeIn"
          >
            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                setViewingReservationItem(item);
              }}
              className="w-full px-3.5 py-2 text-left hover:bg-[#FFFDF7] flex items-center gap-2.5 text-luxury-brown-950 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" />
              <span>View Details &amp; Folio</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                openReservationEdit(bk, { onCheckIn, handleEditClick, isStandaloneCheckin: Boolean(item.isStandaloneCheckin) });
              }}
              className="w-full px-3.5 py-2 text-left hover:bg-[#FFFDF7] flex items-center gap-2.5 text-luxury-brown-950 cursor-pointer"
            >
              <Edit className="w-3.5 h-3.5 text-sky-600" />
              <span>Edit Reservation</span>
            </button>

            {st === 'Draft' && !item.isStandaloneCheckin && (
              <button
                type="button"
                onClick={() => {
                  setOpenMenuId(null);
                  handleQuickConfirmStatus(bk);
                }}
                className="w-full px-3.5 py-2 text-left hover:bg-sky-50 flex items-center gap-2.5 text-sky-700 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Mark Confirmed</span>
              </button>
            )}

            {canCheckIn && (
              <button
                type="button"
                onClick={() => {
                  setOpenMenuId(null);
                  executeCheckInWithHousekeepingGuard(item);
                }}
                className="w-full px-3.5 py-2 text-left hover:bg-emerald-50 flex items-center gap-2.5 text-emerald-700 font-bold cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Check-In Guest</span>
              </button>
            )}

            {canCheckOut && (
              <button
                type="button"
                onClick={() => {
                  setOpenMenuId(null);
                  handleOpenCheckOutAction(item);
                }}
                className="w-full px-3.5 py-2 text-left hover:bg-teal-50 flex items-center gap-2.5 text-teal-800 font-bold cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Check-Out &amp; Settle</span>
              </button>
            )}

            {canRoomChange && (
              <button
                type="button"
                onClick={() => {
                  setOpenMenuId(null);
                  handleOpenRoomChangeModal(item);
                }}
                className="w-full px-3.5 py-2 text-left hover:bg-indigo-50 flex items-center gap-2.5 text-indigo-700 cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>Room Change</span>
              </button>
            )}

            {canPay && (
              <button
                type="button"
                onClick={() => {
                  setOpenMenuId(null);
                  handleOpenPaymentModal(item);
                }}
                className="w-full px-3.5 py-2 text-left hover:bg-amber-50/80 flex items-center gap-2.5 text-[color:var(--ds-accent-dark,#8B691E)] cursor-pointer"
              >
                <CreditCard className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" />
                <span>Record Payment</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                handleGenerateOrViewInvoice(bk);
              }}
              className="w-full px-3.5 py-2 text-left hover:bg-[#FFFDF7] flex items-center gap-2.5 text-slate-800 cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" />
              <span>{item.linkedInvoice ? 'View GST Invoice' : 'Generate Invoice'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                handlePrintFilledGrc(item);
              }}
              className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 text-slate-700 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500" />
              <span>Print Guest GRC</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                void handleSendBookingEmailAction(
                  bk,
                  st === 'Cancelled' ? 'booking_cancelled' : 'booking_confirmation',
                  true
                );
              }}
              className="w-full px-3.5 py-2 text-left hover:bg-blue-50 flex items-center gap-2.5 text-blue-700 cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5 text-blue-600" />
              <span>Send Booking Email</span>
            </button>

            {(canNoShow || canCancel) && <div className="my-1 border-t border-slate-100" />}

            {canNoShow && !item.isStandaloneCheckin && (
              <button
                type="button"
                onClick={() => {
                  setOpenMenuId(null);
                  setNoShowModalTarget(item);
                  setNoShowReasonInput('Guest failed to arrive before cut-off time');
                }}
                className="w-full px-3.5 py-2 text-left hover:bg-amber-50 flex items-center gap-2.5 text-amber-800 cursor-pointer"
              >
                <UserX className="w-3.5 h-3.5" />
                <span>Mark No-Show</span>
              </button>
            )}

            {canCancel && !item.isStandaloneCheckin && (
              <button
                type="button"
                onClick={() => {
                  setOpenMenuId(null);
                  handleCancelReservation(bk.id, bk.guestName);
                }}
                className="w-full px-3.5 py-2 text-left hover:bg-rose-50 flex items-center gap-2.5 text-rose-700 cursor-pointer"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>Cancel &amp; Refund</span>
              </button>
            )}

            {(currentRole === 'Admin' || currentRole === 'SuperAdmin' || currentRole === 'Manager') && (
              <button
                type="button"
                onClick={() => {
                  setOpenMenuId(null);
                  const recordLabel = item.isStandaloneCheckin ? 'walk-in / stay' : 'booking';
                  const recordId = item.linkedCheckin?.id || bk.id;
                  if (window.confirm(`Move ${recordLabel} #${recordId} (${bk.guestName}) to Deleted Folder? It can be restored later.`)) {
                    if (onMoveToDeletedFolder) {
                      if (item.isStandaloneCheckin && item.linkedCheckin) {
                        onMoveToDeletedFolder({
                          itemType: 'Guest',
                          itemId: item.linkedCheckin.id,
                          title: `Walk-in #${item.linkedCheckin.id} (Room ${item.displayRoomsLabel || bk.roomNumber || 'Auto'})`,
                          guestName: bk.guestName,
                          roomNumber: item.displayRoomsLabel || bk.roomNumber,
                          amount: bk.bookingAmount || (item.financials as any)?.totalPayable || (item.financials as any)?.totalAmount || 0,
                          reason: 'Moved to Deleted Folder from Reservations List',
                          data: item.linkedCheckin,
                        });
                      } else {
                        onMoveToDeletedFolder({
                          itemType: 'Booking',
                          itemId: bk.id,
                          title: `Booking #${bk.id} (${bk.roomType} - Room ${bk.roomNumber || 'Auto'})`,
                          guestName: bk.guestName,
                          roomNumber: bk.roomNumber,
                          amount: bk.bookingAmount || (item.financials as any)?.totalPayable || (item.financials as any)?.totalAmount || 0,
                          reason: 'Moved to Deleted Folder from Reservations List',
                          data: bk,
                          metadata: item.linkedCheckin ? { linkedCheckin: item.linkedCheckin } : undefined,
                        } as any);
                      }
                    }
                    const rmNums = getReservationRoomNumbers(bk);
                    if (rmNums.length > 0) {
                      onUpdateRooms(
                        rooms.map(r =>
                          rmNums.includes(String(r.number).trim()) && (r.status === 'Reserved' || (r.status === 'Occupied' && st !== 'Checked-Out'))
                            ? { ...r, status: 'Available' as const }
                            : r
                        )
                      );
                    }
                    if (bookings.some(b => b.id === bk.id)) {
                      onUpdateBookings(bookings.filter(b => b.id !== bk.id));
                    }
                    if (onUpdateCheckins && (item.linkedCheckin || checkins.length > 0)) {
                      const targetCheckinId = item.linkedCheckin?.id || bk.id;
                      const targetGrpId = item.linkedCheckin?.groupBookingId || bk.groupBookingId;
                      onUpdateCheckins(
                        checkins.filter(c => {
                          if (c.id === targetCheckinId) return false;
                          if (targetGrpId && c.groupBookingId === targetGrpId) return false;
                          if (c.bookingId && c.bookingId === bk.id) return false;
                          if (c.id === bk.id) return false;
                          return true;
                        })
                      );
                    }
                    if (onAddAuditLog) {
                      onAddAuditLog(
                        'Record Moved to Deleted Folder',
                        `${recordLabel.toUpperCase()} #${recordId} (${bk.guestName}, Room ${item.displayRoomsLabel || bk.roomNumber}) moved to Deleted Folder.`
                      );
                    }
                  }
                }}
                className="w-full px-3.5 py-2 text-left hover:bg-rose-50 flex items-center gap-2.5 text-slate-500 hover:text-rose-700 cursor-pointer border-t border-slate-100 mt-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Move to Trash</span>
              </button>
            )}

            {onCascadeDeleteGuest && (
              <button
                type="button"
                onClick={() => {
                  setOpenMenuId(null);
                  setDeleteGuestTarget({
                    bookingId: bk.id,
                    checkinId: item.linkedCheckin?.id,
                    bookingRef: bk.id,
                    guestName: bk.guestName,
                    mobile: bk.mobile,
                    roomNumbers: getReservationRoomNumbers(bk),
                    contextLabel: 'Reservation & Guest Data',
                  });
                }}
                className="w-full px-3.5 py-2 text-left hover:bg-rose-600 hover:text-white flex items-center gap-2.5 text-rose-700 font-bold cursor-pointer border-t border-rose-100"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Permanently (All Data)</span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const datePillSummaryLabel = useMemo(() => {
    if (dateFilterType === 'All') return 'All Dates';
    if (dateFilterType === 'Today') return `Today (${formatShortHumanDate(getTodayDateStr())})`;
    if (dateFilterType === 'Yesterday') return `Yesterday (${formatShortHumanDate(getFutureDateStr(-1))})`;
    if (dateFilterType === 'This Month') return 'This Month';
    if (dateFilterType === 'Date') return formatShortHumanDate(filterSingleDate);
    return `${formatShortHumanDate(filterStartDate)} → ${filterEndDate ? formatShortHumanDate(filterEndDate) : '...'}`;
  }, [dateFilterType, filterSingleDate, filterStartDate, filterEndDate]);

  // Get available rooms matching selected category
  const suitableRooms = rooms.filter(r => r.category === roomType && (r.status === 'Available' || r.status === 'Reserved'));

  return {
    ...model,
    datePillSummaryLabel, renderSourceIconBadge, renderStatusPill, renderActionDropdownMenu,
    handleConfirmMarkNoShow,
  };
}
