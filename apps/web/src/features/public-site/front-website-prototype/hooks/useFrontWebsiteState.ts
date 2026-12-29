import React, { useState, useEffect } from 'react';
import { CustomPage } from '@directstay/shared/types/pms';
import { INITIAL_SYSTEM_WEBSITE, INITIAL_CUSTOM_PAGES } from '../../../../data/dummyData';
import { showToast } from '@directstay/shared/lib/toast';
import { PublicSeoPageKey, PUBLIC_SEO_PAGES, HotelierGuideArticle, applySeoHeadTags, trackSeoConversionEvent, isDirectFreeRegistrationPath } from '../../seoManager';
import { isPublishedCmsItem } from '@directstay/shared/seo/publicSite';
import type { FrontWebsiteProps, Step } from '../shared';
import { ADMIN_GALLERY_SLIDES_COUNT, LIFECYCLE_REPORTS_DATA } from '../shared';

export function useFrontWebsiteState({
  onOnboardComplete,
  onNavigateToLogin,
  systemWebsite = INITIAL_SYSTEM_WEBSITE,
  heroImageReady = true,
  customPages = [],
  activeSeoPage = 'home',
  activeBlogSlug,
  onNavigateSeoPage
}: FrontWebsiteProps, ctx: any = {}): any {
  // Created by a later hook: read at call time from the live context (filled at the end of each render).
  const live = ctx.__live;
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
  // Which pricing card was picked: the three yearly plans share planKey 'Yearly' and differ in price.
  const [selectedPlanCardId, setSelectedPlanCardId] = useState<string | null>(null);
  const [activeCustomPage, setActiveCustomPage] = useState<CustomPage | null>(null);
  const [activeGuideArticle, setActiveGuideArticle] = useState<HotelierGuideArticle | null>(null);
  const [activeGuideIndex, setActiveGuideIndex] = useState<number | null>(null);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const isDirectReg = isDirectFreeRegistrationPath(window.location.pathname);
      if (isDirectReg || params.has('onboard') || params.has('step') || params.has('setup')) {
        if (isDirectReg) {
          setSelectedPlan('Trial');
        }
        setShowWizard(true);
        const st = params.get('step');
        if (st === 'inventory' || st === '2') setCurrentStep('inventory');
        else if (st === 'payment' || st === '3') setCurrentStep('payment');
        else setCurrentStep('branding');
      }
    }
  }, [activeSeoPage]);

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
  const [demoSliderIndex, setDemoSliderIndex] = useState(0);
  const [isDemoSliderAutoPlay, setIsDemoSliderAutoPlay] = useState(true);
  const [galleryCategoryFilter, setGalleryCategoryFilter] = useState<'all' | 'frontdesk' | 'checkin' | 'billing' | 'finance'>('all');
  const [lightboxSlideIndex, setLightboxSlideIndex] = useState<number | null>(null);
  const [activeLifecycleReportId, setActiveLifecycleReportId] = useState<string>('advance');

  const activeLifecycleReport =
    LIFECYCLE_REPORTS_DATA.find((r) => r.id === activeLifecycleReportId) || LIFECYCLE_REPORTS_DATA[0];
  const isMainSixSectionPage = ['home', 'features', 'pricing', 'about', 'contact'].includes(activeSeoPage);

  React.useEffect(() => {
    if (!isDemoSliderAutoPlay || lightboxSlideIndex !== null) return;
    const timer = setInterval(() => {
      setDemoSliderIndex((prev) => (prev + 1) % ADMIN_GALLERY_SLIDES_COUNT);
    }, 4800);
    return () => clearInterval(timer);
  }, [isDemoSliderAutoPlay, lightboxSlideIndex]);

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
  const publishedCustomPages = effectiveCustomPages.filter((p) => isPublishedCmsItem(p));

  // A custom page has its own address: /page/<slug>. Opening that link (from SuperAdmin, the footer,
  // a menu or Google) shows the page; closing it goes back to the home address.
  const customPageSlugFromPath = () => {
    if (typeof window === 'undefined') return '';
    const m = /^\/page\/([^/?#]+)\/?$/i.exec(window.location.pathname || '');
    return m ? decodeURIComponent(m[1]).toLowerCase() : '';
  };
  React.useEffect(() => {
    const syncFromPath = () => {
      const slug = customPageSlugFromPath();
      if (!slug) return;
      const matched = publishedCustomPages.find((cp) => String(cp.slug || '').toLowerCase() === slug);
      if (matched) setActiveCustomPage((cur) => (cur?.id === matched.id ? cur : matched));
    };
    syncFromPath();
    window.addEventListener('popstate', syncFromPath);
    return () => window.removeEventListener('popstate', syncFromPath);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publishedCustomPages.map((p) => `${p.id}:${p.slug}`).join('|')]);
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (activeCustomPage) {
      const want = `/page/${activeCustomPage.slug}`;
      if (activeCustomPage.slug && window.location.pathname.replace(/\/+$/, '') !== want) window.history.pushState({}, '', want);
    } else if (customPageSlugFromPath()) {
      window.history.replaceState({}, '', '/');
    }
  }, [activeCustomPage]);

  const navigateSeo = (pageKey: PublicSeoPageKey, sectionId?: string, blogSlug?: string) => {
    setMobileMenuOpen(false);
    if (pageKey === 'blog-article' && blogSlug) {
      const match = live.publishedBlogs.find((b) => b.slug === blogSlug);
      if (match) live.setActiveBlogArticle(match);
    } else if (pageKey === 'blog') {
      live.setActiveBlogArticle(null);
    }
    if (onNavigateSeoPage) {
      onNavigateSeoPage(pageKey, blogSlug);
    } else if (typeof window !== 'undefined') {
      const targetPath = (pageKey === 'blog-article' && blogSlug) ? `/blog/${blogSlug}/` : (PUBLIC_SEO_PAGES[pageKey]?.path || '/');
      window.history.pushState({}, '', targetPath);
    }
    const autoSectionMap: Partial<Record<PublicSeoPageKey, string>> = {
      features: 'features',
      pricing: 'pricing',
      about: 'about',
      contact: 'contact'
    };
    const targetSecId = sectionId || autoSectionMap[pageKey];
    if (typeof window !== 'undefined') {
      if (pageKey === 'home' && !sectionId) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (targetSecId) {
        setTimeout(() => {
          const el = document.getElementById(targetSecId);
          if (el) {
            const navHeight = 68;
            const elementTop = el.getBoundingClientRect().top + window.scrollY - navHeight;
            window.scrollTo({ top: Math.max(0, elementTop), behavior: 'smooth' });
          }
        }, 70);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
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
      supportPhone: systemWebsite?.supportPhone || '+91-7978563771',
      supportEmail: systemWebsite?.supportEmail || 'contact@directstay.online',
      contactAddress: systemWebsite?.contactAddress || 'Puri & Bhubaneswar, Odisha, India',
      logoUrl: systemWebsite?.logoUrl || '',
      seoSettings: systemWebsite?.seoSettings,
      systemWebsite,
      customPage: activeCustomPage || undefined,
      blogPost: (activeSeoPage === 'blog-article' && live.activeBlogArticle) ? live.activeBlogArticle : undefined
    });
    const sectionMap: Partial<Record<PublicSeoPageKey, string>> = {
      features: 'features',
      pricing: 'pricing',
      about: 'about',
      contact: 'contact'
    };
    const secId = sectionMap[activeSeoPage];
    if (secId && typeof window !== 'undefined') {
      const timer = setTimeout(() => {
        const el = document.getElementById(secId);
        if (el) {
          const navHeight = 68;
          const elementTop = el.getBoundingClientRect().top + window.scrollY - navHeight;
          window.scrollTo({ top: Math.max(0, elementTop), behavior: 'smooth' });
        }
      }, 90);
      return () => clearTimeout(timer);
    }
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSeoPage, systemWebsite, activeCustomPage, activeBlogSlug]);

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
  const pricingCards =
    Array.isArray(systemWebsite.pricingCards) &&
    systemWebsite.pricingCards.length > 0
      ? systemWebsite.pricingCards
      : INITIAL_SYSTEM_WEBSITE.pricingCards || [];
  const getPlanDetails = (plan: typeof selectedPlan) => {
    // Price and name come from the pricing card the visitor clicked (SuperAdmin Website CMS).
    const card = pricingCards.find((c) => c.id === selectedPlanCardId && c.planKey === plan);
    if (card && plan !== 'Trial') {
      const price = Number(String(card.priceText || '').replace(/[^0-9.]/g, '')) || 0;
      return {
        name: card.title,
        price,
        period: String(card.periodText || '').replace(/^[\s/]+/, '') || 'Year',
        description: card.description || '',
      };
    }
    switch (plan) {
      case 'Trial':
        return { name: '7-Day Free Trial', price: 0, period: '7 Days', description: 'Duration: 7 Days • Experience core PMS features with no obligations.' };
      case 'Monthly':
        return { name: 'Monthly Pack', price: 1899, period: 'Month', description: 'Up to 50 Rooms • Front Desk & GST Invoice System.' };
      case 'HalfYearly':
        return { name: 'Annual Pack – Special Offer', price: 5999, period: 'Year', description: 'Regular Price: ₹11,999 (50% OFF) • Full PMS Suite.' };
      case 'Yearly':
        return { name: 'Standard Plan – PMS', price: 5999, period: 'Year', description: 'Save ₹1,000 on your first year.' };
    }
  };

  const planDetails = getPlanDetails(selectedPlan);
  // Coupon from SuperAdmin: the server checks the code and gives the price; GST is on the price after the discount.
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<null | {
    code: string;
    label?: string;
    plan: string;
    basePrice: number;
    discount: number;
    netAmount: number;
    gstAmount: number;
    cgstAmount: number;
    sgstAmount: number;
    totalAmount: number;
  }>(null);
  const couponLive =
    appliedCoupon && appliedCoupon.plan === selectedPlan && appliedCoupon.basePrice === planDetails.price ? appliedCoupon : null;
  const couponDiscount = couponLive ? couponLive.discount : 0;
  const gstAmount = couponLive ? couponLive.gstAmount : Math.round(planDetails.price * 0.18);
  const cgstAmount = couponLive ? couponLive.cgstAmount : Number((planDetails.price * 0.09).toFixed(2));
  const sgstAmount = couponLive ? couponLive.sgstAmount : Number((planDetails.price * 0.09).toFixed(2));
  const totalAmount = couponLive ? couponLive.totalAmount : planDetails.price + gstAmount;
  const applyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponError('Enter a coupon code.');
      return;
    }
    setCouponBusy(true);
    setCouponError('');
    try {
      const resp = await fetch('/api/public/coupons/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, plan: selectedPlan, baseAmount: planDetails.price }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || !json?.success || !json.quote) {
        setAppliedCoupon(null);
        setCouponError(json?.error || 'Coupon is not valid.');
        return;
      }
      const q = json.quote;
      setAppliedCoupon({
        code: q.code || code,
        label: q.label,
        plan: selectedPlan,
        basePrice: planDetails.price,
        discount: q.discount,
        netAmount: q.netAmount,
        gstAmount: q.gstAmount,
        cgstAmount: q.cgstAmount,
        sgstAmount: q.sgstAmount,
        totalAmount: q.totalAmount,
      });
    } catch {
      setCouponError('Could not check the coupon. Please try again.');
    } finally {
      setCouponBusy(false);
    }
  };
  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponError('');
  };

  // Direct UPI Onboarding Checkout state (UPI Only — 7684023584-4@ybl)
  const [onboardUtrRef, setOnboardUtrRef] = useState('');
  const [onboardPayerUpi, setOnboardPayerUpi] = useState('');
  const [onboardUpiError, setOnboardUpiError] = useState('');
  const [onboardQrIdx, setOnboardQrIdx] = useState(0);
  const [onboardCopiedKey, setOnboardCopiedKey] = useState<string | null>(null);

  const rawConfiguredUpi = String(systemWebsite?.paymentSettings?.upiId || '').trim();
  const onboardUpiId =
    !rawConfiguredUpi || rawConfiguredUpi.toLowerCase() === 'directstay@upi'
      ? '7684023584-4@ybl'
      : rawConfiguredUpi;
  const onboardUpiPayee =
    systemWebsite?.paymentSettings?.upiPayeeName?.trim() ||
    systemWebsite?.businessName ||
    'DirectStay Hospitality SaaS';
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
  const defaultWhatsappSalesMsg = [
    'Hello DirectStay Team,',
    '',
    'I visited directstay.online and would like to know more about DirectStay Hotel PMS & Mobile App.',
    '',
    '• Hotel / Property Name: ',
    '• City & Total Rooms: ',
    '• Looking for: 7-Day Free Trial / Live Demo / Pricing Details',
    '',
    'Please connect with me. Thank you!',
  ].join('\n');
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
  const visionPillars =
    Array.isArray(systemWebsite.visionPillars) && systemWebsite.visionPillars.length > 0
      ? systemWebsite.visionPillars
      : INITIAL_SYSTEM_WEBSITE.visionPillars || [];

  return {
    onOnboardComplete,
    onNavigateToLogin,
    systemWebsite,
    heroImageReady,
    customPages,
    activeSeoPage,
    activeBlogSlug,
    onNavigateSeoPage,
    showWizard,
    setShowWizard,
    currentStep,
    setCurrentStep,
    selectedPlan,
    setSelectedPlan,
    selectedPlanCardId,
    setSelectedPlanCardId,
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
    demoSliderIndex,
    setDemoSliderIndex,
    isDemoSliderAutoPlay,
    setIsDemoSliderAutoPlay,
    galleryCategoryFilter,
    setGalleryCategoryFilter,
    lightboxSlideIndex,
    setLightboxSlideIndex,
    activeLifecycleReportId,
    setActiveLifecycleReportId,
    activeLifecycleReport,
    isMainSixSectionPage,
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
    couponInput,
    setCouponInput,
    couponError,
    couponBusy,
    couponLive,
    couponDiscount,
    applyCoupon,
    removeCoupon,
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
    rawConfiguredUpi,
    onboardUpiId,
    onboardUpiPayee,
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
    pricingCards,
    visionPillars,
  };
}
