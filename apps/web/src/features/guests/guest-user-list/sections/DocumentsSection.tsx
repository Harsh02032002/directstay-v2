import React from 'react';
import { UserPlus, Search, CheckCircle, FileText, X, Crown, Eye, FileCheck, Printer } from 'lucide-react';
import { useGuestUserList } from '../context';

export const DocumentsSection: React.FC = () => {
  const {
    activeSubTab,
    showAddGuestModal,
    setShowAddGuestModal,
    newGuestForm,
    setNewGuestForm,
    docSearch,
    setDocSearch,
    docCategoryFilter,
    setDocCategoryFilter,
    setViewingDocument,
    documentRecords,
    filteredDocuments,
    handleAddNewGuestSubmit,
  } = useGuestUserList();
  return (
    <>
{activeSubTab === 'documents' && (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-5 border border-luxury-brown-100 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-luxury-brown-100 pb-4">
          <div>
            <h3 className="text-lg font-serif font-bold text-luxury-brown-950 flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-luxury-gold-600" />
              Guest Identity &amp; Document Archival Center
            </h3>
            <p className="text-xs text-luxury-brown-500 mt-0.5">
              Securely archive, inspect, and print Guest Registration Cards (GRC), Aadhaar scans, Passports, and GST Tax Invoices.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            {/* Search Input */}
            <div className="relative flex-1 md:w-72">
              <Search className="w-4 h-4 text-luxury-brown-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={docSearch}
                onChange={(e) => setDocSearch(e.target.value)}
                placeholder="Search Guest, Mobile, Room, ID..."
                className="w-full bg-luxury-beige-50/70 border border-luxury-brown-200 rounded-xl pl-9 pr-3 py-2 text-xs text-luxury-brown-900 focus:outline-none focus:border-luxury-gold-500"
              />
              {docSearch && (
                <button
                  onClick={() => setDocSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {(['All', 'GRC', 'Aadhaar Card', 'Passport', 'Tax Invoice'] as const).map((cat) => {
            const count = cat === 'All'
              ? documentRecords.length
              : documentRecords.filter(d => d.type === cat).length;
            const isSel = docCategoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setDocCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  isSel
                    ? 'bg-[#FBF4E0] text-[color:var(--ds-primary,#17120F)] border-2 border-[color:var(--ds-accent,#C49A3A)] shadow-2xs font-extrabold'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span>{cat === 'All' ? 'All Document Records' : cat === 'GRC' ? 'GRC Registration Cards' : cat}</span>
                <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                  isSel ? 'bg-[color:var(--ds-accent,#C49A3A)]/25 text-[color:var(--ds-primary,#17120F)]' : 'bg-slate-100 text-slate-600'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Document Cards Grid */}
        {filteredDocuments.length === 0 ? (
          <div className="p-12 text-center bg-luxury-beige-50/40 rounded-xl border border-dashed border-luxury-brown-200">
            <FileText className="w-10 h-10 text-luxury-brown-300 mx-auto mb-2" />
            <div className="text-sm font-bold text-luxury-brown-800">No Documents Found</div>
            <div className="text-xs text-luxury-brown-500 mt-1">
              {docSearch ? `No document records match "${docSearch}"` : 'No documents recorded for this category yet.'}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDocuments.map((doc) => {
              const typeColor =
                doc.type === 'GRC'
                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                  : doc.type === 'Aadhaar Card'
                  ? 'bg-blue-100 text-blue-900 border-blue-300'
                  : doc.type === 'Passport'
                  ? 'bg-purple-100 text-purple-900 border-purple-300'
                  : 'bg-emerald-100 text-emerald-900 border-emerald-300';

              return (
                <div
                  key={doc.id}
                  className="bg-white border border-luxury-brown-200 rounded-xl p-4 space-y-3 hover:border-luxury-gold-500 hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold font-mono border ${typeColor}`}>
                        {doc.type}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">
                        {doc.date || 'Recent'}
                      </span>
                    </div>

                    <div>
                      <h4 className="font-serif font-bold text-luxury-brown-950 text-sm">
                        {doc.guestName}
                      </h4>
                      <p className="text-xs text-slate-600 font-mono flex items-center gap-1.5 mt-0.5">
                        <span className="font-bold text-luxury-brown-900">Room {doc.roomNumber}</span>
                        <span>•</span>
                        <span>{doc.mobile}</span>
                      </p>
                    </div>

                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">Ref / ID No:</span>
                        <strong className="text-slate-900">{doc.idProofNumber}</strong>
                      </div>
                      {doc.amount !== undefined && (
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-500">Amount:</span>
                          <strong className="text-emerald-700">₹{doc.amount.toLocaleString('en-IN')}</strong>
                        </div>
                      )}
                    </div>

                    <p className="text-[11px] text-slate-500 line-clamp-2 italic">
                      {doc.details}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                      <CheckCircle className="w-3 h-3 text-emerald-600" />
                      {doc.status}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setViewingDocument(doc)}
                        className="px-2.5 py-1 bg-[#FBF4E0] hover:bg-[#F3E2B3] text-[color:var(--ds-primary,#17120F)] font-bold rounded-lg text-xs transition-colors flex items-center gap-1 border border-[color:var(--ds-accent,#C49A3A)]/60 cursor-pointer shadow-2xs"
                        title="Inspect full document details"
                      >
                        <Eye className="w-3.5 h-3.5 text-[color:var(--ds-accent-dark,#8B691E)]" />
                        <span>Inspect</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setViewingDocument(doc)}
                        className="px-2.5 py-1 bg-white hover:bg-slate-50 text-slate-800 font-bold rounded-lg text-xs transition-colors flex items-center gap-1 border border-slate-300 cursor-pointer shadow-2xs"
                        title="Print document slip"
                      >
                        <Printer className="w-3.5 h-3.5 text-slate-600" />
                        <span>Print</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  )}
{/* MODAL 1: ADD NEW GUEST PROFILE */}
{showAddGuestModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-luxury-brown-200 relative">
            <button
              onClick={() => setShowAddGuestModal(false)}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-luxury-beige-100 hover:bg-luxury-beige-200 text-luxury-brown-600 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 mb-6">
              <div className="w-11 h-11 rounded-2xl bg-luxury-gold-100 text-luxury-brown-900 flex items-center justify-center font-bold">
                <UserPlus className="w-5 h-5 text-luxury-gold-600" />
              </div>
              <div>
                <h3 className="text-xl font-serif font-bold text-luxury-brown-950">Register New Guest Profile</h3>
                <p className="text-xs text-luxury-brown-500">Save guest particulars for instant check-in, bookings & CRM</p>
              </div>
            </div>

            <form onSubmit={handleAddNewGuestSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-luxury-brown-800 mb-1">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Kumar Sharma"
                    value={newGuestForm.name}
                    onChange={(e) => setNewGuestForm({ ...newGuestForm, name: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-luxury-brown-200 text-xs focus:ring-2 focus:ring-luxury-gold-500/30 focus:border-luxury-gold-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-luxury-brown-800 mb-1">
                    Mobile Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="e.g. 9829012345"
                    value={newGuestForm.mobile}
                    onChange={(e) => setNewGuestForm({ ...newGuestForm, mobile: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-luxury-brown-200 text-xs focus:ring-2 focus:ring-luxury-gold-500/30 focus:border-luxury-gold-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-luxury-brown-800 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    placeholder="guest@example.com"
                    value={newGuestForm.email}
                    onChange={(e) => setNewGuestForm({ ...newGuestForm, email: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-luxury-brown-200 text-xs focus:ring-2 focus:ring-luxury-gold-500/30 focus:border-luxury-gold-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-luxury-brown-800 mb-1">
                    Nationality
                  </label>
                  <input
                    type="text"
                    value={newGuestForm.nationality}
                    onChange={(e) => setNewGuestForm({ ...newGuestForm, nationality: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-luxury-brown-200 text-xs focus:ring-2 focus:ring-luxury-gold-500/30 focus:border-luxury-gold-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-luxury-brown-800 mb-1">
                    Aadhaar Number (Govt ID)
                  </label>
                  <input
                    type="text"
                    placeholder="12-digit Aadhaar Number"
                    value={newGuestForm.aadhaarNumber}
                    onChange={(e) => setNewGuestForm({ ...newGuestForm, aadhaarNumber: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-luxury-brown-200 text-xs focus:ring-2 focus:ring-luxury-gold-500/30 focus:border-luxury-gold-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-luxury-brown-800 mb-1">
                    Passport (if Foreign Guest)
                  </label>
                  <input
                    type="text"
                    placeholder="Passport Number"
                    value={newGuestForm.passportNumber}
                    onChange={(e) => setNewGuestForm({ ...newGuestForm, passportNumber: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-luxury-brown-200 text-xs focus:ring-2 focus:ring-luxury-gold-500/30 focus:border-luxury-gold-500 font-mono uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-luxury-brown-800 mb-1">
                    City & State
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Jaipur, Rajasthan"
                    value={newGuestForm.city}
                    onChange={(e) => setNewGuestForm({ ...newGuestForm, city: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-luxury-brown-200 text-xs focus:ring-2 focus:ring-luxury-gold-500/30 focus:border-luxury-gold-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-luxury-brown-800 mb-1">
                    Company Name / Business (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Corporate Client / Firm"
                    value={newGuestForm.companyName}
                    onChange={(e) => setNewGuestForm({ ...newGuestForm, companyName: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-luxury-brown-200 text-xs focus:ring-2 focus:ring-luxury-gold-500/30 focus:border-luxury-gold-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-luxury-brown-800 mb-1">
                  Full Postal Address
                </label>
                <input
                  type="text"
                  placeholder="House/Street, Landmark, District, Pincode"
                  value={newGuestForm.address}
                  onChange={(e) => setNewGuestForm({ ...newGuestForm, address: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-luxury-brown-200 text-xs focus:ring-2 focus:ring-luxury-gold-500/30 focus:border-luxury-gold-500"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newGuestForm.isVip}
                    onChange={(e) => setNewGuestForm({ ...newGuestForm, isVip: e.target.checked })}
                    className="w-4 h-4 rounded text-luxury-gold-600 focus:ring-luxury-gold-500 border-luxury-brown-300"
                  />
                  <span className="text-xs font-bold text-luxury-brown-900 flex items-center gap-1">
                    <Crown className="w-3.5 h-3.5 text-luxury-gold-500" />
                    Mark as VIP Patron / Priority Guest
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-luxury-brown-100">
                <button
                  type="button"
                  onClick={() => setShowAddGuestModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-luxury-brown-600 hover:bg-luxury-beige-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl text-xs font-bold bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 transition-all shadow-md cursor-pointer"
                >
                  Save Guest Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
{/* MODAL 2: GUEST PROFILE & STAY HISTORY VIEW */}
    </>
  );
};
