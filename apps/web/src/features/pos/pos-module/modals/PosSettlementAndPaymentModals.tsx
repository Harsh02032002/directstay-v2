import React from 'react';
import { X, Receipt, History } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { usePosModule } from '../context';
import { PosOrderGstDetails } from '../components/PosOrderGstDetails';

export const PosSettlementAndPaymentModals: React.FC = () => {
  const {
    loggedInUser,
    orderPaymentModal,
    setOrderPaymentModal,
    orderPayAmtInput,
    setOrderPayAmtInput,
    orderPayMethod,
    setOrderPayMethod,
    orderPayCashTendered,
    setOrderPayCashTendered,
    orderPayUpiUtr,
    setOrderPayUpiUtr,
    orderPayUpiVerified,
    setOrderPayUpiVerified,
    orderPayCardNetwork,
    setOrderPayCardNetwork,
    orderPayCardLast4,
    setOrderPayCardLast4,
    orderPayBankName,
    setOrderPayBankName,
    orderPayBankRef,
    setOrderPayBankRef,
    voidModalOrder,
    setVoidModalOrder,
    voidReasonInput,
    setVoidReasonInput,
    refundAmountInput,
    setRefundAmountInput,
    canApprove,
    setSettleTable,
    settleMode,
    setSettleMode,
    settleAmount,
    setSettleAmount,
    settleCashTendered,
    setSettleCashTendered,
    settleUpiUtr,
    setSettleUpiUtr,
    settleUpiVerified,
    setSettleUpiVerified,
    settleCardNetwork,
    setSettleCardNetwork,
    settleCardLast4,
    setSettleCardLast4,
    settleBankName,
    setSettleBankName,
    settleBankRef,
    setSettleBankRef,
    settleRows,
    setSettleRows,
    settleGroup,
    handleSettleTable,
    handleRecordAdditionalPayment,
    handleVoidPayment,
    reverseStockOnVoid,
    setReverseStockOnVoid,
    handleConfirmVoidOrRefund,
  } = usePosModule();
  return (
    <>
      {settleGroup && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSettleTable(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Settle Consolidated Bill — Table {settleGroup.table}
                </h3>
                <p className="text-xs text-slate-500">
                  {settleGroup.orders.length} KOT ticket(s) • Total Bill {formatCurrency(settleGroup.total)}
                  {settleGroup.paid > 0 ? ` • Previously Paid ${formatCurrency(settleGroup.paid)}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettleTable(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 text-xs border border-slate-200 rounded-xl p-2.5 bg-slate-50">
              {settleGroup.orders.map((o) => (
                <div key={o.id} className="py-1.5 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-800">
                      {o.orderNumber} ({o.kotNumber || 'KOT'})
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {o.items.map((i) => `${i.qty}x ${i.name}`).join(', ')}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-slate-900">{formatCurrency(o.grandTotal)}</div>
                    {(o.amountPaid ?? 0) > 0 && (
                      <div className="text-[10px] text-emerald-700">Paid: {formatCurrency(o.amountPaid || 0)}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="grid grid-cols-5 gap-1.5">
                {(['Cash', 'UPI', 'Card', 'Bank Transfer', 'Hybrid'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSettleMode(m)}
                    className={`py-1.5 px-2 rounded-lg font-bold border text-[11px] cursor-pointer ${
                      settleMode === m
                        ? 'bg-slate-900 text-amber-400 border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              {settleMode !== 'Hybrid' ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                        Amount to Settle (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={settleGroup.due}
                        value={settleAmount}
                        onChange={(e) =>
                          setSettleAmount(e.target.value === '' ? '' : Math.max(0, Number(e.target.value) || 0))
                        }
                        placeholder={`Full ₹${settleGroup.due}`}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                      />
                    </div>
                    {settleMode === 'Cash' && (
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                          Cash Tendered (₹)
                        </label>
                        <input
                          type="number"
                          value={settleCashTendered}
                          onChange={(e) => setSettleCashTendered(e.target.value === '' ? '' : Number(e.target.value))}
                          placeholder="Amount handed"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                        />
                        {(Number(settleCashTendered) || 0) > (settleAmount === '' ? settleGroup.due : Number(settleAmount) || 0) && (
                          <p className="text-[10px] font-extrabold text-emerald-700 mt-1">
                            Change: {formatCurrency((Number(settleCashTendered) || 0) - (settleAmount === '' ? settleGroup.due : Number(settleAmount) || 0))}
                          </p>
                        )}
                      </div>
                    )}
                    {settleMode === 'UPI' && (
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                          UPI UTR / Ref (Required) *
                        </label>
                        <input
                          type="text"
                          value={settleUpiUtr}
                          onChange={(e) => setSettleUpiUtr(e.target.value)}
                          placeholder="12-digit UPI UTR"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white font-mono text-[11px]"
                        />
                      </div>
                    )}
                    {settleMode === 'Card' && (
                      <div className="flex gap-1.5">
                        <select
                          value={settleCardNetwork}
                          onChange={(e) => setSettleCardNetwork(e.target.value as any)}
                          className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-bold"
                        >
                          <option value="Visa">Visa</option>
                          <option value="Mastercard">Mastercard</option>
                          <option value="RuPay">RuPay</option>
                          <option value="Amex">Amex</option>
                        </select>
                        <input
                          type="text"
                          maxLength={4}
                          value={settleCardLast4}
                          onChange={(e) => setSettleCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          placeholder="Last 4"
                          className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-mono text-[11px]"
                        />
                      </div>
                    )}
                    {settleMode === 'Bank Transfer' && (
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={settleBankName}
                          onChange={(e) => setSettleBankName(e.target.value)}
                          placeholder="Bank (e.g. HDFC)"
                          className="w-1/2 px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px]"
                        />
                        <input
                          type="text"
                          value={settleBankRef}
                          onChange={(e) => setSettleBankRef(e.target.value)}
                          placeholder="Ref / UTR"
                          className="w-1/2 px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px]"
                        />
                      </div>
                    )}
                  </div>
                  {settleMode === 'UPI' && (
                    <label className="flex items-center gap-1.5 p-2 rounded-lg bg-emerald-50 border border-emerald-300 text-xs font-bold text-emerald-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settleUpiVerified}
                        onChange={(e) => setSettleUpiVerified(e.target.checked)}
                        className="w-4 h-4 accent-emerald-600"
                      />
                      <span>Payment verified on merchant soundbox/bank app by {loggedInUser}</span>
                    </label>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {settleRows.map((row, idx) => (
                    <div key={row.id} className="grid grid-cols-12 gap-1.5 items-center">
                      <select
                        value={row.method}
                        onChange={(e) => {
                          const next = [...settleRows];
                          next[idx] = { ...row, method: e.target.value as any };
                          setSettleRows(next);
                        }}
                        className="col-span-5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                      >
                        <option value="Cash">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="Card">Card</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                      </select>
                      <input
                        type="number"
                        min={0}
                        value={row.amount}
                        onChange={(e) => {
                          const next = [...settleRows];
                          next[idx] = {
                            ...row,
                            amount: e.target.value === '' ? '' : Math.max(0, Number(e.target.value) || 0),
                          };
                          setSettleRows(next);
                        }}
                        placeholder="Amount ₹"
                        className="col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                      />
                      <input
                        type="text"
                        value={row.reference}
                        onChange={(e) => {
                          const next = [...settleRows];
                          next[idx] = { ...row, reference: e.target.value };
                          setSettleRows(next);
                        }}
                        placeholder="Ref / UTR"
                        className="col-span-3 px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px]"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setSettleTable(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSettleTable}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
              >
                Record Payment &amp; Print Consolidated Bill
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL B2: DEDICATED ORDER PAYMENT & SETTLEMENT MODAL (ALL ORDERS)     */}
      {/* ===================================================================== */}
      {orderPaymentModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setOrderPaymentModal(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full p-5 space-y-4 my-8"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-amber-600" />
                  Order Payment &amp; Settlement — {orderPaymentModal.orderNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  {orderPaymentModal.orderType} • {orderPaymentModal.tableNumber ? `Table ${orderPaymentModal.tableNumber}` : orderPaymentModal.roomNumber ? `Room ${orderPaymentModal.roomNumber}` : 'Takeaway'} • {orderPaymentModal.customerName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOrderPaymentModal(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Financial Overview */}
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] text-slate-500 font-bold block uppercase">Grand Total</span>
                <strong className="text-sm font-extrabold text-slate-900">{formatCurrency(orderPaymentModal.grandTotal)}</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="text-[10px] text-emerald-700 font-bold block uppercase">Total Paid</span>
                <strong className="text-sm font-extrabold text-emerald-700">{formatCurrency(orderPaymentModal.amountPaid || 0)}</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200">
                <span className="text-[10px] text-rose-700 font-bold block uppercase">Balance Due</span>
                <strong className="text-sm font-extrabold text-rose-700">
                  {formatCurrency(orderPaymentModal.balanceDue ?? Math.max(0, orderPaymentModal.grandTotal - (orderPaymentModal.amountPaid || 0)))}
                </strong>
              </div>
            </div>

            <PosOrderGstDetails order={orderPaymentModal} onSaved={(o) => setOrderPaymentModal(o)} />

            {/* Payment History */}
            <div>
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-slate-500" /> Payment History ({orderPaymentModal.payments?.length || 0} transaction{orderPaymentModal.payments?.length === 1 ? '' : 's'})
              </h4>
              {orderPaymentModal.payments && orderPaymentModal.payments.length > 0 ? (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-xs max-h-48 overflow-y-auto">
                  {orderPaymentModal.payments.map((p, idx) => (
                    <div key={p.id || idx} className="p-2.5 bg-white flex items-center justify-between">
                      <div>
                        <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                          <span>{p.method}</span>
                          <span className="text-emerald-700 font-black">{formatCurrency(p.amount)}</span>
                          {p.verificationStatus === 'verified' && (
                            <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              Verified
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 space-x-2">
                          {p.reference && <span>Ref/UTR: <strong className="font-mono">{p.reference}</strong></span>}
                          {p.cardLast4 && <span>Card: ••••{p.cardLast4} ({p.cardNetwork || 'Card'})</span>}
                          {p.cardTerminal && <span>EDC Slip: {p.cardTerminal}</span>}
                          {p.bankName && <span>Bank: {p.bankName}</span>}
                          {p.verifiedBy && <span>Verified by {p.verifiedBy}</span>}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 block">{p.time?.slice(11, 19) || p.time || ''}</span>
                        {canApprove && (
                          <button
                            type="button"
                            onClick={() => handleVoidPayment(orderPaymentModal, p.id, p.amount)}
                            className="text-[10px] text-rose-600 hover:text-rose-800 font-bold underline cursor-pointer mt-0.5"
                          >
                            Void / Refund
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-3 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                  No payments recorded yet. Order is completely unpaid.
                </div>
              )}
            </div>

            {/* Manual Payment Entry Form (if balance due > 0) */}
            {(orderPaymentModal.balanceDue ?? Math.max(0, orderPaymentModal.grandTotal - (orderPaymentModal.amountPaid || 0))) > 0.5 ? (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    Record Manual Payment (Authorized Staff Verification)
                  </span>
                  <span className="text-xs font-extrabold text-amber-700">
                    Due: {formatCurrency(orderPaymentModal.balanceDue ?? 0)}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {(['Cash', 'UPI', 'Card', 'Bank Transfer'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setOrderPayMethod(m)}
                      className={`py-1.5 px-2 rounded-lg font-bold text-xs border cursor-pointer ${
                        orderPayMethod === m
                          ? 'bg-slate-900 text-amber-400 border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Payment Amount (₹)</label>
                    <input
                      type="number"
                      min={1}
                      max={orderPaymentModal.balanceDue ?? orderPaymentModal.grandTotal}
                      value={orderPayAmtInput}
                      onChange={(e) => setOrderPayAmtInput(e.target.value === '' ? '' : Number(e.target.value))}
                      placeholder={`Full: ${orderPaymentModal.balanceDue ?? orderPaymentModal.grandTotal}`}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                    />
                  </div>

                  {orderPayMethod === 'Cash' && (
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Cash Tendered (₹)</label>
                      <input
                        type="number"
                        value={orderPayCashTendered}
                        onChange={(e) => setOrderPayCashTendered(e.target.value === '' ? '' : Number(e.target.value))}
                        placeholder="Tendered by customer"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                      />
                      {(Number(orderPayCashTendered) || 0) > (Number(orderPayAmtInput) || (orderPaymentModal.balanceDue ?? 0)) && (
                        <p className="text-[10px] font-extrabold text-emerald-700 mt-1">
                          Change to Return: {formatCurrency((Number(orderPayCashTendered) || 0) - (Number(orderPayAmtInput) || (orderPaymentModal.balanceDue ?? 0)))}
                        </p>
                      )}
                    </div>
                  )}

                  {orderPayMethod === 'UPI' && (
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">UPI UTR / Reference # *</label>
                      <input
                        type="text"
                        value={orderPayUpiUtr}
                        onChange={(e) => setOrderPayUpiUtr(e.target.value)}
                        placeholder="12-digit UTR from phone"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                      />
                    </div>
                  )}

                  {orderPayMethod === 'Card' && (
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Card Network &amp; Last 4</label>
                      <div className="flex gap-1.5">
                        <select
                          value={orderPayCardNetwork}
                          onChange={(e) => setOrderPayCardNetwork(e.target.value as any)}
                          className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
                        >
                          <option value="Visa">Visa</option>
                          <option value="Mastercard">Mastercard</option>
                          <option value="RuPay">RuPay</option>
                          <option value="Amex">Amex</option>
                          <option value="Other">Other</option>
                        </select>
                        <input
                          type="text"
                          maxLength={4}
                          value={orderPayCardLast4}
                          onChange={(e) => setOrderPayCardLast4(e.target.value)}
                          placeholder="4021"
                          className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                        />
                      </div>
                    </div>
                  )}

                  {orderPayMethod === 'Bank Transfer' && (
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Bank Name &amp; Ref #</label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={orderPayBankName}
                          onChange={(e) => setOrderPayBankName(e.target.value)}
                          placeholder="Bank (e.g. HDFC)"
                          className="w-1/2 px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
                        />
                        <input
                          type="text"
                          value={orderPayBankRef}
                          onChange={(e) => setOrderPayBankRef(e.target.value)}
                          placeholder="IMPS/NEFT Ref"
                          className="w-1/2 px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {orderPayMethod === 'UPI' && (
                  <label className="flex items-center gap-2 p-2 rounded-lg bg-emerald-50 border border-emerald-300 text-xs font-bold text-emerald-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={orderPayUpiVerified}
                      onChange={(e) => setOrderPayUpiVerified(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600"
                    />
                    <span>I confirm payment received in Hotel UPI account / merchant soundbox</span>
                  </label>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleRecordAdditionalPayment}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs cursor-pointer shadow-xs"
                  >
                    Record Payment
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-center text-xs font-extrabold text-emerald-800">
                ✓ This order is completely paid and settled.
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setOrderPaymentModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL C: AUTHORISED VOID / CANCEL / REFUND MODAL                      */}
      {/* ===================================================================== */}
      {voidModalOrder && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setVoidModalOrder(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-rose-700">
                  Authorised Order Cancellation / Void &amp; Refund
                </h3>
                <p className="text-xs text-slate-500">
                  {voidModalOrder.orderNumber} • {formatCurrency(voidModalOrder.grandTotal)} • KOT Status:{' '}
                  {voidModalOrder.kotStatus}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVoidModalOrder(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Cancellation / Void Reason (Required for Audit Log) *
                </label>
                <input
                  type="text"
                  value={voidReasonInput}
                  onChange={(e) => setVoidReasonInput(e.target.value)}
                  placeholder="e.g. Guest changed mind / Wrong item punched"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-medium"
                />
              </div>
              {(voidModalOrder.amountPaid ?? 0) > 0 && (
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Refund Amount (₹) — Paid {formatCurrency(voidModalOrder.amountPaid || 0)}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={voidModalOrder.amountPaid || voidModalOrder.grandTotal}
                    value={refundAmountInput}
                    onChange={(e) =>
                      setRefundAmountInput(e.target.value === '' ? '' : Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                  />
                </div>
              )}
              {!voidModalOrder.isHeld && !voidModalOrder.bomReversed && (
                <label className="flex items-start gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reverseStockOnVoid}
                    onChange={(e) => setReverseStockOnVoid(e.target.checked)}
                    className="mt-0.5 rounded"
                  />
                  <div>
                    <div className="font-bold text-emerald-950 text-[11px]">
                      Reverse deducted BOM raw materials &amp; stock to Inventory Store
                    </div>
                    <div className="text-[10px] text-emerald-800">
                      Uncheck only if the dish was already cooked and ingredients were consumed/wasted.
                    </div>
                  </div>
                </label>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setVoidModalOrder(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleConfirmVoidOrRefund}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer"
              >
                Confirm Void &amp; Log Audit
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
