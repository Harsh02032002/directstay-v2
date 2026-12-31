import { formatDateLabel } from '../billing/billCalculator';

/** Printed instead of room / check-in / nights on the invoice of a hall booking. */
export interface EventBillInfo {
  hallName: string;
  eventLabel: string;
  eventDate: string; // yyyy-mm-dd
  /** Last day of a booking over several days (yyyy-mm-dd). */
  eventEndDate?: string;
  days?: number;
  timing: string;
  guests: number;
  /** Food menu / dishes chosen for the event (free text). */
  menu?: string;
  /** Remarks: decoration, DJ, sound, special requests. */
  remarks?: string;
}

const oneLine = (v?: string) => String(v || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean).join(', ');

/** [label, value] rows for the "details" box of an event invoice. */
export function eventBillRows(e: EventBillInfo): Array<[string, string]> {
  return [
    ['Hall', e.hallName],
    ['Event', e.eventLabel],
    [
      'Event Date',
      e.eventEndDate && e.eventEndDate > e.eventDate
        ? `${formatDateLabel(e.eventDate) || e.eventDate} to ${formatDateLabel(e.eventEndDate) || e.eventEndDate}${
            (e.days || 0) > 1 ? ` (${e.days} days)` : ''
          }`
        : formatDateLabel(e.eventDate) || e.eventDate,
    ],
    ['Timing', e.timing],
    ['Guests', e.guests > 0 ? String(e.guests) : ''],
    ['Menu', oneLine(e.menu)],
    ['Remarks', oneLine(e.remarks)],
  ];
}
