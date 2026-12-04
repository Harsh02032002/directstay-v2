import React from 'react';
import { FoodAdvanceBooking } from '@directstay/shared/types/pms';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { Trash2, X, Split } from 'lucide-react';
import { PAYMENT_MODES, SplitRowDraft } from '../utils/helpers';

interface BookingFormModalProps {
  showModal: boolean;
  setShowModal: (v: boolean) => void;
  editingItem: FoodAdvanceBooking | null;
  bookingNumber: string;
  handleSave: (e: React.FormEvent) => void;
  guestOrGroupName: string;
  setGuestOrGroupName: (v: string) => void;
  mobile: string;
  setMobile: (v: string) => void;
  tableNumber: string;
  setTableNumber: (v: string) => void;
  availableTables: string[];
  todayStr: string;
  eventDate: string;
  setEventDate: (v: string) => void;
  eventTime: string;
  setEventTime: (v: string) => void;
  pax: string;
  setPax: (v: string) => void;
  ratePerPax: string;
  setRatePerPax: (v: string) => void;
  meals: Array<'Breakfast' | 'Lunch' | 'Dinner'>;
  toggleMeal: (m: 'Breakfast' | 'Lunch' | 'Dinner') => void;
  menuCuisine: string;
  setMenuCuisine: (v: string) => void;
  focPax: string;
  setFocPax: (v: string) => void;
  manualSubtotalOverride: string;
  setManualSubtotalOverride: (v: string) => void;
  gstEnabled: boolean;
  setGstEnabled: (v: boolean) => void;
  gstRateInput: string;
  setGstRateInput: (v: string) => void;
  computedSubtotal: number;
  effectiveGstRate: number;
  computedGst: number;
  computedCgst: number;
  computedSgst: number;
  computedTotal: number;
  splitRows: SplitRowDraft[];
  setSplitRows: React.Dispatch<React.SetStateAction<SplitRowDraft[]>>;
  addSplitRow: (setter: React.Dispatch<React.SetStateAction<SplitRowDraft[]>>, defaultMethod?: SplitRowDraft['method'], defaultAmt?: string) => void;
  totalSplitPaid: number;
  isOverpaid: boolean;
  computedBalance: number;
  specialRequest: string;
  setSpecialRequest: (v: string) => void;
}

export function BookingFormModal({
  showModal, setShowModal, editingItem, bookingNumber, handleSave,
  guestOrGroupName, setGuestOrGroupName, mobile, setMobile, tableNumber, setTableNumber, availableTables,
  todayStr, eventDate, setEventDate, eventTime, setEventTime, pax, setPax, ratePerPax, setRatePerPax,
  meals, toggleMeal, menuCuisine, setMenuCuisine, focPax, setFocPax, manualSubtotalOverride, setManualSubtotalOverride,
  gstEnabled, setGstEnabled, gstRateInput, setGstRateInput, computedSubtotal, effectiveGstRate, computedGst,
  computedCgst, computedSgst, computedTotal, splitRows, setSplitRows, addSplitRow, totalSplitPaid, isOverpaid,
  computedBalance, specialRequest, setSpecialRequest,
}: BookingFormModalProps) {
  if (!showModal) return null;
  return (
    <>
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between shrink-0">
              <div>
                <span className="text-[10px] font-mono uppercase text-amber-400 block">
                  {editingItem ? `Edit ${editingItem.bookingNumber}` : `New Booking ${bookingNumber}`}
                </span>
                <h3 className="font-serif font-bold text-base">
                  Advance Food Booking &amp; Hybrid Payment Collection
                </h3>
              </div>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4 text-xs overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Guest / Group Name *</label>
                  <input
                    type="text"
                    required
                    value={guestOrGroupName}
                    onChange={(e) => setGuestOrGroupName(e.target.value)}
                    placeholder="e.g., Sharma Family / Acme Corp"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Mobile Number</label>
                  <input
                    type="text"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="98XXXXXXXX"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Table / Hall</label>
                  <input
                    type="text"
                    list="fab-dynamic-tables"
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    placeholder={availableTables[0] || 'e.g. T-01 or Banquet Hall'}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                  <datalist id="fab-dynamic-tables">
                    {availableTables.map((t) => (
                      <option key={t} value={t} />
                    ))}
                    <option value="BANQUET" />
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Event Date *</label>
                  <input
                    type="date"
                    required
                    min={editingItem ? undefined : todayStr}
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Event Time</label>
                  <input
                    type="text"
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                    placeholder="01:00 PM"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Pax *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={pax}
                    onChange={(e) => setPax(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Rate / Pax (₹) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={ratePerPax}
                    onChange={(e) => setRatePerPax(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Meals *</label>
                  <div className="flex gap-1.5">
                    {(['Breakfast', 'Lunch', 'Dinner'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => toggleMeal(m)}
                        className={`flex-1 py-1.5 rounded-lg font-bold border cursor-pointer ${
                          meals.includes(m)
                            ? 'bg-slate-900 text-amber-400 border-slate-900'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Menu / Cuisine</label>
                  <input
                    type="text"
                    value={menuCuisine}
                    onChange={(e) => setMenuCuisine(e.target.value)}
                    placeholder="e.g., North Indian Thali + Mocktails"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">FOC Pax / Custom Subtotal</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="number"
                      min={0}
                      value={focPax}
                      onChange={(e) => setFocPax(e.target.value)}
                      placeholder="FOC"
                      className="px-2.5 py-2 border border-slate-200 rounded-xl font-mono"
                    />
                    <input
                      type="number"
                      min={0}
                      value={manualSubtotalOverride}
                      onChange={(e) => setManualSubtotalOverride(e.target.value)}
                      placeholder="Override ₹"
                      className="px-2.5 py-2 border border-slate-200 rounded-xl font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* GST & Summary Box */}
              <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 font-bold text-amber-950 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={gstEnabled}
                      onChange={(e) => setGstEnabled(e.target.checked)}
                    />
                    Apply F&amp;B GST
                  </label>
                  {gstEnabled && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-amber-900">GST %:</span>
                      <input
                        type="number"
                        min={0}
                        max={28}
                        step={0.5}
                        value={gstRateInput}
                        onChange={(e) => setGstRateInput(e.target.value)}
                        className="w-16 px-2 py-1 rounded-lg border border-amber-300 bg-white font-mono font-bold text-right"
                      />
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-amber-200/80 font-mono text-[11px]">
                  <div>
                    <span className="text-slate-500 block">Subtotal</span>
                    <strong className="text-slate-900">₹{computedSubtotal.toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">GST ({effectiveGstRate}%)</span>
                    <strong className="text-slate-900">
                      ₹{computedGst.toLocaleString('en-IN')} (CGST ₹{computedCgst} + SGST ₹{computedSgst})
                    </strong>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500 block">Total Payable</span>
                    <strong className="text-base text-slate-950">₹{computedTotal.toLocaleString('en-IN')}</strong>
                  </div>
                </div>
              </div>

              {/* HYBRID / SPLIT PAYMENT ROWS */}
              <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-bold text-emerald-950 flex items-center gap-1.5">
                      <Split className="w-4 h-4 text-emerald-700" /> Hybrid / Split Advance Payment
                    </span>
                    <span className="text-[10.5px] text-emerald-800">
                      Add multiple modes (e.g., Cash + UPI + Card) in one transaction. Supports partial or full payment.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => addSplitRow(setSplitRows, splitRows.length === 1 ? 'UPI' : 'Card', '')}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer shrink-0"
                  >
                    + Add Split Payment
                  </button>
                </div>

                <div className="space-y-2">
                  {splitRows.map((row, idx) => (
                    <div key={row.id} className="grid grid-cols-12 gap-2 items-center">
                      <select
                        value={row.method}
                        onChange={(e) =>
                          setSplitRows((prev) =>
                            prev.map((r) => (r.id === row.id ? { ...r, method: e.target.value as any } : r))
                          )
                        }
                        className="col-span-3 px-2.5 py-1.5 rounded-xl border border-emerald-300 bg-white font-bold"
                      >
                        {PAYMENT_MODES.map((pm) => (
                          <option key={pm} value={pm}>
                            {pm}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={0}
                        step={0.01}
                        value={row.amount}
                        onChange={(e) =>
                          setSplitRows((prev) =>
                            prev.map((r) => (r.id === row.id ? { ...r, amount: e.target.value } : r))
                          )
                        }
                        placeholder="Amount ₹"
                        className="col-span-3 px-2.5 py-1.5 rounded-xl border border-emerald-300 bg-white font-mono font-bold"
                      />
                      <input
                        type="text"
                        value={row.reference}
                        onChange={(e) =>
                          setSplitRows((prev) =>
                            prev.map((r) => (r.id === row.id ? { ...r, reference: e.target.value } : r))
                          )
                        }
                        placeholder="UTR / Ref / Card Last 4"
                        className="col-span-4 px-2.5 py-1.5 rounded-xl border border-emerald-200 bg-white"
                      />
                      <div className="col-span-2 flex justify-end">
                        {splitRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setSplitRows((prev) => prev.filter((r) => r.id !== row.id))}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                            title={`Remove split #${idx + 1}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-200 font-mono text-xs">
                  <span className="font-bold text-emerald-900">
                    Total Collected: ₹{totalSplitPaid.toLocaleString('en-IN')}
                  </span>
                  <span className={`font-extrabold ${isOverpaid ? 'text-rose-700' : 'text-slate-900'}`}>
                    {isOverpaid
                      ? `⚠ Overpaid by ₹${r2(totalSplitPaid - computedTotal)}`
                      : `Balance Due: ₹${computedBalance.toLocaleString('en-IN')}`}
                  </span>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">Special Request / Menu Notes</label>
                <input
                  type="text"
                  value={specialRequest}
                  onChange={(e) => setSpecialRequest(e.target.value)}
                  placeholder="Jain food, birthday cake setup, extra seating..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isOverpaid}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-amber-400 font-bold cursor-pointer"
                >
                  {editingItem ? 'Update Advance Booking' : 'Save Advance Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
