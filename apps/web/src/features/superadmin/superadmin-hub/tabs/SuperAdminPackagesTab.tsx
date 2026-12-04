import React from 'react';
import { savePmsData } from '../../../../data/dummyData';
import { Plus, Trash2, Sparkles, Building, Globe, X, Edit, Eye, EyeOff, Lock, Package, Check } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import { syncAllToSupabase } from '../../../../data/supabaseClient';
import { useSuperAdminHub } from '../context';

export const SuperAdminPackagesTab: React.FC<any> = () => {
  const {
    hotels,
    onUpdateSystemWebsite,
    activeSubTab,
    packagesList,
    setAssignPkgModal,
    handleOpenAddPackage,
    handleOpenEditPackage,
    handleTogglePackageActive,
    handleLoadStandardDirectStayPackages,
    handleDeletePackage,
    cmsConfig,
    setCmsConfig,
  } = useSuperAdminHub();
  return (
    <>
      {activeSubTab === 'packages' && (
        <div className="space-y-6 animate-fade-in pt-2">
          {/* Top Header Card */}
          <div className="bg-gradient-to-br from-luxury-brown-900 via-luxury-brown-950 to-black text-white p-6 rounded-2xl border border-luxury-gold-500/20 shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-luxury-gold-500/20 text-luxury-gold-300 border border-luxury-gold-500/20 text-[10px] font-mono uppercase font-bold tracking-wider">
                <Package className="w-3.5 h-3.5" /> Package & Feature Module Control Engine
              </div>
              <h2 className="text-2xl font-serif font-bold text-white">SaaS Subscription Packages</h2>
              <p className="text-xs text-luxury-brown-200 max-w-2xl">
                Define pricing tiers, maximum room inventory limits, and toggle module permissions (e.g., OTA Channel Sync and Staff Management are restricted based on tier).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLoadStandardDirectStayPackages}
                className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-luxury-gold-300 border border-luxury-gold-500/30 font-bold px-3.5 py-2.5 rounded-xl transition-all text-xs cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" /> Add Standard DirectStay Plans (₹5,999 / ₹12,999 / ₹14,999)
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = { ...cmsConfig, useDynamicPackagesOnPricing: !cmsConfig.useDynamicPackagesOnPricing };
                  setCmsConfig(next);
                  onUpdateSystemWebsite(next);
                  savePmsData({ systemWebsite: next });
                  syncAllToSupabase({ systemWebsite: next }).catch(() => {});
                  showToast(
                    next.useDynamicPackagesOnPricing
                      ? 'Public Pricing Page is now dynamically connected to Package Management!'
                      : 'Public Pricing Page switched back to manual Website CMS Pricing Cards.',
                    'success'
                  );
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl font-bold text-xs border transition-all cursor-pointer whitespace-nowrap ${
                  cmsConfig.useDynamicPackagesOnPricing
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                    : 'bg-white/10 border-white/20 text-white/80 hover:bg-white/20'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                {cmsConfig.useDynamicPackagesOnPricing ? 'Pricing Page: Dynamic ✓' : 'Link Pricing Page'}
              </button>
              <button
                onClick={handleOpenAddPackage}
                className="inline-flex items-center gap-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold px-4 py-2.5 rounded-xl shadow-md transition-all text-xs cursor-pointer whitespace-nowrap hover:scale-102"
              >
                <Plus className="w-4 h-4" /> Create New Package Plan
              </button>
            </div>
          </div>

          {/* Package Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {packagesList.map((pkg) => {
              const enrolledHotels = hotels.filter(h => h.packageId === pkg.id);
              return (
                <div 
                  key={pkg.id} 
                  className="bg-white rounded-2xl border border-luxury-brown-100 shadow-md hover:shadow-xl transition-all flex flex-col overflow-hidden relative group"
                >
                  {/* Top Accent bar */}
                  <div className="h-2 bg-gradient-to-r from-luxury-brown-800 via-luxury-gold-500 to-luxury-brown-900" />
                  
                  <div className="p-6 flex-1 space-y-5">
                    {/* Header */}
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap mb-1">
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-luxury-gold-500/10 text-luxury-brown-900 border border-luxury-gold-500/30 uppercase tracking-wider">
                            {pkg.badge || 'Plan'}
                          </span>
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase ${
                              pkg.isActive === false
                                ? 'bg-rose-100 text-rose-700 border border-rose-200'
                                : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            }`}
                          >
                            {pkg.isActive === false ? 'Inactive' : 'Active'}
                          </span>
                        </div>
                        <h3 className="text-xl font-serif font-bold text-luxury-brown-950">{pkg.name}</h3>
                      </div>
                      <div className="text-right">
                        <span className="text-2xl font-serif font-extrabold text-luxury-brown-950">₹{Number(pkg.priceYearly || pkg.priceMonthly || 0).toLocaleString('en-IN')}</span>
                        <span className="block text-[10px] font-mono text-luxury-brown-500">/ year (+ {pkg.gstRate ?? 18}% GST)</span>
                        {pkg.regularPriceYearly && pkg.regularPriceYearly > (pkg.priceYearly || 0) && (
                          <span className="text-[10px] font-mono text-rose-600 line-through block">₹{Number(pkg.regularPriceYearly).toLocaleString('en-IN')}</span>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-luxury-brown-600 line-clamp-2 italic">
                      "{pkg.tagline || pkg.description || 'Standard subscription tier for hospitality clients.'}"
                    </p>

                    {/* Capacity & Enrolled Pill */}
                    <div className="flex items-center justify-between gap-2 bg-luxury-beige-50 p-2.5 rounded-xl border border-luxury-brown-100 text-xs">
                      <div className="flex items-center gap-1.5 font-semibold text-luxury-brown-900">
                        <Building className="w-4 h-4 text-luxury-gold-600" />
                        <span>Room Limit: <strong className="text-luxury-brown-950">{pkg.maxRooms >= 999 ? 'Unlimited' : `${pkg.maxRooms} Rooms`}</strong></span>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-luxury-brown-900 text-luxury-gold-300 font-mono text-[10px] font-bold">
                        {enrolledHotels.length} Hotels
                      </span>
                    </div>

                    {/* Modules Permission Grid */}
                    <div className="space-y-2 border-t border-luxury-brown-100 pt-4">
                      <span className="text-[10px] font-mono uppercase font-bold text-luxury-brown-400 tracking-wider block">Module Access Matrix</span>
                      
                      <div className="grid grid-cols-2 gap-1.5 text-xs">
                        {/* OTA Channel Sync */}
                        <div className={`p-2 rounded-lg border flex items-center justify-between ${pkg.modules?.ota ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950' : 'bg-gray-50 border-gray-200 text-gray-400 opacity-75'}`}>
                          <span className="font-medium text-[11px] truncate">🔌 OTA Manager</span>
                          {pkg.modules?.ota ? <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                        </div>

                        {/* Staff Management */}
                        <div className={`p-2 rounded-lg border flex items-center justify-between ${pkg.modules?.staff ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950' : 'bg-gray-50 border-gray-200 text-gray-400 opacity-75'}`}>
                          <span className="font-medium text-[11px] truncate">👥 Staff Roster</span>
                          {pkg.modules?.staff ? <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                        </div>

                        {/* Financial Reports */}
                        <div className={`p-2 rounded-lg border flex items-center justify-between ${pkg.modules?.reports ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950' : 'bg-gray-50 border-gray-200 text-gray-400 opacity-75'}`}>
                          <span className="font-medium text-[11px] truncate">📊 Reports</span>
                          {pkg.modules?.reports ? <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <X className="w-3.5 h-3.5 text-gray-400 shrink-0" />}
                        </div>

                        {/* Cash Handover */}
                        <div className={`p-2 rounded-lg border flex items-center justify-between ${pkg.modules?.cashHandover ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950' : 'bg-gray-50 border-gray-200 text-gray-400 opacity-75'}`}>
                          <span className="font-medium text-[11px] truncate">💸 Cash Vault</span>
                          {pkg.modules?.cashHandover ? <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <X className="w-3.5 h-3.5 text-gray-400 shrink-0" />}
                        </div>

                        {/* Expense Accounting */}
                        <div className={`p-2 rounded-lg border flex items-center justify-between ${pkg.modules?.expenses ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950' : 'bg-gray-50 border-gray-200 text-gray-400 opacity-75'}`}>
                          <span className="font-medium text-[11px] truncate">💰 Expenses</span>
                          {pkg.modules?.expenses ? <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <X className="w-3.5 h-3.5 text-gray-400 shrink-0" />}
                        </div>

                        {/* GST Invoices */}
                        <div className={`p-2 rounded-lg border flex items-center justify-between ${pkg.modules?.invoices ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950' : 'bg-gray-50 border-gray-200 text-gray-400 opacity-75'}`}>
                          <span className="font-medium text-[11px] truncate">🧾 GST Invoices</span>
                          {pkg.modules?.invoices ? <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <X className="w-3.5 h-3.5 text-gray-400 shrink-0" />}
                        </div>

                        {/* House Policies */}
                        <div className={`p-2 rounded-lg border flex items-center justify-between ${pkg.modules?.policies ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950' : 'bg-gray-50 border-gray-200 text-gray-400 opacity-75'}`}>
                          <span className="font-medium text-[11px] truncate">📋 Policies</span>
                          {pkg.modules?.policies ? <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <X className="w-3.5 h-3.5 text-gray-400 shrink-0" />}
                        </div>

                        {/* Direct Website */}
                        <div className={`p-2 rounded-lg border flex items-center justify-between ${pkg.modules?.website ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950' : 'bg-gray-50 border-gray-200 text-gray-400 opacity-75'}`}>
                          <span className="font-medium text-[11px] truncate">🌐 Booking Site</span>
                          {pkg.modules?.website ? <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <X className="w-3.5 h-3.5 text-gray-400 shrink-0" />}
                        </div>

                        {/* POS Billing */}
                        <div className={`p-2 rounded-lg border flex items-center justify-between ${pkg.modules?.pos ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950' : 'bg-gray-50 border-gray-200 text-gray-400 opacity-75'}`}>
                          <span className="font-medium text-[11px] truncate">🍽️ POS Terminal</span>
                          {pkg.modules?.pos ? <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                        </div>

                        {/* Inventory Manager */}
                        <div className={`p-2 rounded-lg border flex items-center justify-between ${pkg.modules?.inventory ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950' : 'bg-gray-50 border-gray-200 text-gray-400 opacity-75'}`}>
                          <span className="font-medium text-[11px] truncate">🛒 Stock Inventory</span>
                          {pkg.modules?.inventory ? <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card Actions Footer */}
                  <div className="bg-luxury-beige-50/80 p-4 border-t border-luxury-brown-100 flex items-center justify-between gap-2 flex-wrap">
                    <button
                      onClick={() => handleOpenEditPackage(pkg)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-luxury-brown-200 text-luxury-brown-800 text-xs font-semibold hover:bg-luxury-brown-900 hover:text-white transition-all cursor-pointer"
                    >
                      <Edit className="w-3.5 h-3.5" /> Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTogglePackageActive(pkg)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                        pkg.isActive === false
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                          : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                      }`}
                    >
                      {pkg.isActive === false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      {pkg.isActive === false ? 'Activate' : 'Deactivate'}
                    </button>

                    <button
                      onClick={() => setAssignPkgModal(pkg)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-luxury-gold-500 text-luxury-brown-950 text-xs font-bold hover:bg-luxury-gold-400 transition-all cursor-pointer"
                    >
                      <Building className="w-3.5 h-3.5" /> Assign
                    </button>

                    <button
                      onClick={() => handleDeletePackage(pkg.id, pkg.name)}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-all cursor-pointer"
                      title="Delete Package"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
};
