import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Crown, Eye, FileText, Star, X } from 'lucide-react';
import { Hotel, UserRole } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { calculateBill, DEFAULT_BILL_SETTINGS } from '@directstay/shared/billing/billCalculator';
import { hotelToPrintHotel } from '@directstay/shared/billing/stayBilling';
import { renderInvoiceHtml } from '@directstay/shared/print/printTemplates';
import { ACCENT_DESIGNS, INVOICE_DESIGN_OPTIONS, type InvoiceDesignId, resolveInvoiceDesign } from '@directstay/shared/print/invoiceDesigns';
import { normaliseHexColour, resolveDesignColour } from '@directstay/shared/print/designColors';
import InvoiceColourPicker from './InvoiceColourPicker';

interface Props {
  activeHotel: Hotel;
  currentRole?: UserRole;
  onUpdateGlobalHotels: (hotels: Hotel[]) => void;
  onAddAuditLog?: (action: string, details: string) => void;
}

type Kind = 'room' | 'food';

/** Sample amounts for the previews only (nothing is saved). */
function sampleBill(kind: Kind) {
  return calculateBill({
    charges:
      kind === 'food'
        ? [
            { id: 'f1', kind: 'food', description: 'Veg Thali', itemName: 'Veg Thali', quantity: 2, rate: 250, amount: 500, date: 'Today', roomNumber: '105' },
            { id: 'f2', kind: 'food', description: 'Masala Tea', itemName: 'Masala Tea', quantity: 2, rate: 30, amount: 60, date: 'Today', roomNumber: '105' },
          ]
        : [{ id: 'r', kind: 'room', description: 'Room Charges @ 2,700.00', amount: 2700, date: 'Today', roomNumber: '105', nights: 1, rate: 2700 }],
    payments: kind === 'food' ? [] : [{ id: 'p', amount: 1000, method: 'Cash', date: 'Today' }],
    gstEnabled: true,
    settings: { ...DEFAULT_BILL_SETTINGS },
  });
}

const DEFAULT_ACCENT = '#1e3a8a';

/** Colour a design prints in for this hotel ('' = its original colours). Designs with one main colour always have one. */
function colourOf(hotel: Hotel, design: InvoiceDesignId): string {
  const c = resolveDesignColour({ ...hotel, invoiceDesign: design });
  return c || (ACCENT_DESIGNS.includes(design) ? DEFAULT_ACCENT : '');
}

/** colour: undefined = the hotel's saved colour for the design; a value = preview that colour ('' = original). */
function sampleHtml(hotel: Hotel, design: InvoiceDesignId, kind: Kind, colour?: string): string {
  const isFood = kind === 'food';
  const colours = { ...(hotel.invoiceDesignColors || {}) };
  if (colour !== undefined) {
    if (colour) colours[design] = colour;
    else delete colours[design];
  }
  return renderInvoiceHtml({
    hotel: hotelToPrintHotel({ ...hotel, invoiceDesign: design, invoiceDesignColors: colours } as any),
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
    bill: sampleBill(kind),
    invoiceScope: isFood ? 'food_only' : undefined,
  });
}

type Filter = 'all' | 'premium' | 'standard';
const PREMIUM_COUNT = INVOICE_DESIGN_OPTIONS.filter((o) => o.premium).length;

/** A4 page drawn small: the bill is laid out at 794 px (A4 width) and scaled down. */
function Thumbnail({ html, title }: { html: string; title: string }) {
  const scale = 0.29;
  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-luxury-brown-100 bg-white" style={{ height: 1123 * scale }}>
      <iframe
        title={`${title} preview`}
        srcDoc={html}
        tabIndex={-1}
        aria-hidden="true"
        className="absolute top-0 left-1/2 border-0 pointer-events-none"
        style={{ width: 794, height: 1123, transform: `translateX(-50%) scale(${scale})`, transformOrigin: 'top center' }}
      />
    </div>
  );
}

/**
 * Tax Setup → Invoice Templates: every bill design with a small preview, a View button for the full sample bill and
 * "Set as Primary" to make it the design of all new bills and re-prints. Same setting as Property Setup → Bill Header.
 */
export default function InvoiceTemplateGallery({ activeHotel, currentRole = 'Admin', onUpdateGlobalHotels, onAddAuditLog }: Props) {
  const h = activeHotel as Hotel;
  const primary = resolveInvoiceDesign(h.invoiceDesign);
  const canChange = currentRole === 'Admin' || (currentRole as string) === 'Owner' || currentRole === 'SuperAdmin';
  const [viewing, setViewing] = useState<InvoiceDesignId | null>(null);
  const [viewKind, setViewKind] = useState<Kind>('room');
  const [filter, setFilter] = useState<Filter>('all');
  // Colour being tried in the View window (saved only with Save colour / Set as Primary)
  const [draftColour, setDraftColour] = useState('');
  const shown = INVOICE_DESIGN_OPTIONS.filter((o) => filter === 'all' || (filter === 'premium' ? o.premium : !o.premium));

  const thumbs = useMemo(
    () => Object.fromEntries(INVOICE_DESIGN_OPTIONS.map((o) => [o.id, sampleHtml(h, o.id, 'room')])) as Record<InvoiceDesignId, string>,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [h.id, h.name, h.logoUrl, h.address, h.phoneNumber, h.website, h.emailAddress, h.gstNumber, h.invoiceAccentColor, JSON.stringify(h.invoiceDesignColors || {}), h.invoiceHeaderLayout, h.invoiceTagline, h.invoiceStateCode, h.roomSacCode, h.foodSacCode, h.invoiceJurisdiction, h.checkOutTime]
  );
  const viewHtml = useMemo(
    () => (viewing ? sampleHtml(h, viewing, viewKind, viewing === 'classic' ? undefined : draftColour) : ''),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewing, viewKind, thumbs, draftColour]
  );

  const openView = (id: InvoiceDesignId) => {
    setViewKind('room');
    setDraftColour(colourOf(h, id));
    setViewing(id);
  };
  const savedColour = viewing ? colourOf(h, viewing) : '';
  const colourChanged = !!viewing && viewing !== 'classic' && normaliseHexColour(draftColour) !== normaliseHexColour(savedColour);

  /** The hotel with the colour of one design changed ('' = back to its original colours). */
  const withColour = (base: Hotel, id: InvoiceDesignId, colour: string): Hotel => {
    const colours = { ...(base.invoiceDesignColors || {}) };
    const c = normaliseHexColour(colour);
    if (c) colours[id] = c;
    else delete colours[id];
    return { ...base, invoiceDesignColors: colours };
  };

  const saveColour = (id: InvoiceDesignId, colour: string) => {
    if (!canChange) {
      showToast('Only the hotel Admin / Owner can change the invoice template.', 'error');
      return;
    }
    onUpdateGlobalHotels([withColour(h, id, colour)]);
    onAddAuditLog?.('Invoice Template Colour Changed', `${titleOf(id)} colour set to ${normaliseHexColour(colour) || 'its original colours'}.`);
    showToast(`${titleOf(id)} colour saved.`, 'success', 3000, 'Invoice Template');
  };

  useEffect(() => {
    if (!viewing) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setViewing(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewing]);

  const titleOf = (id: InvoiceDesignId) => INVOICE_DESIGN_OPTIONS.find((o) => o.id === id)?.title || 'Classic Ledger';

  const setPrimary = (id: InvoiceDesignId, colour?: string) => {
    if (!canChange) {
      showToast('Only the hotel Admin / Owner can change the invoice template.', 'error');
      return;
    }
    if (id === primary) return;
    const base = colour !== undefined && id !== 'classic' ? withColour(h, id, colour) : h;
    onUpdateGlobalHotels([{ ...base, invoiceDesign: id }]);
    onAddAuditLog?.(
      'Invoice Template Changed',
      `Primary invoice template changed from ${titleOf(primary)} to ${titleOf(id)}${colour !== undefined && id !== 'classic' ? ` (colour: ${normaliseHexColour(colour) || 'original'})` : ''}.`
    );
    showToast(`${titleOf(id)} is now your primary invoice. New bills and re-prints use it.`, 'success', 4000, 'Invoice Template');
  };

  return (
    <div className="bg-white border border-luxury-brown-100 rounded-3xl p-6 shadow-sm space-y-5" id="invoice-templates" data-testid="invoice-templates">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-luxury-gold-500/10 text-luxury-gold-700 border border-luxury-gold-500/20 text-[10px] font-mono uppercase tracking-wider font-bold mb-2">
            <FileText className="w-3.5 h-3.5 text-luxury-gold-600" /> Invoice
          </div>
          <h2 className="text-xl font-serif font-bold text-luxury-brown-950">Invoice Templates</h2>
          <p className="text-xs text-luxury-brown-500 mt-1 max-w-3xl">
            Pick the look of your room bill and food bill. Press <b>View</b> to see a full sample, then <b>Set as Primary</b>.
            Only the layout changes: amounts, GST, bill numbers and payments stay the same in every template. Logo, colour,
            tagline and SAC codes are set in Property Setup → Bill Header.
          </p>
        </div>
        <div className="px-3 py-2 rounded-xl bg-luxury-beige-50 border border-luxury-brown-100 text-right shrink-0">
          <p className="text-[10px] font-mono uppercase text-luxury-brown-400 font-bold">Primary Invoice</p>
          <p className="text-xs font-bold text-luxury-brown-900 flex items-center gap-1 justify-end" data-testid="invoice-template-primary">
            <Crown className="w-3.5 h-3.5 text-luxury-gold-600" /> {titleOf(primary)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Template filter">
        {(
          [
            ['all', `All (${INVOICE_DESIGN_OPTIONS.length})`],
            ['premium', `Premium (${PREMIUM_COUNT})`],
            ['standard', `Standard (${INVOICE_DESIGN_OPTIONS.length - PREMIUM_COUNT})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={filter === id}
            data-testid={`invoice-template-filter-${id}`}
            onClick={() => setFilter(id)}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
              filter === id
                ? 'bg-luxury-brown-900 text-white border-luxury-brown-900'
                : 'bg-white text-luxury-brown-800 border-luxury-brown-200 hover:bg-luxury-beige-50'
            }`}
          >
            {id === 'premium' && <Star className="w-3 h-3" />} {label}
          </button>
        ))}
      </div>

      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {shown.map((o) => {
          const isPrimary = o.id === primary;
          return (
            <div
              key={o.id}
              data-testid={`invoice-template-${o.id}`}
              className={`group flex flex-col rounded-2xl border p-3 transition-all ${
                isPrimary
                  ? 'border-luxury-gold-500 ring-2 ring-luxury-gold-500/30 bg-gradient-to-b from-amber-50/70 to-white shadow-md'
                  : 'border-luxury-brown-100 bg-white hover:shadow-md hover:-translate-y-0.5'
              }`}
            >
              <button type="button" onClick={() => openView(o.id)} className="block cursor-zoom-in" aria-label={`View ${o.title}`}>
                <Thumbnail html={thumbs[o.id]} title={o.title} />
              </button>
              <div className="flex items-center gap-1.5 mt-3">
                <span className="font-extrabold text-sm text-luxury-brown-950">{o.title}</span>
                {o.premium && (
                  <span className="inline-flex items-center gap-0.5 text-[9px] font-bold uppercase tracking-wider text-luxury-gold-700 bg-luxury-gold-500/10 border border-luxury-gold-500/30 rounded px-1.5 py-0.5">
                    <Star className="w-2.5 h-2.5" /> Premium
                  </span>
                )}
                {o.id !== 'classic' && colourOf(h, o.id) && (
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white shadow ring-1 ring-slate-300 shrink-0"
                    style={{ background: colourOf(h, o.id) }}
                    title={`Colour ${colourOf(h, o.id)}`}
                    data-testid={`invoice-template-colour-dot-${o.id}`}
                  />
                )}
                {o.id === 'classic' && !isPrimary && (
                  <span className="text-[9px] font-bold text-slate-500 bg-slate-100 rounded px-1.5 py-0.5">Default</span>
                )}
                {isPrimary && (
                  <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
                    <CheckCircle2 className="w-3 h-3" /> Primary
                  </span>
                )}
              </div>
              <p className="text-[11px] text-luxury-brown-600 mt-1 leading-relaxed flex-1">{o.text}</p>
              <div className="flex gap-2 mt-3">
                <button
                  type="button"
                  data-testid={`invoice-template-view-${o.id}`}
                  onClick={() => openView(o.id)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-luxury-brown-200 text-luxury-brown-900 text-xs font-bold hover:bg-luxury-beige-50"
                >
                  <Eye className="w-3.5 h-3.5" /> View
                </button>
                <button
                  type="button"
                  data-testid={`invoice-template-primary-${o.id}`}
                  disabled={isPrimary || !canChange}
                  onClick={() => setPrimary(o.id)}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold ${
                    isPrimary
                      ? 'bg-emerald-600 text-white cursor-default'
                      : 'bg-luxury-brown-900 text-white hover:bg-luxury-brown-800 disabled:opacity-40 disabled:cursor-not-allowed'
                  }`}
                >
                  {isPrimary ? <><CheckCircle2 className="w-3.5 h-3.5" /> Primary</> : <><Crown className="w-3.5 h-3.5" /> Set as Primary</>}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {viewing && (
        <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3" role="dialog" aria-modal="true" aria-label={`${titleOf(viewing)} sample invoice`} onClick={() => setViewing(null)}>
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[95vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex flex-wrap items-center gap-2 px-5 py-3 border-b border-luxury-brown-100 bg-gradient-to-r from-luxury-beige-50 to-white">
              <div className="mr-auto">
                <div className="text-sm font-extrabold text-luxury-brown-950 flex items-center gap-1.5">
                  {titleOf(viewing)} {viewing === primary && <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">Primary</span>}
                </div>
                <div className="text-[11px] text-luxury-brown-500">Sample bill with your hotel details (sample amounts)</div>
              </div>
              {(['room', 'food'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  data-testid={`invoice-template-modal-${k}`}
                  onClick={() => setViewKind(k)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${viewKind === k ? 'bg-luxury-brown-900 text-white' : 'bg-luxury-beige-100 text-luxury-brown-800'}`}
                >
                  {k === 'room' ? 'Room bill' : 'Food bill'}
                </button>
              ))}
              {viewing !== primary && canChange && (
                <button
                  type="button"
                  data-testid="invoice-template-modal-primary"
                  onClick={() => { setPrimary(viewing, viewing === 'classic' ? undefined : draftColour); setViewing(null); }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 text-xs font-extrabold"
                >
                  <Crown className="w-3.5 h-3.5" /> Set as Primary
                </button>
              )}
              <button type="button" onClick={() => setViewing(null)} className="p-1.5 rounded-lg hover:bg-luxury-beige-100" aria-label="Close">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-3 px-5 py-2.5 border-b border-luxury-brown-100 bg-white" data-testid="invoice-template-colour-bar">
              {viewing === 'classic' ? (
                <p className="text-[11px] text-luxury-brown-500">Classic Ledger has no colour choice. Its header style is set in Property Setup → Bill Header.</p>
              ) : (
                <>
                  <InvoiceColourPicker
                    value={draftColour}
                    onChange={setDraftColour}
                    allowOriginal={!ACCENT_DESIGNS.includes(viewing)}
                    testIdPrefix="invoice-template-colour"
                    disabled={!canChange}
                  />
                  {colourChanged && canChange && (
                    <button
                      type="button"
                      data-testid="invoice-template-colour-save"
                      onClick={() => saveColour(viewing, draftColour)}
                      className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-luxury-brown-900 hover:bg-luxury-brown-800 text-white text-xs font-extrabold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Save colour
                    </button>
                  )}
                </>
              )}
            </div>
            <iframe title={`${titleOf(viewing)} full preview`} srcDoc={viewHtml} className="w-full flex-1 min-h-[70vh] bg-white border-0" data-testid="invoice-template-modal-frame" />
          </div>
        </div>
      )}
    </div>
  );
}
