import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Building2 } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import type { PosOrderRecord } from '@directstay/shared/types/hub';
import { usePosModule } from '../context';

const GENERIC_NAMES = new Set(['Walk-in Guest', 'Walk-in Customer', 'Guest', 'Counter Guest', 'Dine-In Guest']);
const GSTIN_RE = /^[0-9]{2}[A-Z0-9]{10}[0-9A-Z]{3}$/;

type Fields = { customerName: string; companyName: string; customerGstin: string; customerAddress: string; tourNo: string };

const fieldsOf = (o: PosOrderRecord): Fields => ({
  customerName: o.customerName && !GENERIC_NAMES.has(o.customerName) ? o.customerName : '',
  companyName: o.companyName || '',
  customerGstin: o.customerGstin || '',
  customerAddress: o.customerAddress || '',
  tourNo: o.tourNo || '',
});

/**
 * Optional "Customer & GST Invoice Details" for an order that is already placed (e.g. a dine-in table that asks
 * for a company GST bill at payment time). Saves the details on the POS order; the A4 Tax Invoice prints them.
 * Amounts and tax are not touched.
 */
export const PosOrderGstDetails: React.FC<{ order: PosOrderRecord; onSaved: (o: PosOrderRecord) => void }> = ({ order, onSaved }) => {
  const { onUpdatePosOrder, onAddAuditLog, loggedInUser } = usePosModule();
  const initial = fieldsOf(order);
  const [f, setF] = useState<Fields>(initial);
  const [open, setOpen] = useState(Boolean(initial.companyName || initial.customerGstin || initial.customerAddress || initial.tourNo));
  useEffect(() => setF(fieldsOf(order)), [order.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const gstin = f.customerGstin.trim().toUpperCase();
  const gstinLooksWrong = gstin.length > 0 && !GSTIN_RE.test(gstin);
  const dirty = (Object.keys(f) as (keyof Fields)[]).some((k) => f[k].trim() !== initial[k].trim());

  const save = () => {
    if (!onUpdatePosOrder) return;
    const updated: PosOrderRecord = {
      ...order,
      customerName: f.customerName.trim() || order.customerName,
      companyName: f.companyName.trim() || undefined,
      customerGstin: gstin || undefined,
      customerAddress: f.customerAddress.trim() || undefined,
      tourNo: f.tourNo.trim() || undefined,
    };
    onUpdatePosOrder(updated);
    onAddAuditLog?.(
      'POS Invoice Details Updated',
      `Order ${order.orderNumber}: customer / GST invoice details updated by ${loggedInUser || 'staff'}${updated.companyName ? ` (Company: ${updated.companyName})` : ''}.`
    );
    onSaved(updated);
    showToast('Invoice details saved. They will print on the A4 Tax Invoice.', 'success');
  };

  const input = (key: keyof Fields, placeholder: string, extra = '') => (
    <input
      type="text"
      value={f[key]}
      onChange={(e) => setF((p) => ({ ...p, [key]: key === 'customerGstin' ? e.target.value.toUpperCase() : e.target.value }))}
      placeholder={placeholder}
      data-testid={`pos-gst-details-${key}`}
      className={`px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs ${extra}`}
    />
  );

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50" data-testid="pos-order-gst-details">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-3 py-2 text-left cursor-pointer"
      >
        <span className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
          <Building2 className="w-3.5 h-3.5 text-amber-600" /> Customer &amp; GST Invoice Details
          <span className="normal-case font-semibold text-slate-400 tracking-normal">(optional)</span>
        </span>
        {open ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
      </button>
      {open && (
        <div className="px-3 pb-3 space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {input('customerName', 'Customer / Party Name')}
            {input('companyName', 'Company Name')}
            {input('customerGstin', 'GSTIN (e.g. 10AAACB1111C1Z2)', 'font-mono')}
            {input('tourNo', 'Tour No.')}
            {input('customerAddress', 'Address', 'sm:col-span-2')}
          </div>
          {gstinLooksWrong && <p className="text-[10px] font-semibold text-amber-700">GSTIN should be 15 characters, like 10AAACB1111C1Z2. Please check.</p>}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={save}
              disabled={!dirty}
              data-testid="pos-gst-details-save"
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Save Details
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
