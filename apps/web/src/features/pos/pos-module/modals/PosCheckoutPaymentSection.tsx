import React from 'react';
import { QrCode } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { usePosModule } from '../context';

export const PosCheckoutPaymentSection: React.FC = () => {
  const {
    loggedInUser,
    hotelSettings,
    orderType,
    payMode,
    setPayMode,
    amountReceived,
    setAmountReceived,
    cashTendered,
    setCashTendered,
    upiUtr,
    setUpiUtr,
    upiVerified,
    setUpiVerified,
    cardNetwork,
    setCardNetwork,
    cardLast4,
    setCardLast4,
    cardTerminal,
    setCardTerminal,
    bankName,
    setBankName,
    bankRef,
    setBankRef,
    hybridRows,
    setHybridRows,
    keepTableOpen,
    setKeepTableOpen,
    netPayableAfterDeposit,
  } = usePosModule();
  return (
    <>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] font-bold uppercase text-slate-500">Payment Option</label>
                  {orderType === 'Dine In' && (
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-amber-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={keepTableOpen}
                        onChange={(e) => setKeepTableOpen(e.target.checked)}
                      />
                      Keep as Running Table Check (pay later)
                    </label>
                  )}
                </div>

                {!keepTableOpen && (
                  <>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          ...(orderType === 'Room Service' ? (['Room Charge'] as const) : []),
                          'Cash',
                          'UPI',
                          'Card',
                          'Bank Transfer',
                          'Hybrid',
                        ] as const
                      ).map((pm) => (
                        <button
                          key={pm}
                          type="button"
                          onClick={() => setPayMode(pm)}
                          className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            payMode === pm
                              ? 'bg-slate-900 text-amber-400 border-slate-900'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {pm === 'Room Charge' ? 'Post to Room Folio' : pm === 'Hybrid' ? '⇄ Hybrid / Split' : pm}
                        </button>
                      ))}
                    </div>

                    {/* Cash Manual Verification */}
                    {payMode === 'Cash' && (
                      <div className="mt-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-slate-600">
                            Cash Tendered by Guest:
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={cashTendered}
                            onChange={(e) => setCashTendered(e.target.value === '' ? '' : Number(e.target.value))}
                            placeholder={`e.g. ${netPayableAfterDeposit}`}
                            className="w-32 px-2.5 py-1 rounded-lg border border-slate-200 bg-white font-bold text-right"
                          />
                        </div>
                        {Number(cashTendered) > (amountReceived === '' ? netPayableAfterDeposit : Number(amountReceived) || 0) && (
                          <div className="flex items-center justify-between p-2 rounded-lg bg-emerald-50 border border-emerald-300 text-xs font-bold text-emerald-900">
                            <span>Change to Return to Guest:</span>
                            <strong className="text-sm font-black font-mono">
                              {formatCurrency(r2((Number(cashTendered) || 0) - (amountReceived === '' ? netPayableAfterDeposit : Number(amountReceived) || 0)))}
                            </strong>
                          </div>
                        )}
                      </div>
                    )}

                    {/* UPI Manual Verification Box */}
                    {payMode === 'UPI' && (
                      <div className="mt-2.5 p-3 rounded-xl bg-amber-50/70 border border-amber-300 space-y-2.5">
                        <div className="flex items-start gap-3">
                          <div className="w-16 h-16 rounded-xl bg-white border border-amber-300 flex flex-col items-center justify-center shrink-0 p-1 shadow-2xs">
                            <QrCode className="w-10 h-10 text-slate-900" />
                            <span className="text-[8px] font-extrabold text-amber-800">SCAN &amp; PAY</span>
                          </div>
                          <div className="text-[11px] space-y-0.5">
                            <div className="font-extrabold text-slate-900">
                              Hotel Static UPI — {formatCurrency(netPayableAfterDeposit)}
                            </div>
                            <div className="font-mono text-[10px] text-amber-900 font-bold">
                              UPI ID: {hotelSettings?.upiId || 'hotelroyal@icici'}
                            </div>
                            <div className="text-slate-500 text-[10px]">
                              Ask guest to scan QR or pay via GPay/PhonePe/Paytm/BHIM to the hotel UPI ID.
                            </div>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center pt-1">
                          <input
                            type="text"
                            value={upiUtr}
                            onChange={(e) => setUpiUtr(e.target.value)}
                            placeholder="12-digit UPI UTR / Ref (Required) *"
                            className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white font-mono text-[11px]"
                          />
                          <label className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-900 cursor-pointer bg-white px-2 py-1.5 rounded-lg border border-amber-200">
                            <input
                              type="checkbox"
                              checked={upiVerified}
                              onChange={(e) => setUpiVerified(e.target.checked)}
                              className="w-4 h-4 accent-emerald-600"
                            />
                            Verified by {loggedInUser}
                          </label>
                        </div>
                        {!upiVerified && (
                          <div className="text-[10px] font-semibold text-amber-800 bg-amber-100/70 p-1.5 rounded-lg">
                            ⚠️ Displaying or scanning QR never marks payment as paid automatically. Staff must verify on bank statement/merchant app before marking Paid.
                          </div>
                        )}
                      </div>
                    )}

                    {/* Card Manual Entry */}
                    {payMode === 'Card' && (
                      <div className="mt-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                        <div className="grid grid-cols-12 gap-2 items-center">
                          <select
                            value={cardNetwork}
                            onChange={(e) => setCardNetwork(e.target.value as any)}
                            className="col-span-4 px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-bold text-[11px]"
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
                            value={cardLast4}
                            onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                            placeholder="Last 4 (e.g. 4242)"
                            className="col-span-4 px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-mono text-[11px]"
                          />
                          <input
                            type="text"
                            value={cardTerminal}
                            onChange={(e) => setCardTerminal(e.target.value)}
                            placeholder="EDC Slip / Auth #"
                            className="col-span-4 px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px]"
                          />
                        </div>
                      </div>
                    )}

                    {/* Bank Transfer Manual Entry */}
                    {payMode === 'Bank Transfer' && (
                      <div className="mt-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={bankName}
                            onChange={(e) => setBankName(e.target.value)}
                            placeholder="Bank Name (e.g. HDFC Bank)"
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px]"
                          />
                          <input
                            type="text"
                            value={bankRef}
                            onChange={(e) => setBankRef(e.target.value)}
                            placeholder="IMPS / NEFT / RTGS Ref #"
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono text-[11px]"
                          />
                        </div>
                      </div>
                    )}

                    {/* Single-method partial payment option */}
                    {payMode !== 'Hybrid' && payMode !== 'Room Charge' && (
                      <div className="mt-2 flex items-center justify-between gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
                        <span className="text-[11px] font-semibold text-slate-600">
                          Amount Received Now (leave blank for full {formatCurrency(netPayableAfterDeposit)}):
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={netPayableAfterDeposit}
                          value={amountReceived}
                          onChange={(e) =>
                            setAmountReceived(
                              e.target.value === '' ? '' : Math.max(0, Number(e.target.value) || 0)
                            )
                          }
                          placeholder={String(netPayableAfterDeposit)}
                          className="w-28 px-2.5 py-1 rounded-lg border border-slate-200 bg-white font-bold text-right"
                        />
                      </div>
                    )}

                    {/* Hybrid split rows */}
                    {payMode === 'Hybrid' && (
                      <div className="mt-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                        {hybridRows.map((row, idx) => (
                          <div key={row.id} className="space-y-1 p-2 rounded-lg bg-white border border-slate-200">
                            <div className="grid grid-cols-12 gap-1.5 items-center">
                              <select
                                value={row.method}
                                onChange={(e) => {
                                  const next = [...hybridRows];
                                  next[idx] = { ...row, method: e.target.value as any };
                                  setHybridRows(next);
                                }}
                                className="col-span-4 px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-bold text-xs"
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
                                  const next = [...hybridRows];
                                  next[idx] = {
                                    ...row,
                                    amount: e.target.value === '' ? '' : Math.max(0, Number(e.target.value) || 0),
                                  };
                                  setHybridRows(next);
                                }}
                                placeholder="Amount ₹"
                                className="col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold text-xs"
                              />
                              <input
                                type="text"
                                value={row.reference}
                                onChange={(e) => {
                                  const next = [...hybridRows];
                                  next[idx] = { ...row, reference: e.target.value };
                                  setHybridRows(next);
                                }}
                                placeholder="Ref / Notes"
                                className="col-span-3 px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px]"
                              />
                              <button
                                type="button"
                                disabled={hybridRows.length <= 1}
                                onClick={() => setHybridRows(hybridRows.filter((_, i) => i !== idx))}
                                className="col-span-1 text-rose-600 font-bold text-xs disabled:opacity-30 cursor-pointer"
                              >
                                ✕
                              </button>
                            </div>
                            {row.method === 'UPI' && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 items-center pt-1 text-[11px]">
                                <input
                                  type="text"
                                  value={row.upiUtr || ''}
                                  onChange={(e) => {
                                    const next = [...hybridRows];
                                    next[idx] = { ...row, upiUtr: e.target.value };
                                    setHybridRows(next);
                                  }}
                                  placeholder="UPI UTR (Required)"
                                  className="px-2 py-1 rounded border border-amber-300 bg-amber-50/50 font-mono text-[10.5px]"
                                />
                                <label className="flex items-center gap-1.5 font-bold text-emerald-900 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(row.upiVerified)}
                                    onChange={(e) => {
                                      const next = [...hybridRows];
                                      next[idx] = { ...row, upiVerified: e.target.checked };
                                      setHybridRows(next);
                                    }}
                                    className="w-3.5 h-3.5 accent-emerald-600"
                                  />
                                  <span>Verified by {loggedInUser}</span>
                                </label>
                              </div>
                            )}
                            {row.method === 'Card' && (
                              <div className="grid grid-cols-12 gap-1.5 items-center pt-1 text-[11px]">
                                <select
                                  value={row.cardNetwork || 'Visa'}
                                  onChange={(e) => {
                                    const next = [...hybridRows];
                                    next[idx] = { ...row, cardNetwork: e.target.value };
                                    setHybridRows(next);
                                  }}
                                  className="col-span-4 px-1.5 py-1 rounded border border-slate-200 bg-white text-[10.5px] font-bold"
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
                                  value={row.cardLast4 || ''}
                                  onChange={(e) => {
                                    const next = [...hybridRows];
                                    next[idx] = { ...row, cardLast4: e.target.value.replace(/\D/g, '').slice(0, 4) };
                                    setHybridRows(next);
                                  }}
                                  placeholder="Last 4"
                                  className="col-span-4 px-2 py-1 rounded border border-slate-200 bg-white font-mono text-[10.5px]"
                                />
                                <input
                                  type="text"
                                  value={row.cardTerminal || ''}
                                  onChange={(e) => {
                                    const next = [...hybridRows];
                                    next[idx] = { ...row, cardTerminal: e.target.value };
                                    setHybridRows(next);
                                  }}
                                  placeholder="EDC Slip #"
                                  className="col-span-4 px-2 py-1 rounded border border-slate-200 bg-white text-[10.5px]"
                                />
                              </div>
                            )}
                          </div>
                        ))}
                        <div className="flex items-center justify-between pt-1 text-[11px]">
                          <button
                            type="button"
                            onClick={() => {
                              const rem = Math.max(
                                0,
                                r2(
                                  netPayableAfterDeposit -
                                    hybridRows.reduce((s, r) => s + (Number(r.amount) || 0), 0)
                                )
                              );
                              setHybridRows([
                                ...hybridRows,
                                { id: `hy-${Date.now()}`, method: 'UPI', amount: rem, reference: '' },
                              ]);
                            }}
                            className="font-bold text-amber-700 cursor-pointer"
                          >
                            + Add Payment Split
                          </button>
                          <span className="font-bold text-slate-700">
                            Paid:{' '}
                            {formatCurrency(
                              r2(hybridRows.reduce((s, r) => s + (Number(r.amount) || 0), 0))
                            )}{' '}
                            • Balance Due:{' '}
                            <strong className="text-rose-600">
                              {formatCurrency(
                                Math.max(
                                  0,
                                  r2(
                                    netPayableAfterDeposit -
                                      hybridRows.reduce((s, r) => s + (Number(r.amount) || 0), 0)
                                  )
                                )
                              )}
                            </strong>
                          </span>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
    </>
  );
};
