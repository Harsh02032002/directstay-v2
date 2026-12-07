import React from 'react';
import { Building, X, Edit, Sliders, Check } from 'lucide-react';
import { useSuperAdminHub } from '../context';
import { readFileAsCompressedDataUrl } from '../../../../shared/lib/imageCompression';
import { showToast } from '@directstay/shared/lib/toast';

export const SuperAdminEditAndAssignModals: React.FC<any> = () => {
  const {
    hotels,
    editingHotel,
    setEditingHotel,
    packageChangingHotel,
    setPackageChangingHotel,
    packagesList,
    assignPkgModal,
    setAssignPkgModal,
    handleAssignPackageToHotel,
    handleChangePackage,
    handleSaveProfile,
  } = useSuperAdminHub();
  return (
    <>
      {editingHotel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-2xl my-8 overflow-hidden animate-fade-in">
            {/* Header */}
            <div className="bg-gradient-to-r from-luxury-brown-900 to-luxury-brown-950 text-white p-6 flex justify-between items-center border-b border-luxury-gold-500/10">
              <div className="flex items-center gap-2">
                <Edit className="w-5 h-5 text-luxury-gold-400" />
                <h3 className="font-serif font-bold text-lg">Modify Tenant Property Profile</h3>
              </div>
              <button 
                onClick={() => setEditingHotel(null)}
                className="p-1.5 hover:bg-luxury-brown-800 rounded-lg text-luxury-brown-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Form */}
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveProfile(editingHotel);
              }}
              className="p-6 space-y-6 max-h-[70vh] overflow-y-auto text-sm"
            >
              {/* Category 1: General Info */}
              <div className="space-y-4">
                <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-luxury-gold-600 pb-1 border-b border-luxury-brown-100/50">
                  1. General & Brand Identity
                </h4>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">Hotel Name *</label>
                    <input 
                      type="text" 
                      required
                      value={editingHotel.name || ''}
                      onChange={(e) => setEditingHotel({ ...editingHotel, name: e.target.value })}
                      className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">Owner Name</label>
                    <input 
                      type="text" 
                      value={editingHotel.ownerName || ''}
                      onChange={(e) => setEditingHotel({ ...editingHotel, ownerName: e.target.value })}
                      className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">Email Address</label>
                    <input 
                      type="email" 
                      value={editingHotel.emailAddress || ''}
                      onChange={(e) => setEditingHotel({ ...editingHotel, emailAddress: e.target.value })}
                      className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">Mobile Phone Number</label>
                    <input 
                      type="text" 
                      value={editingHotel.phoneNumber || ''}
                      onChange={(e) => setEditingHotel({ ...editingHotel, phoneNumber: e.target.value })}
                      className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">WhatsApp Number</label>
                    <input 
                      type="text" 
                      value={editingHotel.whatsappNumber || ''}
                      onChange={(e) => setEditingHotel({ ...editingHotel, whatsappNumber: e.target.value })}
                      className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">Logo (upload or URL)</label>
                    <div className="flex items-center gap-2">
                      {editingHotel.logoUrl ? (
                        <img
                          src={editingHotel.logoUrl}
                          alt="Logo"
                          className="w-10 h-10 shrink-0 rounded-lg border border-luxury-brown-100 bg-white object-contain"
                        />
                      ) : null}
                      <input
                        type="text"
                        placeholder="https://... or upload"
                        value={String(editingHotel.logoUrl || '').startsWith('data:') ? 'Uploaded image (save to apply)' : editingHotel.logoUrl || ''}
                        readOnly={String(editingHotel.logoUrl || '').startsWith('data:')}
                        onChange={(e) => setEditingHotel({ ...editingHotel, logoUrl: e.target.value })}
                        className="min-w-0 flex-1 text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950 font-mono"
                      />
                      <label
                        htmlFor="edit-hotel-logo-upload"
                        className="shrink-0 cursor-pointer rounded-xl border border-luxury-gold-500/50 bg-luxury-gold-500/10 px-3 py-2 text-xs font-bold text-luxury-brown-800 hover:bg-luxury-gold-500/20"
                      >
                        Upload
                      </label>
                      <input
                        id="edit-hotel-logo-upload"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          if (!String(file.type || '').startsWith('image/')) {
                            showToast('Please choose an image file for the logo', 'error');
                            return;
                          }
                          if (file.size > 10 * 1024 * 1024) {
                            showToast('Logo image is too large (max 10 MB)', 'error');
                            return;
                          }
                          void readFileAsCompressedDataUrl(file)
                            .then((dataUrl) => {
                              if (dataUrl) setEditingHotel((prev: any) => (prev ? { ...prev, logoUrl: dataUrl } : prev));
                            })
                            .catch(() => showToast('Could not read this image', 'error'));
                        }}
                      />
                      {editingHotel.logoUrl ? (
                        <button
                          type="button"
                          onClick={() => setEditingHotel({ ...editingHotel, logoUrl: '' })}
                          className="shrink-0 rounded-xl border border-luxury-brown-100 px-2.5 py-2 text-xs text-luxury-brown-600 hover:bg-luxury-beige-100"
                          title="Remove logo"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">Admin Username *</label>
                    <input 
                      type="text" 
                      required
                      value={editingHotel.username || ''}
                      onChange={(e) => setEditingHotel({ ...editingHotel, username: e.target.value })}
                      className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">Admin Password *</label>
                    <input 
                      type="password" 
                      required
                      value={editingHotel.password || ''}
                      onChange={(e) => setEditingHotel({ ...editingHotel, password: e.target.value })}
                      className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950 font-mono"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">Approval & Operational Status *</label>
                    <select
                      value={editingHotel.status || 'Approved'}
                      onChange={(e) => {
                        const newStatus = e.target.value as 'Approved' | 'Pending' | 'Suspended' | 'Rejected';
                        setEditingHotel({ 
                          ...editingHotel, 
                          status: newStatus,
                          subscriptionStatus: newStatus === 'Approved' ? 'Active' : editingHotel.subscriptionStatus
                        });
                      }}
                      className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2.5 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950 font-bold"
                    >
                      <option value="Approved">Approved (Active Access Authorized)</option>
                      <option value="Pending">Pending (Awaiting Super Admin Verification)</option>
                      <option value="Suspended">Suspended (Access Temporarily Paused)</option>
                      <option value="Rejected">Rejected (Access Deactivated)</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">Address</label>
                    <textarea 
                      rows={2}
                      value={editingHotel.address || ''}
                      onChange={(e) => setEditingHotel({ ...editingHotel, address: e.target.value })}
                      className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950 resize-none"
                    />
                  </div>
                </div>
              </div>

              {/* Category 2: Legal & Localisation */}
              <div className="space-y-4 pt-2">
                <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-luxury-gold-600 pb-1 border-b border-luxury-brown-100/50">
                  2. Financial, Legal & Localisation
                </h4>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">GST Number</label>
                    <input 
                      type="text" 
                      value={editingHotel.gstNumber || ''}
                      onChange={(e) => setEditingHotel({ ...editingHotel, gstNumber: e.target.value.toUpperCase() })}
                      className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950 font-mono uppercase"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">PAN Number</label>
                    <input 
                      type="text" 
                      value={editingHotel.panNumber || ''}
                      onChange={(e) => setEditingHotel({ ...editingHotel, panNumber: e.target.value.toUpperCase() })}
                      className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950 font-mono uppercase"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">Currency Display</label>
                    <input 
                      type="text" 
                      value={editingHotel.currency || ''}
                      placeholder="e.g. INR (₹)"
                      onChange={(e) => setEditingHotel({ ...editingHotel, currency: e.target.value })}
                      className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">Time Zone</label>
                    <input 
                      type="text" 
                      value={editingHotel.timeZone || ''}
                      placeholder="e.g. Asia/Kolkata (IST)"
                      onChange={(e) => setEditingHotel({ ...editingHotel, timeZone: e.target.value })}
                      className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">External Payment Link (for Membership Renewal)</label>
                    <input 
                      type="url" 
                      value={editingHotel.externalPaymentLink || ''}
                      placeholder="https://example.com/pay"
                      onChange={(e) => setEditingHotel({ ...editingHotel, externalPaymentLink: e.target.value })}
                      className="w-full text-sm bg-luxury-beige-100/50 border border-[#8C7355]/20 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Category 3: System Config */}
              <div className="space-y-4 pt-2">
                <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-luxury-gold-600 pb-1 border-b border-luxury-brown-100/50">
                  3. SMTP & Invoicing Configuration
                </h4>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-luxury-beige-50/50 p-4 rounded-2xl border border-luxury-brown-100/30">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">SMTP Host</label>
                    <input 
                      type="text" 
                      value={editingHotel.emailSettings?.host || ''}
                      onChange={(e) => setEditingHotel({
                        ...editingHotel,
                        emailSettings: { ...editingHotel.emailSettings, host: e.target.value }
                      })}
                      className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">SMTP Port</label>
                    <input 
                      type="number" 
                      value={editingHotel.emailSettings?.port || ''}
                      onChange={(e) => setEditingHotel({
                        ...editingHotel,
                        emailSettings: { ...editingHotel.emailSettings, port: parseInt(e.target.value) || 0 }
                      })}
                      className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">SMTP Username</label>
                    <input 
                      type="text" 
                      value={editingHotel.emailSettings?.user || ''}
                      onChange={(e) => setEditingHotel({
                        ...editingHotel,
                        emailSettings: { ...editingHotel.emailSettings, user: e.target.value }
                      })}
                      className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">SMTP Password</label>
                    <input 
                      type="password" 
                      value={editingHotel.emailSettings?.pass || ''}
                      placeholder="••••••••"
                      onChange={(e) => setEditingHotel({
                        ...editingHotel,
                        emailSettings: { ...editingHotel.emailSettings, pass: e.target.value }
                      })}
                      className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950 font-mono"
                    />
                  </div>

                  <div className="flex items-center gap-2 sm:col-span-2 pt-1">
                    <input 
                      type="checkbox" 
                      id="smtp-secure"
                      checked={!!editingHotel.emailSettings?.secure}
                      onChange={(e) => setEditingHotel({
                        ...editingHotel,
                        emailSettings: { ...editingHotel.emailSettings, secure: e.target.checked }
                      })}
                      className="rounded border-luxury-brown-300 text-luxury-gold-600 focus:ring-luxury-gold-500"
                    />
                    <label htmlFor="smtp-secure" className="text-xs font-semibold text-luxury-brown-700 cursor-pointer">
                      Use Secure Connection (SSL/TLS Encrypted Tunnel)
                    </label>
                  </div>

                  <div className="space-y-1 sm:col-span-2 border-t border-luxury-brown-100/30 pt-3 mt-1">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-luxury-brown-700 block">Invoice Prefix</label>
                        <input 
                          type="text" 
                          value={editingHotel.invoicePrefix || ''}
                          placeholder="e.g. RHR"
                          onChange={(e) => setEditingHotel({ ...editingHotel, invoicePrefix: e.target.value.toUpperCase() })}
                          className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950 font-mono font-bold uppercase"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-luxury-brown-700 block">Room Size Capacity Tier</label>
                        <select 
                          value={editingHotel.roomTierLimit || '1-10'}
                          onChange={(e) => setEditingHotel({ ...editingHotel, roomTierLimit: e.target.value as any })}
                          className="w-full text-sm bg-white border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950"
                        >
                          <option value="1-10">1 to 10 Rooms</option>
                          <option value="10-20">10 to 20 Rooms</option>
                          <option value="20-30">20 to 30 Rooms</option>
                          <option value="30-50">30 to 50 Rooms</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setEditingHotel(null)}
                  className="flex-1 border border-luxury-brown-200 text-luxury-brown-700 font-bold py-2.5 px-4 rounded-xl text-xs hover:bg-luxury-beige-50 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold py-2.5 px-4 rounded-xl text-xs shadow-md shadow-luxury-gold-500/5 transition-all cursor-pointer"
                >
                  Save Profile Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Package Modal */}
      {packageChangingHotel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-md overflow-hidden animate-fade-in">
            {/* Header */}
            <div className="bg-gradient-to-r from-luxury-brown-900 to-luxury-brown-950 text-white p-6 flex justify-between items-center border-b border-luxury-gold-500/10">
              <div className="flex items-center gap-2">
                <Sliders className="w-5 h-5 text-luxury-gold-400" />
                <h3 className="font-serif font-bold text-lg">Change Subscription Package</h3>
              </div>
              <button 
                onClick={() => setPackageChangingHotel(null)}
                className="p-1.5 hover:bg-luxury-brown-800 rounded-lg text-luxury-brown-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-luxury-brown-600">
                Update the active package plan for <strong className="text-luxury-brown-950">{packageChangingHotel.name}</strong>. Changing the package resets the pricing and extends the validity.
              </p>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { plan: 'Trial', name: 'Free Trial', price: '₹0 (7 Days)' },
                  { plan: 'Monthly', name: 'Monthly Pro', price: '₹1,899 (30 Days)' },
                  { plan: 'HalfYearly', name: '6-Month Plan', price: '₹7,999 (180 Days)' },
                  { plan: 'Yearly', name: 'Yearly Enterprise', price: '₹14,000 (365 Days)' }
                ].map(p => (
                  <button
                    key={p.plan}
                    onClick={() => handleChangePackage(packageChangingHotel.id, p.plan as any)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      packageChangingHotel.subscriptionPlan === p.plan 
                        ? 'border-luxury-gold-500 bg-luxury-gold-500/10 shadow-xs' 
                        : 'border-luxury-brown-100 hover:bg-luxury-beige-50'
                    }`}
                  >
                    <span className="block text-xs font-bold text-luxury-brown-950">{p.name}</span>
                    <span className="text-[10px] text-luxury-brown-500 font-mono">{p.price}</span>
                  </button>
                ))}
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  onClick={() => setPackageChangingHotel(null)}
                  className="px-4 py-2 border border-luxury-brown-200 text-luxury-brown-700 rounded-lg text-xs hover:bg-luxury-beige-50 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {assignPkgModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in my-8">
            <div className="bg-gradient-to-r from-luxury-brown-900 to-luxury-brown-950 text-white p-6 flex justify-between items-center border-b border-luxury-gold-500/10">
              <div className="flex items-center gap-2">
                <Building className="w-5 h-5 text-luxury-gold-400" />
                <h3 className="font-serif font-bold text-lg">Assign "{assignPkgModal.name}" to Hotels</h3>
              </div>
              <button 
                onClick={() => setAssignPkgModal(null)}
                className="p-1.5 hover:bg-luxury-brown-800 rounded-lg text-luxury-brown-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
              <p className="text-xs text-luxury-brown-600">
                Select which hotel properties should be enrolled in the <strong>{assignPkgModal.name}</strong> package ({assignPkgModal.maxRooms >= 999 ? 'Unlimited Rooms' : `Up to ${assignPkgModal.maxRooms} Rooms`}).
              </p>

              <div className="space-y-2">
                {hotels.map(h => {
                  const isAssigned = h.packageId === assignPkgModal.id;
                  return (
                    <div 
                      key={h.id}
                      className={`p-3 rounded-xl border flex items-center justify-between transition-all ${isAssigned ? 'bg-emerald-50 border-emerald-300' : 'bg-white border-luxury-brown-100 hover:bg-luxury-beige-50'}`}
                    >
                      <div>
                        <h4 className="text-xs font-bold text-luxury-brown-950">{h.name}</h4>
                        <span className="text-[10px] text-luxury-brown-500 font-mono">
                          Current Plan: {packagesList.find(p => p.id === h.packageId)?.name || h.subscriptionPlan || 'Default'}
                        </span>
                      </div>

                      {isAssigned ? (
                        <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-lg flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> Enrolled
                        </span>
                      ) : (
                        <button
                          onClick={() => handleAssignPackageToHotel(h.id, assignPkgModal)}
                          className="px-3 py-1.5 bg-luxury-brown-900 hover:bg-black text-luxury-gold-300 rounded-lg text-xs font-bold cursor-pointer"
                        >
                          Enroll Hotel
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-luxury-brown-100 flex justify-end">
                <button
                  onClick={() => setAssignPkgModal(null)}
                  className="px-4 py-2 bg-luxury-brown-900 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
