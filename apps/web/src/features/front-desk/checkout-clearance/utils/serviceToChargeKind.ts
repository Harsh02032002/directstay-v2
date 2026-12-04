import { BillChargeKind } from '@directstay/shared/billing/billCalculator';

export function serviceToChargeKind(serviceType?: string, desc?: string): BillChargeKind {
  const sv = String(serviceType || '').toLowerCase();
  const d = String(desc || '').toLowerCase();
  if (sv.includes('damage') || sv.includes('fine') || d.includes('fine')) return 'fine';
  if (sv.includes('room service') || sv.includes('food')) return 'food';
  if (sv.includes('laundry')) return 'laundry';
  if (sv.includes('water')) return 'water';
  if (sv.includes('extra bed')) return 'extra_bed';
  if (d.includes('late check')) return 'late_checkout';
  if (d.includes('early check')) return 'early_checkin';
  return 'service';
}
