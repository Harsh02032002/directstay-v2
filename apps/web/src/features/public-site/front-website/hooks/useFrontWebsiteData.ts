import React from 'react';
import { Hotel as HotelType, Room } from '@directstay/shared/types/pms';
import { sha256 } from '@directstay/shared/lib/crypto';
import { showToast } from '@directstay/shared/lib/toast';
import { PUBLIC_SEO_PAGES, trackSeoConversionEvent, detectLeadSource } from '../../seoManager';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useFrontWebsiteData(ctx: any): any {
  const {
    onOnboardComplete,
    activeSeoPage,
    setShowWizard,
    currentStep,
    setCurrentStep,
    selectedPlan,
    setSelectedPlan,
    demoHotelName,
    demoEmail,
    demoPhone,
    demoCity,
    demoRoomsCount,
    demoDate,
    demoPreferredTime,
    setConfirmedDemoBooking,
    demoName,
    contactName,
    setContactName,
    setContactHotel,
    contactPhone,
    setContactPhone,
    setContactMessage,
    setContactSubmitted,
    ownerFullName,
    hotelName,
    hotelCity,
    hotelCountry,
    hotelAddress,
    hotelPhone,
    hotelEmail,
    hotelGst,
    hotelWebsite,
    logoBase64,
    regUsername,
    regPassword,
    roomTier,
    onboardUtrRef,
    onboardPayerUpi,
    setOnboardUpiError,
    onboardUpiId,
    setOnboardStatusIndex,
    isSubmittingOnboard,
    setIsSubmittingOnboard,
    onboardStatuses,
    getPlanDetails,
    planDetails,
    gstAmount,
    cgstAmount,
    sgstAmount,
    totalAmount,
  } = ctx;
  // Generate rooms matching chosen tier
  const generateTierRooms = (hotelId: string, tier: typeof roomTier): Room[] => {
    let count = 8;
    if (tier === '10-20') count = 15;
    if (tier === '20-30') count = 25;
    if (tier === '30-50') count = 40;

    const rooms: Room[] = [];
    
    for (let i = 1; i <= count; i++) {
      // Calculate floor numbers
      const floor = Math.floor((i - 1) / 10) + 1;
      const roomNumInFloor = ((i - 1) % 10) + 1;
      const rNum = `${floor}0${roomNumInFloor}`;
      
      // Distribute categories
      let cat = 'Standard';
      let rate = 1800;
      let extra = 400;
      let baseOcc = 2;
      let maxOcc = 3;

      if (i > count * 0.8) {
        cat = 'Presidential Suite';
        rate = 12000;
        extra = 1500;
        baseOcc = 2;
        maxOcc = 6;
      } else if (i > count * 0.5) {
        cat = 'Executive Suite';
        rate = 6500;
        extra = 1000;
        baseOcc = 2;
        maxOcc = 4;
      } else if (i > count * 0.25) {
        cat = 'Deluxe';
        rate = 3500;
        extra = 600;
        baseOcc = 2;
        maxOcc = 4;
      }

      rooms.push({
        id: `${hotelId}-${rNum}`,
        hotelId,
        number: rNum,
        category: cat,
        rate,
        status: 'Available',
        cleaningStatus: 'Clean',
        baseOccupancy: baseOcc,
        maxOccupancy: maxOcc,
        extraPersonCharge: extra
      });
    }
    return rooms;
  };

  const handleStartOnboard = (plan: typeof selectedPlan) => {
    setSelectedPlan(plan);
    setIsSubmittingOnboard(false);
    setShowWizard(true);
    setCurrentStep('branding');
    if (plan === 'Trial') {
      trackSeoConversionEvent('trial_cta_click', {
        plan: 'Trial',
        pagePath: typeof window !== 'undefined' ? window.location.pathname : '/'
      });
    } else {
      trackSeoConversionEvent('checkout_start', {
        plan,
        value: getPlanDetails(plan).price,
        pagePath: typeof window !== 'undefined' ? window.location.pathname : '/'
      });
    }
  };

  const handleOnboardSubmit = () => {
    if (!hotelName.trim() || isSubmittingOnboard || currentStep === 'processing') return;

    if (selectedPlan !== 'Trial') {
      const cleanUtr = onboardUtrRef.trim();
      if (!cleanUtr || cleanUtr.length < 6) {
        setOnboardUpiError('Please pay via UPI and enter your valid 12-digit UTR / Transaction Reference Number (minimum 6 characters).');
        showToast('Enter UPI UTR / Transaction Reference Number to proceed', 'warning');
        return;
      }
      setOnboardUpiError('');
    }
    
    setIsSubmittingOnboard(true);
    setCurrentStep('processing');
    setOnboardStatusIndex(0);

    // Steps sequence effect
    const interval = setInterval(() => {
      setOnboardStatusIndex(prev => {
        if (prev >= onboardStatuses.length - 1) {
          clearInterval(interval);
          completeCreation();
          return prev;
        }
        return prev + 1;
      });
    }, 1000);
  };

  const completeCreation = async () => {
    const hotelId = `hotel-${Date.now()}`;
    const defaultLogo = 'https://images.unsplash.com/photo-1542038784456-1ea8e935640e?w=150&auto=format&fit=crop&q=60';
    
    const trialStartStr = getTodayIst();
    const subscriptionEndStr = calculateEndDate(selectedPlan);
    const fullAddress = [hotelAddress.trim(), hotelCity.trim(), hotelCountry.trim()].filter(Boolean).join(', ') || 'India';

    // Create new hotel record
    const newHotel: HotelType = {
      id: hotelId,
      name: hotelName.trim(),
      address: fullAddress,
      phoneNumber: hotelPhone.trim() || '+91 94370 11223',
      emailAddress: hotelEmail.trim() || `contact@${hotelName.toLowerCase().replace(/\s+/g, '')}.com`,
      gstNumber: hotelGst.trim() || '',
      website: hotelWebsite.trim() || `www.${hotelName.toLowerCase().replace(/\s+/g, '')}.com`,
      logoUrl: logoBase64 || defaultLogo,
      subscriptionPlan: selectedPlan,
      subscriptionStatus: 'Pending',
      subscriptionPrice: planDetails.price,
      trialStartDate: trialStartStr,
      subscriptionEndDate: subscriptionEndStr,
      roomTierLimit: roomTier,
      ownerName: ownerFullName.trim() || 'Property Owner',
      panNumber: 'ABCDE1234F',
      checkInTime: '12:00',
      checkOutTime: '11:00',
      currency: 'INR',
      timeZone: 'Asia/Kolkata',
      whatsappNumber: hotelPhone.trim() || '+91 94370 11223',
      invoicePrefix: 'INV-',
      username: regUsername.trim() || 'admin',
      password: sha256(regPassword),
      ownerUsername: `${(regUsername.trim() || 'admin')}_owner`,
      ownerPassword: sha256(regPassword),
      emailSettings: { host: 'smtp.gmail.com', port: 587, user: `notifications@${hotelName.toLowerCase().replace(/\s+/g, '')}.com`, pass: 'securepass', secure: false },
      status: 'Pending',
      ...(selectedPlan !== 'Trial'
        ? {
            renewalRequest: {
              id: `ONB-PAY-${Date.now()}`,
              hotelId,
              hotelName: hotelName.trim(),
              requestedPackageId: `plan-${selectedPlan.toLowerCase()}`,
              requestedPackageName: planDetails.name,
              requestedPlan: selectedPlan,
              requestedAmount: totalAmount,
              baseAmount: planDetails.price,
              gstRate: 18,
              gstAmount,
              cgstAmount,
              sgstAmount,
              totalAmount,
              paymentMethod: 'UPI',
              upiIdUsed: onboardUpiId,
              transactionReference: onboardUtrRef.trim(),
              notes: onboardPayerUpi.trim() ? `Onboarding UPI Payment • Payer: ${onboardPayerUpi.trim()}` : 'Onboarding UPI Payment',
              status: 'Pending' as const,
              paymentVerificationStatus: 'Pending Verification' as const,
              requestedAt: new Date().toISOString(),
              requestedBy: ownerFullName.trim() || regUsername.trim() || 'Hotel Owner',
            },
          }
        : {}),
    };

    // Start new hotel with zero static rooms (admin adds rooms manually)
    const roomsList: Room[] = [];

    try {
      sessionStorage.setItem(
        'pms_pending_approval_auth',
        JSON.stringify({
          hotel: newHotel,
          username: regUsername.trim() || 'admin',
          password: regPassword,
          blockType: 'Pending',
        })
      );
    } catch {}

    // Pass to parent handler and verify backend creation
    const result = await onOnboardComplete(newHotel, roomsList);
    if (result && result.success === false) {
      try {
        sessionStorage.removeItem('pms_pending_approval_auth');
      } catch {}
      setIsSubmittingOnboard(false);
      setCurrentStep('branding');
      return;
    }

    // Record Lead in Salesperson CRM (pms_sales_leads) & fire verified conversion event
    try {
      const leadSource = detectLeadSource();
      const existingLeads = JSON.parse(localStorage.getItem('pms_sales_leads') || '[]');
      const nextFollowUp = new Date();
      nextFollowUp.setDate(nextFollowUp.getDate() + 1);
      const newLead = {
        id: `LEAD-${Date.now()}`,
        hotelId,
        name: ownerFullName.trim() || regUsername.trim(),
        hotelName: hotelName.trim(),
        email: newHotel.emailAddress,
        phone: newHotel.phoneNumber,
        city: hotelCity.trim() || 'India',
        country: hotelCountry.trim() || 'India',
        roomsCount: roomTier,
        registrationDate: trialStartStr,
        trialStartDate: trialStartStr,
        trialExpiryDate: subscriptionEndStr,
        lastActivityDate: new Date().toISOString(),
        demoBookingDateTime: '',
        subscriptionStatus: selectedPlan === 'Trial' ? 'New Trial' : 'Paid Customer',
        selectedPlan,
        leadSource,
        salespersonNotes: `Registered via self-service onboarding (${selectedPlan}). Room Tier: ${roomTier}.`,
        nextFollowUpDate: nextFollowUp.toISOString().split('T')[0],
        followUpHistory: [
          {
            date: new Date().toISOString(),
            stage: 'Immediate',
            channel: 'Email & System',
            summary: `Welcome email & login credentials (${newHotel.username}) dispatched. 7-day trial started (${trialStartStr} to ${subscriptionEndStr}).`
          }
        ]
      };
      localStorage.setItem('pms_sales_leads', JSON.stringify([newLead, ...existingLeads]));

      if (selectedPlan === 'Trial') {
        trackSeoConversionEvent('trial_registration', {
          plan: 'Trial',
          roomTier,
          value: 0,
          dedupeKey: hotelId,
          leadSource
        });
      } else {
        trackSeoConversionEvent('subscription_purchase', {
          plan: selectedPlan,
          roomTier,
          value: totalAmount,
          dedupeKey: hotelId,
          leadSource
        });
      }
    } catch {
      // non-blocking CRM sync
    }
  };

  const calculateEndDate = (plan: typeof selectedPlan) => {
    const d = new Date();
    if (plan === 'Trial') d.setDate(d.getDate() + 7);
    else if (plan === 'Monthly') d.setDate(d.getDate() + 30);
    else if (plan === 'HalfYearly') d.setDate(d.getDate() + 365);
    else if (plan === 'Yearly') d.setDate(d.getDate() + 365);
    return d.toISOString().split('T')[0];
  };

  const currentSeoMeta = PUBLIC_SEO_PAGES[activeSeoPage] || PUBLIC_SEO_PAGES.home;

  // Available 15-Minute Demo Slots (with double-booking prevention against pms_sales_leads)
  const DEMO_TIME_SLOTS = [
    '10:30 AM - 10:45 AM IST',
    '11:00 AM - 11:15 AM IST',
    '12:00 PM - 12:15 PM IST',
    '02:30 PM - 02:45 PM IST',
    '04:00 PM - 04:15 PM IST',
    '05:30 PM - 05:45 PM IST',
    '07:00 PM - 07:15 PM IST'
  ];

  const isDemoSlotBooked = (dateStr: string, slotStr: string) => {
    if (typeof window === 'undefined') return false;
    try {
      const leads = JSON.parse(localStorage.getItem('pms_sales_leads') || '[]');
      const target = `${dateStr} | ${slotStr}`;
      return Array.isArray(leads) && leads.some((l: any) => l.demoBookingDateTime === target && l.subscriptionStatus !== 'Not Interested');
    } catch {
      return false;
    }
  };

  const handleBookDemoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!demoName.trim() || !demoHotelName.trim() || !demoPhone.trim() || !demoEmail.trim() || !demoCity.trim()) {
      showToast('Please fill in Name, Hotel Name, Email, Phone Number, and City to schedule your 15-minute demo.', 'warning');
      return;
    }
    if (isDemoSlotBooked(demoDate, demoPreferredTime)) {
      showToast('This appointment slot was just reserved. Please select another available 15-minute slot.', 'error');
      return;
    }
    const bookingId = `DEMO-${Date.now()}`;
    const bookingDateTime = `${demoDate} | ${demoPreferredTime}`;
    try {
      const existingLeads = JSON.parse(localStorage.getItem('pms_sales_leads') || '[]');
      const newDemoLead = {
        id: bookingId,
        hotelId: '',
        name: demoName.trim(),
        hotelName: demoHotelName.trim(),
        email: demoEmail.trim(),
        phone: demoPhone.trim(),
        city: demoCity.trim(),
        country: 'India',
        roomsCount: demoRoomsCount,
        registrationDate: getTodayIst(),
        trialStartDate: '',
        trialExpiryDate: '',
        lastActivityDate: new Date().toISOString(),
        demoBookingDateTime: bookingDateTime,
        subscriptionStatus: 'Demo Booked',
        selectedPlan: 'Trial',
        leadSource: 'Calendly',
        salespersonNotes: `DirectStay PMS — Free 15-Minute Demo scheduled for ${bookingDateTime}. Approx rooms: ${demoRoomsCount}.`,
        nextFollowUpDate: demoDate,
        followUpHistory: [
          {
            date: new Date().toISOString(),
            stage: 'Demo Scheduled',
            channel: 'Calendly / Email',
            summary: `Booked DirectStay PMS — Free 15-Minute Demo on ${bookingDateTime}. Confirmation & calendar invite sent.`
          }
        ]
      };
      localStorage.setItem('pms_sales_leads', JSON.stringify([newDemoLead, ...existingLeads]));
    } catch {
      // ignore storage errors
    }

    trackSeoConversionEvent('demo_booking', {
      roomTier: demoRoomsCount,
      dedupeKey: bookingId,
      leadSource: 'Calendly',
      pagePath: typeof window !== 'undefined' ? window.location.pathname : '/'
    });

    setConfirmedDemoBooking({
      id: bookingId,
      name: demoName.trim(),
      hotelName: demoHotelName.trim(),
      email: demoEmail.trim(),
      phone: demoPhone.trim(),
      city: demoCity.trim(),
      rooms: demoRoomsCount,
      date: demoDate,
      slot: demoPreferredTime
    });

    showToast(
      `DirectStay PMS — Free 15-Minute Demo booked for ${demoDate} (${demoPreferredTime})!`,
      'success',
      'Demo Appointment Confirmed',
      8000
    );
  };

  const handleCancelDemoBooking = (bookingId: string) => {
    try {
      const existingLeads = JSON.parse(localStorage.getItem('pms_sales_leads') || '[]');
      const updated = existingLeads.map((l: any) =>
        l.id === bookingId
          ? { ...l, demoBookingDateTime: '', subscriptionStatus: 'Follow-Up Required', salespersonNotes: `${l.salespersonNotes} (Rescheduled/Cancelled by user)` }
          : l
      );
      localStorage.setItem('pms_sales_leads', JSON.stringify(updated));
    } catch {
      // ignore
    }
    setConfirmedDemoBooking(null);
    showToast('Your demo slot has been released. You may select a new date and time anytime.', 'info');
  };

  const handleContactFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactPhone.trim()) {
      showToast('Please enter your Name and Contact Phone.', 'warning');
      return;
    }
    trackSeoConversionEvent('contact_form_submission', {
      pagePath: typeof window !== 'undefined' ? window.location.pathname : '/contact/'
    });
    setContactSubmitted(true);
    showToast(
      `Thank you, ${contactName.trim()}! Your enquiry has been received by the DirectStay team.`,
      'success',
      'Enquiry Submitted'
    );
    setContactName('');
    setContactHotel('');
    setContactPhone('');
    setContactMessage('');
  };

  return {
    generateTierRooms,
    handleStartOnboard,
    handleOnboardSubmit,
    completeCreation,
    calculateEndDate,
    currentSeoMeta,
    DEMO_TIME_SLOTS,
    isDemoSlotBooked,
    handleBookDemoSubmit,
    handleCancelDemoBooking,
    handleContactFormSubmit,
  };
}
