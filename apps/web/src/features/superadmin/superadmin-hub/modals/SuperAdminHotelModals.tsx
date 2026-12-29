import React from 'react';
import { SUPERADMIN_PLAN_CHOICES } from '@directstay/shared/billing/renewalPlans';
import { ArrowRight, ArrowLeft, ExternalLink, Building, X, AlertCircle, Edit } from 'lucide-react';
import { useSuperAdminHub } from '../context';

export const SuperAdminHotelModals: React.FC<any> = () => {
  const {
    showAddModal,
    setShowAddModal,
    viewingHotel,
    setViewingHotel,
    setEditingHotel,
    newHotelName,
    setNewHotelName,
    newHotelAddress,
    setNewHotelAddress,
    newHotelPhone,
    setNewHotelPhone,
    newHotelEmail,
    setNewHotelEmail,
    newHotelGst,
    setNewHotelGst,
    newHotelLogo,
    setNewHotelLogo,
    newHotelUsername,
    setNewHotelUsername,
    newHotelPassword,
    setNewHotelPassword,
    onboardingStep,
    setOnboardingStep,
    stepErrors,
    setStepErrors,
    roomTier,
    setRoomTier,
    selectedPlan,
    setSelectedPlan,
    selectedTemplate,
    setSelectedTemplate,
    dragActive,
    handleAddHotelSubmit,
    handleLogoUpload,
    handleDrag,
    handleDrop,
  } = useSuperAdminHub();
  return (
    <>
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in">
            {/* Header */}
            <div className="bg-gradient-to-r from-luxury-brown-900 to-luxury-brown-950 text-white p-6 flex justify-between items-center border-b border-luxury-gold-500/10">
              <div className="flex items-center gap-2">
                <Building className="w-5 h-5 text-luxury-gold-400" />
                <h3 className="font-serif font-bold text-lg">Onboard New SaaS Property</h3>
              </div>
              <button 
                onClick={() => setShowAddModal(false)}
                className="p-1.5 hover:bg-luxury-brown-800 rounded-lg text-luxury-brown-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Wizard Steps Progress Bar */}
            <div className="flex items-center justify-between px-6 py-4 bg-luxury-beige-50 border-b border-luxury-brown-100/60">
              <div className="flex items-center gap-2">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono font-bold transition-all duration-300 ${onboardingStep >= 1 ? 'bg-luxury-gold-500 text-luxury-brown-950 font-bold shadow-xs' : 'bg-luxury-brown-100 text-luxury-brown-400'}`}>
                  1
                </div>
                <span className={`text-[11px] font-bold transition-colors duration-300 ${onboardingStep === 1 ? 'text-luxury-brown-950' : 'text-luxury-brown-400'}`}>
                  Property Info
                </span>
              </div>
              <div className="flex-1 h-0.5 mx-3 bg-luxury-brown-100/60 relative">
                <div className="absolute top-0 left-0 h-full bg-luxury-gold-500 transition-all duration-300" style={{ width: onboardingStep > 1 ? '100%' : '0%' }} />
              </div>
              <div className="flex items-center gap-2">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono font-bold transition-all duration-300 ${onboardingStep >= 2 ? 'bg-luxury-gold-500 text-luxury-brown-950 font-bold shadow-xs' : 'bg-luxury-brown-100 text-luxury-brown-400'}`}>
                  2
                </div>
                <span className={`text-[11px] font-bold transition-colors duration-300 ${onboardingStep === 2 ? 'text-luxury-brown-950' : 'text-luxury-brown-400'}`}>
                  Credentials
                </span>
              </div>
              <div className="flex-1 h-0.5 mx-3 bg-luxury-brown-100/60 relative">
                <div className="absolute top-0 left-0 h-full bg-luxury-gold-500 transition-all duration-300" style={{ width: onboardingStep > 2 ? '100%' : '0%' }} />
              </div>
              <div className="flex items-center gap-2">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono font-bold transition-all duration-300 ${onboardingStep >= 3 ? 'bg-luxury-gold-500 text-luxury-brown-950 font-bold shadow-xs' : 'bg-luxury-brown-100 text-luxury-brown-400'}`}>
                  3
                </div>
                <span className={`text-[11px] font-bold transition-colors duration-300 ${onboardingStep === 3 ? 'text-luxury-brown-950' : 'text-luxury-brown-400'}`}>
                  Setup & Seed
                </span>
              </div>
            </div>

            {/* Form */}
            <form onSubmit={handleAddHotelSubmit} className="p-6 space-y-4">
              {stepErrors && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl p-3 flex items-center gap-2 animate-fade-in">
                  <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                  <span className="font-medium">{stepErrors}</span>
                </div>
              )}

              {onboardingStep === 1 && (
                <div className="space-y-4 animate-fade-in">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">Hotel Name *</label>
                    <input 
                      type="text" 
                      required
                      placeholder="e.g. Royal Heritage Resort"
                      value={newHotelName}
                      onChange={(e) => {
                        setNewHotelName(e.target.value);
                        if (stepErrors) setStepErrors(null);
                      }}
                      className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2.5 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-luxury-brown-700 block">Phone Number</label>
                      <input 
                        type="text" 
                        placeholder="e.g. +91 94370 54321"
                        value={newHotelPhone}
                        onChange={(e) => setNewHotelPhone(e.target.value)}
                        className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2.5 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-luxury-brown-700 block">GSTIN Number</label>
                      <input 
                        type="text" 
                        placeholder="e.g. 21AAAAA1234A1Z1"
                        value={newHotelGst}
                        onChange={(e) => setNewHotelGst(e.target.value)}
                        className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2.5 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">Email Address</label>
                    <input 
                      type="email" 
                      placeholder="e.g. reservations@royalheritage.com"
                      value={newHotelEmail}
                      onChange={(e) => setNewHotelEmail(e.target.value)}
                      className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2.5 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">Property Address</label>
                    <textarea 
                      rows={2}
                      placeholder="e.g. Sea Beach Rd, Puri, Odisha 752001"
                      value={newHotelAddress}
                      onChange={(e) => setNewHotelAddress(e.target.value)}
                      className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950 resize-none"
                    />
                  </div>
                </div>
              )}

              {onboardingStep === 2 && (
                <div className="space-y-4 animate-fade-in">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-luxury-brown-700 block">Hotel Login Username *</label>
                      <input 
                        type="text" 
                        required
                        placeholder="e.g. grandadmin"
                        value={newHotelUsername}
                        onChange={(e) => {
                          setNewHotelUsername(e.target.value);
                          if (stepErrors) setStepErrors(null);
                        }}
                        className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2.5 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-luxury-brown-700 block">Hotel Login Password *</label>
                      <input 
                        type="text" 
                        required
                        placeholder="e.g. password123"
                        value={newHotelPassword}
                        onChange={(e) => {
                          setNewHotelPassword(e.target.value);
                          if (stepErrors) setStepErrors(null);
                        }}
                        className="w-full text-sm bg-luxury-beige-100/50 border border-luxury-brown-100 rounded-xl px-4 py-2.5 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none focus:border-luxury-gold-500 text-luxury-brown-950"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">Property Brand Logo Upload</label>
                    <div 
                      onDragEnter={handleDrag}
                      onDragOver={handleDrag}
                      onDragLeave={handleDrag}
                      onDrop={handleDrop}
                      className={`border-2 border-dashed rounded-xl p-4 text-center transition-all flex flex-col items-center justify-center gap-1.5 ${dragActive ? 'border-luxury-gold-500 bg-luxury-gold-500/10' : 'border-luxury-brown-100 bg-luxury-beige-100/10 hover:border-luxury-gold-500/30'}`}
                    >
                      <input 
                        type="file" 
                        id="admin-logo-upload"
                        accept="image/*"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) handleLogoUpload(e.target.files[0]);
                        }}
                        className="hidden"
                      />
                      {newHotelLogo ? (
                        <div className="flex items-center gap-3">
                          <img 
                            src={newHotelLogo} 
                            alt="Logo Uploaded" 
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-lg object-cover border border-luxury-gold-500/30"
                          />
                          <div className="text-left">
                            <span className="text-[11px] text-emerald-600 font-bold block">✓ Brand Logo Attached</span>
                            <button 
                              type="button" 
                              onClick={() => setNewHotelLogo('')}
                              className="text-[10px] text-rose-500 hover:underline block"
                            >
                              Remove Image
                            </button>
                          </div>
                        </div>
                      ) : (
                        <label htmlFor="admin-logo-upload" className="cursor-pointer">
                          <span className="text-xs text-luxury-brown-700 font-bold hover:text-luxury-gold-600 transition-colors">Drag logo file here or click to choose</span>
                          <span className="block text-[10px] text-luxury-brown-400 font-mono mt-0.5">Supports PNG, JPG, WebP</span>
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {onboardingStep === 3 && (
                <div className="space-y-4 animate-fade-in">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">Property Room Inventory Size Tier *</label>
                    <div className="grid grid-cols-4 gap-2 pt-0.5">
                      {[
                        { val: '1-10', lab: '1 to 10', rooms: '8 rooms' },
                        { val: '10-20', lab: '10 to 20', rooms: '15 rooms' },
                        { val: '20-30', lab: '20 to 30', rooms: '25 rooms' },
                        { val: '30-50', lab: '30 to 50', rooms: '40 rooms' }
                      ].map(tierOption => (
                        <button
                          key={tierOption.val}
                          type="button"
                          onClick={() => setRoomTier(tierOption.val as any)}
                          className={`p-2 rounded-xl border text-center transition-all ${roomTier === tierOption.val ? 'border-luxury-gold-500 bg-luxury-gold-500/10 font-bold text-luxury-brown-950 shadow-xs' : 'border-luxury-brown-100 hover:bg-luxury-beige-50 text-luxury-brown-600'}`}
                        >
                          <span className="block text-xs font-serif">{tierOption.lab}</span>
                          <span className="text-[9px] text-luxury-brown-400 font-mono">{tierOption.rooms}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">Subscription Package Pack *</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5">
                      {SUPERADMIN_PLAN_CHOICES.map(planOption => (
                        <button
                          key={planOption.key}
                          type="button"
                          data-testid={`onboard-plan-${planOption.key}`}
                          onClick={() => setSelectedPlan(planOption.key)}
                          className={`p-2 rounded-xl border text-center transition-all ${selectedPlan === planOption.key ? 'border-luxury-gold-500 bg-luxury-gold-500/10 font-bold text-luxury-brown-950 shadow-xs' : 'border-luxury-brown-100 hover:bg-luxury-beige-50 text-luxury-brown-600'}`}
                        >
                          <span className="block text-xs font-serif">
                            {planOption.key === 'Trial'
                              ? 'Free Trial'
                              : `${planOption.name.split(' ')[0]} · ${planOption.subscriptionPlan}`}
                          </span>
                          <span className="text-[9px] text-luxury-brown-500 font-mono block">{planOption.priceLabel}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-luxury-brown-700 block">Aesthetic Seed Design Template (Fallback)</label>
                    <div className="grid grid-cols-3 gap-3 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setSelectedTemplate('Boutique')}
                        className={`p-2.5 rounded-xl border text-center transition-all ${selectedTemplate === 'Boutique' ? 'border-luxury-gold-500 bg-luxury-gold-500/10 font-bold text-luxury-brown-900 shadow-xs' : 'border-luxury-brown-100 hover:bg-luxury-beige-50'}`}
                      >
                        <span className="block text-xs font-serif">Boutique style</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedTemplate('Luxury')}
                        className={`p-2.5 rounded-xl border text-center transition-all ${selectedTemplate === 'Luxury' ? 'border-luxury-gold-500 bg-luxury-gold-500/10 font-bold text-luxury-brown-900 shadow-xs' : 'border-luxury-brown-100 hover:bg-luxury-beige-50'}`}
                      >
                        <span className="block text-xs font-serif">Luxury style</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedTemplate('Budget')}
                        className={`p-2.5 rounded-xl border text-center transition-all ${selectedTemplate === 'Budget' ? 'border-luxury-gold-500 bg-luxury-gold-500/10 font-bold text-luxury-brown-900 shadow-xs' : 'border-luxury-brown-100 hover:bg-luxury-beige-50'}`}
                      >
                        <span className="block text-xs font-serif">Budget style</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-4 flex gap-3 border-t border-luxury-brown-50">
                {onboardingStep > 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOnboardingStep(prev => prev - 1);
                      setStepErrors(null);
                    }}
                    className="flex-1 border border-luxury-brown-100 text-luxury-brown-600 font-semibold px-4 py-2.5 rounded-xl text-xs hover:bg-luxury-beige-50 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="flex-1 border border-luxury-brown-100 text-luxury-brown-600 font-semibold px-4 py-2.5 rounded-xl text-xs hover:bg-luxury-beige-50 transition-colors"
                  >
                    Cancel
                  </button>
                )}

                {onboardingStep < 3 ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (onboardingStep === 1) {
                        if (!newHotelName.trim()) {
                          setStepErrors('Hotel Name is required to proceed.');
                          return;
                        }
                      } else if (onboardingStep === 2) {
                        if (!newHotelUsername.trim() || !newHotelPassword.trim()) {
                          setStepErrors('Both Username and Security Passcode are required.');
                          return;
                        }
                      }
                      setStepErrors(null);
                      setOnboardingStep(prev => prev + 1);
                    }}
                    className="flex-1 bg-luxury-brown-950 text-white font-bold px-4 py-2.5 rounded-xl text-xs shadow-md hover:bg-luxury-brown-900 transition-all flex items-center justify-center gap-1.5"
                  >
                    Next <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="flex-1 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold px-4 py-2.5 rounded-xl text-xs shadow-md shadow-luxury-gold-500/5 transition-all"
                  >
                    Confirm & Provision
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Profile Modal */}
      {viewingHotel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-2xl my-8 overflow-hidden animate-fade-in">
            {/* Header */}
            <div className="bg-gradient-to-r from-luxury-brown-900 to-luxury-brown-950 text-white p-6 flex justify-between items-center border-b border-luxury-gold-500/10">
              <div className="flex items-center gap-3">
                <img src={viewingHotel.logoUrl} alt="" className="w-10 h-10 rounded-lg object-cover border border-white/20" referrerPolicy="no-referrer" />
                <div>
                  <h3 className="font-serif font-bold text-lg leading-snug">{viewingHotel.name}</h3>
                  <p className="text-[10px] text-luxury-gold-300 font-mono tracking-wider uppercase">Independent Tenant Profile</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.open(`/?hotelBooking=${encodeURIComponent(viewingHotel.id)}`, '_blank')}
                  className="px-3 py-1.5 rounded-xl bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                  title="Open Hotel in New Tab"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open in New Tab</span>
                </button>
                <button 
                  type="button"
                  onClick={() => setViewingHotel(null)}
                  className="p-1.5 hover:bg-luxury-brown-800 rounded-lg text-luxury-brown-300 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Profile Grid */}
            <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto text-sm text-luxury-brown-900">
              {/* Category 1: General Info */}
              <div className="space-y-3">
                <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-luxury-gold-600 pb-1 border-b border-luxury-brown-100/50">
                  1. General & Brand Identity
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <span className="text-[11px] text-luxury-brown-400 block uppercase font-mono">Owner Name</span>
                    <span className="font-semibold text-luxury-brown-950">{viewingHotel.ownerName || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-luxury-brown-400 block uppercase font-mono">Email Address</span>
                    <span className="font-mono text-luxury-brown-950">{viewingHotel.emailAddress || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-luxury-brown-400 block uppercase font-mono">Mobile Number</span>
                    <span className="font-mono text-luxury-brown-950">{viewingHotel.phoneNumber || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-luxury-brown-400 block uppercase font-mono">WhatsApp Number</span>
                    <span className="font-mono text-luxury-brown-950">{viewingHotel.whatsappNumber || 'N/A'}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[11px] text-luxury-brown-400 block uppercase font-mono">Address</span>
                    <span className="text-luxury-brown-800">{viewingHotel.address || 'N/A'}</span>
                  </div>
                </div>
              </div>

              {/* Category 2: Legal & Localisation */}
              <div className="space-y-3 pt-2">
                <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-luxury-gold-600 pb-1 border-b border-luxury-brown-100/50">
                  2. Financial, Legal & Localisation
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <span className="text-[11px] text-luxury-brown-400 block uppercase font-mono">GST Number</span>
                    <span className="font-mono text-luxury-brown-950 uppercase">{viewingHotel.gstNumber || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-luxury-brown-400 block uppercase font-mono">PAN Number</span>
                    <span className="font-mono text-luxury-brown-950 uppercase">{viewingHotel.panNumber || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-luxury-brown-400 block uppercase font-mono">Currency</span>
                    <span className="text-luxury-brown-950 font-medium">{viewingHotel.currency || 'INR (₹)'}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-luxury-brown-400 block uppercase font-mono">Time Zone</span>
                    <span className="text-luxury-brown-950 font-medium">{viewingHotel.timeZone || 'Asia/Kolkata (IST)'}</span>
                  </div>
                </div>
              </div>

              {/* Category 3: System & SMTP Config */}
              <div className="space-y-3 pt-2">
                <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-luxury-gold-600 pb-1 border-b border-luxury-brown-100/50">
                  3. System Integrations & SMTP Config
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-luxury-beige-50/50 p-4 rounded-2xl border border-luxury-brown-100/30">
                  <div>
                    <span className="text-[11px] text-luxury-brown-400 block uppercase font-mono">SMTP Host</span>
                    <span className="font-mono text-luxury-brown-950">{viewingHotel.emailSettings?.host || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-luxury-brown-400 block uppercase font-mono">SMTP Port</span>
                    <span className="font-mono text-luxury-brown-950">{viewingHotel.emailSettings?.port || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-luxury-brown-400 block uppercase font-mono">SMTP Username</span>
                    <span className="font-mono text-luxury-brown-950">{viewingHotel.emailSettings?.user || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-luxury-brown-400 block uppercase font-mono">SMTP Password Status</span>
                    <span className="text-emerald-700 font-bold">
                      {viewingHotel.emailSettings?.pass ? '✓ Configured & Encrypted' : 'Not Configured'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-luxury-brown-400 block uppercase font-mono">SMTP SSL/TLS Secure</span>
                    <span className="text-luxury-brown-950 font-medium">{viewingHotel.emailSettings?.secure ? 'True (SSL)' : 'False (Non-secure)'}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-luxury-brown-400 block uppercase font-mono">Invoice Prefix</span>
                    <span className="font-mono font-bold text-luxury-gold-700">{viewingHotel.invoicePrefix || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-luxury-brown-400 block uppercase font-mono">Room Tier Limit</span>
                    <span className="font-mono font-bold text-luxury-brown-950">{viewingHotel.roomTierLimit || '1-10'} rooms capacity</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 bg-luxury-beige-50/50 border-t border-luxury-brown-100 flex gap-3">
              <button
                onClick={() => {
                  setEditingHotel(viewingHotel);
                  setViewingHotel(null);
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 bg-luxury-brown-900 hover:bg-luxury-brown-950 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition-all cursor-pointer shadow-xs"
              >
                <Edit className="w-4 h-4 text-luxury-gold-400" /> Edit Hotel Profile
              </button>
              <button
                onClick={() => setViewingHotel(null)}
                className="flex-1 border border-luxury-brown-200 text-luxury-brown-700 font-bold py-2.5 px-4 rounded-xl text-xs hover:bg-white transition-all cursor-pointer"
              >
                Close Profile
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
