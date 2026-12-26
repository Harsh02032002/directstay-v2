import React, { useState } from 'react';
import { Hotel, SystemWebsiteConfig, Testimonial, WebsiteBlogPost } from '@directstay/shared/types/pms';
import { savePmsData } from '../../../../data/dummyData';
import { showToast } from '@directstay/shared/lib/toast';
import { syncAllToSupabase } from '../../../../data/supabaseClient';
import { readFileAsCompressedDataUrl } from '../../../../shared/lib/imageCompression';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useSuperAdminBlogsAndOnboarding(ctx: any): any {
  const {
    hotels,
    rawRooms,
    rawBookings,
    rawInvoices,
    onSelectHotel,
    onAddHotel,
    onUpdateSystemWebsite,
    setShowAddModal,
    activityFilter,
    getHotelStatus,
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
    setOnboardingStep,
    setStepErrors,
    roomTier,
    setRoomTier,
    selectedPlan,
    setSelectedPlan,
    selectedTemplate,
    setDragActive,
    cmsConfig,
    setCmsConfig,
    blogsList,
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
  } = ctx;

  const persistUpdatedBlogs = (nextBlogs: WebsiteBlogPost[], extraFields?: Partial<SystemWebsiteConfig>) => {
    const nextConfig: SystemWebsiteConfig = {
      ...cmsConfig,
      ...extraFields,
      blogs: nextBlogs
    };
    setCmsConfig(nextConfig);
    onUpdateSystemWebsite(nextConfig);
    savePmsData({ systemWebsite: nextConfig });
    syncAllToSupabase({ systemWebsite: nextConfig }).catch(() => {});
  };

  // Client reviews are saved to the live site as soon as one is added or deleted (like blog posts). Before,
  // a new review stayed only on this screen until "Save", and the screen's regular refresh from the server
  // wiped it, so it vanished and never reached the website.
  const persistTestimonials = async (nextTestimonials: Testimonial[], successMessage: string) => {
    const nextConfig: SystemWebsiteConfig = { ...cmsConfig, testimonials: nextTestimonials };
    setCmsConfig(nextConfig);
    onUpdateSystemWebsite(nextConfig);
    savePmsData({ systemWebsite: nextConfig });
    try {
      const res = await syncAllToSupabase({ systemWebsite: nextConfig });
      if (res && res.success) showToast(successMessage, 'success');
      else showToast(res?.error || 'Could not save the review to the server. Please press Save.', 'error');
    } catch (e: any) {
      showToast(e?.message || 'Could not save the review to the server. Please press Save.', 'error');
    }
  };

  const handleOpenAddBlog = () => {
    setEditingBlogId(null);
    setBlogTitle('');
    setBlogSlug('');
    setBlogCategory('Hospitality & PMS');
    setBlogAuthor('DirectStay Editorial Desk');
    setBlogPublishedAt(getTodayIst());
    setBlogReadTime('4 min read');
    setBlogImageUrl('');
    setBlogFeaturedImageAlt('');
    setBlogSummary('');
    setBlogContent('');
    setBlogTagsText('');
    setBlogStatus('published');
    setBlogScheduledAt('');
    setBlogPublished(true);
    setBlogSeo({
      seoTitle: '',
      metaDescription: '',
      canonicalUrl: '',
      focusKeyword: '',
      ogImage: '',
      imageAlt: '',
      robotsIndex: 'index',
      robotsFollow: 'follow',
    });
    setShowBlogModal(true);
  };

  const handleOpenEditBlog = (b: WebsiteBlogPost) => {
    setEditingBlogId(b.id);
    setBlogTitle(b.title);
    setBlogSlug(b.slug || '');
    setBlogCategory(b.category || 'Hospitality & PMS');
    setBlogAuthor(b.author || 'DirectStay Editorial Desk');
    setBlogPublishedAt(b.publishedAt || getTodayIst());
    setBlogReadTime(b.readTime || '4 min read');
    setBlogImageUrl(b.imageUrl || '');
    setBlogFeaturedImageAlt(b.featuredImageAlt || b.seo?.imageAlt || '');
    setBlogSummary(b.summary || '');
    setBlogContent(b.content || '');
    setBlogTagsText(Array.isArray(b.tags) ? b.tags.join(', ') : '');
    const st = b.status || (b.published !== false ? 'published' : 'draft');
    setBlogStatus(st);
    setBlogScheduledAt(b.scheduledAt || '');
    setBlogPublished(st === 'published');
    setBlogSeo({
      seoTitle: b.seo?.seoTitle || '',
      metaDescription: b.seo?.metaDescription || '',
      canonicalUrl: b.seo?.canonicalUrl || '',
      focusKeyword: b.seo?.focusKeyword || '',
      ogImage: b.seo?.ogImage || '',
      imageAlt: b.seo?.imageAlt || b.featuredImageAlt || '',
      robotsIndex: b.seo?.robotsIndex || 'index',
      robotsFollow: b.seo?.robotsFollow || 'follow',
    });
    setShowBlogModal(true);
  };

  const handleSaveBlog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!blogTitle.trim()) {
      showToast('Blog Title is required', 'warning');
      return;
    }
    const slug = (blogSlug.trim() || blogTitle.trim())
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const parsedTags = blogTagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const plainContent = blogContent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const summaryText = blogSummary.trim() || plainContent.slice(0, 160);
    const isLivePublished = blogStatus === 'published';
    const todayStr = getTodayIst();

    const blogPayload: Partial<WebsiteBlogPost> = {
      title: blogTitle.trim(),
      slug,
      category: blogCategory.trim() || 'Hospitality & PMS',
      tags: parsedTags,
      author: blogAuthor.trim() || 'DirectStay Editorial Desk',
      publishedAt: blogPublishedAt || todayStr,
      scheduledAt: blogStatus === 'scheduled' ? blogScheduledAt : '',
      status: blogStatus,
      readTime: blogReadTime.trim() || '4 min read',
      imageUrl: blogImageUrl.trim(),
      featuredImageAlt: blogFeaturedImageAlt.trim() || blogSeo.imageAlt?.trim() || '',
      summary: summaryText,
      content: blogContent.trim() || summaryText,
      published: isLivePublished,
      seo: {
        ...blogSeo,
        imageAlt: blogFeaturedImageAlt.trim() || blogSeo.imageAlt?.trim() || '',
      },
      updatedAt: todayStr,
    };

    let nextBlogs: WebsiteBlogPost[];
    if (editingBlogId) {
      nextBlogs = blogsList.map((b) =>
        b.id === editingBlogId ? { ...b, ...blogPayload } : b
      );
      showToast(`Blog "${blogTitle.trim()}" updated (${blogStatus}) with SEO metadata!`, 'success');
    } else {
      const newPost: WebsiteBlogPost = {
        id: `blog-${Date.now()}`,
        title: blogTitle.trim(),
        category: blogCategory.trim() || 'Hospitality & PMS',
        publishedAt: blogPublishedAt || todayStr,
        summary: summaryText,
        content: blogContent.trim() || summaryText,
        published: isLivePublished,
        ...blogPayload,
        imageUrl:
          blogImageUrl.trim() ||
          'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800&auto=format&fit=crop&q=80',
      };
      nextBlogs = [newPost, ...blogsList];
      showToast(`New blog "${blogTitle.trim()}" saved (${blogStatus})!`, 'success');
    }
    persistUpdatedBlogs(nextBlogs);
    setShowBlogModal(false);
  };

  const handleDeleteBlog = (id: string, title: string) => {
    if (!window.confirm(`Are you sure you want to delete blog post "${title}"?`)) return;
    const nextBlogs = blogsList.filter((b) => b.id !== id);
    persistUpdatedBlogs(nextBlogs);
    showToast(`Deleted blog post "${title}".`, 'info');
  };

  const handleTogglePublishBlog = (id: string) => {
    // Status follows the switch, so the sitemap and search pages agree with the list and the website.
    const nextBlogs = blogsList.map((b) => {
      if (b.id !== id) return b;
      const published = !b.published;
      return { ...b, published, status: published ? ('published' as const) : ('draft' as const), scheduledAt: published ? '' : b.scheduledAt };
    });
    persistUpdatedBlogs(nextBlogs);
    showToast('Updated blog publish status on Home Page.', 'success');
  };

  const handleBlogImageFileUpload = (file: File) => {
    if (!file) return;
    void readFileAsCompressedDataUrl(file)
      .then((dataUrl) => setBlogImageUrl(dataUrl))
      .catch(() => {});
  };

  // For adding custom testimonials
  const [newAuthor, setNewAuthor] = useState('');
  const [newHotelNameTestimonial, setNewHotelNameTestimonial] = useState('');
  const [newContent, setNewContent] = useState('');
  // 0 = no rating; a star rating is chosen only when the client gave one.
  const [newRating, setNewRating] = useState(0);

  const [saveSuccess, setSaveSuccess] = useState(false);

  // SaaS calculations across all tenants
  const totalHotels = hotels.length;
  const totalRoomsCount = rawRooms.length;
  const totalBookingsCount = rawBookings.length;
  
  // Aggregate revenue
  const totalRevenue = rawInvoices
    .filter(inv => inv.isPaid)
    .reduce((sum, inv) => sum + inv.finalAmount, 0);

  // SaaS Operations Dashboard Metrics & Calculations
  const totalHotelsCount = hotels.length;
  const activeHotelsCount = hotels.filter(h => h.subscriptionStatus === 'Active' && getHotelStatus(h) === 'Approved').length;
  const pendingApprovalsCount = hotels.filter(h => getHotelStatus(h) === 'Pending').length;
  const freeTrialCount = hotels.filter(h => h.subscriptionPlan === 'Trial').length;

  const getDaysLeft = (endDateStr?: string) => {
    if (!endDateStr) return -1;
    const end = new Date(endDateStr);
    const today = new Date();
    end.setHours(0,0,0,0);
    today.setHours(0,0,0,0);
    const diffTime = end.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  const membershipExpiringCount = hotels.filter(h => {
    if (h.subscriptionStatus !== 'Active') return false;
    const left = getDaysLeft(h.subscriptionEndDate);
    return left >= 0 && left <= 7;
  }).length;

  const expiredCount = hotels.filter(h => {
    return h.subscriptionStatus === 'Expired' || (h.subscriptionEndDate && getDaysLeft(h.subscriptionEndDate) < 0);
  }).length;

  const monthlyRevenueSum = hotels.reduce((sum, h) => {
    if (h.subscriptionStatus !== 'Active' || h.status !== 'Approved') return sum;
    if (h.subscriptionPlan === 'Monthly') return sum + 1899;
    if (h.subscriptionPlan === 'HalfYearly') return sum + Math.round(7999 / 6);
    if (h.subscriptionPlan === 'Yearly') return sum + Math.round(14000 / 12);
    return sum;
  }, 0);

  const totalRevenueSum = hotels.reduce((sum, h) => {
    if (h.subscriptionPlan === 'Trial') return sum;
    return sum + (h.subscriptionPrice || 0);
  }, 0);

  const totalPackagesSold = hotels.filter(h => h.subscriptionPlan !== 'Trial').length;

  const distTrial = hotels.filter(h => h.subscriptionPlan === 'Trial').length;
  const distMonthly = hotels.filter(h => h.subscriptionPlan === 'Monthly').length;
  const distHalfYearly = hotels.filter(h => h.subscriptionPlan === 'HalfYearly').length;
  const distYearly = hotels.filter(h => h.subscriptionPlan === 'Yearly').length;

  const allActivities = hotels.map((h) => {
    const status = getHotelStatus(h);
    const type = (
      status === 'Pending'
        ? 'Registration'
        : status === 'Suspended' || status === 'Rejected' || h.subscriptionStatus === 'Expired'
        ? 'Suspension'
        : h.subscriptionPlan !== 'Trial'
        ? 'Upgrade'
        : 'Approval'
    ) as 'Registration' | 'Approval' | 'Upgrade' | 'Renewal' | 'Suspension';
    return {
      id: `act-${h.id}`,
      hotelName: h.name,
      type,
      description:
        status === 'Pending'
          ? `Registered for ${h.subscriptionPlan} Plan (Room Cap: ${h.roomTierLimit || '1-10'})`
          : status === 'Suspended' || status === 'Rejected'
          ? `Property status set to ${status}`
          : `Active on ${h.subscriptionPlan} package (Room Cap: ${h.roomTierLimit || '1-10'})`,
      date: h.trialStartDate || getTodayIst(),
      time: '12:00',
      amount: h.subscriptionPrice ? `₹${Number(h.subscriptionPrice || 0).toLocaleString('en-IN')}` : undefined
    };
  });

  const filteredActivities = activityFilter === 'All' 
    ? allActivities 
    : allActivities.filter(act => act.type === activityFilter);

  const getHotelStats = (hotelId: string) => {
    const rooms = rawRooms.filter(r => r.hotelId === hotelId);
    const bookings = rawBookings.filter(b => b.hotelId === hotelId);
    const invoices = rawInvoices.filter(i => i.hotelId === hotelId && i.isPaid);

    const totalRooms = rooms.length;
    const occupiedRooms = rooms.filter(r => r.status === 'Occupied').length;
    const activeBookings = bookings.filter(b => b.status === 'Confirmed').length;
    const revenue = invoices.reduce((sum, inv) => sum + inv.finalAmount, 0);
    const occupancyRate = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;

    return { totalRooms, occupiedRooms, activeBookings, revenue, occupancyRate };
  };

  const handleAddHotelSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHotelName.trim()) return;

    const newId = `hotel-${Date.now()}`;
    const defaultLogo = newHotelLogo.trim() || 'https://images.unsplash.com/photo-1542038784456-1ea8e935640e?w=150&auto=format&fit=crop&q=60';
    
    // Calculate Plan prices
    let planPrice = 0;
    if (selectedPlan === 'Monthly') planPrice = 1899;
    if (selectedPlan === 'HalfYearly') planPrice = 7999;
    if (selectedPlan === 'Yearly') planPrice = 14000;

    const calculateEndDate = (plan: typeof selectedPlan) => {
      const d = new Date();
      if (plan === 'Trial') d.setDate(d.getDate() + 7);
      else if (plan === 'Monthly') d.setDate(d.getDate() + 30);
      else if (plan === 'HalfYearly') d.setDate(d.getDate() + 180);
      else if (plan === 'Yearly') d.setDate(d.getDate() + 365);
      return d.toISOString().split('T')[0];
    };

    const adminUser = newHotelUsername.trim() || 'admin';
    const adminPass = newHotelPassword.trim() || 'password';

    const newHotel: Hotel = {
      id: newId,
      name: newHotelName.trim(),
      address: newHotelAddress.trim() || 'Main Road',
      phoneNumber: newHotelPhone.trim() || '+91 98765 43210',
      emailAddress: newHotelEmail.trim() || `contact@${newHotelName.toLowerCase().replace(/\s+/g, '')}.com`,
      gstNumber: newHotelGst.trim() || '',
      website: newHotelWebsite.trim() || `www.${newHotelName.toLowerCase().replace(/\s+/g, '')}.com`,
      logoUrl: defaultLogo,
      status: 'Approved',
      subscriptionPlan: selectedPlan,
      subscriptionStatus: 'Active',
      subscriptionPrice: planPrice,
      trialStartDate: getTodayIst(),
      subscriptionEndDate: calculateEndDate(selectedPlan),
      roomTierLimit: roomTier,
      username: adminUser,
      password: adminPass,
      ownerUsername: `${adminUser}_owner`,
      ownerPassword: adminPass
    };

    onAddHotel(newHotel, selectedTemplate);
    
    // Clear form & close
    setNewHotelName('');
    setNewHotelAddress('');
    setNewHotelPhone('');
    setNewHotelEmail('');
    setNewHotelGst('');
    setNewHotelWebsite('');
    setNewHotelLogo('');
    setNewHotelUsername('');
    setNewHotelPassword('');
    setRoomTier('1-10');
    setSelectedPlan('Trial');
    setOnboardingStep(1);
    setStepErrors(null);
    setShowAddModal(false);
  };

  const handleLogoUpload = (file: File) => {
    if (!file) return;
    void readFileAsCompressedDataUrl(file)
      .then((dataUrl) => setNewHotelLogo(dataUrl))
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
      handleLogoUpload(e.dataTransfer.files[0]);
    }
  };

  const handleImpersonate = (hotelId: string) => {
    onSelectHotel(hotelId);
    try {
      sessionStorage.setItem('pms_hotel_id', hotelId);
      localStorage.setItem('pms_hotel_id', hotelId);
      localStorage.setItem('pms_role', 'SuperAdmin');
      const token = sessionStorage.getItem('pms_session_token') || localStorage.getItem('pms_session_token');
      if (token) {
        localStorage.setItem('pms_session_token', token);
        localStorage.setItem('pms_auth_token', token);
        localStorage.setItem('pms_authenticated', 'true');
      }
    } catch {}

    window.open(`/admin/dashboard?hotelId=${encodeURIComponent(hotelId)}&asAdmin=true`, '_blank');
  };

  return {
    persistUpdatedBlogs,
    persistTestimonials,
    handleOpenAddBlog,
    handleOpenEditBlog,
    handleSaveBlog,
    handleDeleteBlog,
    handleTogglePublishBlog,
    handleBlogImageFileUpload,
    newAuthor,
    setNewAuthor,
    newHotelNameTestimonial,
    setNewHotelNameTestimonial,
    newContent,
    setNewContent,
    newRating,
    setNewRating,
    saveSuccess,
    setSaveSuccess,
    totalHotels,
    totalRoomsCount,
    totalBookingsCount,
    totalRevenue,
    totalHotelsCount,
    activeHotelsCount,
    pendingApprovalsCount,
    freeTrialCount,
    getDaysLeft,
    membershipExpiringCount,
    expiredCount,
    monthlyRevenueSum,
    totalRevenueSum,
    totalPackagesSold,
    distTrial,
    distMonthly,
    distHalfYearly,
    distYearly,
    allActivities,
    filteredActivities,
    getHotelStats,
    handleAddHotelSubmit,
    handleLogoUpload,
    handleDrag,
    handleDrop,
    handleImpersonate,
  };
}
