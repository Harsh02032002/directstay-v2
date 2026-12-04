import React from 'react';
import { HybridSplitPaymentBox, createInitialHybridRows } from '../../../billing/HybridSplitPaymentBox';
import { PosOrder } from '@directstay/shared/types/pms';
import { r2 } from '@directstay/shared/billing/billCalculator';
import PosSplitBillModal from '../../legacy-pos-view/PosSplitBillModal';
import PosReceiptModal from '../../legacy-pos-view/PosReceiptModal';
import { Printer, XCircle, Pause, Play } from 'lucide-react';
import { usePosView } from '../context';

export const PosKotAndSettlementModals: React.FC = () => {
  const {
    orders,
    onUpdateOrders,
    viewingKotOrder,
    setViewingKotOrder,
    splitOrderModal,
    setSplitOrderModal,
    settlingOrder,
    setSettlingOrder,
    settlementDiscount,
    setSettlementDiscount,
    settlementPaymentMethod,
    setSettlementPaymentMethod,
    settleHybridRows,
    setSettleHybridRows,
    viewingReceiptOrder,
    setViewingReceiptOrder,
    showHeldOrdersDrawer,
    setShowHeldOrdersDrawer,
    effectiveItems,
    heldOrders,
    foodGstRate,
    computeSettledOrderTotals,
    showNotice,
    printKotTicket,
    commitUpdatedKotOrder,
    handleResumeHeldOrder,
    handleConfirmSettlement,
  } = usePosView();
  return (
    <>
      {viewingKotOrder && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <div className="text-center pb-3 border-b border-slate-200">
              <h3 className="font-black text-slate-900 text-base uppercase">KITCHEN ORDER TICKET (KOT)</h3>
              <p className="text-xs text-slate-500">Ticket #{viewingKotOrder.orderNumber}</p>
              <p className="text-xs font-bold text-amber-700 mt-1">Time: {viewingKotOrder.kotSentAt || viewingKotOrder.time}</p>
            </div>

            <div className="text-xs space-y-1 text-slate-700 border-b border-slate-200 pb-2">
              <div><strong>Guest / Customer:</strong> {viewingKotOrder.guestName || 'Walk-in Guest'}</div>
              {viewingKotOrder.customerPhone && <div><strong>Phone:</strong> {viewingKotOrder.customerPhone}</div>}
              <div><strong>Order Type:</strong> {viewingKotOrder.orderType}</div>
              {viewingKotOrder.tableNo && <div><strong>Table:</strong> {viewingKotOrder.tableNo}</div>}
              {viewingKotOrder.roomNumber && <div><strong>Room:</strong> {viewingKotOrder.roomNumber}</div>}
              {viewingKotOrder.waiterName && <div><strong>Waiter:</strong> {viewingKotOrder.waiterName}</div>}
            </div>

            <div className="space-y-2 max-h-[240px] overflow-y-auto">
              <div className="text-[10px] font-bold text-slate-500 uppercase flex justify-between border-b border-slate-200 pb-1">
                <span>Item (Qty) &amp; Fixed Menu Rate</span>
                <span>Editable KOT Price (₹)</span>
              </div>
              {viewingKotOrder.items.map((it, idx) => {
                const fixedMenuPrice = it.menuPrice ?? effectiveItems.find(m => m.id === it.itemId)?.price ?? it.price;
                const priceDiff = r2(Number(it.price || 0) - Number(fixedMenuPrice || 0));
                return (
                  <div key={idx} className="text-xs flex justify-between items-center font-bold text-slate-800 py-1.5 border-b border-slate-100 gap-2">
                    <div className="flex-1 pr-2">
                      <div>{it.quantity}x {it.itemName} {it.selectedVariant ? `(${it.selectedVariant})` : ''}</div>
                      <div className="text-[10px] font-mono text-slate-500 flex items-center gap-1.5">
                        <span>Menu Fixed: ₹{Number(fixedMenuPrice).toFixed(0)}</span>
                        {Math.abs(priceDiff) >= 0.5 && (
                          <span className={`px-1.5 py-0.2 rounded font-bold ${priceDiff < 0 ? 'bg-rose-50 text-rose-700' : 'bg-blue-50 text-blue-700'}`}>
                            {priceDiff < 0 ? `-₹${Math.abs(priceDiff)}` : `+₹${priceDiff}`}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center space-x-1">
                      <span className="text-[10px] text-amber-700 font-bold">₹</span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={it.price}
                        onChange={(e) => {
                          const newPrice = Math.max(0, parseFloat(e.target.value) || 0);
                          const updatedItems = viewingKotOrder.items.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  menuPrice: item.menuPrice ?? fixedMenuPrice,
                                  price: newPrice,
                                  total: r2(newPrice * item.quantity),
                                }
                              : item
                          );
                          const newSub = r2(updatedItems.reduce((s, itm) => s + itm.total, 0));
                          const factor = newSub > 0 ? Math.max(0, newSub - (viewingKotOrder.discount || 0)) / newSub : 0;
                          const newTax = !viewingKotOrder.isWithoutGst
                            ? r2(updatedItems.reduce((acc, itm) => acc + ((itm.total * factor) * (itm.taxRate ?? foodGstRate)) / 100, 0))
                            : 0;
                          const newGrand = r2(Math.max(0, newSub - (viewingKotOrder.discount || 0)) + newTax);
                          const updatedKot: PosOrder = {
                            ...viewingKotOrder,
                            items: updatedItems,
                            subtotal: newSub,
                            taxAmount: newTax,
                            grandTotal: newGrand
                          };
                          commitUpdatedKotOrder(updatedKot);
                        }}
                        className="w-20 px-2 py-1 border-2 border-amber-400 rounded-lg font-mono font-bold text-slate-900 text-xs text-right bg-white focus:outline-none"
                        title="Edit Food Item Price at KOT Printing"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Explicit GST Include / Exclude Option at KOT Printing (Point 3) */}
            <div className="p-3 bg-amber-50/80 rounded-xl border border-amber-200 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-800 uppercase font-mono text-[10.5px]">KOT GST Option:</span>
                <span className="font-mono font-bold text-slate-800">
                  {!viewingKotOrder.isWithoutGst ? `GST (${foodGstRate}%): ₹${(viewingKotOrder.taxAmount || 0).toFixed(2)}` : 'GST Excluded (₹0.00)'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const factor = viewingKotOrder.subtotal > 0
                      ? Math.max(0, viewingKotOrder.subtotal - (viewingKotOrder.discount || 0)) / viewingKotOrder.subtotal
                      : 0;
                    const newTax = r2(
                      viewingKotOrder.items.reduce((acc, itm) => acc + ((itm.total * factor) * (itm.taxRate ?? foodGstRate)) / 100, 0)
                    );
                    const newGrand = r2(Math.max(0, viewingKotOrder.subtotal - (viewingKotOrder.discount || 0)) + newTax);
                    commitUpdatedKotOrder({
                      ...viewingKotOrder,
                      isWithoutGst: false,
                      taxAmount: newTax,
                      grandTotal: newGrand,
                    });
                  }}
                  className={`py-1.5 px-2.5 rounded-lg font-bold text-xs border transition cursor-pointer ${
                    !viewingKotOrder.isWithoutGst
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  ✓ Include GST ({foodGstRate}%)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const newGrand = r2(Math.max(0, viewingKotOrder.subtotal - (viewingKotOrder.discount || 0)));
                    commitUpdatedKotOrder({
                      ...viewingKotOrder,
                      isWithoutGst: true,
                      taxAmount: 0,
                      grandTotal: newGrand,
                    });
                  }}
                  className={`py-1.5 px-2.5 rounded-lg font-bold text-xs border transition cursor-pointer ${
                    viewingKotOrder.isWithoutGst
                      ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  ✕ Exclude GST (0%)
                </button>
              </div>
            </div>

            <div className="flex justify-between items-center text-xs font-bold text-slate-800 pt-1 border-t border-slate-200">
              <span>Total KOT Order:</span>
              <span className="text-sm font-black text-slate-900">₹{viewingKotOrder.grandTotal.toFixed(2)}</span>
            </div>

            <div className="flex space-x-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setViewingKotOrder(null)}
                className="flex-1 py-2 bg-slate-100 text-slate-700 font-bold rounded-lg text-xs cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => printKotTicket(viewingKotOrder)}
                className="flex-1 py-2 bg-amber-600 text-white font-bold rounded-lg text-xs hover:bg-amber-700 flex items-center justify-center space-x-1 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print KOT</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: SPLIT BILL */}
      {splitOrderModal && (
        <PosSplitBillModal
          order={splitOrderModal}
          onClose={() => setSplitOrderModal(null)}
          onConfirmSplit={(updated, amounts) => {
            const updatedOrders = orders.map(o => (o.id === updated.id ? updated : o));
            onUpdateOrders(updatedOrders);
            setSplitOrderModal(null);
            showNotice(`Bill split into ${amounts.length} parts for Order #${updated.orderNumber}`);
          }}
        />
      )}

      {/* MODAL 4: SETTLEMENT */}
      {settlingOrder && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <div>
              <h3 className="text-lg font-bold text-slate-800">
                Settle Bill for Order #{settlingOrder.orderNumber}
              </h3>
              <p className="text-xs font-semibold text-slate-500 mt-0.5">
                Guest / Customer: <strong className="text-slate-800">{settlingOrder.guestName || 'Walk-in Guest'}</strong>
                {settlingOrder.roomNumber ? ` • Room ${settlingOrder.roomNumber}` : ''}
                {settlingOrder.tableNo ? ` • Table ${settlingOrder.tableNo}` : ''}
              </p>
            </div>

            {(() => {
              const previewSettled = computeSettledOrderTotals(settlingOrder, settlementDiscount);
              return (
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs space-y-1">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal:</span>
                    <span>₹{previewSettled.subtotal.toFixed(2)}</span>
                  </div>
                  {previewSettled.discount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Discount (Before GST):</span>
                      <span>- ₹{previewSettled.discount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>GST Tax:</span>
                    <span>₹{previewSettled.taxAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-slate-900 text-sm pt-1 border-t border-amber-200">
                    <span>Bill Grand Total:</span>
                    <span>₹{previewSettled.grandTotal.toFixed(2)}</span>
                  </div>
                </div>
              );
            })()}

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Additional Discount (₹)</label>
                <input
                  type="number"
                  value={settlementDiscount}
                  onChange={e => setSettlementDiscount(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-600 block mb-1">Payment Method</label>
                <select
                  value={settlementPaymentMethod}
                  onChange={e => {
                    const val = e.target.value as 'Cash' | 'Card' | 'UPI' | 'Credit' | 'Room Charge' | 'Hybrid';
                    if (val === 'Hybrid' && settlingOrder) {
                      const totals = computeSettledOrderTotals(settlingOrder, settlementDiscount);
                      setSettleHybridRows(createInitialHybridRows(totals.grandTotal, ['Cash', 'UPI', 'Card']));
                    }
                    setSettlementPaymentMethod(val);
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500"
                >
                  <option value="Cash">Cash Payment</option>
                  <option value="UPI">UPI / Digital QR</option>
                  <option value="Card">Credit / Debit Card</option>
                  <option value="Room Charge">Room Charge (Post to Folio)</option>
                  <option value="Credit">Credit / Postpaid Ledger</option>
                  <option value="Hybrid">⇄ Hybrid / Split Payment</option>
                </select>
                {settlementPaymentMethod === 'Hybrid' && settlingOrder && (
                  <HybridSplitPaymentBox
                    rows={settleHybridRows}
                    onChange={setSettleHybridRows}
                    modes={['Cash', 'UPI', 'Card']}
                    targetAmount={computeSettledOrderTotals(settlingOrder, settlementDiscount).grandTotal}
                    compact
                  />
                )}
              </div>
            </div>

            <div className="flex space-x-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setSettlingOrder(null)}
                className="flex-1 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-lg text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmSettlement}
                className="flex-1 py-2.5 bg-emerald-600 text-white font-bold rounded-lg text-xs hover:bg-emerald-700 shadow-xs"
              >
                Confirm Payment & Issue Invoice
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: RECEIPT & TAX INVOICE */}
      {viewingReceiptOrder && (
        <PosReceiptModal
          order={viewingReceiptOrder}
          onClose={() => setViewingReceiptOrder(null)}
        />
      )}

      {/* DRAWER: HELD ORDERS */}
      {showHeldOrdersDrawer && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex justify-end z-50">
          <div className="bg-white w-full max-w-md h-full p-6 space-y-4 shadow-2xl flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex justify-between items-center pb-3 border-b border-slate-200">
                <div className="flex items-center space-x-2">
                  <Pause className="w-5 h-5 text-amber-600" />
                  <h3 className="font-bold text-slate-800 text-base">Held Orders Drawer</h3>
                </div>
                <button onClick={() => setShowHeldOrdersDrawer(false)} className="text-slate-400 hover:text-slate-600">
                  <XCircle className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 max-h-[70vh] overflow-y-auto">
                {heldOrders.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-8">No held orders found.</p>
                ) : (
                  heldOrders.map(ho => (
                    <div key={ho.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
                      <div className="flex justify-between font-bold text-slate-800">
                        <span>Order #{ho.orderNumber}</span>
                        <span>₹{ho.grandTotal.toFixed(2)}</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Held at: {ho.heldAt || ho.time} • Note: "{ho.holdNote}"
                      </div>
                      <button
                        onClick={() => handleResumeHeldOrder(ho)}
                        className="w-full py-1.5 bg-amber-600 text-white rounded-lg font-bold text-xs hover:bg-amber-700 flex items-center justify-center space-x-1"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Resume Order</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <button
              onClick={() => setShowHeldOrdersDrawer(false)}
              className="w-full py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl text-xs hover:bg-slate-200"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
};
