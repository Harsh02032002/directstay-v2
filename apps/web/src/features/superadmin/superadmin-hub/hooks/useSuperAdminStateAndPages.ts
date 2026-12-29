import React, { useState } from 'react';
import { Hotel, CustomPage, SeoMetaConfig } from '@directstay/shared/types/pms';
import { INITIAL_SAAS_PACKAGES, INITIAL_CUSTOM_PAGES, savePmsData } from '../../../../data/dummyData';
import { showToast } from '@directstay/shared/lib/toast';
import { sendTrialWarningEmail, sendSubscriptionExpiredEmail } from '../../../notifications/pmsEmailDispatcher';
import { syncAllToSupabase } from '../../../../data/supabaseClient';
import { PublicSeoPageKey } from '../../../public-site/seoManager';
import type { SuperAdminHubProps } from '../types';
import { readFileAsCompressedDataUrl } from '../../../../shared/lib/imageCompression';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useSuperAdminStateAndPages({
  hotels,
  packages,
  onUpdatePackages,
  customPages,
  onUpdateCustomPages,
  activeSubTab: propActiveSubTab,
  onSubTabChange,
  rawRooms,
  rawBookings,
  rawInvoices,
  rawStaff = [],
  onUpdateStaff,
  selectedHotelId,
  onSelectHotel,
  onAddHotel,
  onDeleteHotel,
  setCurrentRole,
  setActiveTab,
  systemWebsite,
  onUpdateSystemWebsite,
  onUpdateHotels
}: SuperAdminHubProps): any {
  const [internalSubTab, setInternalSubTab] = useState<'dashboard' | 'hotels' | 'packages' | 'users' | 'leads' | 'website' | 'blogs' | 'pages' | 'banners' | 'support' | 'push' | 'hotelWebsites' | 'coupons'>('dashboard');
  const activeSubTab = propActiveSubTab || internalSubTab;
  const setActiveSubTab = (tab: 'dashboard' | 'hotels' | 'packages' | 'users' | 'leads' | 'website' | 'blogs' | 'pages' | 'banners' | 'support' | 'push' | 'hotelWebsites' | 'coupons') => {
    setInternalSubTab(tab);
    if (onSubTabChange) {
      onSubTabChange(tab);
    }
  };

  // Salesperson CRM & Trial Lead Management State
  const LEAD_STATUS_OPTIONS = [
    'New Trial',
    'Setup Pending',
    'Active Trial',
    'Demo Booked',
    'Demo Completed',
    'Follow-Up Required',
    'Payment Pending',
    'Paid Customer',
    'Trial Expired',
    'Not Interested'
  ] as const;

  const [crmLeads, setCrmLeads] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('pms_sales_leads');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [deletedLeadIds, setDeletedLeadIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('pms_deleted_lead_ids');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [crmConversionTick, setCrmConversionTick] = useState(0);

  React.useEffect(() => {
    const syncLeadsFromStorage = () => {
      try {
        const saved = localStorage.getItem('pms_sales_leads');
        if (saved) setCrmLeads(JSON.parse(saved));
        const savedDeleted = localStorage.getItem('pms_deleted_lead_ids');
        if (savedDeleted) setDeletedLeadIds(JSON.parse(savedDeleted));
        setCrmConversionTick((t) => t + 1);
      } catch {
        // ignore
      }
    };
    window.addEventListener('storage', syncLeadsFromStorage);
    window.addEventListener('focus', syncLeadsFromStorage);
    return () => {
      window.removeEventListener('storage', syncLeadsFromStorage);
      window.removeEventListener('focus', syncLeadsFromStorage);
    };
  }, []);
  const [crmStatusFilter, setCrmStatusFilter] = useState<string>('All');
  const [crmExpiryFilter, setCrmExpiryFilter] = useState<'all' | 'expiring48h' | 'activeTrial' | 'expired'>('all');
  const [crmSourceFilter, setCrmSourceFilter] = useState<string>('All');
  const [crmSearch, setCrmSearch] = useState<string>('');
  const [crmDateFrom, setCrmDateFrom] = useState<string>('');
  const [crmDateTo, setCrmDateTo] = useState<string>('');
  const [editingLeadId, setEditingLeadId] = useState<string | null>(null);
  const [leadNoteDraft, setLeadNoteDraft] = useState<string>('');
  const [leadNextFollowUpDraft, setLeadNextFollowUpDraft] = useState<string>('');

  // Merge hotel records into Salesperson CRM so every trial/registered hotel is tracked
  const mergedSalesLeads = React.useMemo(() => {
    const deletedSet = new Set(deletedLeadIds);
    const byHotelId = new Map<string, any>();
    crmLeads.forEach((l) => {
      if (l.hotelId) byHotelId.set(l.hotelId, l);
    });
    const combined = crmLeads.filter((l) => !deletedSet.has(l.id));
    hotels.forEach((h) => {
      const autoLeadId = `LEAD-HTL-${h.id}`;
      if (!byHotelId.has(h.id) && !deletedSet.has(autoLeadId)) {
        const isTrial = h.subscriptionPlan === 'Trial';
        const endStr = h.subscriptionEndDate || getTodayIst();
        const isExpired = new Date(endStr + 'T23:59:59').getTime() < Date.now();
        combined.push({
          id: autoLeadId,
          hotelId: h.id,
          name: h.ownerName || h.username || 'Hotel Owner',
          hotelName: h.name,
          email: h.emailAddress || '',
          phone: h.phoneNumber || '',
          city: (h.address || '').split(',').slice(-2)[0]?.trim() || 'India',
          roomsCount: h.roomTierLimit || '10-20',
          registrationDate: h.trialStartDate || getTodayIst(),
          trialStartDate: h.trialStartDate || getTodayIst(),
          trialExpiryDate: endStr,
          lastActivityDate: new Date().toISOString(),
          demoBookingDateTime: '',
          subscriptionStatus: !isTrial ? 'Paid Customer' : isExpired ? 'Trial Expired' : 'Active Trial',
          selectedPlan: h.subscriptionPlan || 'Trial',
          leadSource: 'Direct',
          salespersonNotes: `Auto-synced from Hotel Registry (${h.subscriptionPlan}).`,
          nextFollowUpDate: endStr,
          followUpHistory: []
        });
      }
    });
    return combined;
  }, [crmLeads, hotels, deletedLeadIds]);

  const saveUpdatedCrmLeads = (nextList: any[]) => {
    setCrmLeads(nextList);
    try {
      localStorage.setItem('pms_sales_leads', JSON.stringify(nextList));
    } catch {
      // ignore
    }
  };

  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);

  const handleDeleteLead = (leadObj: any) => {
    if (!window.confirm(`Are you sure you want to delete lead "${leadObj.hotelName || leadObj.name}"?`)) return;
    const nextDeleted = Array.from(new Set([...deletedLeadIds, leadObj.id]));
    setDeletedLeadIds(nextDeleted);
    setSelectedLeadIds((prev) => prev.filter((id) => id !== leadObj.id));
    try {
      localStorage.setItem('pms_deleted_lead_ids', JSON.stringify(nextDeleted));
    } catch {
      // ignore
    }
    const nextList = crmLeads.filter((l) => l.id !== leadObj.id);
    saveUpdatedCrmLeads(nextList);
    showToast(`Deleted lead "${leadObj.hotelName || leadObj.name}".`, 'info');
  };

  const handleBulkDeleteLeads = (targetIds: string[]) => {
    if (targetIds.length === 0) {
      showToast('Please select at least one lead using the checkboxes to delete.', 'warning');
      return;
    }
    if (!window.confirm(`Are you sure you want to delete ${targetIds.length} selected lead(s)?`)) return;
    const idSet = new Set(targetIds);
    const nextDeleted = Array.from(new Set([...deletedLeadIds, ...targetIds]));
    setDeletedLeadIds(nextDeleted);
    setSelectedLeadIds([]);
    try {
      localStorage.setItem('pms_deleted_lead_ids', JSON.stringify(nextDeleted));
    } catch {
      // ignore
    }
    const nextList = crmLeads.filter((l) => !idSet.has(l.id));
    saveUpdatedCrmLeads(nextList);
    showToast(`✓ Deleted ${targetIds.length} selected lead(s).`, 'success');
  };

  const handleUpdateLeadField = (leadObj: any, patch: Record<string, any>) => {
    const exists = crmLeads.some((l) => l.id === leadObj.id);
    const updatedLead = { ...leadObj, ...patch };
    const nextList = exists
      ? crmLeads.map((l) => (l.id === leadObj.id ? updatedLead : l))
      : [updatedLead, ...crmLeads];
    saveUpdatedCrmLeads(nextList);
    showToast(`Updated lead "${leadObj.hotelName}"`, 'success');
  };

  const handleTriggerTrialFollowUp = (leadObj: any, stageLabel: string, messageTemplate: string) => {
    const historyItem = {
      date: new Date().toISOString(),
      stage: stageLabel,
      channel: 'WhatsApp & Email',
      summary: messageTemplate
    };
    const nextHistory = [historyItem, ...(leadObj.followUpHistory || [])];
    handleUpdateLeadField(leadObj, {
      followUpHistory: nextHistory,
      lastActivityDate: new Date().toISOString()
    });
    const cleanPhone = String(leadObj.phone || '').replace(/\D/g, '');
    const waDigits = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    if (waDigits.length >= 10) {
      window.open(`https://wa.me/${waDigits}?text=${encodeURIComponent(messageTemplate)}`, '_blank', 'noopener,noreferrer');
    }
    const leadEmail = String(leadObj.email || '').trim();
    if (leadEmail && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(leadEmail)) {
      const isExpiredStage = /expired/i.test(stageLabel) || leadObj.subscriptionStatus === 'Trial Expired';
      const daysLeft = leadObj.trialExpiryDate
        ? Math.max(0, Math.ceil((new Date(`${leadObj.trialExpiryDate}T23:59:59`).getTime() - Date.now()) / 86_400_000))
        : 3;
      if (isExpiredStage) {
        void sendSubscriptionExpiredEmail({
          name: leadObj.hotelName || 'DirectStay Hotel',
          ownerName: leadObj.ownerName || 'Hotel Owner',
          renewalUrl: 'https://directstay.online/hotelowner/subscription',
          recipientEmail: leadEmail,
        });
      } else {
        void sendTrialWarningEmail({
          name: leadObj.hotelName || 'DirectStay Hotel',
          ownerName: leadObj.ownerName || 'Hotel Owner',
          daysRemaining: daysLeft,
          renewalUrl: 'https://directstay.online/hotelowner/subscription',
          recipientEmail: leadEmail,
        });
      }
    }
  };

  // Custom Pages State
  const customPagesList = customPages && customPages.length > 0 ? customPages : INITIAL_CUSTOM_PAGES;
  const [pageSearch, setPageSearch] = useState('');
  const [showPageModal, setShowPageModal] = useState(false);
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [pageTitle, setPageTitle] = useState('');
  const [pageSlug, setPageSlug] = useState('');
  const [pageContent, setPageContent] = useState('');
  const [pageImageUrl, setPageImageUrl] = useState('');
  const [pageFeaturedImageAlt, setPageFeaturedImageAlt] = useState('');
  const [pageLinkUrl, setPageLinkUrl] = useState('');
  const [pageLinkText, setPageLinkText] = useState('View Link');
  const [pagePublished, setPagePublished] = useState(true);
  const [pageStatus, setPageStatus] = useState<'draft' | 'scheduled' | 'published'>('published');
  const [pageScheduledAt, setPageScheduledAt] = useState('');
  const [pageCategory, setPageCategory] = useState('General');
  const [pageTagsText, setPageTagsText] = useState('');
  const [pageShowInHeader, setPageShowInHeader] = useState(false);
  const [pageShowInFooter, setPageShowInFooter] = useState(false);
  const [pageSeo, setPageSeo] = useState<SeoMetaConfig>({
    seoTitle: '',
    metaDescription: '',
    canonicalUrl: '',
    focusKeyword: '',
    ogImage: '',
    imageAlt: '',
    robotsIndex: 'index',
    robotsFollow: 'follow',
  });
  const [viewingPage, setViewingPage] = useState<CustomPage | null>(null);
  const [pageToast, setPageToast] = useState<string | null>(null);

  // SaaS Dashboard Payments Ledger & Website CMS Sub-Panels
  const [cmsSubPanel, setCmsSubPanel] = useState<'content' | 'navigation' | 'seo' | 'payments'>('content');
  const [selectedBuiltInSeoKey, setSelectedBuiltInSeoKey] = useState<PublicSeoPageKey>('home');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<'All' | 'Pending' | 'Approved' | 'Rejected' | 'Failed'>('All');
  const [verifyingPaymentId, setVerifyingPaymentId] = useState<string | null>(null);
  const [newRedirectFrom, setNewRedirectFrom] = useState('');
  const [newRedirectTo, setNewRedirectTo] = useState('');
  const [newRedirectCode, setNewRedirectCode] = useState<301 | 302>(301);

  const handleOpenAddPage = () => {
    setEditingPageId(null);
    setPageTitle('');
    setPageSlug('');
    setPageContent('');
    setPageImageUrl('');
    setPageFeaturedImageAlt('');
    setPageLinkUrl('');
    setPageLinkText('View Link');
    setPagePublished(true);
    setPageStatus('published');
    setPageScheduledAt('');
    setPageCategory('General');
    setPageTagsText('');
    setPageShowInHeader(false);
    setPageShowInFooter(false);
    setPageSeo({
      seoTitle: '',
      metaDescription: '',
      canonicalUrl: '',
      focusKeyword: '',
      ogImage: '',
      imageAlt: '',
      robotsIndex: 'index',
      robotsFollow: 'follow',
    });
    setShowPageModal(true);
  };

  const handleOpenEditPage = (p: CustomPage) => {
    setEditingPageId(p.id);
    setPageTitle(p.title);
    setPageSlug(p.slug);
    setPageContent(p.content);
    setPageImageUrl(p.featuredImageUrl || p.imageUrl || '');
    setPageFeaturedImageAlt(p.featuredImageAlt || p.seo?.imageAlt || '');
    setPageLinkUrl(p.linkUrl || '');
    setPageLinkText(p.linkText || 'View Link');
    const resolvedStatus = p.status || (p.published ? 'published' : 'draft');
    setPagePublished(resolvedStatus === 'published');
    setPageStatus(resolvedStatus);
    setPageScheduledAt(p.scheduledAt || '');
    setPageCategory(p.category || 'General');
    setPageTagsText(Array.isArray(p.tags) ? p.tags.join(', ') : '');
    setPageShowInHeader(Boolean(p.showInHeader));
    setPageShowInFooter(Boolean(p.showInFooter));
    setPageSeo({
      seoTitle: p.seo?.seoTitle || '',
      metaDescription: p.seo?.metaDescription || '',
      canonicalUrl: p.seo?.canonicalUrl || '',
      focusKeyword: p.seo?.focusKeyword || '',
      ogImage: p.seo?.ogImage || '',
      imageAlt: p.seo?.imageAlt || p.featuredImageAlt || '',
      robotsIndex: p.seo?.robotsIndex || 'index',
      robotsFollow: p.seo?.robotsFollow || 'follow',
    });
    setShowPageModal(true);
  };

  const handleSavePage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pageTitle.trim()) {
      showToast('Page Title is required', 'warning');
      return;
    }

    const generatedSlug = (pageSlug.trim() || pageTitle.trim())
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const parsedTags = pageTagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const isLivePublished = pageStatus === 'published';
    const todayStr = getTodayIst();

    const pageFields: Partial<CustomPage> = {
      title: pageTitle.trim(),
      slug: generatedSlug,
      content: pageContent.trim(),
      imageUrl: pageImageUrl.trim(),
      featuredImageUrl: pageImageUrl.trim(),
      featuredImageAlt: pageFeaturedImageAlt.trim() || pageSeo.imageAlt?.trim() || '',
      linkUrl: pageLinkUrl.trim(),
      linkText: pageLinkText.trim() || 'View Link',
      category: pageCategory.trim() || 'General',
      tags: parsedTags,
      status: pageStatus,
      scheduledAt: pageStatus === 'scheduled' ? pageScheduledAt : '',
      published: isLivePublished,
      showInHeader: pageShowInHeader,
      showInFooter: pageShowInFooter,
      seo: {
        ...pageSeo,
        imageAlt: pageFeaturedImageAlt.trim() || pageSeo.imageAlt?.trim() || '',
      },
      updatedAt: todayStr,
    };

    let updatedList: CustomPage[];
    if (editingPageId) {
      updatedList = customPagesList.map((p) =>
        p.id === editingPageId ? { ...p, ...pageFields } : p
      );
      setPageToast(`✓ Custom page "${pageTitle}" updated (${pageStatus}).`);
    } else {
      const newPage: CustomPage = {
        id: `page-${Date.now()}`,
        title: pageTitle.trim(),
        slug: generatedSlug,
        content: pageContent.trim(),
        published: isLivePublished,
        createdAt: todayStr,
        ...pageFields,
      };
      updatedList = [newPage, ...customPagesList];
      setPageToast(`✓ New custom page "${pageTitle}" saved (${pageStatus}).`);
    }

    if (onUpdateCustomPages) {
      onUpdateCustomPages(updatedList);
    }
    savePmsData({ customPages: updatedList });
    syncAllToSupabase({ customPages: updatedList }).then((res) => {
      if (res?.success) {
        showToast('Custom page & SEO metadata saved to database!', 'success');
      }
    }).catch(() => {});
    setShowPageModal(false);
    setTimeout(() => setPageToast(null), 4000);
  };

  const handleDeletePage = (id: string, title: string) => {
    if (!window.confirm(`Are you sure you want to delete custom page "${title}"?`)) return;
    const updated = customPagesList.filter(p => p.id !== id);
    if (onUpdateCustomPages) {
      onUpdateCustomPages(updated);
    }
    savePmsData({ customPages: updated });
    syncAllToSupabase({ customPages: updated }).catch(() => {});
    setPageToast(`✓ Custom page "${title}" deleted.`);
    setTimeout(() => setPageToast(null), 4000);
  };

  const handleTogglePublishPage = (id: string) => {
    // Status follows the switch, so the sitemap agrees with the list and the website.
    const updated = customPagesList.map((p) => {
      if (p.id !== id) return p;
      const published = !p.published;
      return { ...p, published, status: published ? ('published' as const) : ('draft' as const), scheduledAt: published ? '' : p.scheduledAt };
    });
    if (onUpdateCustomPages) {
      onUpdateCustomPages(updated);
    }
    savePmsData({ customPages: updated });
    syncAllToSupabase({ customPages: updated }).catch(() => {});
  };

  const handlePageImageFileUpload = (file: File) => {
    if (!file) return;
    void readFileAsCompressedDataUrl(file)
      .then((dataUrl) => setPageImageUrl(dataUrl))
      .catch(() => {});
  };
  const [showAddModal, setShowAddModal] = useState(false);
  const [hoveredRevenueIndex, setHoveredRevenueIndex] = useState<number | null>(null);
  const [hoveredRegIndex, setHoveredRegIndex] = useState<number | null>(null);
  const [activityFilter, setActivityFilter] = useState<'All' | 'Registration' | 'Approval' | 'Renewal' | 'Upgrade' | 'Suspension'>('All');

  const [hotelFilter, setHotelFilter] = useState<'All' | 'Requests' | 'Renewals' | 'Pending' | 'Approved' | 'Trial' | 'Expiring' | 'Expired' | 'Active' | 'Suspended'>('All');
  const [hotelSearch, setHotelSearch] = useState('');
  const [viewingHotel, setViewingHotel] = useState<Hotel | null>(null);
  const [editingHotel, setEditingHotel] = useState<Hotel | null>(null);
  const [packageChangingHotel, setPackageChangingHotel] = useState<Hotel | null>(null);

  // Package Management States
  const packagesList = packages && packages.length > 0 ? packages : INITIAL_SAAS_PACKAGES;
  const [showPackageModal, setShowPackageModal] = useState(false);
  const [editingPackageId, setEditingPackageId] = useState<string | null>(null);

  return {
    hotels,
    packages,
    onUpdatePackages,
    customPages,
    onUpdateCustomPages,
    propActiveSubTab,
    onSubTabChange,
    rawRooms,
    rawBookings,
    rawInvoices,
    rawStaff,
    onUpdateStaff,
    selectedHotelId,
    onSelectHotel,
    onAddHotel,
    onDeleteHotel,
    setCurrentRole,
    setActiveTab,
    systemWebsite,
    onUpdateSystemWebsite,
    onUpdateHotels,
    internalSubTab,
    setInternalSubTab,
    activeSubTab,
    setActiveSubTab,
    LEAD_STATUS_OPTIONS,
    crmLeads,
    setCrmLeads,
    deletedLeadIds,
    setDeletedLeadIds,
    crmConversionTick,
    setCrmConversionTick,
    crmStatusFilter,
    setCrmStatusFilter,
    crmExpiryFilter,
    setCrmExpiryFilter,
    crmSourceFilter,
    setCrmSourceFilter,
    crmSearch,
    setCrmSearch,
    crmDateFrom,
    setCrmDateFrom,
    crmDateTo,
    setCrmDateTo,
    editingLeadId,
    setEditingLeadId,
    leadNoteDraft,
    setLeadNoteDraft,
    leadNextFollowUpDraft,
    setLeadNextFollowUpDraft,
    mergedSalesLeads,
    saveUpdatedCrmLeads,
    selectedLeadIds,
    setSelectedLeadIds,
    handleDeleteLead,
    handleBulkDeleteLeads,
    handleUpdateLeadField,
    handleTriggerTrialFollowUp,
    customPagesList,
    pageSearch,
    setPageSearch,
    showPageModal,
    setShowPageModal,
    editingPageId,
    setEditingPageId,
    pageTitle,
    setPageTitle,
    pageSlug,
    setPageSlug,
    pageContent,
    setPageContent,
    pageImageUrl,
    setPageImageUrl,
    pageFeaturedImageAlt,
    setPageFeaturedImageAlt,
    pageLinkUrl,
    setPageLinkUrl,
    pageLinkText,
    setPageLinkText,
    pagePublished,
    setPagePublished,
    pageStatus,
    setPageStatus,
    pageScheduledAt,
    setPageScheduledAt,
    pageCategory,
    setPageCategory,
    pageTagsText,
    setPageTagsText,
    pageShowInHeader,
    setPageShowInHeader,
    pageShowInFooter,
    setPageShowInFooter,
    pageSeo,
    setPageSeo,
    viewingPage,
    setViewingPage,
    pageToast,
    setPageToast,
    cmsSubPanel,
    setCmsSubPanel,
    selectedBuiltInSeoKey,
    setSelectedBuiltInSeoKey,
    paymentStatusFilter,
    setPaymentStatusFilter,
    verifyingPaymentId,
    setVerifyingPaymentId,
    newRedirectFrom,
    setNewRedirectFrom,
    newRedirectTo,
    setNewRedirectTo,
    newRedirectCode,
    setNewRedirectCode,
    handleOpenAddPage,
    handleOpenEditPage,
    handleSavePage,
    handleDeletePage,
    handleTogglePublishPage,
    handlePageImageFileUpload,
    showAddModal,
    setShowAddModal,
    hoveredRevenueIndex,
    setHoveredRevenueIndex,
    hoveredRegIndex,
    setHoveredRegIndex,
    activityFilter,
    setActivityFilter,
    hotelFilter,
    setHotelFilter,
    hotelSearch,
    setHotelSearch,
    viewingHotel,
    setViewingHotel,
    editingHotel,
    setEditingHotel,
    packageChangingHotel,
    setPackageChangingHotel,
    packagesList,
    showPackageModal,
    setShowPackageModal,
    editingPackageId,
    setEditingPackageId,
  };
}
