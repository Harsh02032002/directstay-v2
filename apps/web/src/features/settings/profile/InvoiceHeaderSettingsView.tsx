import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, FileText, Save } from 'lucide-react';
import { Hotel } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { calculateBill, DEFAULT_BILL_SETTINGS } from '@directstay/shared/billing/billCalculator';
import { hotelToPrintHotel } from '@directstay/shared/billing/stayBilling';
import { renderInvoiceHtml } from '@directstay/shared/print/printTemplates';
import {
  ACCENT_DESIGNS,
  INVOICE_ACCENT_COLORS,
  INVOICE_DESIGN_OPTIONS,
  type InvoiceDesignId,
  resolveInvoiceDesign,
} from '@directstay/shared/print/invoiceDesigns';
import { normaliseHexColour, resolveDesignColour } from '@directstay/shared/print/designColors';
import InvoiceColourPicker from './InvoiceColourPicker';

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

const DEFAULT_ACCENT = INVOICE_ACCENT_COLORS[0].id;

const sampleRoomBill = () =>
  calculateBill({
    charges: [
      { id: 'r', kind: 'room', description: 'Room Charges @ 2,700.00', amount: 2700, date: 'Today', roomNumber: '105', nights: 1, rate: 2700 },
    ],
    payments: [{ id: 'p', amount: 1000, method: 'Cash', date: 'Today' }],
    gstEnabled: true,
    settings: { ...DEFAULT_BILL_SETTINGS },
  });

const sampleFoodBill = () =>
  calculateBill({
    charges: [
      { id: 'f1', kind: 'food', description: 'Veg Thali', itemName: 'Veg Thali', quantity: 2, rate: 250, amount: 500, date: 'Today', roomNumber: '105' },
      { id: 'f2', kind: 'food', description: 'Masala Tea', itemName: 'Masala Tea', quantity: 2, rate: 30, amount: 60, date: 'Today', roomNumber: '105' },
    ],
    payments: [],
    gstEnabled: true,
    settings: { ...DEFAULT_BILL_SETTINGS },
  });

/** Property Setup → Bill Design: which bill design the hotel uses for room and food bills, and its header details. */
export default function InvoiceHeaderSettingsView({ activeHotel, onUpdateGlobalHotels, onAddAuditLog }: Props) {
  const h = activeHotel as Hotel;
  const [design, setDesign] = useState<InvoiceDesignId>(resolveInvoiceDesign(h.invoiceDesign));
  // Colour of each design ('' = its original colours); designs with one main colour always have one.
  const savedColours = (): Record<string, string> =>
    Object.fromEntries(
      INVOICE_DESIGN_OPTIONS.filter((o) => o.id !== 'classic').map((o) => [
        o.id,
        resolveDesignColour({ ...h, invoiceDesign: o.id }) || (ACCENT_DESIGNS.includes(o.id) ? DEFAULT_ACCENT : ''),
      ])
    );
  const [colours, setColours] = useState<Record<string, string>>(savedColours);
  const accent = design === 'classic' ? '' : colours[design] || '';
  const setAccent = (c: string) => setColours((prev) => ({ ...prev, [design]: normaliseHexColour(c) }));
  const [layout, setLayout] = useState<Layout>(h.invoiceHeaderLayout === 'split' ? 'split' : 'standard');
  const [tagline, setTagline] = useState(h.invoiceTagline || '');
  const [stateCode, setStateCode] = useState(h.invoiceStateCode || '');
  const [roomSac, setRoomSac] = useState(h.roomSacCode || '');
  const [foodSac, setFoodSac] = useState(h.foodSacCode || '');
  const [jurisdiction, setJurisdiction] = useState(h.invoiceJurisdiction || '');
  const [previewKind, setPreviewKind] = useState<'room' | 'food'>('room');

  useEffect(() => {
    setDesign(resolveInvoiceDesign(h.invoiceDesign));
    setColours(savedColours());
    setLayout(h.invoiceHeaderLayout === 'split' ? 'split' : 'standard');
    setTagline(h.invoiceTagline || '');
    setStateCode(h.invoiceStateCode || '');
    setRoomSac(h.roomSacCode || '');
    setFoodSac(h.foodSacCode || '');
    setJurisdiction(h.invoiceJurisdiction || '');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [h.id, h.invoiceDesign, h.invoiceAccentColor, JSON.stringify(h.invoiceDesignColors || {}), h.invoiceHeaderLayout, h.invoiceTagline, h.invoiceStateCode, h.roomSacCode, h.foodSacCode, h.invoiceJurisdiction]);

  const draft: Hotel = {
    ...h,
    invoiceDesign: design,
    invoiceAccentColor: ACCENT_DESIGNS.includes(design) ? accent || DEFAULT_ACCENT : h.invoiceAccentColor,
    invoiceDesignColors: Object.fromEntries(Object.entries(colours).filter(([, c]) => !!normaliseHexColour(c))),
    invoiceHeaderLayout: layout,
    invoiceTagline: tagline.trim(),
    invoiceStateCode: stateCode.trim(),
    roomSacCode: roomSac.trim(),
    foodSacCode: foodSac.trim(),
    invoiceJurisdiction: jurisdiction.trim(),
  };

  const previewHtml = useMemo(() => {
    const isFood = previewKind === 'food';
    return renderInvoiceHtml({
      hotel: hotelToPrintHotel(draft as any),
      invoiceNumber: isFood ? 'SAMPLE-0001-F' : 'SAMPLE-0001',
      invoiceDate: 'Today',
      guestName: 'Sample Guest',
      guestMobile: '98XXXXXX10',
      guestAddress: 'Patna, Bihar',
      guestNationality: 'Indian',
      roomLabel: '105',
      roomNumber: '105',
      checkIn: 'Today 12:30 PM',
      checkOut: 'Tomorrow 11:45 AM',
      nights: 1,
      pax: 1,
      mealPlan: 'EP',
      occupancy: 'Single',
      roomCount: 1,
      bill: isFood ? sampleFoodBill() : sampleRoomBill(),
      invoiceScope: isFood ? 'food_only' : undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewKind, design, accent, layout, tagline, stateCode, roomSac, foodSac, jurisdiction, h.id, h.name, h.logoUrl, h.address, h.phoneNumber, h.website, h.emailAddress, h.gstNumber, h.posFssaiNumber, h.posRestaurantName, h.posLogoUrl, h.checkOutTime]);

  const designTitle = INVOICE_DESIGN_OPTIONS.find((o) => o.id === design)?.title || 'Classic Ledger';

  const save = () => {
    onUpdateGlobalHotels([draft]);
    onAddAuditLog?.(
      'Bill Design Updated',
      `Bill design set to ${designTitle}` +
        `${design === 'classic' ? ` (header: ${layout === 'split' ? 'Logo left, GST details right' : 'Standard'})` : ''}` +
        `${design !== 'classic' ? ` (colour ${accent || 'original'})` : ''}` +
        `${stateCode.trim() ? `, State Code ${stateCode.trim()}` : ''}${roomSac.trim() ? `, Room SAC ${roomSac.trim()}` : ''}` +
        `${foodSac.trim() ? `, Food SAC ${foodSac.trim()}` : ''}${jurisdiction.trim() ? `, Jurisdiction ${jurisdiction.trim()}` : ''}.`
    );
    showToast('Bill design saved. New bills and re-prints use it.', 'success', 4000, 'Bill Design');
  };

  const input = 'w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-200';
  const card = (on: boolean) =>
    `text-left rounded-2xl border p-4 transition ${on ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200' : 'border-slate-200 hover:border-slate-300'}`;

  return (
    <div className="bg-white border border-luxury-brown-100 rounded-3xl p-6 shadow-sm space-y-5" id="invoice-header-settings">
      <div>
        <h3 className="text-base font-extrabold text-luxury-brown-900 flex items-center gap-2">
          <FileText className="w-4 h-4" /> Bill Design
        </h3>
        <p className="text-xs text-luxury-brown-500 mt-1">
          Choose how your room bill and food bill look. Only the layout changes: amounts, GST, bill numbers and payments stay
          exactly the same in every design. Hotel name, logo, address, phone, website and email come from Master Setup; GSTIN
          from Tax Setup; restaurant name, logo and FSSAI from POS settings.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-3" role="radiogroup" aria-label="Bill design">
        {INVOICE_DESIGN_OPTIONS.map((o) => {
          const on = design === o.id;
          return (
            <button key={o.id} type="button" role="radio" aria-checked={on} data-testid={`bill-design-${o.id}`} onClick={() => setDesign(o.id)} className={card(on)}>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm text-slate-900">{o.title}</span>
                {o.id === 'classic' && <span className="text-[10px] font-bold text-slate-500 bg-slate-100 rounded px-1.5 py-0.5">Default</span>}
                {on && <CheckCircle2 className="w-4 h-4 text-emerald-600 ml-auto" />}
              </div>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">{o.text}</p>
            </button>
          );
        })}
      </div>

      {design !== 'classic' && (
        <InvoiceColourPicker value={accent} onChange={setAccent} allowOriginal={!ACCENT_DESIGNS.includes(design)} testIdPrefix="bill-accent" />
      )}

      {design === 'classic' && (
        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-700">Header style (Classic Ledger)</div>
          <div className="grid md:grid-cols-2 gap-3" role="radiogroup" aria-label="Bill header style">
            {LAYOUTS.map((o) => {
              const on = layout === o.id;
              return (
                <button key={o.id} type="button" role="radio" aria-checked={on} data-testid={`bill-header-${o.id}`} onClick={() => setLayout(o.id)} className={card(on)}>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm text-slate-900">{o.title}</span>
                    {on && <CheckCircle2 className="w-4 h-4 text-emerald-600 ml-auto" />}
                  </div>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">{o.text}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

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
        <label className="space-y-1 sm:col-span-2">
          <span className="font-bold text-slate-700">Jurisdiction city (printed as "Subject to ... Jurisdiction")</span>
          <input
            className={input}
            value={jurisdiction}
            onChange={(e) => setJurisdiction(e.target.value)}
            placeholder="e.g. Vaishali"
            data-testid="bill-jurisdiction"
          />
        </label>
      </div>
      {design === 'classic' && layout === 'standard' && (tagline || stateCode || roomSac || foodSac || jurisdiction) && (
        <p className="text-[11px] text-amber-700">
          Tagline, State Code and SAC codes print with "Logo left, GST details right" or another design. Jurisdiction prints
          with the Hotel Register, Modern and GST Format designs.
        </p>
      )}
      {design === 'ledger' && (
        <p className="text-[11px] text-slate-500">
          Check-out time on the bill comes from Master Setup. The payment-mode boxes are ticked from the payments recorded on
          the bill.
        </p>
      )}

      <div className="space-y-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-bold text-slate-700">Preview:</span>
          {(['room', 'food'] as const).map((k) => (
            <button
              key={k}
              type="button"
              data-testid={`bill-preview-${k}`}
              onClick={() => setPreviewKind(k)}
              className={`px-3 py-1 rounded-lg font-bold ${previewKind === k ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}
            >
              {k === 'room' ? 'Room bill' : 'Food bill'}
            </button>
          ))}
          <span className="text-slate-400">(sample amounts)</span>
        </div>
        <iframe title="Bill design preview" srcDoc={previewHtml} className="w-full h-[640px] rounded-xl border border-slate-200 bg-white" />
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={save}
          data-testid="bill-header-save"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-luxury-brown-900 text-white text-xs font-bold hover:bg-luxury-brown-800"
        >
          <Save className="w-3.5 h-3.5" /> Save Bill Design
        </button>
      </div>
    </div>
  );
}
