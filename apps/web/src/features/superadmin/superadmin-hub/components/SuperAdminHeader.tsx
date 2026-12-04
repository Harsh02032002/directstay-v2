import React from 'react';
import { Plus, Sparkles, X, Clock, FileText } from 'lucide-react';
import { useSuperAdminHub } from '../context';

export const SuperAdminHeader: React.FC<any> = () => {
  const {
    hotels,
    activeSubTab,
    setActiveSubTab,
    mergedSalesLeads,
    customPagesList,
    setShowAddModal,
    setHotelFilter,
    packagesList,
    pkgToast,
    setPkgToast,
    standaloneUsers,
    setViewingSubscriptionInvoice,
    sampleSubscriptionInvoice,
    setOnboardingStep,
    blogsList,
    pendingApprovalsCount,
  } = useSuperAdminHub();
  return (
    <>
      {/* SaaS Welcome Panel */}
      <div className="bg-gradient-to-r from-luxury-brown-900 via-luxury-brown-950 to-[#140D09] text-white rounded-2xl p-6 md:p-7 shadow-lg relative overflow-hidden border border-luxury-gold-500/20 animate-fade-in">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 opacity-10 w-80 h-80 bg-luxury-gold-500 rounded-full blur-3xl pointer-events-none" />
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-luxury-gold-500/15 text-luxury-gold-300 border border-luxury-gold-500/25 text-[10px] font-mono uppercase tracking-[0.2em]">
              <Sparkles className="w-3.5 h-3.5 text-luxury-gold-400" /> Imperial SaaS Master Console
            </div>
            <h1 className="text-2xl md:text-3xl font-serif font-bold tracking-wide text-[#263449]">
              Multi-Hotel Enterprise Governance
            </h1>
            <p className="text-luxury-brown-200 text-xs md:text-sm max-w-2xl leading-relaxed">
              Onboard boutique hotel properties, configure subscription package permissions, audit tenant credentials, and manage the public DirectStay marketing platform.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setViewingSubscriptionInvoice(sampleSubscriptionInvoice)}
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-luxury-gold-300 border border-luxury-gold-500/40 font-bold px-4 py-2.5 rounded-xl transition-all text-xs cursor-pointer"
            >
              <FileText className="w-4 h-4 text-luxury-gold-400" />
              <span>View Sample Renewal Invoice</span>
            </button>
            {pendingApprovalsCount > 0 && (
              <button
                onClick={() => { setActiveSubTab('hotels'); setHotelFilter('Pending'); }}
                className="inline-flex items-center gap-2 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-400/40 font-bold px-4 py-2.5 rounded-xl transition-all text-xs cursor-pointer"
              >
                <Clock className="w-4 h-4 text-amber-400 animate-pulse" />
                <span>{pendingApprovalsCount} Pending Approval{pendingApprovalsCount > 1 ? 's' : ''}</span>
              </button>
            )}
            <button
              onClick={() => { setShowAddModal(true); setOnboardingStep(1); }}
              className="inline-flex items-center gap-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold px-5 py-2.5 rounded-xl shadow-md transition-all duration-300 text-xs uppercase tracking-wider cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Onboard New Hotel
            </button>
          </div>
        </div>
      </div>



      {/* Sub tabs switcher */}
      <div className="bg-white border border-luxury-brown-100 rounded-2xl p-1.5 shadow-2xs grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5">
        {[
          { key: 'dashboard', id: 'subtab-dashboard', label: 'SaaS Overview', badge: null },
          { key: 'hotels', id: 'subtab-hotels', label: 'Hotel Properties', badge: hotels.length },
          { key: 'packages', id: 'subtab-packages', label: 'Package Plans', badge: packagesList.length },
          { key: 'users', id: 'subtab-users', label: 'Admin & Staff Users', badge: hotels.length + standaloneUsers.length },
          { key: 'leads', id: 'subtab-leads', label: 'Sales & Leads CRM', badge: mergedSalesLeads.length },
          { key: 'blogs', id: 'subtab-blogs', label: 'Blog Management', badge: blogsList.length },
          { key: 'website', id: 'subtab-website', label: 'Website CMS', badge: null },
          { key: 'pages', id: 'subtab-pages', label: 'Custom Pages', badge: customPagesList.length },
        ].map((tab) => {
          const isActive = activeSubTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveSubTab(tab.key as any)}
              id={tab.id}
              className={`px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-xl font-sans font-bold text-[11px] sm:text-xs transition-all truncate sm:whitespace-nowrap cursor-pointer flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 min-w-0 ${
                isActive
                  ? 'bg-luxury-brown-900 text-white shadow-xs'
                  : 'text-luxury-brown-600 bg-slate-50 sm:bg-transparent hover:bg-luxury-beige-50 hover:text-luxury-brown-950'
              }`}
            >
              <span className="truncate">{tab.label}</span>
              {tab.badge !== null && (
                <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold shrink-0 ${
                  isActive ? 'bg-luxury-gold-500 text-luxury-brown-950' : 'bg-luxury-beige-100 text-luxury-brown-700'
                }`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Package Toast Notification */}
      {pkgToast && (
        <div className="bg-emerald-900 text-emerald-100 px-4 py-3 rounded-xl shadow-lg border border-emerald-500/30 flex items-center justify-between text-xs font-semibold animate-fade-in my-2">
          <span>{pkgToast}</span>
          <button onClick={() => setPkgToast(null)} className="text-emerald-300 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

    </>
  );
};
