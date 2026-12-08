import type { Booking } from '@directstay/shared/types/pms';

/**
 * "Edit" on a reservation opens the full Check-In form filled with the booking (like Edit on an in-house guest).
 * There, "Confirm Reservation Only" updates this same booking without checking the guest in. Bookings that are
 * already checked in, finished or cancelled keep the small Edit Booking form.
 */
export function openReservationEdit(
  bk: Booking | null | undefined,
  opts: { onCheckIn?: (booking: Booking) => void; handleEditClick: (booking: Booking) => void; isStandaloneCheckin?: boolean }
): void {
  if (!bk) return;
  const st = String(bk.status || '').toLowerCase().replace(/[\s_-]/g, '');
  const editableOnCheckInForm =
    Boolean(opts.onCheckIn) &&
    !opts.isStandaloneCheckin &&
    !bk.isCheckedIn &&
    !(bk as any).isCompleted &&
    !['cancelled', 'checkedout', 'completed', 'noshow', 'checkedin'].includes(st);
  if (editableOnCheckInForm) opts.onCheckIn!(bk);
  else opts.handleEditClick(bk);
}
