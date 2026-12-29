import React, { useState } from 'react';
import { Hotel, SystemWebsiteConfig, WebsiteBlogPost, SubscriptionInvoice, SeoMetaConfig } from '@directstay/shared/types/pms';
import { INITIAL_SYSTEM_WEBSITE } from '../../../../data/dummyData';
import { showToast } from '@directstay/shared/lib/toast';
import { sendRenewalReceiptEmail } from '../../../notifications/pmsEmailDispatcher';
import { getTodayIst, addDaysIst } from '@directstay/shared/dates/reportingDates';
import { superAdminPlanChoice } from '@directstay/shared/billing/renewalPlans';

import { recordApprovedSubscriptionPayment, recordRejectedSubscriptionPayment } from '@directstay/shared/billing/subscriptionLedger';

export function useSuperAdminRenewalsAndWebsite(ctx: any): any {
  const {
    hotels,
    systemWebsite,
    onUpdateHotels,
    setVerifyingPaymentId,
    setEditingHotel,
    setPackageChangingHotel,
    packagesList,
    ensurePasswordHash,
    setUserActionToast,
    renewalModalHotel,
    setRenewalModalHotel,
    renewalSelectedPkgId,
    setRenewalSelectedPkgId,
    renewalSelectedPkgName,
    setRenewalSelectedPkgName,
    renewalSelectedPlan,
    setRenewalSelectedPlan,
    renewalBaseAmount,
    setRenewalBaseAmount,
    renewalIncludeGst,
    setRenewalIncludeGst,
    renewalPaymentMethod,
    setRenewalPaymentMethod,
    renewalTxnRef,
    setRenewalTxnRef,
    renewalNotes,
    setRenewalNotes,
    setViewingSubscriptionInvoice,
  } = ctx;

  const openRenewalModalForHotel = (hotel: Hotel) => {
    const req = hotel.renewalRequest;
    const plan = req?.requestedPlan || (hotel.subscriptionPlan === 'Trial' ? 'Monthly' : hotel.subscriptionPlan || 'Monthly');
    const matchedPkg = packagesList.find((p) => p.id === (req?.requestedPackageId || hotel.packageId));
    const defaultPrice =
      req?.requestedAmount !== undefined
        ? req.requestedAmount
        : matchedPkg
        ? plan === 'Yearly'
          ? matchedPkg.priceYearly
          : matchedPkg.priceMonthly
        : plan === 'Yearly'
        ? superAdminPlanChoice('pkg-standard')?.price || 0
        : plan === 'HalfYearly'
        ? 7999
        : plan === 'Monthly'
        ? superAdminPlanChoice('pkg-standard-monthly')?.price || 0
        : 0;
    const defaultPkgName =
      req?.requestedPackageName ||
      matchedPkg?.name ||
      (plan === 'Yearly'
        ? '1-Year Enterprise Package'
        : plan === 'HalfYearly'
        ? '6-Month Growth Package'
        : plan === 'Monthly'
        ? 'Monthly Pro Package'
        : 'Free Trial Package');

    setRenewalModalHotel(hotel);
    // Keep the plan the hotel asked for even when SuperAdmin has no saved package list (it then uses the built-in plans).
    setRenewalSelectedPkgId(matchedPkg?.id || req?.requestedPackageId || hotel.packageId || '');
    setRenewalSelectedPkgName(defaultPkgName);
    setRenewalSelectedPlan(plan);
    setRenewalBaseAmount(defaultPrice);
    setRenewalIncludeGst(true);
    setRenewalPaymentMethod(req?.paymentMethod || 'UPI');
    setRenewalTxnRef(req?.transactionReference || `UTR${Date.now().toString().slice(-8)}`);
    setRenewalNotes('Payment received & verified by Super Admin.');
  };

  const handleConfirmRenewalAndGenerateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewalModalHotel) return;

    const todayStr = getTodayIst();
    // The plan runs from today for its own length; remaining days are not stacked on top.
    const startBase = new Date();
    const validFromStr = startBase.toISOString().split('T')[0];

    const endObj = new Date(startBase);
    if (renewalSelectedPlan === 'Trial') endObj.setDate(endObj.getDate() + 7);
    else if (renewalSelectedPlan === 'Monthly') endObj.setDate(endObj.getDate() + 30);
    else if (renewalSelectedPlan === 'HalfYearly') endObj.setDate(endObj.getDate() + 180);
    else endObj.setDate(endObj.getDate() + 365);
    const validUntilStr = endObj.toISOString().split('T')[0];

    const matchedPkg = packagesList.find((p) => p.id === renewalSelectedPkgId);
    // SaaS subscriptions carry 18% GST (9% CGST + 9% SGST), the same rate the website and the hotel checkout use.
    const gstRate = renewalIncludeGst ? 18 : 0;
    const baseAmt = Math.max(0, Number(renewalBaseAmount) || 0);
    const gstAmt = Math.round((baseAmt * gstRate) / 100);
    const cgstAmt = Number((gstAmt / 2).toFixed(2));
    const sgstAmt = Number((gstAmt / 2).toFixed(2));
    const totalAmt = baseAmt + gstAmt;

    const includedModules: string[] = [];
    if (matchedPkg?.modules) {
      if (matchedPkg.modules.invoices) includedModules.push('GST Invoices & Billing');
      if (matchedPkg.modules.reports) includedModules.push('Daily & Financial Reports');
      if (matchedPkg.modules.expenses) includedModules.push('Expense Accounting');
      if (matchedPkg.modules.cashHandover) includedModules.push('Cash Handover Vault');
      if (matchedPkg.modules.staff) includedModules.push('Staff Roster & Roles');
      if (matchedPkg.modules.pos) includedModules.push('POS Restaurant Billing');
      if (matchedPkg.modules.inventory) includedModules.push('Inventory Store');
      if (matchedPkg.modules.ota) includedModules.push('OTA Channel Manager');
      if (matchedPkg.modules.website) includedModules.push('Direct Booking Website');
    } else {
      includedModules.push(
        'Front Desk & Reservations',
        'GST Tax Invoices & Billing Engine',
        'Housekeeping & Room Verification',
        'POS Restaurant & Inventory Store',
        'Financial & Occupancy Reports',
        'Staff Roles & Security Audit Logs'
      );
    }

    const newSubInvoice: SubscriptionInvoice = {
      id: `SUB-INV-${Date.now()}`,
      invoiceNumber: `DS-INV-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
      hotelId: renewalModalHotel.id,
      hotelName: renewalModalHotel.name,
      ownerName: renewalModalHotel.ownerName || 'Property Owner',
      hotelAddress: renewalModalHotel.address || '',
      hotelPhone: renewalModalHotel.phoneNumber || '',
      hotelEmail: renewalModalHotel.emailAddress || '',
      hotelGst: renewalModalHotel.gstNumber || '',
      packageId: renewalSelectedPkgId || undefined,
      packageName: renewalSelectedPkgName,
      subscriptionPlan: renewalSelectedPlan,
      roomCapacityLabel: matchedPkg
        ? `Up to ${matchedPkg.maxRooms} Rooms`
        : `${renewalModalHotel.roomTierLimit || '1-10'} Rooms Tier`,
      includedModules,
      validFrom: validFromStr,
      validUntil: validUntilStr,
      baseAmount: baseAmt,
      gstRate,
      gstAmount: gstAmt,
      cgstAmount: cgstAmt,
      sgstAmount: sgstAmt,
      totalAmount: totalAmt,
      paymentMethod: renewalPaymentMethod,
      transactionReference: renewalTxnRef.trim() || 'VERIFIED-BY-SUPERADMIN',
      paymentStatus: 'Paid',
      approvedBy: 'Super Admin',
      createdAt: todayStr,
      notes: renewalNotes.trim(),
    };

    const approvedAtStamp = new Date().toISOString().replace('T', ' ').slice(0, 16);
    const updatedHotels = hotels.map((h) => {
      if (h.id === renewalModalHotel.id) {
        const existingInvoices = Array.isArray(h.subscriptionInvoices) ? h.subscriptionInvoices : [];
        // Record the payment too, so it shows in the Subscription Payments list and in verified revenue.
        const subscriptionPayments = recordApprovedSubscriptionPayment(h.subscriptionPayments, newSubInvoice, {
          paymentId: `SUB-PAY-${Date.now()}`,
          at: approvedAtStamp,
          by: 'Super Admin',
        });
        return {
          ...h,
          status: 'Approved' as const,
          subscriptionStatus: 'Active' as const,
          packageId: renewalSelectedPkgId || h.packageId,
          subscriptionPlan: renewalSelectedPlan,
          subscriptionPrice: baseAmt,
          subscriptionEndDate: validUntilStr,
          renewalRequest: h.renewalRequest
            ? {
                ...h.renewalRequest,
                status: 'Approved' as const,
                approvedAt: approvedAtStamp,
                approvedBy: 'Super Admin',
              }
            : undefined,
          subscriptionInvoices: [newSubInvoice, ...existingInvoices],
          subscriptionPayments,
        };
      }
      return h;
    });

    if (onUpdateHotels) {
      onUpdateHotels(updatedHotels);
    }

    if (renewalModalHotel.emailAddress) {
      void sendRenewalReceiptEmail({
        hotelId: renewalModalHotel.id,
        hotelName: renewalModalHotel.name,
        ownerName: renewalModalHotel.ownerName || 'Property Owner',
        invoiceNumber: newSubInvoice.invoiceNumber,
        packageName: renewalSelectedPkgName,
        validFrom: validFromStr,
        validUntil: validUntilStr,
        baseAmount: baseAmt,
        cgstAmount: cgstAmt,
        sgstAmount: sgstAmt,
        totalAmount: totalAmt,
        paymentMethod: renewalPaymentMethod,
        transactionReference: newSubInvoice.transactionReference,
        recipientEmail: renewalModalHotel.emailAddress,
      });
    }

    const msg = `✓ Renewal approved for "${renewalModalHotel.name}" (${renewalSelectedPkgName}) & Invoice #${newSubInvoice.invoiceNumber} generated!`;
    showToast(msg, 'success', 'Renewal Approved & Invoice Generated');
    setUserActionToast(msg);
    setTimeout(() => setUserActionToast(null), 5000);

    setRenewalModalHotel(null);
    setViewingSubscriptionInvoice(newSubInvoice);
  };

  const handleRejectRenewalRequest = (hotelId: string) => {
    const target = hotels.find((h) => h.id === hotelId);
    if (!target || !target.renewalRequest) return;
    const rejectedAt = new Date().toISOString().replace('T', ' ').slice(0, 16);
    const updatedHotels = hotels.map((h) => {
      if (h.id === hotelId && h.renewalRequest) {
        return {
          ...h,
          renewalRequest: {
            ...h.renewalRequest,
            status: 'Rejected' as const,
            approvedAt: rejectedAt,
            approvedBy: 'Super Admin',
          },
          // The payment the hotel submitted with this UTR stops showing as waiting in the payments list.
          subscriptionPayments: recordRejectedSubscriptionPayment(h.subscriptionPayments, h.renewalRequest.transactionReference, {
            at: rejectedAt,
            by: 'Super Admin',
          }),
        };
      }
      return h;
    });
    if (onUpdateHotels) {
      onUpdateHotels(updatedHotels);
    }
    const msg = `Renewal request for "${target.name}" marked as Rejected.`;
    showToast(msg, 'warning', 'Renewal Request Rejected');
    setUserActionToast(msg);
    setTimeout(() => setUserActionToast(null), 5000);
  };

  const handleRenewMembership = (hotelId: string) => {
    const target = hotels.find((h) => h.id === hotelId);
    if (target) {
      openRenewalModalForHotel(target);
    }
  };

  // Put a hotel on the free trial or one of the website plans (Standard / Professional / Advanced, yearly or monthly).
  // The validity starts today (India time) and runs for the plan's days.
  const handleChangePackage = (hotelId: string, choiceKey: string) => {
    const choice = superAdminPlanChoice(choiceKey);
    if (!choice) return;
    const today = getTodayIst();
    const updated = hotels.map(h => {
      if (h.id === hotelId) {
        return {
          ...h,
          subscriptionPlan: choice.subscriptionPlan,
          subscriptionPrice: choice.price,
          ...(choice.packageId ? { packageId: choice.packageId } : {}),
          subscriptionActivatedAt: today,
          subscriptionEndDate: addDaysIst(today, choice.days),
          subscriptionStatus: 'Active' as const
        };
      }
      return h;
    });
    showToast(`${choice.name}: valid till ${addDaysIst(today, choice.days)}`, 'success');
    if (onUpdateHotels) {
      onUpdateHotels(updated);
    }
    setPackageChangingHotel(null);
  };

  // SuperAdmin sets the membership validity by hand (any start and end date); plan and price stay as they are.
  const handleSetValidity = (hotelId: string, startYmd: string, endYmd: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startYmd) || !/^\d{4}-\d{2}-\d{2}$/.test(endYmd) || endYmd < startYmd) {
      showToast('Choose a valid start and end date (end on or after start).', 'error');
      return;
    }
    const updated = hotels.map(h => h.id === hotelId ? {
      ...h,
      subscriptionActivatedAt: startYmd,
      subscriptionEndDate: endYmd,
      subscriptionStatus: (endYmd >= getTodayIst() ? 'Active' : 'Expired') as any,
    } : h);
    if (onUpdateHotels) onUpdateHotels(updated);
    showToast(`Validity set: ${startYmd} to ${endYmd}`, 'success');
    setPackageChangingHotel(null);
  };

  const handleSaveProfile = (updatedHotel: Hotel) => {
    const updated = hotels.map(h => {
      if (h.id === updatedHotel.id) {
        const newPass = updatedHotel.password
          ? ensurePasswordHash(updatedHotel.password, h.password)
          : h.password;
        const newOwnerPass = updatedHotel.ownerPassword
          ? ensurePasswordHash(updatedHotel.ownerPassword, h.ownerPassword)
          : updatedHotel.password
          ? newPass
          : h.ownerPassword;
        return {
          ...updatedHotel,
          password: newPass,
          ownerPassword: newOwnerPass
        };
      }
      return h;
    });
    if (onUpdateHotels) {
      onUpdateHotels(updated);
    }
    setEditingHotel(null);
  };
  const [newHotelName, setNewHotelName] = useState('');
  const [newHotelAddress, setNewHotelAddress] = useState('');
  const [newHotelPhone, setNewHotelPhone] = useState('');
  const [newHotelEmail, setNewHotelEmail] = useState('');
  const [newHotelGst, setNewHotelGst] = useState('');
  const [newHotelWebsite, setNewHotelWebsite] = useState('');
  const [newHotelLogo, setNewHotelLogo] = useState('');
  const [newHotelUsername, setNewHotelUsername] = useState('');
  const [newHotelPassword, setNewHotelPassword] = useState('');
  const [onboardingStep, setOnboardingStep] = useState<number>(1);
  const [stepErrors, setStepErrors] = useState<string | null>(null);
  const [roomTier, setRoomTier] = useState<'1-10' | '10-20' | '20-30' | '30-50'>('1-10');
  // 'Trial' or a website plan's package id (see SUPERADMIN_PLAN_CHOICES).
  const [selectedPlan, setSelectedPlan] = useState<string>('Trial');
  const [selectedTemplate, setSelectedTemplate] = useState<'Boutique' | 'Luxury' | 'Budget'>('Boutique');
  const [dragActive, setDragActive] = useState(false);

  // Website dynamic config edit state (merges defaults so every section/card is always populated)
  const buildMergedWebsiteConfig = (cfg: SystemWebsiteConfig): SystemWebsiteConfig => ({
    ...INITIAL_SYSTEM_WEBSITE,
    ...cfg,
    whatsappNumber: cfg.whatsappNumber || cfg.supportPhone || INITIAL_SYSTEM_WEBSITE.whatsappNumber,
    heroTrustBadges:
      Array.isArray(cfg.heroTrustBadges) && cfg.heroTrustBadges.length > 0
        ? cfg.heroTrustBadges
        : INITIAL_SYSTEM_WEBSITE.heroTrustBadges,
    heroBottomPillars:
      Array.isArray(cfg.heroBottomPillars) && cfg.heroBottomPillars.length > 0
        ? cfg.heroBottomPillars
        : INITIAL_SYSTEM_WEBSITE.heroBottomPillars,
    featureCards:
      Array.isArray(cfg.featureCards) && cfg.featureCards.length > 0
        ? cfg.featureCards
        : INITIAL_SYSTEM_WEBSITE.featureCards,
    pricingCards:
      Array.isArray(cfg.pricingCards) && cfg.pricingCards.length > 0
        ? cfg.pricingCards
        : INITIAL_SYSTEM_WEBSITE.pricingCards,
    visionPillars:
      Array.isArray(cfg.visionPillars) && cfg.visionPillars.length > 0
        ? cfg.visionPillars
        : INITIAL_SYSTEM_WEBSITE.visionPillars,
    testimonials: Array.isArray(cfg.testimonials)
      ? cfg.testimonials
      : INITIAL_SYSTEM_WEBSITE.testimonials || [],
    blogHeading: cfg.blogHeading || INITIAL_SYSTEM_WEBSITE.blogHeading,
    blogSubtitle: cfg.blogSubtitle || INITIAL_SYSTEM_WEBSITE.blogSubtitle,
    blogs: Array.isArray(cfg.blogs)
      ? cfg.blogs
      : INITIAL_SYSTEM_WEBSITE.blogs || [],
    customSections: Array.isArray(cfg.customSections) ? cfg.customSections : []
  });

  const [cmsConfig, setCmsConfig] = useState<SystemWebsiteConfig>(() =>
    buildMergedWebsiteConfig(systemWebsite)
  );

  // The screen refreshes its data from the server every few seconds, which hands over a new (but equal)
  // website config each time. Only take it over when it really changed, so edits not saved yet stay.
  const lastSyncedWebsiteJson = React.useRef(JSON.stringify(systemWebsite ?? null));
  React.useEffect(() => {
    const json = JSON.stringify(systemWebsite ?? null);
    if (json === lastSyncedWebsiteJson.current) return;
    lastSyncedWebsiteJson.current = json;
    setCmsConfig(buildMergedWebsiteConfig(systemWebsite));
  }, [systemWebsite]);

  const updateCmsField = <K extends keyof SystemWebsiteConfig>(
    key: K,
    value: SystemWebsiteConfig[K]
  ) => {
    setCmsConfig((prev) => ({ ...prev, [key]: value }));
  };

  // Blog Management State (SuperAdmin -> Home Page Blog Section)
  const blogsList = cmsConfig.blogs || INITIAL_SYSTEM_WEBSITE.blogs || [];
  const [blogSearch, setBlogSearch] = useState('');
  const [showBlogModal, setShowBlogModal] = useState(false);
  const [editingBlogId, setEditingBlogId] = useState<string | null>(null);
  const [blogTitle, setBlogTitle] = useState('');
  const [blogCategory, setBlogCategory] = useState('Hospitality & PMS');
  const [blogAuthor, setBlogAuthor] = useState('DirectStay Editorial Desk');
  const [blogPublishedAt, setBlogPublishedAt] = useState(() => getTodayIst());
  const [blogReadTime, setBlogReadTime] = useState('4 min read');
  const [blogImageUrl, setBlogImageUrl] = useState('');
  const [blogSummary, setBlogSummary] = useState('');
  const [blogContent, setBlogContent] = useState('');
  const [blogPublished, setBlogPublished] = useState(true);
  const [blogSlug, setBlogSlug] = useState('');
  const [blogStatus, setBlogStatus] = useState<'draft' | 'scheduled' | 'published'>('published');
  const [blogScheduledAt, setBlogScheduledAt] = useState('');
  const [blogTagsText, setBlogTagsText] = useState('');
  const [blogFeaturedImageAlt, setBlogFeaturedImageAlt] = useState('');
  const [blogSeo, setBlogSeo] = useState<SeoMetaConfig>({
    seoTitle: '',
    metaDescription: '',
    canonicalUrl: '',
    focusKeyword: '',
    ogImage: '',
    imageAlt: '',
    robotsIndex: 'index',
    robotsFollow: 'follow',
  });
  const [viewingBlog, setViewingBlog] = useState<WebsiteBlogPost | null>(null);

  const handleVerifySubscriptionPayment = async (
    paymentId: string,
    decision: 'Approved' | 'Rejected' | 'Failed',
    rejectionReason?: string
  ) => {
    setVerifyingPaymentId(paymentId);
    try {
      // The server accepts this only from a signed-in SuperAdmin, so send the session token.
      const readSession = (k: string) => sessionStorage.getItem(k) || localStorage.getItem(k) || '';
      const res = await fetch('/api/subscriptions/verify-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-session-token': readSession('pms_session_token') || readSession('pms_auth_token'),
          'x-user-role': 'SuperAdmin',
          'x-hotel-id': 'SUPERADMIN',
        },
        body: JSON.stringify({ paymentId, decision, rejectionReason }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        showToast(data?.error || 'Could not update payment verification status.', 'error');
        return;
      }
      if (data.hotel && onUpdateHotels) {
        onUpdateHotels(hotels.map((h) => (h.id === data.hotel.id ? data.hotel : h)));
      }
      showToast(
        decision === 'Approved'
          ? `Payment verified! License activated & GST Invoice ${data.invoice?.invoiceNumber || ''} generated.`
          : `Payment marked as ${decision}.`,
        decision === 'Approved' ? 'success' : 'info'
      );
    } catch (err: any) {
      showToast(err?.message || 'Network error verifying payment.', 'error');
    } finally {
      setVerifyingPaymentId(null);
    }
  };


  return {
    openRenewalModalForHotel,
    handleConfirmRenewalAndGenerateInvoice,
    handleRejectRenewalRequest,
    handleRenewMembership,
    handleChangePackage,
    handleSetValidity,
    handleSaveProfile,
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
    newHotelWebsite,
    setNewHotelWebsite,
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
    setDragActive,
    buildMergedWebsiteConfig,
    cmsConfig,
    setCmsConfig,
    updateCmsField,
    blogsList,
    blogSearch,
    setBlogSearch,
    showBlogModal,
    setShowBlogModal,
    editingBlogId,
    setEditingBlogId,
    blogTitle,
    setBlogTitle,
    blogCategory,
    setBlogCategory,
    blogAuthor,
    setBlogAuthor,
    blogPublishedAt,
    setBlogPublishedAt,
    blogReadTime,
    setBlogReadTime,
    blogImageUrl,
    setBlogImageUrl,
    blogSummary,
    setBlogSummary,
    blogContent,
    setBlogContent,
    blogPublished,
    setBlogPublished,
    blogSlug,
    setBlogSlug,
    blogStatus,
    setBlogStatus,
    blogScheduledAt,
    setBlogScheduledAt,
    blogTagsText,
    setBlogTagsText,
    blogFeaturedImageAlt,
    setBlogFeaturedImageAlt,
    blogSeo,
    setBlogSeo,
    viewingBlog,
    setViewingBlog,
    handleVerifySubscriptionPayment,
  };
}
