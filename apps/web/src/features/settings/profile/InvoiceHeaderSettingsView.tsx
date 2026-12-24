import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, FileText, Save } from 'lucide-react';
import { Hotel } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { calculateBill, DEFAULT_BILL_SETTINGS } from '@directstay/shared/billing/billCalculator';
import { hotelToPrintHotel } from '@directstay/shared/billing/stayBilling';
import { renderInvoiceHtml } from '@directstay/shared/print/printTemplates';

interface Props {
  activeHotel: Hotel;
  onUpdateGlobalHotels: (hotels: Hotel[]) => void;
  onAddAuditLog?: (action: string, details: string) => void;
}

type Layout = 'standard' | 'split';

const LAYOUTS: Array<{ id: Layout; title: string; text: string }> = [
  {
    id: 'standard',
    title: 'Standard (centred)',
    text: 'Hotel name, address and phone in the centre. GST number in the title bar. This is the current bill.',
  },
  {
    id: 'split',
    title: 'Logo left, GST details right',
    text:
      'Room bill: logo, name, tagline, address and phone on the left; GSTIN, State Code, Room SAC, website and email on the right. ' +
      'Food bill: GSTIN top right, logo left, name in the centre, State Code / SAC / FSSAI bottom right.',
  },
];

const sampleRoomBill = () =>
  calculateBill({
    charges: [
      { id: 'r', kind: 'room', description: 'Room Charges @ 2,000.00', amount: 2000, date: '1 Night', roomNumber: '101', nights: 1, rate: 2000 },
    ],
    payments: [],
    gstEnabled: true,
    settings: { ...DEFAULT_BILL_SETTINGS },
  });

const sampleFoodBill = () =>
  calculateBill({
    charges: [{ id: 'f', kind: 'food', description: 'Food Bill — Order #POS-1001', amount: 500, date: 'Today', roomNumber: '101' }],
    payments: [],
    gstEnabled: true,
    settings: { ...DEFAULT_BILL_SETTINGS },
  });

/** Property Setup → Bill Header: how the hotel's room and food bills start. */
export default function InvoiceHeaderSettingsView({ activeHotel, onUpdateGlobalHotels, onAddAuditLog }: Props) {
  const h = activeHotel as Hotel;
  const [layout, setLayout] = useState<Layout>(h.invoiceHeaderLayout === 'split' ? 'split' : 'standard');
  const [tagline, setTagline] = useState(h.invoiceTagline || '');
  const [stateCode, setStateCode] = useState(h.invoiceStateCode || '');
  const [roomSac, setRoomSac] = useState(h.roomSacCode || '');
  const [foodSac, setFoodSac] = useState(h.foodSacCode || '');
  const [previewKind, setPreviewKind] = useState<'room' | 'food'>('room');

  useEffect(() => {
    setLayout(h.invoiceHeaderLayout === 'split' ? 'split' : 'standard');
    setTagline(h.invoiceTagline || '');
    setStateCode(h.invoiceStateCode || '');
    setRoomSac(h.roomSacCode || '');
    setFoodSac(h.foodSacCode || '');
  }, [h.id, h.invoiceHeaderLayout, h.invoiceTagline, h.invoiceStateCode, h.roomSacCode, h.foodSacCode]);

  const draft: Hotel = {
    ...h,
    invoiceHeaderLayout: layout,
    invoiceTagline: tagline.trim(),
    invoiceStateCode: stateCode.trim(),
    roomSacCode: roomSac.trim(),
    foodSacCode: foodSac.trim(),
  };

  const previewHtml = useMemo(() => {
    const isFood = previewKind === 'food';
    return renderInvoiceHtml({
      hotel: hotelToPrintHotel(draft as any),
      invoiceNumber: isFood ? 'SAMPLE-0001-F' : 'SAMPLE-0001',
      invoiceDate: 'Today',
      guestName: 'Sample Guest',
      roomLabel: '101',
      bill: isFood ? sampleFoodBill() : sampleRoomBill(),
      invoiceScope: isFood ? 'food_only' : undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewKind, layout, tagline, stateCode, roomSac, foodSac, h.id, h.name, h.logoUrl, h.address, h.phoneNumber, h.website, h.emailAddress, h.gstNumber, h.posFssaiNumber, h.posRestaurantName, h.posLogoUrl]);

  const save = () => {
    onUpdateGlobalHotels([draft]);
    onAddAuditLog?.(
      'Bill Header Updated',
      `Bill header set to ${layout === 'split' ? 'Logo left, GST details right' : 'Standard'}` +
        `${stateCode.trim() ? `, State Code ${stateCode.trim()}` : ''}${roomSac.trim() ? `, Room SAC ${roomSac.trim()}` : ''}` +
        `${foodSac.trim() ? `, Food SAC ${foodSac.trim()}` : ''}.`
    );
    showToast('Bill header saved. New bills and re-prints use it.', 'success', 4000, 'Bill Header');
  };

  const input = 'w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-200';

  return (
    <div className="bg-white border border-luxury-brown-100 rounded-3xl p-6 shadow-sm space-y-5" id="invoice-header-settings">
      <div>
        <h3 className="text-base font-extrabold text-luxury-brown-900 flex items-center gap-2">
          <FileText className="w-4 h-4" /> Bill Header
        </h3>
        <p className="text-xs text-luxury-brown-500 mt-1">
          How the top of your room bill and food bill looks. Hotel name, logo, address, phone, website and email come from
          Master Setup; GSTIN from Tax Setup; restaurant name, logo and FSSAI from POS settings. The bill body does not change.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-3" role="radiogroup" aria-label="Bill header style">
        {LAYOUTS.map((o) => {
          const on = layout === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={on}
              data-testid={`bill-header-${o.id}`}
              onClick={() => setLayout(o.id)}
              className={`text-left rounded-2xl border p-4 transition ${on ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200' : 'border-slate-200 hover:border-slate-300'}`}
            >
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm text-slate-900">{o.title}</span>
                {on && <CheckCircle2 className="w-4 h-4 text-emerald-600 ml-auto" />}
              </div>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">{o.text}</p>
            </button>
          );
        })}
      </div>

      <div className="grid sm:grid-cols-2 gap-3 text-xs">
        <label className="space-y-1">
          <span className="font-bold text-slate-700">Tagline (under the name)</span>
          <input className={input} value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="e.g. Comfort & Cuisine" />
        </label>
        <label className="space-y-1">
          <span className="font-bold text-slate-700">State Code</span>
          <input className={input} value={stateCode} onChange={(e) => setStateCode(e.target.value)} placeholder="e.g. 10, Bihar" />
        </label>
        <label className="space-y-1">
          <span className="font-bold text-slate-700">Room SAC Code (room bill)</span>
          <input className={input} value={roomSac} onChange={(e) => setRoomSac(e.target.value)} placeholder="e.g. 996311" />
        </label>
        <label className="space-y-1">
          <span className="font-bold text-slate-700">Food SAC Code (food bill)</span>
          <input className={input} value={foodSac} onChange={(e) => setFoodSac(e.target.value)} placeholder="e.g. 996331" />
        </label>
      </div>
      {layout === 'standard' && (tagline || stateCode || roomSac || foodSac) && (
        <p className="text-[11px] text-amber-700">Tagline, State Code and SAC codes print only with "Logo left, GST details right".</p>
      )}

      <div className="space-y-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-bold text-slate-700">Preview:</span>
          {(['room', 'food'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setPreviewKind(k)}
              className={`px-3 py-1 rounded-lg font-bold ${previewKind === k ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}
            >
              {k === 'room' ? 'Room bill' : 'Food bill'}
            </button>
          ))}
          <span className="text-slate-400">(sample amounts)</span>
        </div>
        <iframe
          title="Bill header preview"
          srcDoc={previewHtml}
          className="w-full h-[420px] rounded-xl border border-slate-200 bg-white"
        />
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={save}
          data-testid="bill-header-save"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-luxury-brown-900 text-white text-xs font-bold hover:bg-luxury-brown-800"
        >
          <Save className="w-3.5 h-3.5" /> Save Bill Header
        </button>
      </div>
    </div>
  );
}
