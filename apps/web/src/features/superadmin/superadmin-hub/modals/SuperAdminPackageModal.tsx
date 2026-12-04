import React from 'react';
import { DollarSign, X, Save, Sliders, Package } from 'lucide-react';
import { useSuperAdminHub } from '../context';

export const SuperAdminPackageModal: React.FC<any> = () => {
  const {
    showPackageModal,
    setShowPackageModal,
    editingPackageId,
    pkgFormName,
    setPkgFormName,
    pkgFormTagline,
    setPkgFormTagline,
    pkgFormBadge,
    setPkgFormBadge,
    pkgFormPriceMonthly,
    setPkgFormPriceMonthly,
    pkgFormPriceYearly,
    setPkgFormPriceYearly,
    pkgFormMaxRooms,
    setPkgFormMaxRooms,
    pkgFormModules,
    setPkgFormModules,
    pkgFormGstRate,
    setPkgFormGstRate,
    pkgFormRegularPriceYearly,
    setPkgFormRegularPriceYearly,
    pkgFormDiscountLabel,
    setPkgFormDiscountLabel,
    pkgFormDurationDays,
    setPkgFormDurationDays,
    pkgFormOtaLimit,
    setPkgFormOtaLimit,
    pkgFormFeaturesText,
    setPkgFormFeaturesText,
    pkgFormTrialEnabled,
    setPkgFormTrialEnabled,
    pkgFormTrialDays,
    setPkgFormTrialDays,
    pkgFormRenewalGraceDays,
    setPkgFormRenewalGraceDays,
    pkgFormRenewalRulesText,
    setPkgFormRenewalRulesText,
    pkgFormIsActive,
    setPkgFormIsActive,
    pkgFormIsPopular,
    setPkgFormIsPopular,
    handleSavePackage,
  } = useSuperAdminHub();
  return (
    <>
      {showPackageModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-2xl overflow-hidden animate-fade-in my-8">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-luxury-brown-900 to-luxury-brown-950 text-white p-6 flex justify-between items-center border-b border-luxury-gold-500/10">
              <div className="flex items-center gap-2.5">
                <Package className="w-5 h-5 text-luxury-gold-400" />
                <div>
                  <h3 className="font-serif font-bold text-lg">{editingPackageId ? 'Edit Package Plan & Module Rules' : 'Create New Subscription Package'}</h3>
                  <p className="text-[11px] text-luxury-brown-300">Set room capacity limits and select module permissions for hotels on this plan.</p>
                </div>
              </div>
              <button 
                onClick={() => setShowPackageModal(false)}
                className="p-1.5 hover:bg-luxury-brown-800 rounded-lg text-luxury-brown-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSavePackage} className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              {/* Package Basic Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-luxury-brown-800 mb-1">Package Name *</label>
                  <input
                    type="text"
                    required
                    value={pkgFormName}
                    onChange={(e) => setPkgFormName(e.target.value)}
                    placeholder="e.g. Starter, Growth, Premium, Enterprise"
                    className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 text-xs focus:ring-2 focus:ring-luxury-gold-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-luxury-brown-800 mb-1">Badge Tag / Highlight</label>
                  <input
                    type="text"
                    value={pkgFormBadge}
                    onChange={(e) => setPkgFormBadge(e.target.value)}
                    placeholder="e.g. Most Popular, Best Value, Starter"
                    className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 text-xs focus:ring-2 focus:ring-luxury-gold-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-luxury-brown-800 mb-1">Package Tagline / Short Summary</label>
                <input
                  type="text"
                  value={pkgFormTagline}
                  onChange={(e) => setPkgFormTagline(e.target.value)}
                  placeholder="e.g. Comprehensive PMS package with Staff Roster and Cash Vaults"
                  className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 text-xs focus:ring-2 focus:ring-luxury-gold-500 outline-none"
                />
              </div>

              {/* Pricing & Room Limits */}
              <div className="bg-luxury-beige-50/80 p-4 rounded-2xl border border-luxury-brown-100 space-y-4">
                <h4 className="text-xs font-mono uppercase font-bold text-luxury-brown-900 flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-luxury-gold-600" /> Pricing & Capacity Constraints
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-luxury-brown-800 mb-1">Monthly Price (₹) *</label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={pkgFormPriceMonthly}
                      onChange={(e) => setPkgFormPriceMonthly(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 text-xs focus:ring-2 focus:ring-luxury-gold-500 outline-none font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-luxury-brown-800 mb-1">Yearly Price (₹) *</label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={pkgFormPriceYearly}
                      onChange={(e) => setPkgFormPriceYearly(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 text-xs focus:ring-2 focus:ring-luxury-gold-500 outline-none font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-luxury-brown-800 mb-1">Max Room Capacity *</label>
                    <input
                      type="number"
                      required
                      min="1"
                      max="9999"
                      value={pkgFormMaxRooms}
                      onChange={(e) => setPkgFormMaxRooms(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 text-xs focus:ring-2 focus:ring-luxury-gold-500 outline-none font-mono font-bold text-luxury-brown-950"
                    />
                  </div>
                </div>

                {/* Quick Room Limit Presets */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[10px] font-mono text-luxury-brown-500">Quick Presets:</span>
                  {[
                    { rooms: 10, label: '10 Rooms (OTA Starter)' },
                    { rooms: 35, label: '35 Rooms (Growth)' },
                    { rooms: 75, label: '75 Rooms (Luxury)' },
                    { rooms: 999, label: 'Unlimited Rooms' }
                  ].map(p => (
                    <button
                      key={p.rooms}
                      type="button"
                      onClick={() => setPkgFormMaxRooms(p.rooms)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold transition-all cursor-pointer ${
                        pkgFormMaxRooms === p.rooms 
                          ? 'bg-luxury-brown-900 text-luxury-gold-300' 
                          : 'bg-white border border-luxury-brown-200 text-luxury-brown-700 hover:bg-luxury-beige-100'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {/* GST, Duration, Discount & OTA Limits */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-luxury-brown-100">
                  <div>
                    <label className="block text-[11px] font-semibold text-luxury-brown-800 mb-1">GST % Extra</label>
                    <input
                      type="number"
                      min="0"
                      max="28"
                      value={pkgFormGstRate}
                      onChange={(e) => setPkgFormGstRate(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-luxury-brown-200 text-xs font-mono bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-luxury-brown-800 mb-1">Duration (Days)</label>
                    <input
                      type="number"
                      min="7"
                      value={pkgFormDurationDays}
                      onChange={(e) => setPkgFormDurationDays(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-luxury-brown-200 text-xs font-mono bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-luxury-brown-800 mb-1">Regular Price (Strike ₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={pkgFormRegularPriceYearly}
                      onChange={(e) => setPkgFormRegularPriceYearly(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-luxury-brown-200 text-xs font-mono bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-luxury-brown-800 mb-1">OTA Room Limit</label>
                    <input
                      type="number"
                      min="0"
                      max="999"
                      value={pkgFormOtaLimit}
                      onChange={(e) => setPkgFormOtaLimit(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-luxury-brown-200 text-xs font-mono bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-luxury-brown-800 mb-1">Discount / Offer Badge</label>
                    <input
                      type="text"
                      value={pkgFormDiscountLabel}
                      onChange={(e) => setPkgFormDiscountLabel(e.target.value)}
                      placeholder="e.g. Save 20% Annually"
                      className="w-full px-2.5 py-1.5 rounded-xl border border-luxury-brown-200 text-xs bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-luxury-brown-800 mb-1">Trial Days</label>
                    <input
                      type="number"
                      min="0"
                      value={pkgFormTrialDays}
                      onChange={(e) => setPkgFormTrialDays(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-luxury-brown-200 text-xs font-mono bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-luxury-brown-800 mb-1">Renewal Grace Days</label>
                    <input
                      type="number"
                      min="0"
                      value={pkgFormRenewalGraceDays}
                      onChange={(e) => setPkgFormRenewalGraceDays(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-luxury-brown-200 text-xs font-mono bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-luxury-brown-800 mb-1">
                    Included Features List (One feature per line — shown on Pricing &amp; Renewal Checkout)
                  </label>
                  <textarea
                    rows={4}
                    value={pkgFormFeaturesText}
                    onChange={(e) => setPkgFormFeaturesText(e.target.value)}
                    placeholder="Unlimited Rooms & Floors&#10;Front Desk & GST Billing&#10;OTA Channel Manager Sync"
                    className="w-full px-3 py-2 rounded-xl border border-luxury-brown-200 text-xs bg-white font-sans"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-luxury-brown-800 mb-1">Renewal Rules &amp; Notes</label>
                    <input
                      type="text"
                      value={pkgFormRenewalRulesText}
                      onChange={(e) => setPkgFormRenewalRulesText(e.target.value)}
                      placeholder="e.g. Auto-extends 365 days upon verified UPI/gateway payment"
                      className="w-full px-3 py-1.5 rounded-xl border border-luxury-brown-200 text-xs bg-white"
                    />
                  </div>
                  <div className="flex items-end gap-4 pb-1 text-xs">
                    <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                      <input type="checkbox" checked={pkgFormIsActive} onChange={(e) => setPkgFormIsActive(e.target.checked)} />
                      Active Package
                    </label>
                    <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                      <input type="checkbox" checked={pkgFormIsPopular} onChange={(e) => setPkgFormIsPopular(e.target.checked)} />
                      Highlight Popular
                    </label>
                    <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                      <input type="checkbox" checked={pkgFormTrialEnabled} onChange={(e) => setPkgFormTrialEnabled(e.target.checked)} />
                      Trial Enabled
                    </label>
                  </div>
                </div>
              </div>

              {/* Module Feature Access Section */}
              <div className="space-y-3">
                <div>
                  <h4 className="text-xs font-mono uppercase font-bold text-luxury-brown-900 flex items-center gap-1.5">
                    <Sliders className="w-4 h-4 text-luxury-gold-600" /> Granular Module Permissions
                  </h4>
                  <p className="text-[11px] text-luxury-brown-500">Select which operational modules are accessible to hotel properties enrolled in this package.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* OTA Channel Sync */}
                  <label className={`p-3 rounded-xl border flex items-start gap-3 transition-all cursor-pointer ${pkgFormModules.ota ? 'bg-emerald-50/50 border-emerald-300' : 'bg-gray-50 border-gray-200'}`}>
                    <input
                      type="checkbox"
                      checked={pkgFormModules.ota}
                      onChange={(e) => setPkgFormModules({ ...pkgFormModules, ota: e.target.checked })}
                      className="mt-1 rounded text-luxury-gold-500 focus:ring-luxury-gold-500 h-4 w-4 cursor-pointer"
                    />
                    <div>
                      <span className="text-xs font-bold text-luxury-brown-950 block flex items-center gap-1">
                        🔌 OTA Channel Manager
                        {!pkgFormModules.ota && <span className="text-[9px] bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded font-mono font-normal">Restricted</span>}
                      </span>
                      <p className="text-[10px] text-luxury-brown-600">Connect Agoda, Booking.com, MMT OTA channels. (Not for everyone - restricted to higher tiers).</p>
                    </div>
                  </label>

                  {/* Staff Management */}
                  <label className={`p-3 rounded-xl border flex items-start gap-3 transition-all cursor-pointer ${pkgFormModules.staff ? 'bg-emerald-50/50 border-emerald-300' : 'bg-gray-50 border-gray-200'}`}>
                    <input
                      type="checkbox"
                      checked={pkgFormModules.staff}
                      onChange={(e) => setPkgFormModules({ ...pkgFormModules, staff: e.target.checked })}
                      className="mt-1 rounded text-luxury-gold-500 focus:ring-luxury-gold-500 h-4 w-4 cursor-pointer"
                    />
                    <div>
                      <span className="text-xs font-bold text-luxury-brown-950 block flex items-center gap-1">
                        👥 Staff Management & Roster
                        {!pkgFormModules.staff && <span className="text-[9px] bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded font-mono font-normal">Restricted</span>}
                      </span>
                      <p className="text-[10px] text-luxury-brown-600">Add staff logins, roles, designations, shift logs & department access. (Not for everyone).</p>
                    </div>
                  </label>

                  {/* Reports & Analytics */}
                  <label className={`p-3 rounded-xl border flex items-start gap-3 transition-all cursor-pointer ${pkgFormModules.reports ? 'bg-emerald-50/50 border-emerald-300' : 'bg-gray-50 border-gray-200'}`}>
                    <input
                      type="checkbox"
                      checked={pkgFormModules.reports}
                      onChange={(e) => setPkgFormModules({ ...pkgFormModules, reports: e.target.checked })}
                      className="mt-1 rounded text-luxury-gold-500 focus:ring-luxury-gold-500 h-4 w-4 cursor-pointer"
                    />
                    <div>
                      <span className="text-xs font-bold text-luxury-brown-950 block">📊 Daily & Financial Reports</span>
                      <p className="text-[10px] text-luxury-brown-600">Revenue breakdowns, occupancy percentages, and daily PDF reports.</p>
                    </div>
                  </label>

                  {/* Cash Handover */}
                  <label className={`p-3 rounded-xl border flex items-start gap-3 transition-all cursor-pointer ${pkgFormModules.cashHandover ? 'bg-emerald-50/50 border-emerald-300' : 'bg-gray-50 border-gray-200'}`}>
                    <input
                      type="checkbox"
                      checked={pkgFormModules.cashHandover}
                      onChange={(e) => setPkgFormModules({ ...pkgFormModules, cashHandover: e.target.checked })}
                      className="mt-1 rounded text-luxury-gold-500 focus:ring-luxury-gold-500 h-4 w-4 cursor-pointer"
                    />
                    <div>
                      <span className="text-xs font-bold text-luxury-brown-950 block">💸 Cash Handover & Shift Vault</span>
                      <p className="text-[10px] text-luxury-brown-600">Physical cash tallying and shift handover logging.</p>
                    </div>
                  </label>

                  {/* Expense Accounting */}
                  <label className={`p-3 rounded-xl border flex items-start gap-3 transition-all cursor-pointer ${pkgFormModules.expenses ? 'bg-emerald-50/50 border-emerald-300' : 'bg-gray-50 border-gray-200'}`}>
                    <input
                      type="checkbox"
                      checked={pkgFormModules.expenses}
                      onChange={(e) => setPkgFormModules({ ...pkgFormModules, expenses: e.target.checked })}
                      className="mt-1 rounded text-luxury-gold-500 focus:ring-luxury-gold-500 h-4 w-4 cursor-pointer"
                    />
                    <div>
                      <span className="text-xs font-bold text-luxury-brown-950 block">💰 Expense Manager</span>
                      <p className="text-[10px] text-luxury-brown-600">Log vendor receipts, maintenance slips, and labor payouts.</p>
                    </div>
                  </label>

                  {/* GST Invoices */}
                  <label className={`p-3 rounded-xl border flex items-start gap-3 transition-all cursor-pointer ${pkgFormModules.invoices ? 'bg-emerald-50/50 border-emerald-300' : 'bg-gray-50 border-gray-200'}`}>
                    <input
                      type="checkbox"
                      checked={pkgFormModules.invoices}
                      onChange={(e) => setPkgFormModules({ ...pkgFormModules, invoices: e.target.checked })}
                      className="mt-1 rounded text-luxury-gold-500 focus:ring-luxury-gold-500 h-4 w-4 cursor-pointer"
                    />
                    <div>
                      <span className="text-xs font-bold text-luxury-brown-950 block">🧾 GST Invoices & Billing Engine</span>
                      <p className="text-[10px] text-luxury-brown-600">Printable guest tax invoices with custom GST breakdowns.</p>
                    </div>
                  </label>

                  {/* House Policies */}
                  <label className={`p-3 rounded-xl border flex items-start gap-3 transition-all cursor-pointer ${pkgFormModules.policies ? 'bg-emerald-50/50 border-emerald-300' : 'bg-gray-50 border-gray-200'}`}>
                    <input
                      type="checkbox"
                      checked={pkgFormModules.policies}
                      onChange={(e) => setPkgFormModules({ ...pkgFormModules, policies: e.target.checked })}
                      className="mt-1 rounded text-luxury-gold-500 focus:ring-luxury-gold-500 h-4 w-4 cursor-pointer"
                    />
                    <div>
                      <span className="text-xs font-bold text-luxury-brown-950 block">📋 House Rules & Policy Manager</span>
                      <p className="text-[10px] text-luxury-brown-600">Define check-in terms, cancellation policies, and printable rules.</p>
                    </div>
                  </label>

                  {/* Direct Website */}
                  <label className={`p-3 rounded-xl border flex items-start gap-3 transition-all cursor-pointer ${pkgFormModules.website ? 'bg-emerald-50/50 border-emerald-300' : 'bg-gray-50 border-gray-200'}`}>
                    <input
                      type="checkbox"
                      checked={pkgFormModules.website}
                      onChange={(e) => setPkgFormModules({ ...pkgFormModules, website: e.target.checked })}
                      className="mt-1 rounded text-luxury-gold-500 focus:ring-luxury-gold-500 h-4 w-4 cursor-pointer"
                    />
                    <div>
                      <span className="text-xs font-bold text-luxury-brown-950 block">🌐 Direct Booking Website Engine</span>
                      <p className="text-[10px] text-luxury-brown-600">Public direct booking portal for guest room reservations.</p>
                    </div>
                  </label>

                  {/* POS Terminal */}
                  <label className={`p-3 rounded-xl border flex items-start gap-3 transition-all cursor-pointer ${pkgFormModules.pos ? 'bg-emerald-50/50 border-emerald-300' : 'bg-gray-50 border-gray-200'}`}>
                    <input
                      type="checkbox"
                      checked={pkgFormModules.pos || false}
                      onChange={(e) => setPkgFormModules({ ...pkgFormModules, pos: e.target.checked })}
                      className="mt-1 rounded text-luxury-gold-500 focus:ring-luxury-gold-500 h-4 w-4 cursor-pointer"
                    />
                    <div>
                      <span className="text-xs font-bold text-luxury-brown-950 block flex items-center gap-1">
                        🍽️ POS Terminal & Restaurant Billing
                        {!pkgFormModules.pos && <span className="text-[9px] bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded font-mono font-normal">Restricted</span>}
                      </span>
                      <p className="text-[10px] text-luxury-brown-600">Restaurant & room service food order billing with live table management.</p>
                    </div>
                  </label>

                  {/* Inventory Store */}
                  <label className={`p-3 rounded-xl border flex items-start gap-3 transition-all cursor-pointer ${pkgFormModules.inventory ? 'bg-emerald-50/50 border-emerald-300' : 'bg-gray-50 border-gray-200'}`}>
                    <input
                      type="checkbox"
                      checked={pkgFormModules.inventory || false}
                      onChange={(e) => setPkgFormModules({ ...pkgFormModules, inventory: e.target.checked })}
                      className="mt-1 rounded text-luxury-gold-500 focus:ring-luxury-gold-500 h-4 w-4 cursor-pointer"
                    />
                    <div>
                      <span className="text-xs font-bold text-luxury-brown-950 block flex items-center gap-1">
                        🛒 Inventory Store & Stock Management
                        {!pkgFormModules.inventory && <span className="text-[9px] bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded font-mono font-normal">Restricted</span>}
                      </span>
                      <p className="text-[10px] text-luxury-brown-600">Stock In, Stock Out, supplier purchase orders and low stock warnings.</p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="pt-4 border-t border-luxury-brown-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowPackageModal(false)}
                  className="px-4 py-2 border border-luxury-brown-200 text-luxury-brown-700 rounded-xl text-xs font-medium hover:bg-luxury-beige-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-luxury-brown-950 hover:bg-black text-luxury-gold-300 rounded-xl text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4 text-luxury-gold-400" /> Save Package Plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
