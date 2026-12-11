import React from 'react';
import { Users, UserPlus, ShieldCheck, Download, Crown, FileCheck } from 'lucide-react';
import { useGuestUserList } from '../context';

export const DirectorySection: React.FC = () => {
  const {
    hotelName,
    activeSubTab,
    setActiveSubTab,
    setShowAddGuestModal,
    allGuests,
    stats,
    documentRecords,
    handleExportCSV,
  } = useGuestUserList();
  return (
    <>
{/* Top Banner / Header (Clean Light Theme) */}
<div className="bg-white rounded-2xl p-5 sm:p-6 border border-luxury-brown-100 shadow-xs space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-luxury-brown-100/80 pb-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-[#FBF4E0] text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/40">
                GUEST CRM &amp; DIRECTORY
              </span>
              <span className="text-xs text-luxury-brown-500 font-medium">
                • {hotelName}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-luxury-brown-950 flex items-center gap-2.5">
              <Users className="w-7 h-7 text-[color:var(--ds-accent,#C49A3A)]" />
              Guest &amp; User List Directory
            </h1>
            <p className="text-xs sm:text-sm text-luxury-brown-600 mt-1 max-w-2xl">
              Complete guest registry, stay history, verified identity records, VIP loyalty tracking, and direct one-click WhatsApp communications.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-luxury-beige-50 border border-luxury-brown-200 text-luxury-brown-800 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-2xs"
            >
              <Download className="w-4 h-4 text-luxury-brown-600" />
              Export Directory
            </button>
            <button
              type="button"
              onClick={() => setShowAddGuestModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#B0862B] text-[color:var(--ds-primary,#17120F)] rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              + Register New Guest
            </button>
          </div>
        </div>

        {/* 5 KPI Metric Cards - Clean Light Theme */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="bg-[#FAF7F2] rounded-xl p-3.5 border border-luxury-brown-200/80">
            <div className="text-[10.5px] uppercase tracking-wider text-luxury-brown-600 font-bold">Total Registered</div>
            <div className="text-2xl font-bold font-serif text-luxury-brown-950 mt-1">{stats.totalCount}</div>
            <div className="text-[10px] text-luxury-brown-500 mt-0.5">Unique guest profiles</div>
          </div>

          <div className="bg-emerald-50/70 rounded-xl p-3.5 border border-emerald-200">
            <div className="text-[10.5px] uppercase tracking-wider text-emerald-800 font-bold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              In-House Right Now
            </div>
            <div className="text-2xl font-bold font-serif text-emerald-900 mt-1">{stats.inHouseCount}</div>
            <div className="text-[10px] text-emerald-700 mt-0.5">Checked-in &amp; staying</div>
          </div>

          <div className="bg-amber-50/70 rounded-xl p-3.5 border border-amber-200">
            <div className="text-[10.5px] uppercase tracking-wider text-amber-900 font-bold flex items-center gap-1">
              <Crown className="w-3.5 h-3.5 text-amber-600" />
              Loyal &amp; VIP Guests
            </div>
            <div className="text-2xl font-bold font-serif text-amber-950 mt-1">{stats.repeatCount}</div>
            <div className="text-[10px] text-amber-800 mt-0.5">Multi-stay patrons</div>
          </div>

          <div className="bg-blue-50/70 rounded-xl p-3.5 border border-blue-200">
            <div className="text-[10.5px] uppercase tracking-wider text-blue-900 font-bold flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
              ID Verified
            </div>
            <div className="text-2xl font-bold font-serif text-blue-950 mt-1">{stats.verifiedCount}</div>
            <div className="text-[10px] text-blue-800 mt-0.5">Govt Aadhaar / Passport</div>
          </div>

          <div className="bg-[#FBF4E0]/80 rounded-xl p-3.5 border border-[color:var(--ds-accent,#C49A3A)]/50 col-span-2 sm:col-span-1">
            <div className="text-[10.5px] uppercase tracking-wider text-[color:var(--ds-accent-dark,#8B691E)] font-bold">Guest Lifetime Spends</div>
            <div className="text-2xl font-bold font-serif text-[color:var(--ds-accent-dark,#8B691E)] mt-1">₹{Number(stats.totalRevenue || 0).toLocaleString('en-IN')}</div>
            <div className="text-[10px] text-luxury-brown-600 mt-0.5">Combined stays &amp; tariffs</div>
          </div>
        </div>
      </div>
{/* Sub-Tabs: Guest Profiles Directory vs Document & Identity Archival (Light Theme) */}
<div className="flex flex-wrap items-center gap-2 border-b border-luxury-brown-200/80 pb-2">
        <button
          type="button"
          onClick={() => setActiveSubTab('directory')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeSubTab === 'directory'
              ? 'bg-[#FBF4E0] text-[color:var(--ds-primary,#17120F)] border-2 border-[color:var(--ds-accent,#C49A3A)] shadow-xs'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Users className="w-4 h-4 text-[color:var(--ds-accent-dark,#8B691E)]" />
          <span>Guest Profiles Directory</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
            activeSubTab === 'directory' ? 'bg-[color:var(--ds-accent,#C49A3A)]/25 text-[color:var(--ds-primary,#17120F)]' : 'bg-slate-100 text-slate-600'
          }`}>
            {allGuests.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('documents')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeSubTab === 'documents'
              ? 'bg-[#FBF4E0] text-[color:var(--ds-primary,#17120F)] border-2 border-[color:var(--ds-accent,#C49A3A)] shadow-xs'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <FileCheck className="w-4 h-4 text-[color:var(--ds-accent-dark,#8B691E)]" />
          <span>Guest Documents &amp; Identity Archive</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
            activeSubTab === 'documents' ? 'bg-[color:var(--ds-accent,#C49A3A)]/25 text-[color:var(--ds-primary,#17120F)]' : 'bg-slate-100 text-slate-600'
          }`}>
            {documentRecords.length}
          </span>
        </button>
      </div>
{/* SUB-TAB 1: GUEST DIRECTORY */}
    </>
  );
};
