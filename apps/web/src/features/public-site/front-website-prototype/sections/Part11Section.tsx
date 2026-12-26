import React from 'react';
import { Check, ChevronRight, Sparkles, Upload, CheckCircle } from 'lucide-react';
import { getPmsData } from '../../../../data/dummyData';
import { showToast } from '@directstay/shared/lib/toast';
import { trackSeoConversionEvent } from '../../seoManager';
import { MobileSwipeGallery } from '../shared';
import { useFrontWebsitePrototype } from '../context';

export const Part11Section: React.FC = () => {
  const {
    setShowWizard,
    currentStep,
    setCurrentStep,
    selectedPlan,
    setSelectedPlan,
    selectedPlanCardId,
    setSelectedPlanCardId,
    pricingCards,
    ownerFullName,
    setOwnerFullName,
    hotelName,
    setHotelName,
    hotelCity,
    setHotelCity,
    hotelCountry,
    setHotelCountry,
    hotelAddress,
    setHotelAddress,
    hotelPhone,
    setHotelPhone,
    hotelEmail,
    setHotelEmail,
    hotelGst,
    setHotelGst,
    logoBase64,
    setLogoBase64,
    dragActive,
    regUsername,
    setRegUsername,
    regPassword,
    setRegPassword,
    regConfirmPassword,
    setRegConfirmPassword,
    roomTier,
    setRoomTier,
    isSubmittingOnboard,
    planDetails,
    totalAmount,
    handleDrag,
    handleDrop,
    handleFileChange,
    handleOnboardSubmit,
  } = useFrontWebsitePrototype();
  return (
    <>
{/* Step Content: 1. BRANDING & CONTACT */}
{currentStep === 'branding' && (
              <div className="p-5 space-y-3.5">
                <div className="rounded-xl bg-[#241911] border border-[color:var(--ds-accent-2,#C9A65B)]/30 px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <span className="text-[color:var(--ds-accent-light,#E5C687)] font-mono font-bold">
                    {selectedPlan === 'Trial' ? '✓ 7-Day Free Trial (₹0 — No Credit Card Required)' : `Selected Plan: ${planDetails.name}`}
                  </span>
                  <span className="text-[11px] text-[#C7B9A5]">Quick 2-Minute Setup</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-mono uppercase text-luxury-gold-300 block font-bold">Your Full Name *</label>
                    <input 
                      type="text" 
                      required
                      placeholder="e.g. Rajesh Sharma"
                      value={ownerFullName}
                      onChange={(e) => setOwnerFullName(e.target.value)}
                      className="w-full text-sm bg-black/40 border border-[#8C7355]/30 rounded-xl px-3.5 py-2.5 text-white placeholder-luxury-brown-300/40 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-mono uppercase text-luxury-gold-300 block font-bold">Hotel / Property Name *</label>
                    <input 
                      type="text" 
                      required
                      placeholder="e.g. Sea Shell Palace"
                      value={hotelName}
                      onChange={(e) => setHotelName(e.target.value)}
                      className="w-full text-sm bg-black/40 border border-[#8C7355]/30 rounded-xl px-3.5 py-2.5 text-white placeholder-luxury-brown-300/40 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-mono uppercase text-luxury-gold-300 block font-bold">Email Address *</label>
                    <input 
                      type="email" 
                      required
                      placeholder="e.g. owner@seashellhotel.com"
                      value={hotelEmail}
                      onChange={(e) => setHotelEmail(e.target.value)}
                      className="w-full text-sm bg-black/40 border border-[#8C7355]/30 rounded-xl px-3.5 py-2.5 text-white placeholder-luxury-brown-300/40 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-mono uppercase text-luxury-gold-300 block font-bold">Mobile Number *</label>
                    <input 
                      type="tel" 
                      required
                      placeholder="e.g. +91 98765 43210"
                      value={hotelPhone}
                      onChange={(e) => setHotelPhone(e.target.value)}
                      className="w-full text-sm bg-black/40 border border-[#8C7355]/30 rounded-xl px-3.5 py-2.5 text-white placeholder-luxury-brown-300/40 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-mono uppercase text-luxury-gold-300 block font-bold">City *</label>
                    <input 
                      type="text" 
                      required
                      placeholder="e.g. Puri / Jaipur"
                      value={hotelCity}
                      onChange={(e) => setHotelCity(e.target.value)}
                      className="w-full text-sm bg-black/40 border border-[#8C7355]/30 rounded-xl px-3.5 py-2.5 text-white placeholder-luxury-brown-300/40 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-mono uppercase text-luxury-gold-300 block font-bold">Country *</label>
                    <input 
                      type="text" 
                      required
                      placeholder="India"
                      value={hotelCountry}
                      onChange={(e) => setHotelCountry(e.target.value)}
                      className="w-full text-sm bg-black/40 border border-[#8C7355]/30 rounded-xl px-3.5 py-2.5 text-white placeholder-luxury-brown-300/40 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-mono uppercase text-luxury-gold-300 block font-bold">GSTIN (Optional)</label>
                    <input 
                      type="text" 
                      placeholder="Optional GSTIN"
                      value={hotelGst}
                      onChange={(e) => setHotelGst(e.target.value)}
                      className="w-full text-sm bg-black/40 border border-[#8C7355]/30 rounded-xl px-3.5 py-2.5 text-white placeholder-luxury-brown-300/40 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono uppercase text-luxury-gold-300 block font-bold">Property Street Address (Optional)</label>
                  <input 
                    type="text"
                    placeholder="e.g. Marine Drive Road, Near Golden Beach"
                    value={hotelAddress}
                    onChange={(e) => setHotelAddress(e.target.value)}
                    className="w-full text-sm bg-black/40 border border-[#8C7355]/30 rounded-xl px-3.5 py-2 text-white placeholder-luxury-brown-300/40 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono uppercase text-luxury-gold-300 block font-bold">Admin Username *</label>
                  <input 
                    type="text" 
                    required
                    placeholder="e.g. seashell_admin"
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    className="w-full text-sm bg-black/40 border border-[#8C7355]/30 rounded-xl px-3.5 py-2.5 text-white placeholder-luxury-brown-300/40 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-mono uppercase text-luxury-gold-300 block font-bold">Admin Password *</label>
                    <input 
                      type="password" 
                      required
                      placeholder="••••••••"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      className="w-full text-sm bg-black/40 border border-[#8C7355]/30 rounded-xl px-3.5 py-2.5 text-white placeholder-luxury-brown-300/40 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-mono uppercase text-luxury-gold-300 block font-bold">Confirm Password *</label>
                    <input 
                      type="password" 
                      required
                      placeholder="••••••••"
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      className="w-full text-sm bg-black/40 border border-[#8C7355]/30 rounded-xl px-3.5 py-2.5 text-white placeholder-luxury-brown-300/40 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none font-mono"
                    />
                  </div>
                </div>

                {/* LOGO MOCK UPLOAD SECTION */}
                <div className="space-y-1.5">
                  <label className="text-xs font-mono uppercase text-luxury-gold-300 block font-bold">Property Brand Logo Upload</label>
                  
                  <div 
                    onDragEnter={handleDrag}
                    onDragOver={handleDrag}
                    onDragLeave={handleDrag}
                    onDrop={handleDrop}
                    className={`border-2 border-dashed rounded-xl p-4 text-center transition-all flex flex-col items-center justify-center gap-1.5 ${dragActive ? 'border-luxury-gold-500 bg-luxury-gold-500/10' : 'border-[#8C7355]/30 bg-black/20 hover:border-luxury-gold-500/30'}`}
                  >
                    <input 
                      type="file" 
                      id="logo-upload-input"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    
                    {logoBase64 ? (
                      <div className="flex items-center gap-4">
                        <img 
                          src={logoBase64} 
                          alt="Uploaded Brand Logo" 
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 rounded-lg object-cover border border-luxury-gold-500/30 shadow-md"
                        />
                        <div className="text-left">
                          <span className="text-xs text-emerald-400 font-mono font-bold flex items-center gap-1">
                            <CheckCircle className="w-3.5 h-3.5" /> Logo Cached Successfully!
                          </span>
                          <button 
                            type="button" 
                            onClick={() => setLogoBase64('')}
                            className="text-[10px] text-rose-400 underline hover:text-rose-300 mt-1 block"
                          >
                            Remove Logo Image
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label htmlFor="logo-upload-input" className="cursor-pointer space-y-1 block">
                        <Upload className="w-5 h-5 text-luxury-gold-400 mx-auto" />
                        <p className="text-xs text-luxury-beige-100 font-bold">Drag and drop or Click to upload logo image</p>
                        <p className="text-[10px] text-luxury-brown-300 font-mono">Supports PNG, JPG (Reads to local base64 preview)</p>
                      </label>
                    )}
                  </div>
                </div>

                {/* Footer buttons */}
                <div className="pt-3 border-t border-luxury-gold-500/10 flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => setShowWizard(false)}
                    className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-luxury-brown-200 hover:text-white text-xs font-mono font-bold border border-white/10 transition-colors cursor-pointer"
                  >
                    ✕ Cancel
                  </button>
                  <button 
                    onClick={() => {
                      if (!ownerFullName.trim() || !hotelName.trim() || !hotelEmail.trim() || !hotelPhone.trim() || !hotelCity.trim()) {
                        showToast('Please fill in Your Full Name, Hotel Name, Email, Mobile Number, and City.', 'warning');
                        return;
                      }
                      if (!regUsername.trim()) {
                        showToast('Please fill in the Admin Username to proceed.', 'warning');
                        return;
                      }
                      if (!regPassword) {
                        showToast('Please fill in the Admin Password to proceed.', 'warning');
                        return;
                      }
                      if (regPassword !== regConfirmPassword) {
                        showToast('Confirm Password must match the Password.', 'error');
                        return;
                      }
                      const { hotels = [] } = getPmsData();
                      const cleanUser = regUsername.trim().toLowerCase();
                      const cleanEmail = hotelEmail.trim().toLowerCase();
                      const cleanPhone = hotelPhone.replace(/\D/g, '').slice(-10);

                      const usernameExists = hotels.some(
                        h => h.username && h.username.trim().toLowerCase() === cleanUser
                      );
                      if (usernameExists) {
                        showToast('Username is already taken. Please choose a unique Username.', 'error');
                        return;
                      }

                      // Prevent duplicate account creation & repeated free-trial abuse
                      const duplicateAccount = hotels.some(h => {
                        const hEmail = (h.emailAddress || '').trim().toLowerCase();
                        const hPhone = (h.phoneNumber || '').replace(/\D/g, '').slice(-10);
                        return (cleanEmail && hEmail === cleanEmail) || (cleanPhone.length === 10 && hPhone === cleanPhone);
                      });
                      if (duplicateAccount) {
                        showToast('An account or free trial with this Email or Mobile Number already exists. Please Sign In or contact support.', 'error');
                        return;
                      }
                      setCurrentStep('inventory');
                    }}
                    className="inline-flex items-center gap-2 py-2.5 px-6 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-serif font-black text-xs rounded-xl shadow-md cursor-pointer"
                  >
                    <span>Proceed to Inventory</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
{/* Step Content: 2. ROOM INVENTORY PLANNING */}
{currentStep === 'inventory' && (
              <div className="p-4 sm:p-6 space-y-4 sm:space-y-5">
                <div className="space-y-1">
                  <span className="text-xs uppercase font-mono text-luxury-gold-300 font-bold">Property Size Scale</span>
                  <h4 className="text-base font-serif font-medium text-white">How many rooms are in your property?</h4>
                  <p className="text-xs text-luxury-brown-200">The system auto-allocates an optimized initial room layout template matching this scale tier constraint.</p>
                </div>

                {/* Room Tiers Selection (Swipeable on Mobile) */}
                <div className="pt-1">
                  <MobileSwipeGallery
                    desktopGridClass="md:grid md:grid-cols-2 md:gap-3"
                    cardWidthClass="w-[78vw] max-w-[260px] md:w-auto md:max-w-none"
                    label="Swipe Room Tiers →"
                  >
                    <button 
                      type="button"
                      onClick={() => setRoomTier('1-10')}
                      className={`h-full p-3.5 sm:p-4 rounded-xl border text-left transition-all whitespace-normal min-w-0 overflow-hidden ${roomTier === '1-10' ? 'border-luxury-gold-500 bg-luxury-gold-500/10 font-bold text-white' : 'border-[#8C7355]/20 bg-black/30 hover:border-luxury-gold-500/20'}`}
                    >
                      <div className="flex justify-between items-center mb-1 gap-2">
                        <span className="text-sm font-serif">1 to 10 Rooms</span>
                        {roomTier === '1-10' && <Check className="w-4 h-4 text-luxury-gold-400 shrink-0" />}
                      </div>
                      <p className="text-[11px] text-luxury-brown-300 leading-relaxed whitespace-normal break-words font-normal">Boutique Guest House scale. Pre-generates 8 calibrated Standard, Deluxe and Executive Suite rooms.</p>
                    </button>

                    <button 
                      type="button"
                      onClick={() => setRoomTier('10-20')}
                      className={`h-full p-3.5 sm:p-4 rounded-xl border text-left transition-all whitespace-normal min-w-0 overflow-hidden ${roomTier === '10-20' ? 'border-luxury-gold-500 bg-luxury-gold-500/10 font-bold text-white' : 'border-[#8C7355]/20 bg-black/30 hover:border-luxury-gold-500/20'}`}
                    >
                      <div className="flex justify-between items-center mb-1 gap-2">
                        <span className="text-sm font-serif">10 to 20 Rooms</span>
                        {roomTier === '10-20' && <Check className="w-4 h-4 text-luxury-gold-400 shrink-0" />}
                      </div>
                      <p className="text-[11px] text-luxury-brown-300 leading-relaxed whitespace-normal break-words font-normal">Medium Boutique Hotel scale. Pre-generates 15 rooms split elegantly across high-occupancy classes.</p>
                    </button>

                    <button 
                      type="button"
                      onClick={() => setRoomTier('20-30')}
                      className={`h-full p-3.5 sm:p-4 rounded-xl border text-left transition-all whitespace-normal min-w-0 overflow-hidden ${roomTier === '20-30' ? 'border-luxury-gold-500 bg-luxury-gold-500/10 font-bold text-white' : 'border-[#8C7355]/20 bg-black/30 hover:border-luxury-gold-500/20'}`}
                    >
                      <div className="flex justify-between items-center mb-1 gap-2">
                        <span className="text-sm font-serif">20 to 30 Rooms</span>
                        {roomTier === '20-30' && <Check className="w-4 h-4 text-luxury-gold-400 shrink-0" />}
                      </div>
                      <p className="text-[11px] text-luxury-brown-300 leading-relaxed whitespace-normal break-words font-normal">Large Retreat &amp; Lodge scale. Pre-generates 25 fully dynamic inventory items.</p>
                    </button>

                    <button 
                      type="button"
                      onClick={() => setRoomTier('30-50')}
                      className={`h-full p-3.5 sm:p-4 rounded-xl border text-left transition-all whitespace-normal min-w-0 overflow-hidden ${roomTier === '30-50' ? 'border-luxury-gold-500 bg-luxury-gold-500/10 font-bold text-white' : 'border-[#8C7355]/20 bg-black/30 hover:border-luxury-gold-500/20'}`}
                    >
                      <div className="flex justify-between items-center mb-1 gap-2">
                        <span className="text-sm font-serif">30 to 50 Rooms</span>
                        {roomTier === '30-50' && <Check className="w-4 h-4 text-luxury-gold-400 shrink-0" />}
                      </div>
                      <p className="text-[11px] text-luxury-brown-300 leading-relaxed whitespace-normal break-words font-normal">Enterprise Resort scale. Pre-generates 40 rooms across standard and luxury suites.</p>
                    </button>
                  </MobileSwipeGallery>
                </div>

                {/* Plan Override option */}
                <div className="bg-black/40 border border-luxury-gold-500/10 p-4 rounded-xl space-y-2 mt-2">
                  <span className="text-[10px] font-mono uppercase text-luxury-gold-400 font-bold">Plan Pricing &amp; Period Choice</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {/* Same plans as the pricing cards (SuperAdmin Website CMS) */}
                    {pricingCards.map((card) => {
                      const isOn =
                        card.planKey === 'Trial'
                          ? selectedPlan === 'Trial'
                          : selectedPlan === card.planKey && selectedPlanCardId === card.id;
                      const priceLabel = card.planKey === 'Trial' ? '₹0' : `${card.priceText} ${card.periodText || ''}`.trim();
                      return (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => {
                            setSelectedPlan(card.planKey);
                            setSelectedPlanCardId(card.planKey === 'Trial' ? null : card.id);
                          }}
                          className={`py-2 px-3 rounded-lg border text-left transition-all flex items-center justify-between gap-2 whitespace-normal ${isOn ? 'border-luxury-gold-500 bg-luxury-gold-500/20 font-bold text-white' : 'border-[#8C7355]/10 bg-black/20 text-luxury-brown-200'}`}
                        >
                          <span className="whitespace-normal">
                            {card.title} ({priceLabel})
                          </span>
                          {isOn && <span className="w-1.5 h-1.5 rounded-full bg-luxury-gold-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Trial Conditions Notice */}
                <div className="rounded-xl bg-[#160F0A] border border-luxury-gold-500/20 p-3.5 text-[11px] text-[#D8CBB8] space-y-1">
                  <p className="font-bold text-[color:var(--ds-accent-light,#E5C687)]">
                    {selectedPlan === 'Trial'
                      ? '7-Day Free Trial Conditions (No Credit Card Required):'
                      : `${planDetails.name} Subscription Terms:`}
                  </p>
                  <p>
                    {selectedPlan === 'Trial'
                      ? 'Your 7-day trial activates upon registration with ₹0 upfront payment. At trial expiry, your hotel data, rooms, and guest records are NEVER deleted — you can upgrade seamlessly to a Monthly Pack (₹1,899), Annual Special Offer (₹5,999), or Premium Property Pack (₹17,000).'
                      : `Billed at ₹${planDetails.price.toLocaleString()} + 18% GST (9% CGST + 9% SGST = ₹${totalAmount.toLocaleString()} total) for ${planDetails.period}.`}
                  </p>
                </div>

                {/* Stepper buttons: Do NOT collect payment details when Trial is selected */}
                <div className="pt-4 border-t border-luxury-gold-500/10 flex flex-wrap justify-between items-center gap-3">
                  <button 
                    onClick={() => setCurrentStep('branding')}
                    className="text-xs text-luxury-brown-300 hover:text-white cursor-pointer"
                  >
                    ← Back to Hotel Details
                  </button>
                  {selectedPlan === 'Trial' ? (
                    <button 
                      type="button"
                      onClick={handleOnboardSubmit}
                      disabled={isSubmittingOnboard}
                      className="inline-flex items-center gap-2 py-3 px-4 sm:px-6 bg-gradient-to-r from-[color:var(--ds-accent-light,#E5C687)] via-[#D4AF6A] to-[#B88E42] text-[color:var(--ds-primary-2,#120C08)] font-serif font-black text-xs rounded-xl shadow-lg cursor-pointer disabled:opacity-50 whitespace-normal text-center"
                    >
                      <span>Start 7-Day Free Trial</span>
                      <Sparkles className="w-4 h-4 shrink-0" />
                    </button>
                  ) : (
                    <button 
                      onClick={() => {
                        trackSeoConversionEvent('checkout_start', {
                          plan: selectedPlan,
                          roomTier,
                          value: totalAmount
                        });
                        setCurrentStep('payment');
                      }}
                      className="inline-flex items-center gap-2 py-3 px-5 sm:px-6 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-serif font-black text-xs rounded-xl shadow-md cursor-pointer"
                    >
                      <span>Proceed to Billing Checkout</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            )}
{/* Step Content: 3. BILLING & INVOICE CHECKOUT */}
    </>
  );
};
