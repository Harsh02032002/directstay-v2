import React from 'react';
import { Plus, Trash2, AlertCircle } from 'lucide-react';
import { formatINRDecimal } from '../../../../shared/lib/formatters';
import type { CheckoutClearanceModel } from '../hooks/useCheckoutClearance';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export default function CheckoutCharges({ model }: { model: CheckoutClearanceModel }) {
  const {
    coHasDamageFine, addedServices, setCoHasDamageFine, onRegisterLostFound, setShowCheckoutLf,
    showCheckoutLf, coLfLoggedItems, roomDisplay, guestName, coLfItemName, setCoLfItemName, coLfCategory,
    setCoLfCategory, coLfStorage, setCoLfStorage, handleLogCheckoutFoundItem, coLfNotes, setCoLfNotes,
    handleAddCharge, chargeCategory, setChargeCategory, waterBottleEnabled, chargeDesc, setChargeDesc,
    chargeAmt, setChargeAmt, handleRemoveAddedCharge,
  } = model;

  return (
    <>
          {/* 2. Room Damage / Tod-Phod Fine & New Checkout Charges */}
          <div
            className={`p-4 rounded-xl border-2 space-y-3 transition-all ${
              coHasDamageFine || addedServices.length > 0
                ? 'bg-rose-50/85 border-rose-300'
                : 'bg-[#FFFDF7] border-[color:var(--ds-accent,#C49A3A)]/50'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-rose-200/60 pb-2">
              <div>
                <h4 className="font-serif font-bold text-[color:var(--ds-primary,#17120F)] text-sm flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-[#D92D4B]" /> 2. New Checkout Charges / Damage Fine
                </h4>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Add any new damage fine, late checkout charge, or extra service discovered at checkout:
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCoHasDamageFine(false)}
                  className={`px-3 py-1.5 rounded-lg font-mono text-[11px] font-bold border cursor-pointer transition-all ${
                    !coHasDamageFine && addedServices.length === 0
                      ? 'bg-[#15805D] text-white border-[#15805D] shadow-xs'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-emerald-50'
                  }`}
                >
                  ✓ Room OK (₹0 Fine)
                </button>
                <button
                  type="button"
                  onClick={() => setCoHasDamageFine(true)}
                  className={`px-3 py-1.5 rounded-lg font-mono text-[11px] font-bold border cursor-pointer transition-all ${
                    coHasDamageFine
                      ? 'bg-[#D92D4B] text-white border-[#D92D4B] shadow-xs'
                      : 'bg-white text-[#D92D4B] border-rose-300 hover:bg-rose-50'
                  }`}
                >
                  ⚠️ Add Damage Fine
                </button>
                {onRegisterLostFound && (
                  <button
                    type="button"
                    onClick={() => setShowCheckoutLf((v) => !v)}
                    className={`px-3 py-1.5 rounded-lg font-mono text-[11px] font-bold border cursor-pointer transition-all ${
                      showCheckoutLf || coLfLoggedItems.length > 0
                        ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
                        : 'bg-white text-amber-800 border-amber-300 hover:bg-amber-50'
                    }`}
                  >
                    🧳 Found Item in Room {coLfLoggedItems.length > 0 ? `(${coLfLoggedItems.length})` : ''}
                  </button>
                )}
              </div>
            </div>

            {onRegisterLostFound && showCheckoutLf && (
              <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-300 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-950">
                    Register Item Found in Room {roomDisplay} → Central Lost &amp; Found Register
                  </span>
                  <span className="text-[10px] font-mono text-amber-800">Guest: {guestName}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={coLfItemName}
                    onChange={(e) => setCoLfItemName(e.target.value)}
                    placeholder="Item found (e.g. Phone Charger, Watch)"
                    className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-amber-200 bg-white text-xs"
                  />
                  <CustomizableSelect
                    value={coLfCategory}
                    onChange={(e) => setCoLfCategory(e.target.value)}
                    className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-amber-200 bg-white text-xs font-semibold"
                  >
                    <option value="Electronics">Electronics</option>
                    <option value="Documents/Wallet">Documents/Wallet</option>
                    <option value="Jewelry">Jewelry</option>
                    <option value="Clothing">Clothing</option>
                    <option value="Bags & Luggage">Bags &amp; Luggage</option>
                    <option value="Keys & Cards">Keys &amp; Cards</option>
                    <option value="Others">Others</option>
                  </CustomizableSelect>
                  <input
                    type="text"
                    value={coLfStorage}
                    onChange={(e) => setCoLfStorage(e.target.value)}
                    placeholder="Storage (e.g. Front Desk Safe)"
                    className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-amber-200 bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleLogCheckoutFoundItem}
                    disabled={!coLfItemName.trim()}
                    className="sm:col-span-2 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-amber-400 font-bold text-xs cursor-pointer"
                  >
                    + Log Item
                  </button>
                </div>
                <input
                  type="text"
                  value={coLfNotes}
                  onChange={(e) => setCoLfNotes(e.target.value)}
                  placeholder="Optional notes (location in room, color, condition...)"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-amber-200 bg-white text-xs"
                />
                {coLfLoggedItems.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {coLfLoggedItems.map((it, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 text-[10.5px] font-bold"
                      >
                        ✓ Logged: {it.itemName} ({it.category})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Quick Presets */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-mono uppercase font-bold text-slate-500 block">
                Quick Presets (Click to Add):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'Broken Glass / Crockery', amt: 500, cat: 'DAMAGE / FINE' as const },
                  { label: 'Bed Sheet / Towel Stain', amt: 800, cat: 'DAMAGE / FINE' as const },
                  { label: 'Room Key / Card Lost', amt: 500, cat: 'DAMAGE / FINE' as const },
                  { label: 'TV / Remote / AC Damage', amt: 2000, cat: 'DAMAGE / FINE' as const },
                  { label: 'Smoking / Property Fine', amt: 1500, cat: 'DAMAGE / FINE' as const },
                  { label: 'Late Checkout Fee (Post 12 PM)', amt: 1000, cat: 'SPA / OTHER' as const },
                  { label: 'Express Laundry Press', amt: 350, cat: 'LAUNDRY' as const },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setCoHasDamageFine(true);
                      handleAddCharge(preset.label, preset.amt, preset.cat);
                    }}
                    className="px-2.5 py-1 bg-white hover:bg-rose-100 text-[#9E2A2B] border border-rose-200 rounded-lg text-[10.5px] font-mono font-bold transition cursor-pointer"
                  >
                    + {preset.label} (₹{preset.amt})
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Input */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end pt-1">
              <div className="sm:col-span-3">
                <label className="text-[10px] font-mono uppercase text-slate-500 block mb-1">Category</label>
                <select
                  value={chargeCategory}
                  onChange={(e) => setChargeCategory(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 border bg-white rounded-lg text-xs font-bold"
                >
                  <option value="DAMAGE / FINE">Damage / Fine</option>
                  <option value="ROOM SERVICE">POS Food / Room Service</option>
                  <option value="LAUNDRY">Laundry Service</option>
                  {waterBottleEnabled && <option value="WATER BOTTLE">Water Bottles</option>}
                  <option value="EXTRA BED">Extra Bed</option>
                  <option value="SPA / OTHER">Late Checkout / Other</option>
                </select>
              </div>
              <div className="sm:col-span-5">
                <label className="text-[10px] font-mono uppercase text-slate-500 block mb-1">Description</label>
                <input
                  type="text"
                  value={chargeDesc}
                  onChange={(e) => setChargeDesc(e.target.value)}
                  placeholder="e.g. Mini-bar snacks, AC remote damage, towel stain..."
                  className="w-full px-3 py-1.5 border bg-white rounded-lg text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-[10px] font-mono uppercase text-slate-500 block mb-1">Amount (₹)</label>
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={chargeAmt || ''}
                  onChange={(e) => setChargeAmt(Number(e.target.value))}
                  placeholder="0"
                  className="w-full px-3 py-1.5 border bg-white rounded-lg text-xs font-mono font-bold"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={() => handleAddCharge()}
                  className="w-full py-1.5 px-3 bg-[#9E2A2B] hover:bg-[#802223] text-white font-bold rounded-lg text-xs flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add to Bill
                </button>
              </div>
            </div>

            {/* Newly added checkout charges */}
            {addedServices.length > 0 && (
              <div className="border bg-white rounded-xl divide-y max-h-36 overflow-y-auto mt-2">
                {addedServices.map((ec) => (
                  <div key={ec.id} className="px-3 py-1.5 flex justify-between items-center text-xs">
                    <div>
                      <span className="font-bold text-[#9E2A2B] font-mono text-[10px] mr-2">
                        [NEW • {ec.serviceType}]
                      </span>
                      <span className="font-medium text-slate-800">{ec.description}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-900">
                        {formatINRDecimal(ec.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveAddedCharge(ec.id)}
                        className="text-rose-600 hover:bg-rose-50 p-1 rounded cursor-pointer"
                        title="Remove Charge"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
    </>
  );
}
