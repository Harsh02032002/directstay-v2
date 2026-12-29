import React from 'react';
import { Check, ShieldCheck, Sparkles, Hotel, ExternalLink, Copy, QrCode, Smartphone } from 'lucide-react';
import { useFrontWebsitePrototype } from '../context';

export const Part12Section: React.FC = () => {
  const {
    currentStep,
    setCurrentStep,
    selectedPlan,
    hotelName,
    roomTier,
    onboardStatusIndex,
    isSubmittingOnboard,
    onboardStatuses,
    planDetails,
    gstAmount,
    cgstAmount,
    sgstAmount,
    totalAmount,
    couponInput,
    setCouponInput,
    couponError,
    couponBusy,
    couponLive,
    couponDiscount,
    applyCoupon,
    removeCoupon,
    onboardUtrRef,
    setOnboardUtrRef,
    onboardPayerUpi,
    setOnboardPayerUpi,
    onboardUpiError,
    setOnboardUpiError,
    onboardQrIdx,
    setOnboardQrIdx,
    onboardCopiedKey,
    onboardUpiId,
    onboardUpiPayee,
    onboardUpiLink,
    onboardQrUrls,
    onboardQrUrl,
    handleCopyOnboardValue,
    whatsappNumberDigits,
    handleOnboardSubmit,
  } = useFrontWebsitePrototype();
  return (
    <>
{currentStep === 'payment' && (
              <div className="p-6 space-y-5">
                <div className="space-y-1">
                  <span className="text-xs uppercase font-mono text-luxury-gold-300 font-bold">Secure SaaS Checkout</span>
                  <h4 className="text-base font-serif font-medium text-white">Consolidated Subscription Invoice</h4>
                  <p className="text-xs text-luxury-brown-200">Review your plan price including legally calculated 18% GST (9% CGST + 9% SGST).</p>
                </div>

                {/* Invoice Receipt Panel */}
                <div className="bg-black/60 border border-[#8C7355]/20 rounded-2xl p-5 space-y-4 font-mono text-xs">
                  <div className="flex justify-between border-b border-luxury-gold-500/10 pb-2.5">
                    <span className="text-luxury-brown-300">Property Client:</span>
                    <span className="text-white font-bold">{hotelName}</span>
                  </div>
                  
                  <div className="space-y-2 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-luxury-brown-300">PMS Module Sub-License:</span>
                      <span className="text-white">Active ({roomTier} Tier)</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-luxury-brown-300">Subscription Term:</span>
                      <span className="text-white">{planDetails.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-luxury-brown-300">Base Pack Rate:</span>
                      <span className="text-white">₹{planDetails.price.toLocaleString()}</span>
                    </div>
                    {couponLive ? (
                      <div className="flex justify-between text-emerald-300 font-bold" data-testid="coupon-discount-line">
                        <span>Coupon {couponLive.code}{couponLive.label ? ` (${couponLive.label})` : ''}:</span>
                        <span>− ₹{couponDiscount.toLocaleString('en-IN')}</span>
                      </div>
                    ) : null}
                    <div className="flex justify-between text-luxury-gold-300/90">
                      <span>CGST (9%):</span>
                      <span>₹{cgstAmount.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between text-luxury-gold-300/90">
                      <span>SGST (9%):</span>
                      <span>₹{sgstAmount.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between text-luxury-gold-400 font-bold">
                      <span>Total GST (18% — 9% CGST + 9% SGST):</span>
                      <span>₹{gstAmount.toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="flex justify-between border-t border-luxury-gold-500/20 pt-3 text-sm font-bold text-white font-serif">
                    <span className="text-luxury-gold-300">Total Payable Amount:</span>
                    <span>₹{totalAmount.toLocaleString()}</span>
                  </div>
                </div>

                {selectedPlan !== 'Trial' && (
                  <div className="p-4 bg-black/40 border border-luxury-gold-500/20 rounded-2xl space-y-2" data-testid="coupon-box">
                    <label className="block text-[10px] font-mono uppercase tracking-widest text-luxury-gold-300 font-bold">
                      Have a coupon code?
                    </label>
                    {couponLive ? (
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-emerald-300 font-bold">
                          {couponLive.code} applied · you save ₹{couponDiscount.toLocaleString('en-IN')} (+ GST on it)
                        </span>
                        <button type="button" onClick={removeCoupon} className="text-luxury-brown-200 underline hover:text-white">
                          Remove
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              applyCoupon();
                            }
                          }}
                          placeholder="e.g. NEWYEAR25"
                          maxLength={24}
                          className="flex-1 min-w-0 bg-black/60 border border-[#8C7355]/30 rounded-xl px-3 py-2 text-sm text-white font-mono uppercase placeholder:normal-case placeholder:text-luxury-brown-400 focus:outline-none focus:border-luxury-gold-400"
                          aria-label="Coupon code"
                        />
                        <button
                          type="button"
                          onClick={applyCoupon}
                          disabled={couponBusy}
                          className="px-4 py-2 rounded-xl bg-luxury-gold-400 text-luxury-brown-950 text-xs font-bold hover:bg-luxury-gold-300 disabled:opacity-60"
                        >
                          {couponBusy ? 'Checking…' : 'Apply'}
                        </button>
                      </div>
                    )}
                    {couponError ? <p className="text-[11px] text-rose-300">{couponError}</p> : null}
                  </div>
                )}

                {/* Direct UPI Payment Only (7684023584-4@ybl — No Card/Gateway) */}
                {selectedPlan === 'Trial' ? (
                  <div className="p-4 bg-luxury-gold-500/5 border border-luxury-gold-500/15 rounded-xl space-y-2">
                    <div className="flex items-center gap-2 text-xs font-mono text-luxury-gold-400 font-bold">
                      <ShieldCheck className="w-4 h-4" /> ₹0 — 7-Day Free Trial Activation
                    </div>
                    <p className="text-[11px] text-luxury-brown-200 leading-normal">
                      No payment is required. Clicking launch registers your 7-day free trial tier instantly.
                    </p>
                  </div>
                ) : (
                  <div className="p-4 sm:p-5 bg-[color:var(--ds-primary-2,#120C08)]/95 border border-luxury-gold-500/30 rounded-2xl space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-mono text-luxury-gold-300 font-bold uppercase tracking-wider">
                        <QrCode className="w-4 h-4 text-luxury-gold-400" /> Direct UPI Payment Only
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">
                        0% UPI Fee • ₹{totalAmount.toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                      {/* Scannable UPI QR Code */}
                      <div className="sm:col-span-5 flex flex-col items-center">
                        <div className="bg-white p-2.5 rounded-xl shadow-md border-2 border-luxury-gold-500/40">
                          <img
                            src={onboardQrUrl}
                            referrerPolicy="no-referrer"
                            alt={`DirectStay UPI QR ${onboardUpiId}`}
                            onError={() => {
                              if (onboardQrIdx < onboardQrUrls.length - 1) {
                                setOnboardQrIdx((idx) => idx + 1);
                              }
                            }}
                            className="w-36 h-36 object-contain"
                          />
                        </div>
                        <span className="text-[10px] font-mono text-luxury-brown-300 mt-1.5 text-center">
                          Scan with GPay / PhonePe / Paytm / BHIM
                        </span>
                      </div>

                      {/* Official UPI ID + Pay via UPI App */}
                      <div className="sm:col-span-7 space-y-2.5 text-xs">
                        <div className="bg-black/50 border border-luxury-gold-500/25 rounded-xl p-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-[10px] font-mono uppercase text-luxury-brown-300 block">
                              Official UPI ID ({onboardUpiPayee})
                            </span>
                            <span className="font-mono font-bold text-luxury-gold-300 text-xs sm:text-sm break-all">
                              {onboardUpiId}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyOnboardValue(onboardUpiId, 'upi', 'UPI ID')}
                            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-luxury-gold-500/15 hover:bg-luxury-gold-500/25 border border-luxury-gold-500/35 text-luxury-gold-300 text-[11px] font-bold cursor-pointer"
                          >
                            {onboardCopiedKey === 'upi' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{onboardCopiedKey === 'upi' ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <a
                            href={onboardUpiLink}
                            className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-colors"
                          >
                            <Smartphone className="w-3.5 h-3.5" />
                            <span>Open UPI App (Pay ₹{totalAmount.toLocaleString('en-IN')})</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyOnboardValue(String(totalAmount), 'amt', 'Payable Amount')}
                            className="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-luxury-gold-500/25 text-luxury-gold-200 font-mono text-[11px] font-bold cursor-pointer"
                          >
                            {onboardCopiedKey === 'amt' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>₹{totalAmount}</span>
                          </button>
                        </div>

                        <a
                          href={`https://wa.me/${whatsappNumberDigits}?text=${encodeURIComponent(
                            `Hello DirectStay Billing, I am onboarding "${hotelName || 'my hotel'}" on ${planDetails.name} (₹${totalAmount} via UPI ${onboardUpiId}).`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-[11px] text-emerald-300 hover:underline font-mono"
                        >
                          <ExternalLink className="w-3 h-3" /> Need help? WhatsApp Billing Desk (+91 7978563771)
                        </a>
                      </div>
                    </div>

                    {/* UTR / UPI Transaction Reference Input */}
                    <div className="pt-3 border-t border-luxury-gold-500/15 space-y-2.5">
                      <div>
                        <label className="block text-[11px] font-mono uppercase text-luxury-gold-300 font-bold mb-1">
                          UPI UTR / Transaction Reference Number *
                        </label>
                        <input
                          type="text"
                          value={onboardUtrRef}
                          onChange={(e) => {
                            setOnboardUtrRef(e.target.value);
                            if (onboardUpiError) setOnboardUpiError('');
                          }}
                          placeholder="e.g. 432910485921 (12-digit UPI UTR Ref)"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-black/60 border border-luxury-gold-500/35 text-white font-mono text-xs focus:outline-none focus:border-luxury-gold-400"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-mono uppercase text-luxury-brown-300 mb-1">
                          Your Payer UPI ID / Note (Optional)
                        </label>
                        <input
                          type="text"
                          value={onboardPayerUpi}
                          onChange={(e) => setOnboardPayerUpi(e.target.value)}
                          placeholder="e.g. yourname@ybl or Paid via PhonePe"
                          className="w-full px-3.5 py-2 rounded-xl bg-black/50 border border-luxury-gold-500/20 text-white text-xs focus:outline-none focus:border-luxury-gold-400"
                        />
                      </div>
                      {onboardUpiError && (
                        <p className="text-[11px] text-rose-400 font-semibold bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                          {onboardUpiError}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Stepper buttons */}
                <div className="pt-4 border-t border-luxury-gold-500/10 flex flex-wrap justify-between items-center gap-3">
                  <button 
                    onClick={() => setCurrentStep('inventory')}
                    className="text-xs text-luxury-brown-300 hover:text-white cursor-pointer"
                  >
                    ← Back to Room Inventory
                  </button>
                  <button 
                    type="button"
                    onClick={handleOnboardSubmit}
                    disabled={isSubmittingOnboard}
                    className="inline-flex items-center gap-2 py-3.5 px-6 sm:px-8 bg-gradient-to-r from-luxury-gold-500 to-[#8C7355] text-luxury-brown-950 font-serif font-black text-sm rounded-xl shadow-xl shadow-luxury-gold-500/10 hover:scale-102 disabled:opacity-50 cursor-pointer"
                  >
                    <span>{selectedPlan === 'Trial' ? 'Launch Property PMS' : 'Submit UPI UTR & Launch PMS'}</span>
                    <Sparkles className="w-4 h-4 text-[color:var(--ds-primary-2,#120C08)]" />
                  </button>
                </div>
              </div>
            )}
{/* Step Content: 4. PROVISIONING PROCESSING LOADER */}
{currentStep === 'processing' && (
              <div className="p-10 text-center space-y-6">
                <div className="relative w-16 h-16 mx-auto">
                  <div className="absolute inset-0 rounded-full border-4 border-luxury-gold-500/20 animate-pulse" />
                  <div className="absolute inset-0 rounded-full border-4 border-luxury-gold-500 border-t-transparent animate-spin" />
                  <Hotel className="w-6 h-6 text-luxury-gold-400 absolute inset-0 m-auto" />
                </div>

                <div className="space-y-2">
                  <h4 className="text-base font-serif font-bold text-white">Launching Isolated PMS Instance</h4>
                  <p className="text-xs text-luxury-gold-300 font-mono tracking-wide animate-pulse">
                    {onboardStatuses[onboardStatusIndex]}
                  </p>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-black/40 h-1.5 rounded-full overflow-hidden border border-luxury-gold-500/10">
                  <div 
                    className="h-full bg-gradient-to-r from-luxury-gold-500 to-[#8C7355] transition-all duration-300"
                    style={{ width: `${((onboardStatusIndex + 1) / onboardStatuses.length) * 100}%` }}
                  />
                </div>
              </div>
            )}
    </>
  );
};
