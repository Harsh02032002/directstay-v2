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
}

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
  ];
}
