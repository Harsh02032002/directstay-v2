import React, { useState } from 'react';
import { CustomPage } from '@directstay/shared/types/pms';
import { INITIAL_SYSTEM_WEBSITE, INITIAL_CUSTOM_PAGES } from '../../../../data/dummyData';
import { showToast } from '@directstay/shared/lib/toast';
import { PublicSeoPageKey, PUBLIC_SEO_PAGES, HotelierGuideArticle, applySeoHeadTags, trackSeoConversionEvent, isCmsItemPublished, isDirectFreeRegistrationPath } from '../../seoManager';
import { DEFAULT_WHATSAPP_NUMBER } from '../../../../shared/ui/WhatsAppSupportWidget';
import type { FrontWebsiteProps, Step } from '../shared';
import { readFileAsCompressedDataUrl } from '../../../../shared/lib/imageCompression';

export function useFrontWebsiteState({
  onOnboardComplete,
  onNavigateToLogin,
  systemWebsite = INITIAL_SYSTEM_WEBSITE,
  heroImageReady = true,
  customPages = [],
  packages = [],
  activeSeoPage = 'home',
  onNavigateSeoPage
}: FrontWebsiteProps): any {
  const [showWizard, setShowWizard] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return (
        params.has('onboard') ||
        params.has('step') ||
        params.has('setup') ||
        isDirectFreeRegistrationPath(window.location.pathname)
      );
    }
    return false;
  });
  const [currentStep, setCurrentStep] = useState<Step>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const st = params.get('step');
      if (st === 'inventory' || st === '2') return 'inventory';
      if (st === 'payment' || st === '3') return 'payment';
    }
    return 'branding';
  });
  const [selectedPlan, setSelectedPlan] = useState<'Trial' | 'Monthly' | 'HalfYearly' | 'Yearly'>('Trial');
  const [activeCustomPage, setActiveCustomPage] = useState<CustomPage | null>(null);
  const [activeGuideArticle, setActiveGuideArticle] = useState<HotelierGuideArticle | null>(null);
  const [activeGuideIndex, setActiveGuideIndex] = useState<number | null>(null);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Book a Free Demo (Calendly 15-Minute Demo) Modal State
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [demoHotelName, setDemoHotelName] = useState('');
  const [demoContactName, setDemoContactName] = useState('');
  const [demoEmail, setDemoEmail] = useState('');
  const [demoPhone, setDemoPhone] = useState('');
  const [demoCity, setDemoCity] = useState('');
  const [demoRoomsCount, setDemoRoomsCount] = useState('10-20');
  const [demoDate, setDemoDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().substring(0, 10);
  });
  const [demoPreferredTime, setDemoPreferredTime] = useState('11:00 AM - 11:15 AM IST');
  const [confirmedDemoBooking, setConfirmedDemoBooking] = useState<{
    id: string;
    name: string;
    hotelName: string;
    email: string;
    phone: string;
    city: string;
    rooms: string;
    date: string;
    slot: string;
  } | null>(null);
  const [activeWalkthroughTab, setActiveWalkthroughTab] = useState<'frontdesk' | 'checkin' | 'billing' | 'reports'>('frontdesk');
  const demoName = demoContactName;
  const setDemoName = setDemoContactName;
  const demoRooms = demoRoomsCount;
  const setDemoRooms = setDemoRoomsCount;

  // Contact Form State
  const [contactName, setContactName] = useState('');
  const [contactHotel, setContactHotel] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactFormTopic, setContactFormTopic] = useState('Product Demo');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const contactFormName = contactName;
  const setContactFormName = setContactName;
  const contactFormHotel = contactHotel;
  const setContactFormHotel = setContactHotel;
  const contactFormPhone = contactPhone;
  const setContactFormPhone = setContactPhone;
  const contactFormMessage = contactMessage;
  const setContactFormMessage = setContactMessage;
  const contactFormSubmitted = contactSubmitted;

  const effectiveCustomPages = customPages && customPages.length > 0 ? customPages : INITIAL_CUSTOM_PAGES;
  const publishedCustomPages = effectiveCustomPages.filter((p) => isCmsItemPublished(p));

  const navigateSeo = (pageKey: PublicSeoPageKey, sectionId?: string) => {
    setMobileMenuOpen(false);
    if (onNavigateSeoPage) {
      onNavigateSeoPage(pageKey);
    } else if (typeof window !== 'undefined') {
      const targetPath = PUBLIC_SEO_PAGES[pageKey]?.path || '/';
      window.history.pushState({}, '', targetPath);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (sectionId && typeof window !== 'undefined') {
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) {
          const navHeight = 68;
          const elementTop = el.getBoundingClientRect().top + window.scrollY - navHeight;
          window.scrollTo({ top: Math.max(0, elementTop), behavior: 'smooth' });
        }
      }, 60);
    }
  };
  const navigateToSeoRoute = navigateSeo;

  const openNamedCustomPage = (keyword: string, fallbackPage: CustomPage) => {
    const match =
      publishedCustomPages.find(
        (p) =>
          p.title.toLowerCase().includes(keyword.toLowerCase()) ||
          p.slug.toLowerCase().includes(keyword.toLowerCase())
      ) || fallbackPage;
    setActiveCustomPage(match);
    setMobileMenuOpen(false);
  };

  const scrollToSection = (sectionId?: string) => {
    setMobileMenuOpen(false);
    if (typeof window !== 'undefined') {
      if (window.location.hash) {
        window.history.replaceState({}, '', window.location.pathname + window.location.search);
      }
      if (!sectionId) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const el = document.getElementById(sectionId);
      if (el) {
        const navHeight = 64;
        const elementTop = el.getBoundingClientRect().top + window.scrollY - navHeight;
        window.scrollTo({ top: Math.max(0, elementTop), behavior: 'smooth' });
      }
    }
  };

  // Dynamic SEO Title, Meta Description, Canonical URL, OpenGraph & JSON-LD Structured Data
  React.useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      window.history.replaceState({}, '', window.location.pathname + window.location.search);
    }
    applySeoHeadTags(activeSeoPage, {
      businessName: systemWebsite?.businessName || 'DirectStay',
      supportPhone: systemWebsite?.supportPhone || DEFAULT_WHATSAPP_NUMBER,
      supportEmail: systemWebsite?.supportEmail || 'contact@directstay.online',
      contactAddress: systemWebsite?.contactAddress || 'Puri & Bhubaneswar, Odisha, India',
      logoUrl: systemWebsite?.logoUrl || '',
      seoSettings: systemWebsite?.seoSettings,
      systemWebsite,
      customPage: activeCustomPage || undefined,
    });
    if (activeSeoPage === 'home') {
      trackSeoConversionEvent('landing_page_view', {
        pagePath: '/',
        dedupeKey: 'home_visit'
      });
    } else if (activeSeoPage === 'pricing') {
      trackSeoConversionEvent('pricing_page_view', {
        pagePath: '/pricing/',
        dedupeKey: 'pricing_visit'
      });
    }
  }, [activeSeoPage, systemWebsite, activeCustomPage]);

  // Auto-open custom CMS page if user navigates directly to /page/<slug>
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const p = window.location.pathname || '';
    if (p.startsWith('/page/')) {
      const slug = p.replace(/^\/page\//, '').replace(/\/+$/, '').toLowerCase();
      if (slug) {
        const matched = publishedCustomPages.find((cp) => (cp.slug || '').toLowerCase() === slug);
        if (matched && activeCustomPage?.id !== matched.id) {
          setActiveCustomPage(matched);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publishedCustomPages.length]);

  // Onboarding states
  const [ownerFullName, setOwnerFullName] = useState('');
  const [hotelName, setHotelName] = useState('');
  const [hotelCity, setHotelCity] = useState('');
  const [hotelCountry, setHotelCountry] = useState('India');
  const [hotelAddress, setHotelAddress] = useState('');
  const [hotelPhone, setHotelPhone] = useState('');
  const [hotelEmail, setHotelEmail] = useState('');
  const [hotelGst, setHotelGst] = useState('');
  const [hotelWebsite, setHotelWebsite] = useState('');
  const [logoBase64, setLogoBase64] = useState<string>('');
  const [dragActive, setDragActive] = useState(false);
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  // Room Inventory Tier Choice
  const [roomTier, setRoomTier] = useState<'1-10' | '10-20' | '20-30' | '30-50'>('1-10');

  // Onboarding UPI Checkout states
  const [onboardUtrRef, setOnboardUtrRef] = useState('');
  const [onboardPayerUpi, setOnboardPayerUpi] = useState('');
  const [onboardUpiError, setOnboardUpiError] = useState('');
  const [onboardQrIdx, setOnboardQrIdx] = useState(0);
  const [onboardCopiedKey, setOnboardCopiedKey] = useState<string | null>(null);

  const onboardUpiId = systemWebsite?.paymentSettings?.upiId?.trim() || '7684023584-4@ybl';
  const onboardUpiPayee =
    systemWebsite?.paymentSettings?.upiPayeeName?.trim() ||
    systemWebsite?.businessName ||
    'DirectStay Hospitality SaaS';

  // Processing animations steps
  const [onboardStatusIndex, setOnboardStatusIndex] = useState(0);
  const [isSubmittingOnboard, setIsSubmittingOnboard] = useState(false);
  const onboardStatuses = [
    'Provisioning isolated cloud tenant workspace...',
    'Generating room registry and pricing templates...',
    'Registering Admin privileges and staff profiles...',
    'Applying subscription pack and GST ledger settings...',
    'Initialization complete! Redirecting to PMS desk...'
  ];

  // Price calculation
  const getPlanDetails = (plan: typeof selectedPlan) => {
    switch (plan) {
      case 'Trial':
        return { name: '7-Day Free Trial', price: 0, period: '7 Days', description: 'Duration: 7 Days • Experience core PMS features with no obligations.' };
      case 'Monthly':
        return { name: 'Monthly Pack', price: 1899, period: 'Month', description: 'Up to 50 Rooms • Front Desk & GST Invoice System.' };
      case 'HalfYearly':
        return { name: 'Annual Pack – Special Offer', price: 5999, period: 'Year', description: 'Regular Price: ₹11,999 (50% OFF) • Full PMS Suite.' };
      case 'Yearly':
        return { name: 'Premium Property Pack', price: 17000, period: 'Year', description: 'Complete Hotel Management + OTA Connectivity.' };
    }
  };

  const planDetails = getPlanDetails(selectedPlan);
  const gstAmount = Math.round(planDetails.price * 0.18);
  const cgstAmount = Number((planDetails.price * 0.09).toFixed(2));
  const sgstAmount = Number((planDetails.price * 0.09).toFixed(2));
  const totalAmount = planDetails.price + gstAmount;

  const onboardTxNote = `DirectStay ${planDetails.name} - ${hotelName.trim() || 'New Hotel'}`;
  const onboardUpiLink = `upi://pay?pa=${encodeURIComponent(onboardUpiId)}&pn=${encodeURIComponent(
    onboardUpiPayee
  )}&am=${totalAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(onboardTxNote.slice(0, 60))}`;
  const onboardQrUrls = [
    `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=10&format=png&data=${encodeURIComponent(onboardUpiLink)}`,
    `https://quickchart.io/qr?size=220&margin=2&text=${encodeURIComponent(onboardUpiLink)}`,
  ];
  const onboardQrUrl = onboardQrUrls[Math.min(onboardQrIdx, onboardQrUrls.length - 1)];

  const handleCopyOnboardValue = (val: string, key: string, label: string) => {
    try {
      navigator.clipboard.writeText(val);
      setOnboardCopiedKey(key);
      showToast(`${label} copied`, 'success');
      setTimeout(() => setOnboardCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      showToast(`${label}: ${val}`, 'info');
    }
  };

  // Normalized phone & WhatsApp helpers
  const rawSupportDigits = String(systemWebsite.supportPhone || '7978563771').replace(/\D/g, '');
  const formattedSupportPhone = rawSupportDigits.startsWith('91') && rawSupportDigits.length === 12
    ? `+91 ${rawSupportDigits.slice(2, 7)} ${rawSupportDigits.slice(7)}`
    : rawSupportDigits.length === 10
    ? `+91 ${rawSupportDigits.slice(0, 5)} ${rawSupportDigits.slice(5)}`
    : systemWebsite.supportPhone
    ? `+${rawSupportDigits || systemWebsite.supportPhone}`
    : '+91 79785 63771';
  const supportDialDigits = rawSupportDigits.length === 10 ? `91${rawSupportDigits}` : (rawSupportDigits || '917978563771');
  const rawWhatsappInput = String(systemWebsite.whatsappNumber || systemWebsite.supportPhone || '7978563771').replace(/\D/g, '');
  const whatsappNumberDigits = rawWhatsappInput.length === 10 ? `91${rawWhatsappInput}` : (rawWhatsappInput || supportDialDigits);
  const telHref = `tel:+${supportDialDigits}`;
  const defaultWhatsappSalesMsg =
    'Hi, I am interested in trying DirectStay PMS for my hotel. Please share more details about the free trial and product demonstration.';
  const whatsappHref = `https://wa.me/${whatsappNumberDigits}?text=${encodeURIComponent(
    defaultWhatsappSalesMsg
  )}`;

  // Default hero trust indicators per Sales Conversion Requirements
  const heroTrustBadges =
    Array.isArray(systemWebsite.heroTrustBadges) && systemWebsite.heroTrustBadges.length > 0
      ? systemWebsite.heroTrustBadges
      : ['7-Day Free Trial', 'No Credit Card Required', 'Quick Hotel Setup'];
  const heroBottomPillars =
    Array.isArray(systemWebsite.heroBottomPillars) && systemWebsite.heroBottomPillars.length > 0
      ? systemWebsite.heroBottomPillars
      : INITIAL_SYSTEM_WEBSITE.heroBottomPillars || [];
  const featureCards =
    Array.isArray(systemWebsite.featureCards) && systemWebsite.featureCards.length > 0
      ? systemWebsite.featureCards
      : INITIAL_SYSTEM_WEBSITE.featureCards || [];
  const activeDynamicPackages = Array.isArray(packages)
    ? [...packages]
        .filter((p) => p && p.isActive !== false)
        .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99))
    : [];

  const dynamicPackagePricingCards = activeDynamicPackages.map((pkg, i) => {
    const base = Number(pkg.priceYearly || pkg.priceMonthly || 0);
    const gst = Number(pkg.gstRate ?? 18);
    const total = base + Math.round(base * (gst / 100));
    return {
      id: pkg.id || `dyn-pkg-${i}`,
      planKey: (pkg.billingCycle === 'Monthly' ? 'Monthly' : 'Yearly') as 'Trial' | 'Monthly' | 'HalfYearly' | 'Yearly',
      title: pkg.name,
      description: pkg.tagline || pkg.description || pkg.roomTierLabel || 'DirectStay Hospitality Plan',
      priceText: `₹${base.toLocaleString('en-IN')}`,
      periodText: pkg.billingCycle === 'Monthly' ? '/ Month' : '/ Year',
      gstText: `+ ${gst}% GST (Total ₹${total.toLocaleString('en-IN')})`,
      features:
        Array.isArray(pkg.features) && pkg.features.length > 0
          ? pkg.features
          : [
              pkg.roomTierLabel || (pkg.maxRooms >= 999 ? 'Unlimited Rooms' : `Up to ${pkg.maxRooms} Rooms`),
              pkg.otaLimitLabel || (pkg.modules?.ota ? 'OTA Channel Manager Sync' : 'Full PMS Operations'),
              'GST Billing, POS & Daily Collection Reports',
            ],
      buttonText: pkg.buttonText || `Choose ${pkg.name}`,
      badgeText: pkg.badge || pkg.discountLabel,
      isHighlighted: Boolean(pkg.isPopular),
      isPopular: Boolean(pkg.isPopular),
    };
  });

  const pricingCards =
    systemWebsite.useDynamicPackagesOnPricing && dynamicPackagePricingCards.length > 0
      ? dynamicPackagePricingCards
      : Array.isArray(systemWebsite.pricingCards) && systemWebsite.pricingCards.length > 0
      ? systemWebsite.pricingCards
      : dynamicPackagePricingCards.length > 0
      ? dynamicPackagePricingCards
      : INITIAL_SYSTEM_WEBSITE.pricingCards || [];
  const visionPillars =
    Array.isArray(systemWebsite.visionPillars) && systemWebsite.visionPillars.length > 0
      ? systemWebsite.visionPillars
      : INITIAL_SYSTEM_WEBSITE.visionPillars || [];
  const customSections = Array.isArray(systemWebsite.customSections)
    ? systemWebsite.customSections
    : [];

  // Handle Logo mock upload
  const handleLogoFile = (file: File) => {
    if (!file) return;
    void readFileAsCompressedDataUrl(file)
      .then((dataUrl) => setLogoBase64(dataUrl))
      .catch(() => {});
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleLogoFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleLogoFile(e.target.files[0]);
    }
  };

  return {
    onOnboardComplete,
    onNavigateToLogin,
    systemWebsite,
    heroImageReady,
    customPages,
    packages,
    activeSeoPage,
    onNavigateSeoPage,
    showWizard,
    setShowWizard,
    currentStep,
    setCurrentStep,
    selectedPlan,
    setSelectedPlan,
    activeCustomPage,
    setActiveCustomPage,
    activeGuideArticle,
    setActiveGuideArticle,
    activeGuideIndex,
    setActiveGuideIndex,
    openFaqIndex,
    setOpenFaqIndex,
    mobileMenuOpen,
    setMobileMenuOpen,
    showDemoModal,
    setShowDemoModal,
    demoHotelName,
    setDemoHotelName,
    demoContactName,
    setDemoContactName,
    demoEmail,
    setDemoEmail,
    demoPhone,
    setDemoPhone,
    demoCity,
    setDemoCity,
    demoRoomsCount,
    setDemoRoomsCount,
    demoDate,
    setDemoDate,
    demoPreferredTime,
    setDemoPreferredTime,
    confirmedDemoBooking,
    setConfirmedDemoBooking,
    activeWalkthroughTab,
    setActiveWalkthroughTab,
    demoName,
    setDemoName,
    demoRooms,
    setDemoRooms,
    contactName,
    setContactName,
    contactHotel,
    setContactHotel,
    contactPhone,
    setContactPhone,
    contactFormTopic,
    setContactFormTopic,
    contactMessage,
    setContactMessage,
    contactSubmitted,
    setContactSubmitted,
    contactFormName,
    setContactFormName,
    contactFormHotel,
    setContactFormHotel,
    contactFormPhone,
    setContactFormPhone,
    contactFormMessage,
    setContactFormMessage,
    contactFormSubmitted,
    effectiveCustomPages,
    publishedCustomPages,
    navigateSeo,
    navigateToSeoRoute,
    openNamedCustomPage,
    scrollToSection,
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
    hotelWebsite,
    setHotelWebsite,
    logoBase64,
    setLogoBase64,
    dragActive,
    setDragActive,
    regUsername,
    setRegUsername,
    regPassword,
    setRegPassword,
    regConfirmPassword,
    setRegConfirmPassword,
    roomTier,
    setRoomTier,
    onboardUtrRef,
    setOnboardUtrRef,
    onboardPayerUpi,
    setOnboardPayerUpi,
    onboardUpiError,
    setOnboardUpiError,
    onboardQrIdx,
    setOnboardQrIdx,
    onboardCopiedKey,
    setOnboardCopiedKey,
    onboardUpiId,
    onboardUpiPayee,
    onboardStatusIndex,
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
    onboardTxNote,
    onboardUpiLink,
    onboardQrUrls,
    onboardQrUrl,
    handleCopyOnboardValue,
    rawSupportDigits,
    formattedSupportPhone,
    supportDialDigits,
    rawWhatsappInput,
    whatsappNumberDigits,
    telHref,
    defaultWhatsappSalesMsg,
    whatsappHref,
    heroTrustBadges,
    heroBottomPillars,
    featureCards,
    activeDynamicPackages,
    dynamicPackagePricingCards,
    pricingCards,
    visionPillars,
    customSections,
    handleLogoFile,
    handleDrag,
    handleDrop,
    handleFileChange,
  };
}
