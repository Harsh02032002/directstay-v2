import React from 'react';
import { SUPERADMIN_PLAN_CHOICES } from '@directstay/shared/billing/renewalPlans';
import SubscriptionInvoiceModal from '../../../subscription/SubscriptionInvoiceModal';
import { X, CheckCircle, RefreshCw } from 'lucide-react';
import { useSuperAdminHub } from '../context';

export const SuperAdminRenewalAndInvoiceModals: React.FC<any> = () => {
  const {
    systemWebsite,
    packagesList,
    userActionToast,
    setUserActionToast,
    renewalModalHotel,
    setRenewalModalHotel,
    renewalSelectedPkgId,
    setRenewalSelectedPkgId,
    renewalSelectedPkgName,
    setRenewalSelectedPkgName,
    renewalSelectedPlan,
    setRenewalSelectedPlan,
    renewalBaseAmount,
    setRenewalBaseAmount,
    renewalIncludeGst,
    setRenewalIncludeGst,
    renewalPaymentMethod,
    setRenewalPaymentMethod,
    renewalTxnRef,
    setRenewalTxnRef,
    viewingSubscriptionInvoice,
    setViewingSubscriptionInvoice,
    handleConfirmRenewalAndGenerateInvoice,
    hotels,
    onUpdateHotels,
  } = useSuperAdminHub();

  const handleSaveInvoiceEdit = (edited: any) => {
    if (!onUpdateHotels || !Array.isArray(hotels)) return;
    const updated = hotels.map((h: any) => {
      const list = Array.isArray(h?.subscriptionInvoices) ? h.subscriptionInvoices : [];
      const idx = list.findIndex((i: any) => i && i.id === edited.id);
      if (idx < 0) return h;
      const nextList = list.map((i: any, k: number) => (k === idx ? edited : i));
      return {
        ...h,
        subscriptionInvoices: nextList,
        ...(idx === 0 ? { subscriptionPrice: edited.baseAmount } : {}),
      };
    });
    onUpdateHotels(updated);
    setViewingSubscriptionInvoice(edited);
    setUserActionToast(`✓ Invoice #${edited.invoiceNumber} updated: ₹${Number(edited.totalAmount || 0).toLocaleString('en-IN')}`);
    setTimeout(() => setUserActionToast(null), 5000);
  };
  return (
    <>
      {renewalModalHotel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-xl overflow-hidden animate-fade-in my-8">
            <div className="bg-gradient-to-r from-luxury-brown-900 to-luxury-brown-950 text-white p-6 flex justify-between items-center border-b border-luxury-gold-500/20">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
                  <RefreshCw className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-lg">
                    Approve Membership Renewal & Generate Invoice
                  </h3>
                  <p className="text-xs text-luxury-gold-300 font-mono">
                    Property: {renewalModalHotel.name} ({renewalModalHotel.id})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRenewalModalHotel(null)}
                className="p-1.5 hover:bg-luxury-brown-800 rounded-lg text-luxury-brown-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmRenewalAndGenerateInvoice} className="p-6 space-y-5 text-xs">
              {renewalModalHotel.renewalRequest?.status === 'Pending' && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-1">
                  <span className="text-[10px] font-mono uppercase font-bold text-amber-800 block">
                    Incoming Hotel Renewal Request
                  </span>
                  <p className="text-luxury-brown-900">
                    Requested Package: <strong>{renewalModalHotel.renewalRequest.requestedPackageName}</strong> ({renewalModalHotel.renewalRequest.requestedPlan}) • ₹{Number(renewalModalHotel.renewalRequest.requestedAmount || 0).toLocaleString('en-IN')}
                  </p>
                  <p className="text-[11px] font-mono text-luxury-brown-600">
                    Mode: {renewalModalHotel.renewalRequest.paymentMethod} • Ref: {renewalModalHotel.renewalRequest.transactionReference || 'N/A'}
                  </p>
                </div>
              )}

              {/* 1. Select Package Plan */}
              <div className="space-y-2">
                <label className="font-mono font-bold uppercase text-luxury-brown-800 block">
                  1. Select Package Taken by Hotel *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {SUPERADMIN_PLAN_CHOICES.filter((c) => c.packageId).map((c) => ({
                    plan: c.subscriptionPlan as 'Monthly' | 'Yearly',
                    pkgId: c.packageId as string,
                    name: c.name,
                    price: c.price,
                    days: `${c.days} Days Validity`,
                  })).map((opt) => {
                    const isSelected = renewalSelectedPkgId === opt.pkgId;
                    return (
                      <button
                        key={opt.pkgId}
                        type="button"
                        onClick={() => {
                          setRenewalSelectedPkgId(opt.pkgId);
                          setRenewalSelectedPlan(opt.plan);
                          setRenewalSelectedPkgName(opt.name);
                          setRenewalBaseAmount(opt.price);
                        }}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'border-luxury-gold-500 bg-luxury-gold-500/15 shadow-xs'
                            : 'border-luxury-brown-200 hover:bg-luxury-beige-50'
                        }`}
                      >
                        <span className="text-[10px] font-mono uppercase text-luxury-gold-700 font-bold block">
                          {opt.days}
                        </span>
                        <span className="font-serif font-bold text-xs text-luxury-brown-950 block mt-0.5">
                          {opt.name}
                        </span>
                        <span className="font-mono font-bold text-sm text-emerald-700 block mt-1">
                          ₹{Number(opt.price || 0).toLocaleString('en-IN')}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {packagesList.length > 0 && (
                  <div className="pt-2 space-y-1.5">
                    <span className="text-[10px] font-mono uppercase text-luxury-brown-500 font-bold block">
                      Or Select Custom SaaS Package Plan:
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {packagesList.map((pkg) => {
                        const isSelected = renewalSelectedPkgId === pkg.id;
                        return (
                          <button
                            key={pkg.id}
                            type="button"
                            onClick={() => {
                              setRenewalSelectedPkgId(pkg.id);
                              setRenewalSelectedPkgName(pkg.name);
                              setRenewalBaseAmount(
                                renewalSelectedPlan === 'Yearly' ? pkg.priceYearly : pkg.priceMonthly
                              );
                            }}
                            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                              isSelected
                                ? 'border-emerald-600 bg-emerald-50/70'
                                : 'border-luxury-brown-200 hover:bg-luxury-beige-50'
                            }`}
                          >
                            <span className="font-bold text-luxury-brown-950 block">{pkg.name}</span>
                            <span className="text-[10px] font-mono text-luxury-brown-600">
                              ₹{pkg.priceMonthly}/mo • ₹{pkg.priceYearly}/yr • Up to {pkg.maxRooms} Rooms
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Package Name, Billing Cycle & Price Customization */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-mono font-bold uppercase text-luxury-brown-700 block mb-1">
                    Package Name on Invoice *
                  </label>
                  <input
                    type="text"
                    required
                    value={renewalSelectedPkgName}
                    onChange={(e) => setRenewalSelectedPkgName(e.target.value)}
                    className="w-full border border-luxury-brown-200 rounded-xl px-3 py-2 font-semibold text-luxury-brown-950"
                  />
                </div>
                <div>
                  <label className="font-mono font-bold uppercase text-luxury-brown-700 block mb-1">
                    Billing Duration *
                  </label>
                  <select
                    value={renewalSelectedPlan}
                    onChange={(e) => setRenewalSelectedPlan(e.target.value as any)}
                    className="w-full border border-luxury-brown-200 rounded-xl px-3 py-2 font-bold text-luxury-brown-950"
                  >
                    <option value="Monthly">Monthly (30 Days)</option>
                    <option value="HalfYearly">6-Month (180 Days)</option>
                    <option value="Yearly">Yearly (365 Days)</option>
                    <option value="Trial">Trial (7 Days)</option>
                  </select>
                </div>
                <div>
                  <label className="font-mono font-bold uppercase text-luxury-brown-700 block mb-1">
                    Base Amount (INR) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={renewalBaseAmount}
                    onChange={(e) => setRenewalBaseAmount(Number(e.target.value))}
                    className="w-full border border-luxury-brown-200 rounded-xl px-3 py-2 font-mono font-bold text-luxury-brown-950"
                  />
                </div>
              </div>

              {/* 3. Payment Method, Reference & GST Toggle */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-mono font-bold uppercase text-luxury-brown-700 block mb-1">
                    Payment Method Received
                  </label>
                  <select
                    value={renewalPaymentMethod}
                    onChange={(e) => setRenewalPaymentMethod(e.target.value)}
                    className="w-full border border-luxury-brown-200 rounded-xl px-3 py-2"
                  >
                    <option value="UPI">UPI (GPay / PhonePe / Paytm)</option>
                    <option value="Bank Transfer">Bank Transfer (NEFT / RTGS / IMPS)</option>
                    <option value="Cash">Cash Payment</option>
                    <option value="Card / Online">Card / Online Gateway</option>
                  </select>
                </div>
                <div>
                  <label className="font-mono font-bold uppercase text-luxury-brown-700 block mb-1">
                    Transaction / UTR Reference
                  </label>
                  <input
                    type="text"
                    value={renewalTxnRef}
                    onChange={(e) => setRenewalTxnRef(e.target.value)}
                    placeholder="e.g. UTR82910421 / Cash"
                    className="w-full border border-luxury-brown-200 rounded-xl px-3 py-2 font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-luxury-beige-50 border border-luxury-brown-100">
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-luxury-brown-900">
                  <input
                    type="checkbox"
                    checked={renewalIncludeGst}
                    onChange={(e) => setRenewalIncludeGst(e.target.checked)}
                    className="rounded text-luxury-gold-600 w-4 h-4"
                  />
                  <span>Include 18% GST on Renewal Tax Invoice (9% CGST + 9% SGST)</span>
                </label>
                <div className="text-right font-mono">
                  <span className="text-[10px] text-luxury-brown-500 block uppercase">Total Invoice Amount</span>
                  <span className="text-base font-bold text-emerald-700">
                    ₹{(
                      Math.max(0, Number(renewalBaseAmount) || 0) +
                      (renewalIncludeGst ? Math.round((Math.max(0, Number(renewalBaseAmount) || 0) * 18) / 100) : 0)
                    ).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-luxury-brown-100">
                <button
                  type="button"
                  onClick={() => setRenewalModalHotel(null)}
                  className="px-4 py-2.5 border border-luxury-brown-200 rounded-xl text-luxury-brown-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-md flex items-center gap-2 cursor-pointer"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>Approve Payment & Generate Renewal Invoice</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <SubscriptionInvoiceModal
        invoice={viewingSubscriptionInvoice}
        onClose={() => setViewingSubscriptionInvoice(null)}
        onSaveEdit={handleSaveInvoiceEdit}
        businessName={systemWebsite.businessName || 'DirectStay SaaS Hub'}
        supportPhone={systemWebsite.supportPhone}
        supportEmail={systemWebsite.supportEmail}
      />
      {/* Floating Action Toast Notification */}
      {userActionToast && (
        <div className="fixed top-6 right-6 z-50 bg-emerald-950 text-white border-2 border-emerald-400 px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 animate-bounce">
          <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs font-bold font-sans tracking-wide">{userActionToast}</span>
          <button onClick={() => setUserActionToast(null)} className="ml-2 hover:opacity-75 cursor-pointer">
            <X className="w-4 h-4 text-emerald-300" />
          </button>
        </div>
      )}
    </>
  );
};
