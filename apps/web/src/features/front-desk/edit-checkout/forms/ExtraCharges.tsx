import React from 'react';
import { Plus, Trash2, Receipt } from 'lucide-react';
import type { EditCheckoutModel } from '../hooks/useEditCheckout';

export default function ExtraCharges({ model }: { model: EditCheckoutModel }) {
  const {
    existingStayInv, liveCalc, newChargeCategory, setNewChargeCategory, newChargeDesc, setNewChargeDesc,
    newChargeAmt, setNewChargeAmt, handleAddExtraCharge, editExtraCharges, setEditExtraCharges,
  } = model;

  return (
    <>
          {/* Extra Charges / Laundry / Water / Late Checkout / Fine Editor */}
          <div className="p-4 rounded-xl border border-luxury-brown-200 bg-white space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-serif font-bold text-luxury-brown-950 flex items-center gap-1.5">
                <Receipt className="w-4 h-4 text-[#9E2A2B]" /> Extra Charges &amp; Add-ons (Laundry, Water, Late Check-Out, Fine)
              </span>
              {existingStayInv && (
                <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200">
                  Invoice #{existingStayInv.invoiceNumber} ({liveCalc.gstRate > 0 ? `GST ${liveCalc.gstRate}%` : '0% No GST'})
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
              <div className="sm:col-span-3 space-y-1">
                <label className="text-[10px] font-mono uppercase text-slate-500 font-bold block">Category</label>
                <select
                  value={newChargeCategory}
                  onChange={(e) => setNewChargeCategory(e.target.value as any)}
                  className="w-full px-2.5 py-2 border border-luxury-brown-200 rounded-lg text-xs font-bold bg-white"
                >
                  <option value="Laundry">Laundry</option>
                  <option value="Water Bottle">Water Bottle</option>
                  <option value="Food">Food / Kitchen</option>
                  <option value="Extra Bed">Extra Bed</option>
                  <option value="Late Checkout">Late Check-Out</option>
                  <option value="Damage">Damage / Fine</option>
                  <option value="Other">Other Charge</option>
                </select>
              </div>
              <div className="sm:col-span-5 space-y-1">
                <label className="text-[10px] font-mono uppercase text-slate-500 font-bold block">Description</label>
                <input
                  type="text"
                  value={newChargeDesc}
                  onChange={(e) => setNewChargeDesc(e.target.value)}
                  placeholder="e.g. Laundry x2, Late departure..."
                  className="w-full px-2.5 py-2 border border-luxury-brown-200 rounded-lg text-xs bg-white"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-[10px] font-mono uppercase text-slate-500 font-bold block">Amount ₹</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={newChargeAmt}
                  onWheel={(e) => e.currentTarget.blur()}
                  onChange={(e) => setNewChargeAmt(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="0"
                  className="w-full px-2.5 py-2 border border-luxury-brown-200 rounded-lg text-xs font-mono font-bold bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={handleAddExtraCharge}
                  className="w-full py-2 px-3 rounded-lg bg-[#F6DE98] hover:bg-[#E8CE84] border border-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>

            {editExtraCharges.length > 0 && (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-[#FAF7F2]/60">
                {editExtraCharges.map((ec) => (
                  <div key={ec.id} className="px-3 py-1.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-mono text-[10px] font-bold uppercase text-[color:var(--ds-accent-dark,#8B691E)] mr-2">
                        [{ec.category}]
                      </span>
                      <span className="font-medium text-slate-800">{ec.description}</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-bold text-slate-900">
                        ₹{Number(ec.amount || 0).toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditExtraCharges((prev) => prev.filter((x) => x.id !== ec.id))}
                        className="text-rose-600 hover:bg-rose-50 p-1 rounded cursor-pointer"
                        title="Remove charge"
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
