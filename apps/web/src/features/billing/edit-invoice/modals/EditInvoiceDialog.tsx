import React from 'react';
import { X, Plus, Trash2, Scissors, Pencil, Undo2, AlertCircle } from 'lucide-react';
import { BillSettings, calculateBill, r2 } from '@directstay/shared/billing/billCalculator';
import { AnyRec, BillTab, FoodLine, PayRow, money } from '../utils/reissue';

const PAY_MODES = ['Cash', 'UPI', 'Card', 'Bank Transfer', 'Online', 'Cheque'];
const inputCls =
  'w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-amber-500';
const labelCls = 'block text-[10px] font-mono uppercase font-bold text-slate-600 mb-0.5';

interface EditInvoiceDialogProps {
  clicked: AnyRec;
  group: { isSplit: boolean };
  billSettings: BillSettings;
  splitActive: boolean;
  wantSplit: boolean;
  gstOn: boolean;
  foodGstOn: boolean;
  isSaving: boolean;
  effTab: BillTab;
  setTab: (value: BillTab) => void;
  onClose: () => void;
  disableSplit: () => void;
  enableSplit: () => void;
  handleSave: () => Promise<void>;
  guestName: string;
  guestMobile: string;
  roomNumbers: string;
  checkInDate: string;
  checkOutDate: string;
  roomCharges: string;
  extraBed: string;
  extraPerson: string;
  earlyLate: string;
  services: string;
  fine: string;
  discount: string;
  notes: string;
  error: string;
  setGuestName: (value: string) => void;
  setGuestMobile: (value: string) => void;
  setRoomNumbers: (value: string) => void;
  setCheckInDate: (value: string) => void;
  setCheckOutDate: (value: string) => void;
  setRoomCharges: (value: string) => void;
  setExtraBed: (value: string) => void;
  setExtraPerson: (value: string) => void;
  setEarlyLate: (value: string) => void;
  setServices: (value: string) => void;
  setFine: (value: string) => void;
  setDiscount: (value: string) => void;
  setNotes: (value: string) => void;
  setGstOn: (value: boolean) => void;
  setFoodGstOn: (value: boolean) => void;
  foodLines: FoodLine[];
  setFoodLines: React.Dispatch<React.SetStateAction<FoodLine[]>>;
  roomBill: ReturnType<typeof calculateBill>;
  foodBill: ReturnType<typeof calculateBill>;
  combinedUnsplitBill: ReturnType<typeof calculateBill>;
  roomPay: PayRow[];
  foodPay: PayRow[];
  addRow: (which: 'room' | 'food', amount?: string) => void;
  updateRow: (which: 'room' | 'food', id: string, patch: Partial<PayRow>) => void;
  removeRow: (which: 'room' | 'food', id: string) => void;
  grandAll: number;
  paidAll: number;
  dueAll: number;
}

export default function EditInvoiceDialog(props: EditInvoiceDialogProps) {
  const {
    clicked,
    group,
    billSettings,
    splitActive, wantSplit, gstOn, foodGstOn, isSaving,
    effTab,
    setTab,
    onClose, disableSplit, enableSplit,
    handleSave,
    guestName, guestMobile, roomNumbers, checkInDate, checkOutDate, roomCharges, extraBed, extraPerson, earlyLate, services, fine, discount, notes, error,
    setGuestName, setGuestMobile, setRoomNumbers, setCheckInDate, setCheckOutDate, setRoomCharges, setExtraBed, setExtraPerson, setEarlyLate, setServices, setFine, setDiscount, setNotes,
    setGstOn, setFoodGstOn,
    foodLines,
    setFoodLines,
    roomBill, foodBill, combinedUnsplitBill,
    roomPay, foodPay,
    addRow,
    updateRow,
    removeRow,
    grandAll, paidAll, dueAll,
  } = props;

  const renderPayEditor = (
    which: 'room' | 'food',
    rows: PayRow[],
    bill: { grandTotal: number; receipts: number; balance: number },
    title: string
  ) => (
    <div key={`pay-${which}`} className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-extrabold uppercase text-slate-800">{title}</span>
        <div className="flex items-center gap-2">
          {bill.balance > 0 && (
            <button
              type="button"
              onClick={() => addRow(which, String(r2(bill.balance)))}
              className="text-[10px] font-bold text-indigo-700 hover:underline cursor-pointer"
            >
              Settle Full Due {money(bill.balance)}
            </button>
          )}
          <button
            type="button"
            onClick={() => addRow(which)}
            className="px-2 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Add Payment
          </button>
        </div>
      </div>
      {rows.length === 0 && <p className="text-[11px] text-slate-500 italic">No payment recorded on this bill — it will show as Unpaid / Due.</p>}
      {rows.map((r) => (
        <div key={r.id} className="grid grid-cols-12 gap-1.5 items-center">
          <input
            type="number"
            step="any"
            min={0}
            value={r.amount}
            onChange={(e) => updateRow(which, r.id, { amount: e.target.value })}
            className={`${inputCls} col-span-3 font-mono`}
            placeholder="Amount ₹"
          />
          <select
            value={r.method}
            onChange={(e) => updateRow(which, r.id, { method: e.target.value })}
            className={`${inputCls} col-span-3`}
          >
            {(PAY_MODES.includes(r.method) ? PAY_MODES : [r.method, ...PAY_MODES]).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={r.date}
            onChange={(e) => updateRow(which, r.id, { date: e.target.value })}
            className={`${inputCls} col-span-3`}
          />
          <input
            type="text"
            value={r.reference}
            onChange={(e) => updateRow(which, r.id, { reference: e.target.value })}
            className={`${inputCls} col-span-2`}
            placeholder="Ref"
          />
          <button
            type="button"
            onClick={() => removeRow(which, r.id)}
            className="col-span-1 p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
            title="Remove payment"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
      <div className="flex flex-wrap justify-between text-[11px] font-mono font-bold pt-1 border-t border-slate-200">
        <span>Bill: {money(bill.grandTotal)}</span>
        <span className="text-emerald-700">Paid: {money(bill.receipts)}</span>
        <span className={bill.balance > 0 ? 'text-rose-700' : 'text-emerald-700'}>
          {bill.balance > 0 ? `Due: ${money(bill.balance)}` : '✓ Settled'}
        </span>
      </div>
    </div>
  );

  const showRoomSection = effTab !== 'food';
  const showFoodSection = effTab !== 'room';
  const tabBtn = (key: BillTab, label: string) => (
    <button
      key={key}
      type="button"
      onClick={() => setTab(key)}
      className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer border transition ${
        effTab === key ? 'bg-[color:var(--ds-primary,#17120F)] text-[color:var(--ds-accent-light,#E0BD6B)] border-[color:var(--ds-primary,#17120F)]' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="fixed inset-0 z-[80] overflow-y-auto flex items-start justify-center bg-black/70 backdrop-blur-xs p-3 md:p-6 no-print">
      <div className="relative bg-white rounded-2xl border-2 border-[color:var(--ds-accent,#C49A3A)] shadow-2xl max-w-3xl w-full overflow-hidden my-4">
        <div className="bg-[#FFF9EB] border-b-2 border-[#E6D9B3] p-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="p-2 rounded-xl bg-amber-100 border border-amber-300 text-amber-800">
              <Pencil className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-[color:var(--ds-primary,#17120F)] text-base">
                Edit Invoice {clicked.invoiceNumber}
                {group.isSplit ? ' (Split: Room + Food)' : ''}
              </h3>
              <p className="text-[11px] font-mono font-bold text-[color:var(--ds-accent-dark,#8B691E)]">
                {clicked.guestName} • Room {roomNumbers || '—'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-amber-100 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4 text-xs max-h-[74vh] overflow-y-auto">
          <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-blue-900 flex gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Finalized invoices are locked for audit. <strong>Save &amp; Re-Issue</strong> creates the corrected invoice with a new number and keeps the
              old one as <strong>Superseded → Replaced by …</strong> (original invoice date is kept).
            </span>
          </div>

          {/* Bill selector */}
          {/* Always available: even if no food line was detected on the invoice, food can be added here and split out */}
          {(
            <div className="flex flex-wrap items-center gap-2">
              {splitActive ? (
                <>
                  {tabBtn('room', 'Room Bill')}
                  {tabBtn('food', 'Food Bill')}
                  {tabBtn('combined', 'Combined Bill')}
                </>
              ) : (
                <span className="px-3.5 py-1.5 rounded-lg text-xs font-extrabold bg-[color:var(--ds-primary,#17120F)] text-[color:var(--ds-accent-light,#E0BD6B)]">Combined Bill</span>
              )}
              {!group.isSplit && (
                <button
                  type="button"
                  onClick={wantSplit ? disableSplit : enableSplit}
                  className={`ml-auto px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
                    wantSplit ? 'bg-emerald-700 hover:bg-emerald-800 text-white' : 'bg-amber-600 hover:bg-amber-700 text-white'
                  }`}
                >
                  {wantSplit ? <Undo2 className="w-3.5 h-3.5" /> : <Scissors className="w-3.5 h-3.5" />}
                  {wantSplit ? 'Undo Split (back to one Combined Bill)' : 'Split Food & Room Bill'}
                </button>
              )}
            </div>
          )}
          {splitActive && effTab === 'combined' && (
            <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 font-medium">
              Separate <strong>Room Bill</strong> &amp; item-wise <strong>Food Bill</strong> are ready below. Once you click{' '}
              <strong>Save &amp; Re-Issue</strong>, both bills appear directly in <strong>Invoices &amp; Billing → Actions</strong>{' '}
              (<strong>Room Bill</strong>, <strong>Food Bill</strong>, <strong>Combined Bill</strong>) — no need to split again.
            </p>
          )}

          {/* Guest & stay */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <div className="col-span-2">
              <label className={labelCls}>Guest Name *</label>
              <input className={inputCls} value={guestName} onChange={(e) => setGuestName(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Mobile</label>
              <input className={inputCls} value={guestMobile} onChange={(e) => setGuestMobile(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Room No(s)</label>
              <input className={inputCls} value={roomNumbers} onChange={(e) => setRoomNumbers(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Check-In</label>
              <input type="date" className={inputCls} value={checkInDate} onChange={(e) => setCheckInDate(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Check-Out</label>
              <input type="date" className={inputCls} value={checkOutDate} onChange={(e) => setCheckOutDate(e.target.value)} />
            </div>
            {splitActive ? (
              <div className="col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className={labelCls}>Room Tax Mode</label>
                  <select className={inputCls} value={gstOn ? 'gst' : 'nogst'} onChange={(e) => setGstOn(e.target.value === 'gst')}>
                    <option value="gst">Room GST ({billSettings.roomGstRate}%)</option>
                    <option value="nogst">Room No GST (0%)</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Food Tax Mode</label>
                  <select className={inputCls} value={foodGstOn ? 'gst' : 'nogst'} onChange={(e) => setFoodGstOn(e.target.value === 'gst')}>
                    <option value="gst">Food GST ({billSettings.foodGstRate}%)</option>
                    <option value="nogst">Food No GST (0%)</option>
                  </select>
                </div>
              </div>
            ) : (
              <div className="col-span-2">
                <label className={labelCls}>Tax Mode</label>
                <select
                  className={inputCls}
                  value={gstOn && foodGstOn ? 'gst' : !gstOn && foodGstOn ? 'food_only_gst' : !gstOn && !foodGstOn ? 'nogst' : 'gst'}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === 'gst') {
                      setGstOn(true);
                      setFoodGstOn(true);
                    } else if (v === 'food_only_gst') {
                      setGstOn(false);
                      setFoodGstOn(true);
                    } else {
                      setGstOn(false);
                      setFoodGstOn(false);
                    }
                  }}
                >
                  <option value="gst">GST Invoice (Room {billSettings.roomGstRate}% • Food {billSettings.foodGstRate}%)</option>
                  <option value="food_only_gst">Room Non-GST (0%) • Food GST ({billSettings.foodGstRate}%)</option>
                  <option value="nogst">No GST — Bill of Supply (0%)</option>
                </select>
              </div>
            )}
          </div>

          {showRoomSection && (
            <div className="p-3 rounded-xl border border-slate-300 bg-white space-y-2">
              <div className="text-[11px] font-extrabold uppercase text-slate-800">
                {splitActive ? 'Room Bill (No Food)' : 'Room & Stay Charges'}
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {([
                  ['Room Charges (₹) — total', roomCharges, setRoomCharges],
                  ['Extra Bed (₹)', extraBed, setExtraBed],
                  ['Extra Person (₹)', extraPerson, setExtraPerson],
                  ['Early / Late (₹)', earlyLate, setEarlyLate],
                  ['Water / Laundry / Services (₹)', services, setServices],
                  ['Damage / Fine (₹, GST-exempt)', fine, setFine],
                  ['Discount (₹)', discount, setDiscount],
                ] as Array<[string, string, (v: string) => void]>).map(([label, val, setter]) => (
                  <div key={label}>
                    <label className={labelCls}>{label}</label>
                    <input
                      type="number"
                      step="any"
                      min={0}
                      value={val}
                      onChange={(e) => setter(e.target.value)}
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                ))}
              </div>
              {splitActive && (
                <div className="flex flex-wrap justify-between text-[11px] font-mono font-bold pt-1 border-t border-slate-200">
                  <span>Subtotal: {money(roomBill.subtotal - roomBill.discount)}</span>
                  <span>GST: {money(roomBill.totalTax)}</span>
                  <span>Room Bill Total: {money(roomBill.grandTotal)}</span>
                </div>
              )}
            </div>
          )}

          {showFoodSection && (
            <div className="p-3 rounded-xl border border-amber-300 bg-amber-50/60 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase text-amber-950">
                  {splitActive ? 'Food Bill (Item-Wise, pre-tax)' : 'Food & Restaurant Charges (pre-tax)'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setFoodLines((prev) => [...prev, { id: `fl-new-${Date.now()}-${prev.length}`, description: '', amount: '' }])
                  }
                  className="px-2 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add Food Line
                </button>
              </div>
              {foodLines.length === 0 && <p className="text-[11px] text-slate-500 italic">No food on this bill. Add a line to bill food.</p>}
              {foodLines.map((l) => (
                <div key={l.id} className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    className={`${inputCls} col-span-8`}
                    value={l.description}
                    placeholder="Dish / description"
                    onChange={(e) => setFoodLines((p) => p.map((x) => (x.id === l.id ? { ...x, description: e.target.value } : x)))}
                  />
                  <input
                    type="number"
                    step="any"
                    min={0}
                    className={`${inputCls} col-span-3 font-mono`}
                    value={l.amount}
                    placeholder="₹"
                    onChange={(e) => setFoodLines((p) => p.map((x) => (x.id === l.id ? { ...x, amount: e.target.value } : x)))}
                  />
                  <button
                    type="button"
                    onClick={() => setFoodLines((p) => p.filter((x) => x.id !== l.id))}
                    className="col-span-1 p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Remove line"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {splitActive && (
                <div className="flex flex-wrap justify-between text-[11px] font-mono font-bold pt-1 border-t border-amber-200">
                  <span>Food Subtotal: {money(foodBill.subtotal)}</span>
                  <span>Food GST: {money(foodBill.totalTax)}</span>
                  <span>Food Bill Total: {money(foodBill.grandTotal)}</span>
                </div>
              )}
            </div>
          )}

          {/* Payments */}
          {!splitActive && renderPayEditor('room', roomPay, combinedUnsplitBill, 'Payments Received')}
          {splitActive && showRoomSection && renderPayEditor('room', roomPay, roomBill, 'Room Bill Payments')}
          {splitActive && showFoodSection && renderPayEditor('food', foodPay, foodBill, 'Food Bill Payments')}

          <div>
            <label className={labelCls}>Notes (printed on invoice)</label>
            <input className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          <div className="p-3 rounded-xl bg-[#FFFDF7] border-2 border-[#E6D9B3] flex flex-wrap items-center justify-between gap-2 font-mono text-xs font-extrabold">
            <span>{splitActive ? 'Room + Food' : 'Invoice'} Total: {money(grandAll)}</span>
            <span className="text-emerald-700">Paid: {money(paidAll)}</span>
            <span className={dueAll > 0 ? 'text-rose-700' : 'text-emerald-700'}>{dueAll > 0 ? `Due: ${money(dueAll)}` : '✓ Fully Settled'}</span>
          </div>

          {error && <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">{error}</div>}
        </div>

        <div className="bg-[#FAFBFD] px-4 py-3 border-t border-slate-200 flex flex-wrap justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-xl font-bold text-xs cursor-pointer disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="px-5 py-2.5 bg-[#15805D] hover:bg-[#11694B] text-white rounded-xl font-extrabold text-xs shadow-md cursor-pointer disabled:opacity-60"
          >
            {isSaving ? 'Saving & Re-Issuing...' : 'Save & Re-Issue Invoice'}
          </button>
        </div>
      </div>
    </div>
  );
}
