import React from 'react';
import { X } from 'lucide-react';
import { OwnerDirectorPayment } from '@directstay/shared/types/pms';
import AuditLogsView from '../../../audit-logs/AuditLogsView';
import { useHotelOwnerView } from '../context';

export const AuditLogsSection: React.FC = () => {
  const {
    activeSubTab,
    hotel,
    packages,
    auditLogs,
    showDrawingModal,
    setShowDrawingModal,
    drawingType,
    setDrawingType,
    drawingAmount,
    setDrawingAmount,
    drawingMethod,
    setDrawingMethod,
    drawingNotes,
    setDrawingNotes,
    handleAddOwnerPayment,
    showRenewRequestModal,
    setShowRenewRequestModal,
    renewPlanCycle,
    setRenewPlanCycle,
    renewPkgName,
    setRenewPkgName,
    renewBasePrice,
    setRenewBasePrice,
    renewPaymentMode,
    setRenewPaymentMode,
    renewUtrRef,
    setRenewUtrRef,
    isSubmittingRenewal,
    handleSubmitRenewalRequestModal,
  } = useHotelOwnerView();
  return (
    <>
{showRenewRequestModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-luxury-brown-200 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl my-8">
            <div className="bg-luxury-brown-950 text-white px-6 py-4 flex items-center justify-between border-b border-luxury-gold-500/20">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-luxury-gold-400 font-bold block">
                  DirectStay Membership Renewal
                </span>
                <h4 className="font-serif font-bold text-base text-luxury-beige-50">
                  Submit Renewal & Payment Details to Super Admin
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowRenewRequestModal(false)}
                className="text-luxury-brown-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitRenewalRequestModal} className="p-6 space-y-4 text-xs">
              <div className="space-y-2">
                <label className="font-mono font-bold uppercase text-luxury-brown-700 block">
                  1. Select Membership Package & Duration
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { cycle: 'Monthly' as const, label: 'Monthly Pack', price: 1899, days: 'Month' },
                    { cycle: 'HalfYearly' as const, label: 'Annual Offer', price: 5999, days: 'Year (50% OFF)' },
                    { cycle: 'Yearly' as const, label: 'Premium Pack', price: 17000, days: 'Year + OTA' },
                  ].map((opt) => (
                    <button
                      key={opt.cycle}
                      type="button"
                      onClick={() => {
                        setRenewPlanCycle(opt.cycle);
                        setRenewPkgName(opt.label);
                        setRenewBasePrice(opt.price);
                      }}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer whitespace-normal ${
                        renewPlanCycle === opt.cycle
                          ? 'border-luxury-gold-500 bg-luxury-gold-500/15'
                          : 'border-luxury-brown-200 hover:bg-luxury-beige-50'
                      }`}
                    >
                      <span className="text-[10px] font-mono text-luxury-gold-700 font-bold block">{opt.days}</span>
                      <span className="font-serif font-bold text-luxury-brown-950 block mt-0.5">{opt.label}</span>
                      <span className="font-mono font-bold text-emerald-700 block mt-1">
                        ₹{opt.price.toLocaleString('en-IN')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {packages.length > 0 && (
                <div className="space-y-1">
                  <label className="font-mono font-bold uppercase text-luxury-brown-700 block">
                    2. Package Tier Name
                  </label>
                  <select
                    value={renewPkgName}
                    onChange={(e) => setRenewPkgName(e.target.value)}
                    className="w-full border border-luxury-brown-200 rounded-xl px-3 py-2.5 font-semibold text-luxury-brown-950"
                  >
                    <option value="Monthly Pack">Monthly Pack (₹1,899 / Month)</option>
                    <option value="Annual Pack – Special Offer">Annual Pack – Special Offer (₹5,999 / Year)</option>
                    <option value="Premium Property Pack">Premium Property Pack (₹17,000 / Year)</option>
                    {packages.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name} (Up to {p.maxRooms} Rooms)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-mono font-bold uppercase text-luxury-brown-700 block">
                    Payment Mode *
                  </label>
                  <select
                    value={renewPaymentMode}
                    onChange={(e) => setRenewPaymentMode(e.target.value)}
                    className="w-full border border-luxury-brown-200 rounded-xl px-3 py-2.5"
                  >
                    <option value="UPI">UPI (GPay / PhonePe / Paytm)</option>
                    <option value="Bank Transfer">Bank Transfer (NEFT / RTGS / IMPS)</option>
                    <option value="Card / Online">Credit / Debit Card</option>
                    <option value="Cash">Cash Paid to Super Admin</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-mono font-bold uppercase text-luxury-brown-700 block">
                    UTR / Payment Reference *
                  </label>
                  <input
                    type="text"
                    required
                    value={renewUtrRef}
                    onChange={(e) => setRenewUtrRef(e.target.value)}
                    placeholder="e.g. UTR92847102"
                    className="w-full border border-luxury-brown-200 rounded-xl px-3 py-2.5 font-mono"
                  />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-luxury-beige-50 border border-luxury-brown-100 space-y-1.5 font-mono">
                <div className="flex justify-between text-luxury-brown-700">
                  <span>Base Package Amount ({renewPlanCycle}):</span>
                  <strong>₹{renewBasePrice.toLocaleString('en-IN')}</strong>
                </div>
                <div className="flex justify-between text-luxury-brown-600">
                  <span>GST @ 5% (2.5% CGST + 2.5% SGST):</span>
                  <span>₹{Math.round(renewBasePrice * 0.05).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-emerald-700 border-t border-luxury-brown-200 pt-1.5">
                  <span>Total Payable (Tax Invoice Amount):</span>
                  <span>₹{(renewBasePrice + Math.round(renewBasePrice * 0.05)).toLocaleString('en-IN')}</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRenewRequestModal(false)}
                  className="px-4 py-2.5 border border-luxury-brown-200 rounded-xl text-luxury-brown-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingRenewal}
                  className="px-5 py-2.5 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold rounded-xl shadow-sm cursor-pointer"
                >
                  {isSubmittingRenewal ? 'Sending Request...' : 'Send Renewal Request to Super Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
{/* 8. SECURITY AUDIT TRAIL */}
{activeSubTab === 'auditLogs' && (
        <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6">
          <AuditLogsView auditLogs={auditLogs} hotelName={hotel?.name} />
        </div>
      )}
{/* Owner Capital / Drawing Modal */}
{showDrawingModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-luxury-brown-200 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-luxury-brown-100 pb-3">
              <h4 className="font-serif font-bold text-base text-luxury-brown-950">
                Record Owner Capital / Drawing
              </h4>
              <button
                type="button"
                onClick={() => setShowDrawingModal(false)}
                className="text-luxury-brown-400 hover:text-luxury-brown-800"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleAddOwnerPayment} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-mono font-bold uppercase text-luxury-brown-700 block">Transaction Type</label>
                <select
                  value={drawingType}
                  onChange={(e) => setDrawingType(e.target.value as OwnerDirectorPayment['type'])}
                  className="w-full border border-luxury-brown-200 rounded-xl px-3 py-2.5"
                >
                  <option value="Profit Share / Drawing">Profit Share / Drawing</option>
                  <option value="Capital Injection">Capital Injection</option>
                  <option value="Director Salary">Director Salary</option>
                  <option value="Loan Repayment">Loan Repayment</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="font-mono font-bold uppercase text-luxury-brown-700 block">Amount (INR) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  placeholder="e.g. 25000"
                  value={drawingAmount}
                  onChange={(e) => setDrawingAmount(e.target.value)}
                  className="w-full border border-luxury-brown-200 rounded-xl px-3 py-2.5 font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="font-mono font-bold uppercase text-luxury-brown-700 block">Payment Mode</label>
                <select
                  value={drawingMethod}
                  onChange={(e) => setDrawingMethod(e.target.value as OwnerDirectorPayment['paymentMethod'])}
                  className="w-full border border-luxury-brown-200 rounded-xl px-3 py-2.5"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cheque">Cheque</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="font-mono font-bold uppercase text-luxury-brown-700 block">Remarks / Reference</label>
                <input
                  type="text"
                  placeholder="Optional narration..."
                  value={drawingNotes}
                  onChange={(e) => setDrawingNotes(e.target.value)}
                  className="w-full border border-luxury-brown-200 rounded-xl px-3 py-2.5"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDrawingModal(false)}
                  className="px-4 py-2 border border-luxury-brown-200 rounded-xl text-luxury-brown-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-luxury-brown-950 text-luxury-gold-400 font-bold rounded-xl cursor-pointer"
                >
                  Save Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
