// SuperAdmin -> Hotel Properties -> "Make Invoice": records DirectStay's tax invoice for a payment a hotel has made
// for its current plan. Unlike "Renew", it does not change the hotel's plan, validity or approval status.
import React, { useMemo, useState } from 'react';
import { FileText, X } from 'lucide-react';
import type { Hotel, SaaSPackage, SubscriptionInvoice } from '@directstay/shared/types/pms';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

type Plan = SubscriptionInvoice['subscriptionPlan'];

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

const PLAN_PACKAGE_NAME: Record<Plan, string> = {
  Trial: 'DirectStay PMS (Free Trial)',
  Monthly: 'DirectStay PMS',
  HalfYearly: 'DirectStay PMS',
  Yearly: 'DirectStay PMS',
};

const PLAN_DAYS: Record<Plan, number> = { Trial: 7, Monthly: 30, HalfYearly: 182, Yearly: 365 };

function addDaysYmd(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return ymd;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Plan the invoice starts on. A hotel still on the free trial (e.g. a new website registration) pays for a real plan,
 * so take the plan it asked for in its payment request, else Yearly.
 */
function startingPlanOf(hotel: Hotel | null): Plan {
  const current = (hotel?.subscriptionPlan as Plan) || 'Yearly';
  if (current !== 'Trial') return current;
  const asked = String((hotel as any)?.renewalRequest?.requestedPlan || '') as Plan;
  return asked && asked !== 'Trial' && asked in PLAN_DAYS ? asked : 'Yearly';
}

function modulesOf(pkg?: SaaSPackage): string[] {
  const m: any = pkg?.modules;
  if (!m) {
    return ['Front Desk & Reservations', 'Billing & Invoices', 'Housekeeping', 'POS & Inventory', 'Reports', 'Android App'];
  }
  const out = ['Front Desk & Reservations'];
  if (m.invoices) out.push('Billing & Invoices');
  out.push('Housekeeping');
  if (m.pos || m.inventory) out.push('POS & Inventory');
  if (m.reports) out.push('Reports');
  if (m.ota) out.push('Channel Manager (OTA sync)');
  if (m.website) out.push('Direct Booking Website');
  out.push('Android App');
  return out;
}

/** Next DS-INV-<year>-NNNN number not used by any hotel's subscription invoice. */
function nextInvoiceNumber(hotels: Hotel[], year: number): string {
  const used = new Set<string>();
  let max = 0;
  for (const h of hotels || []) {
    for (const inv of (h as any)?.subscriptionInvoices || []) {
      const num = String(inv?.invoiceNumber || '');
      used.add(num);
      const m = num.match(new RegExp(`^DS-INV-${year}-(\\d+)$`));
      if (m) max = Math.max(max, Number(m[1]));
    }
  }
  let n = max + 1;
  while (used.has(`DS-INV-${year}-${String(n).padStart(4, '0')}`)) n += 1;
  return `DS-INV-${year}-${String(n).padStart(4, '0')}`;
}

export const CreateSubscriptionInvoiceModal: React.FC<{
  hotel: Hotel | null;
  hotels: Hotel[];
  packagesList?: SaaSPackage[];
  roomCount?: number;
  onClose: () => void;
  onSave: (updatedHotels: Hotel[], invoice: SubscriptionInvoice) => void;
}> = ({ hotel, hotels, packagesList, roomCount, onClose, onSave }) => {
  const pkg = useMemo(
    () => (packagesList || []).find((p) => p.id === (hotel as any)?.packageId),
    [packagesList, hotel]
  );
  const onTrial = ((hotel?.subscriptionPlan as Plan) || 'Yearly') === 'Trial';
  const startPlan = startingPlanOf(hotel);
  const [plan, setPlan] = useState<Plan>(startPlan);
  const [packageName, setPackageName] = useState<string>(pkg?.name || PLAN_PACKAGE_NAME[startPlan]);
  // Trial hotels: the paid plan starts today; others keep their current validity.
  const [validFrom, setValidFrom] = useState<string>(
    onTrial ? getTodayIst() : String(hotel?.trialStartDate || getTodayIst()).slice(0, 10)
  );
  const [validUntil, setValidUntil] = useState<string>(
    onTrial ? addDaysYmd(getTodayIst(), PLAN_DAYS[startPlan]) : String(hotel?.subscriptionEndDate || '').slice(0, 10)
  );
  const [validUntilEdited, setValidUntilEdited] = useState(false);

  // Changing the plan also changes the default item name; for a trial hotel also the end date (until it is typed in).
  const changePlan = (next: Plan) => {
    if (packageName === PLAN_PACKAGE_NAME[plan]) setPackageName(PLAN_PACKAGE_NAME[next]);
    if (onTrial && !validUntilEdited && validFrom) setValidUntil(addDaysYmd(validFrom, PLAN_DAYS[next]));
    setPlan(next);
  };
  const [amount, setAmount] = useState<string>(hotel?.subscriptionPrice ? String(hotel.subscriptionPrice) : '');
  const [gstRate, setGstRate] = useState<string>(String(pkg?.gstRate ?? 18));
  const [includesGst, setIncludesGst] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const calc = useMemo(() => {
    const amt = Math.max(0, Number(amount) || 0);
    const rate = Math.max(0, Number(gstRate) || 0);
    let base: number;
    let gst: number;
    if (includesGst && rate > 0) {
      base = round2(amt / (1 + rate / 100));
      gst = round2(amt - base);
    } else {
      base = round2(amt);
      gst = round2((base * rate) / 100);
    }
    const cgst = round2(gst / 2);
    return { rate, base, gst, cgst, sgst: round2(gst - cgst), total: round2(base + gst) };
  }, [amount, gstRate, includesGst]);

  if (!hotel) return null;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!(Number(amount) > 0)) return setError('Enter the amount the hotel paid.');
    if (!validFrom || !validUntil || validUntil < validFrom) return setError('Check the validity dates.');
    const today = getTodayIst();
    const invoice: SubscriptionInvoice = {
      id: `SUB-INV-${Date.now()}`,
      invoiceNumber: nextInvoiceNumber(hotels, Number(today.slice(0, 4))),
      hotelId: hotel.id,
      hotelName: hotel.name,
      ownerName: hotel.ownerName || '',
      hotelAddress: hotel.address || '',
      hotelPhone: hotel.phoneNumber || '',
      hotelEmail: hotel.emailAddress || '',
      hotelGst: hotel.gstNumber || '',
      packageId: (hotel as any).packageId || undefined,
      packageName: packageName.trim() || PLAN_PACKAGE_NAME[plan],
      subscriptionPlan: plan,
      roomCapacityLabel: roomCount && roomCount > 0 ? `${roomCount}` : pkg ? `Up to ${pkg.maxRooms}` : '',
      includedModules: modulesOf(pkg),
      validFrom,
      validUntil,
      baseAmount: calc.base,
      gstRate: calc.gst > 0 ? calc.rate : 0,
      gstAmount: calc.gst,
      cgstAmount: calc.cgst,
      sgstAmount: calc.sgst,
      totalAmount: calc.total,
      paymentMethod: paymentMethod.trim() || 'UPI',
      transactionReference: reference.trim(),
      paymentStatus: 'Paid',
      approvedBy: 'Super Admin',
      createdAt: today,
      notes: notes.trim(),
    };
    const updated = hotels.map((h) =>
      h.id === hotel.id
        ? { ...h, subscriptionInvoices: [invoice, ...(Array.isArray(h.subscriptionInvoices) ? h.subscriptionInvoices : [])] }
        : h
    );
    onSave(updated, invoice);
  };

  const field = 'w-full border border-luxury-brown-200 rounded-xl px-3 py-2 text-xs bg-white';
  const label = 'block text-[11px] font-bold text-luxury-brown-700 mb-1';

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center bg-black/60 p-4 overflow-y-auto">
      <form
        onSubmit={save}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-xl my-6 text-luxury-brown-950"
        aria-label="Make invoice"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-luxury-brown-100">
          <div>
            <h3 className="font-serif font-bold text-base flex items-center gap-2">
              <FileText className="w-4 h-4 text-luxury-gold-600" /> Make Invoice
            </h3>
            <p className="text-[11px] text-luxury-brown-500">
              {hotel.name}: invoice for a payment already received. Plan and validity are not changed.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-2 rounded-lg hover:bg-luxury-beige-50 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="sm:col-span-2">
            <span className={label}>Package / item name</span>
            <input className={field} value={packageName} onChange={(e) => setPackageName(e.target.value)} />
          </label>
          <label>
            <span className={label}>Plan</span>
            <select className={field} value={plan} onChange={(e) => changePlan(e.target.value as Plan)}>
              <option value="Monthly">Monthly</option>
              <option value="HalfYearly">6 Months</option>
              <option value="Yearly">Yearly</option>
              <option value="Trial">Free Trial</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label>
              <span className={label}>Valid from</span>
              <input type="date" className={field} value={validFrom} onChange={(e) => setValidFrom(e.target.value)} />
            </label>
            <label>
              <span className={label}>Valid until</span>
              <input type="date" className={field} value={validUntil} onChange={(e) => { setValidUntil(e.target.value); setValidUntilEdited(true); }} />
            </label>
          </div>
          <label>
            <span className={label}>Amount received (₹)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              className={`${field} font-mono font-bold`}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 5000"
            />
          </label>
          <label>
            <span className={label}>GST %</span>
            <input type="number" min="0" step="0.01" className={field} value={gstRate} onChange={(e) => setGstRate(e.target.value)} />
          </label>
          <label className="sm:col-span-2 flex items-center gap-2 text-xs">
            <input type="checkbox" checked={includesGst} onChange={(e) => setIncludesGst(e.target.checked)} />
            <span>Amount received already includes GST</span>
          </label>
          <label>
            <span className={label}>Payment mode</span>
            <input className={field} value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} placeholder="UPI (PhonePe)" />
          </label>
          <label>
            <span className={label}>UTR / Transaction ID</span>
            <input className={`${field} font-mono`} value={reference} onChange={(e) => setReference(e.target.value)} />
          </label>
          <label className="sm:col-span-2">
            <span className={label}>Note on invoice (optional)</span>
            <input className={field} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>

          <div className="sm:col-span-2 rounded-xl bg-luxury-beige-50 border border-luxury-brown-100 p-3 text-xs grid grid-cols-3 gap-2 font-mono">
            <div>
              <div className="text-[10px] text-luxury-brown-500">Subtotal</div>
              <b>₹{calc.base.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</b>
            </div>
            <div>
              <div className="text-[10px] text-luxury-brown-500">GST {calc.rate}%</div>
              <b>₹{calc.gst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</b>
            </div>
            <div>
              <div className="text-[10px] text-luxury-brown-500">Total</div>
              <b>₹{calc.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</b>
            </div>
          </div>
          {error && <p className="sm:col-span-2 text-xs font-bold text-rose-600">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 px-5 py-4 border-t border-luxury-brown-100">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-luxury-brown-200 text-xs font-bold cursor-pointer">
            Cancel
          </button>
          <button type="submit" className="px-4 py-2 rounded-xl bg-luxury-brown-900 hover:bg-luxury-brown-800 text-white text-xs font-bold cursor-pointer">
            Save & Open Invoice
          </button>
        </div>
      </form>
    </div>
  );
};
