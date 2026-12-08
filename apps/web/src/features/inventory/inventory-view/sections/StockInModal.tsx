import React from 'react';
import { ArrowDownRight, ArrowUpRight, X, FileText } from 'lucide-react';
import { useInventoryView } from '../context';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export const StockInModal: React.FC = () => {
  const {
    products,
    viewingPurchase,
    setViewingPurchase,
    showStockInModal,
    setShowStockInModal,
    inProdId,
    setInProdId,
    inQty,
    setInQty,
    inDate,
    setInDate,
    inReason,
    setInReason,
    inNotes,
    setInNotes,
    handleSaveStockIn,
    showStockOutModal,
    setShowStockOutModal,
    outProdId,
    setOutProdId,
    outQty,
    setOutQty,
    outDate,
    setOutDate,
    outReason,
    setOutReason,
    outNotes,
    setOutNotes,
    handleSaveStockOut,
  } = useInventoryView();
  return (
    <>
{/* ========================================================= */}
{/* MODAL 5: MANUAL STOCK IN */}
{/* ========================================================= */}
{showStockInModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-md overflow-hidden animate-fade-in">
            <div className="bg-emerald-900 text-white p-5 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <ArrowDownRight className="w-5 h-5 text-emerald-300" />
                <h3 className="font-serif font-bold text-base">Record Stock In (+Add)</h3>
              </div>
              <button onClick={() => setShowStockInModal(false)} className="p-1 hover:bg-emerald-800 rounded text-emerald-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStockIn} className="p-6 space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Select Product *</label>
                <select
                  value={inProdId}
                  onChange={(e) => setInProdId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl focus:outline-none focus:border-luxury-gold-500 font-serif font-bold"
                >
                  {products.map(p => (
                    <option key={p.id} value={p.id}>[{p.code}] {p.name} (Current: {p.currentStock} {p.unit})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Quantity to Add *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={inQty}
                    onChange={(e) => setInQty(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl font-mono focus:outline-none focus:border-luxury-gold-500 font-bold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Date *</label>
                  <input
                    type="date"
                    required
                    value={inDate}
                    onChange={(e) => setInDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl font-mono focus:outline-none focus:border-luxury-gold-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Reason Type</label>
                <CustomizableSelect
                  value={inReason}
                  onChange={(e) => setInReason(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl focus:outline-none focus:border-luxury-gold-500"
                >
                  <option value="Manual Stock In">Manual Stock In</option>
                  <option value="Initial Opening Stock">Initial Opening Stock</option>
                  <option value="Return from Room">Return from Room</option>
                  <option value="Audit Correction">Audit Correction</option>
                  <option value="Other Addition">Other Addition</option>
                </CustomizableSelect>
              </div>

              <div className="space-y-1">
                <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Remarks / Notes</label>
                <input
                  type="text"
                  placeholder="Optional notes..."
                  value={inNotes}
                  onChange={(e) => setInNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl focus:outline-none focus:border-luxury-gold-500"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-luxury-brown-100">
                <button
                  type="button"
                  onClick={() => setShowStockInModal(false)}
                  className="px-4 py-2 border border-luxury-brown-200 text-luxury-brown-700 rounded-xl font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow"
                >
                  Confirm Stock In
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
{/* ========================================================= */}
{/* MODAL 6: MANUAL STOCK OUT */}
{/* ========================================================= */}
{showStockOutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-md overflow-hidden animate-fade-in">
            <div className="bg-rose-900 text-white p-5 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <ArrowUpRight className="w-5 h-5 text-rose-300" />
                <h3 className="font-serif font-bold text-base">Record Stock Out (-Deduct)</h3>
              </div>
              <button onClick={() => setShowStockOutModal(false)} className="p-1 hover:bg-rose-800 rounded text-rose-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStockOut} className="p-6 space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Select Product *</label>
                <select
                  value={outProdId}
                  onChange={(e) => setOutProdId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl focus:outline-none focus:border-luxury-gold-500 font-serif font-bold"
                >
                  {products.map(p => (
                    <option key={p.id} value={p.id}>[{p.code}] {p.name} (Current: {p.currentStock} {p.unit})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Quantity to Issue *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={outQty}
                    onChange={(e) => setOutQty(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl font-mono focus:outline-none focus:border-luxury-gold-500 font-bold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Date *</label>
                  <input
                    type="date"
                    required
                    value={outDate}
                    onChange={(e) => setOutDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl font-mono focus:outline-none focus:border-luxury-gold-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Reason / Purpose</label>
                <CustomizableSelect
                  value={outReason}
                  onChange={(e) => setOutReason(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl focus:outline-none focus:border-luxury-gold-500"
                >
                  <option value="Housekeeping Usage">Housekeeping Usage</option>
                  <option value="Room Amenities Issue">Room Amenities Issue</option>
                  <option value="Kitchen Issue">Kitchen Issue</option>
                  <option value="Maintenance Work">Maintenance Work</option>
                  <option value="Damaged / Expired">Damaged / Expired</option>
                  <option value="Loss or Theft">Loss or Theft</option>
                </CustomizableSelect>
              </div>

              <div className="space-y-1">
                <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Issued To / Remarks</label>
                <input
                  type="text"
                  placeholder="e.g. Issued to Staff Ramesh or Room 104..."
                  value={outNotes}
                  onChange={(e) => setOutNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl focus:outline-none focus:border-luxury-gold-500"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-luxury-brown-100">
                <button
                  type="button"
                  onClick={() => setShowStockOutModal(false)}
                  className="px-4 py-2 border border-luxury-brown-200 text-luxury-brown-700 rounded-xl font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-xl shadow"
                >
                  Deduct & Issue Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
{/* ========================================================= */}
{/* MODAL 7: VIEW PURCHASE VOUCHER */}
{/* ========================================================= */}
{viewingPurchase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in max-h-[90vh] flex flex-col">
            <div className="bg-gradient-to-r from-luxury-brown-900 to-black text-white p-5 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-luxury-gold-400" />
                <h3 className="font-serif font-bold text-base">Purchase Voucher Details</h3>
              </div>
              <button onClick={() => setViewingPurchase(null)} className="p-1 hover:bg-luxury-brown-800 rounded text-luxury-brown-300">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs overflow-y-auto">
              <div className="flex justify-between items-start border-b border-luxury-brown-100 pb-3">
                <div>
                  <span className="font-mono text-luxury-gold-800 font-bold block text-sm">{viewingPurchase.purchaseNumber}</span>
                  <span className="text-luxury-brown-500 font-mono">Date: {viewingPurchase.date}</span>
                </div>
                <div className="text-right">
                  <span className="font-serif font-bold text-luxury-brown-950 block">{viewingPurchase.supplierName}</span>
                  <span className="text-[10px] text-emerald-800 font-mono bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    Status: {viewingPurchase.status}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <span className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Items Purchased</span>
                <div className="bg-luxury-beige-50 rounded-xl p-3 border border-luxury-brown-100 divide-y divide-luxury-brown-100">
                  {viewingPurchase.items.map((item, idx) => (
                    <div key={idx} className="py-2 flex justify-between items-center">
                      <div>
                        <span className="font-serif font-bold text-luxury-brown-950 block">[{item.productCode}] {item.productName}</span>
                        <span className="font-mono text-[10px] text-luxury-brown-500">
                          {item.quantity} x ₹{item.unitPrice}
                        </span>
                      </div>
                      <span className="font-mono font-bold text-luxury-brown-950">
                        ₹{Number(item.totalPrice || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-luxury-brown-900 text-luxury-gold-300 rounded-xl flex justify-between items-center font-mono font-bold">
                <span>Grand Total Paid:</span>
                <span className="text-base text-white">₹{Number(viewingPurchase.grandTotal || 0).toLocaleString('en-IN')}</span>
              </div>

              {viewingPurchase.notes && (
                <div className="p-3 bg-white border border-luxury-brown-200 rounded-xl text-luxury-brown-700">
                  <span className="font-mono font-bold text-[10px] block uppercase text-luxury-brown-400">Notes</span>
                  <p className="font-sans italic">{viewingPurchase.notes}</p>
                </div>
              )}
            </div>

            <div className="p-4 bg-luxury-beige-50 border-t border-luxury-brown-100 flex justify-end gap-2 shrink-0">
              <button
                onClick={() => setViewingPurchase(null)}
                className="px-5 py-2 bg-luxury-brown-900 text-white rounded-xl font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
