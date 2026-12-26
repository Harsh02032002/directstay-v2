import React, { useState } from 'react';
import { Hotel, SaaSPackage, PackageModulePermissions, SubscriptionInvoice } from '@directstay/shared/types/pms';
import { savePmsData } from '../../../../data/dummyData';
import { sha256 } from '@directstay/shared/lib/crypto';
import { DEFAULT_SAAS_PACKAGES_CATALOG } from '../../../subscription/MembershipRenewalCheckout';
import { showToast } from '@directstay/shared/lib/toast';
import { sendHotelActivatedEmail } from '../../../notifications/pmsEmailDispatcher';
import { syncAllToSupabase } from '../../../../data/supabaseClient';
import type { HotelAdminUser } from '../types';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useSuperAdminPackagesAndHotels(ctx: any): any {
  const {
    hotels,
    onUpdatePackages,
    onUpdateHotels,
    packagesList,
    setShowPackageModal,
    editingPackageId,
    setEditingPackageId,
  } = ctx;

  const [pkgFormName, setPkgFormName] = useState('');
  const [pkgFormTagline, setPkgFormTagline] = useState('');
  const [pkgFormBadge, setPkgFormBadge] = useState('Popular');
  const [pkgFormPriceMonthly, setPkgFormPriceMonthly] = useState(1999);
  const [pkgFormPriceYearly, setPkgFormPriceYearly] = useState(19999);
  const [pkgFormMaxRooms, setPkgFormMaxRooms] = useState(25);
  const [pkgFormDesc, setPkgFormDesc] = useState('');
  const [pkgFormModules, setPkgFormModules] = useState<PackageModulePermissions>({
    ota: false,          // OTA Channel Manager (Not for everyone)
    staff: true,         // Staff Management (Not for everyone)
    reports: true,
    cashHandover: true,
    expenses: true,
    invoices: true,
    policies: true,
    website: true,
    pos: true,
    inventory: true
  });

  const [assignPkgModal, setAssignPkgModal] = useState<SaaSPackage | null>(null);
  const [pkgToast, setPkgToast] = useState<string | null>(null);

  // Extended SaaS Package Management fields
  const [pkgFormGstRate, setPkgFormGstRate] = useState<number>(18);
  const [pkgFormRegularPriceYearly, setPkgFormRegularPriceYearly] = useState<number>(0);
  const [pkgFormDiscountLabel, setPkgFormDiscountLabel] = useState<string>('');
  const [pkgFormDurationDays, setPkgFormDurationDays] = useState<number>(365);
  const [pkgFormOtaLimit, setPkgFormOtaLimit] = useState<number>(0);
  const [pkgFormOtaLimitLabel, setPkgFormOtaLimitLabel] = useState<string>('');
  const [pkgFormFeaturesText, setPkgFormFeaturesText] = useState<string>('');
  const [pkgFormTrialEnabled, setPkgFormTrialEnabled] = useState<boolean>(true);
  const [pkgFormTrialDays, setPkgFormTrialDays] = useState<number>(7);
  const [pkgFormRenewalGraceDays, setPkgFormRenewalGraceDays] = useState<number>(7);
  const [pkgFormRenewalRulesText, setPkgFormRenewalRulesText] = useState<string>('');
  const [pkgFormIsActive, setPkgFormIsActive] = useState<boolean>(true);
  const [pkgFormIsPopular, setPkgFormIsPopular] = useState<boolean>(false);

  const handleOpenAddPackage = () => {
    setEditingPackageId(null);
    setPkgFormName('');
    setPkgFormTagline('');
    setPkgFormBadge('Annual Plan');
    setPkgFormPriceMonthly(599);
    setPkgFormPriceYearly(5999);
    setPkgFormRegularPriceYearly(0);
    setPkgFormDiscountLabel('');
    setPkgFormGstRate(18);
    setPkgFormDurationDays(365);
    setPkgFormMaxRooms(999);
    setPkgFormOtaLimit(0);
    setPkgFormOtaLimitLabel('');
    setPkgFormFeaturesText('Unlimited Rooms & Floors\nFront Desk, Check-In & Digital GRC\nGST Billing, Invoices & Daily Collection\nPOS Terminal & Reports');
    setPkgFormTrialEnabled(true);
    setPkgFormTrialDays(7);
    setPkgFormRenewalGraceDays(7);
    setPkgFormRenewalRulesText('Annual license renews for 365 days upon verified payment. Expired hotels retain all data safely.');
    setPkgFormIsActive(true);
    setPkgFormIsPopular(false);
    setPkgFormDesc('');
    setPkgFormModules({
      ota: false,
      staff: true,
      reports: true,
      cashHandover: true,
      expenses: true,
      invoices: true,
      policies: true,
      website: true,
      pos: true,
      inventory: true
    });
    setShowPackageModal(true);
  };

  const handleOpenEditPackage = (pkg: SaaSPackage) => {
    setEditingPackageId(pkg.id);
    setPkgFormName(pkg.name);
    setPkgFormTagline(pkg.tagline || '');
    setPkgFormBadge(pkg.badge || 'Popular');
    setPkgFormPriceMonthly(pkg.priceMonthly);
    setPkgFormPriceYearly(pkg.priceYearly);
    setPkgFormRegularPriceYearly(pkg.regularPriceYearly || 0);
    setPkgFormDiscountLabel(pkg.discountLabel || '');
    setPkgFormGstRate(pkg.gstRate ?? 18);
    setPkgFormDurationDays(pkg.durationDays ?? 365);
    setPkgFormMaxRooms(pkg.maxRooms);
    setPkgFormOtaLimit(pkg.otaLimit ?? (pkg.modules?.ota ? 10 : 0));
    setPkgFormOtaLimitLabel(pkg.otaLimitLabel || '');
    setPkgFormFeaturesText(Array.isArray(pkg.features) ? pkg.features.join('\n') : '');
    setPkgFormTrialEnabled(pkg.trialEnabled !== false);
    setPkgFormTrialDays(pkg.trialDays ?? 7);
    setPkgFormRenewalGraceDays(pkg.renewalGraceDays ?? 7);
    setPkgFormRenewalRulesText(pkg.renewalRulesText || '');
    setPkgFormIsActive(pkg.isActive !== false);
    setPkgFormIsPopular(Boolean(pkg.isPopular));
    setPkgFormDesc(pkg.description || '');
    setPkgFormModules(pkg.modules || {
      ota: false,
      staff: true,
      reports: true,
      cashHandover: true,
      expenses: true,
      invoices: true,
      policies: true,
      website: true,
      pos: true,
      inventory: true
    });
    setShowPackageModal(true);
  };

  const handleTogglePackageActive = (pkg: SaaSPackage) => {
    const nextActive = pkg.isActive === false;
    const updatedList = packagesList.map((p) =>
      p.id === pkg.id ? { ...p, isActive: nextActive } : p
    );
    if (onUpdatePackages) onUpdatePackages(updatedList);
    savePmsData({ packages: updatedList });
    syncAllToSupabase({ packages: updatedList }).catch(() => {});
    showToast(`Package "${pkg.name}" ${nextActive ? 'activated' : 'deactivated'} (existing hotel subscriptions preserved).`, 'success');
  };

  const handleLoadStandardDirectStayPackages = () => {
    const existingNames = new Set(packagesList.map((p) => String(p.name || '').trim().toLowerCase()));
    const toAdd = DEFAULT_SAAS_PACKAGES_CATALOG.filter(
      (def) => !existingNames.has(def.name.trim().toLowerCase())
    );
    if (toAdd.length === 0) {
      showToast('All standard DirectStay packages (Standard, Professional, Advanced — yearly and monthly) already exist.', 'info');
      return;
    }
    const updatedList = [...packagesList, ...toAdd];
    if (onUpdatePackages) onUpdatePackages(updatedList);
    savePmsData({ packages: updatedList });
    syncAllToSupabase({ packages: updatedList }).catch(() => {});
    showToast(`Added ${toAdd.length} DirectStay SaaS package(s) to database!`, 'success');
  };

  const ensurePasswordHash = (pw?: string, fallback?: string): string => {
    const val = (pw || '').trim();
    if (!val) return fallback || sha256('password123');
    if (/^[a-f0-9]{64}$/i.test(val)) return val;
    return sha256(val);
  };

  const handleSavePackage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgFormName.trim()) {
      showToast('Please enter a package name.', 'warning');
      return;
    }
    if (Number(pkgFormPriceMonthly) < 0 || Number(pkgFormPriceYearly) < 0) {
      showToast('Package prices cannot be negative.', 'warning');
      return;
    }
    if (Number(pkgFormMaxRooms) < 1) {
      showToast('Max room capacity must be at least 1.', 'warning');
      return;
    }

    const roomLabel = pkgFormMaxRooms >= 999 ? 'Unlimited Rooms' : `Up to ${pkgFormMaxRooms} Rooms`;
    const parsedFeatures = pkgFormFeaturesText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const regularYearly = Number(pkgFormRegularPriceYearly) || 0;
    const yearlyPrice = Number(pkgFormPriceYearly) || 0;
    const computedDiscount =
      regularYearly > yearlyPrice && regularYearly > 0
        ? Math.round(((regularYearly - yearlyPrice) / regularYearly) * 100)
        : 0;

    const newPkg: SaaSPackage = {
      id: editingPackageId || `pkg-${Date.now()}`,
      code: pkgFormName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name: pkgFormName.trim(),
      tagline: pkgFormTagline.trim(),
      badge: pkgFormBadge.trim(),
      priceMonthly: Number(pkgFormPriceMonthly) || 0,
      priceYearly: yearlyPrice,
      regularPriceYearly: regularYearly > 0 ? regularYearly : undefined,
      discountPercent: computedDiscount > 0 ? computedDiscount : undefined,
      discountLabel: pkgFormDiscountLabel.trim() || undefined,
      gstRate: Number(pkgFormGstRate) || 18,
      durationDays: Number(pkgFormDurationDays) || 365,
      maxRooms: Number(pkgFormMaxRooms) || 10,
      roomTierLabel: roomLabel,
      otaLimit: Number(pkgFormOtaLimit) || 0,
      otaLimitLabel:
        pkgFormOtaLimitLabel.trim() ||
        (pkgFormModules.ota
          ? Number(pkgFormOtaLimit) >= 999
            ? 'Growth Channel Manager (Unlimited)'
            : `OTA Sync up to ${pkgFormOtaLimit || pkgFormMaxRooms} Rooms`
          : 'Full PMS (No OTA Sync)'),
      description: pkgFormDesc.trim(),
      features: parsedFeatures,
      trialEnabled: pkgFormTrialEnabled,
      trialDays: Number(pkgFormTrialDays) || 7,
      renewalGraceDays: Number(pkgFormRenewalGraceDays) || 7,
      renewalRulesText: pkgFormRenewalRulesText.trim(),
      isActive: pkgFormIsActive,
      isPopular: pkgFormIsPopular,
      billingCycle: 'Yearly',
      modules: { ...pkgFormModules }
    };

    let updatedList: SaaSPackage[];
    if (editingPackageId) {
      updatedList = packagesList.map(p => p.id === editingPackageId ? newPkg : p);
    } else {
      updatedList = [...packagesList, newPkg];
    }

    if (onUpdatePackages) {
      onUpdatePackages(updatedList);
    }
    savePmsData({ packages: updatedList });
    syncAllToSupabase({ packages: updatedList }).catch(() => {});
    setShowPackageModal(false);
    setPkgToast(`✓ Package "${newPkg.name}" saved successfully!`);
    setTimeout(() => setPkgToast(null), 4000);
  };

  const handleDeletePackage = (pkgId: string, pkgName: string) => {
    if (!confirm(`Are you sure you want to delete package "${pkgName}"?`)) return;

    const assignedHotels = hotels.filter(h => h.packageId === pkgId);
    if (assignedHotels.length > 0) {
      if (!confirm(`Warning: ${assignedHotels.length} hotel properties are currently using "${pkgName}". Deleting this plan will reassign them to the default Starter plan. Proceed?`)) {
        return;
      }
      const remainingPkg = packagesList.find(p => p.id !== pkgId) || packagesList[0];
      if (onUpdateHotels) {
        const updatedHotels = hotels.map(h => {
          if (h.packageId === pkgId) {
            return {
              ...h,
              packageId: remainingPkg ? remainingPkg.id : undefined,
              subscriptionPrice: remainingPkg ? remainingPkg.priceMonthly : h.subscriptionPrice
            };
          }
          return h;
        });
        onUpdateHotels(updatedHotels);
      }
    }

    const updated = packagesList.filter(p => p.id !== pkgId);
    if (onUpdatePackages) {
      onUpdatePackages(updated);
    }
    savePmsData({ packages: updated });
    syncAllToSupabase({ packages: updated }).catch(() => {});
    setPkgToast(`✓ Package "${pkgName}" removed.`);
    setTimeout(() => setPkgToast(null), 4000);
  };

  const handleAssignPackageToHotel = (hotelId: string, pkg: SaaSPackage) => {
    if (!onUpdateHotels) return;
    const updated = hotels.map(h => {
      if (h.id === hotelId) {
        return {
          ...h,
          packageId: pkg.id,
          subscriptionPrice: pkg.priceMonthly
        };
      }
      return h;
    });
    onUpdateHotels(updated);
    setPkgToast(`✓ Successfully assigned package "${pkg.name}" to property.`);
    setTimeout(() => setPkgToast(null), 4000);
  };
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'All' | 'Assigned' | 'Unassigned' | 'Approved' | 'Pending'>('All');
  const [assignModalUser, setAssignModalUser] = useState<HotelAdminUser | null>(null);
  const [selectedAssignHotelId, setSelectedAssignHotelId] = useState<string>('');
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    name: '',
    username: '',
    password: '',
    email: '',
    mobile: '',
    hotelId: ''
  });
  const [editingUser, setEditingUser] = useState<HotelAdminUser | null>(null);
  const [editUserNewPassword, setEditUserNewPassword] = useState('');
  const [standaloneUsers, setStandaloneUsers] = useState<HotelAdminUser[]>([]);
  const updateStandaloneUsers = (updater: (prev: HotelAdminUser[]) => HotelAdminUser[]) => {
    setStandaloneUsers(prev => updater(prev));
  };
  const [userActionToast, setUserActionToast] = useState<string | null>(null);

  const getHotelStatus = (h: Hotel): 'Approved' | 'Pending' | 'Suspended' | 'Rejected' => {
    return h.status || 'Approved';
  };

  const handleUpdateStatus = (hotelId: string, newStatus: 'Approved' | 'Pending' | 'Rejected' | 'Suspended') => {
    const targetHotel = hotels.find(h => h.id === hotelId);
    const targetEmail = (targetHotel?.emailAddress || '').trim().toLowerCase();
    const targetUser = (targetHotel?.username || '').trim().toLowerCase();
    const targetOwnerUser = (targetHotel?.ownerUsername || '').trim().toLowerCase();

    const updated = hotels.map(h => {
      const isDirectMatch = h.id === hotelId;
      const isDuplicatePendingForSameOwner =
        newStatus === 'Approved' &&
        (h.status || 'Approved') === 'Pending' &&
        ((targetEmail && (h.emailAddress || '').trim().toLowerCase() === targetEmail) ||
          (targetUser && targetUser !== 'admin' && (h.username || '').trim().toLowerCase() === targetUser) ||
          (targetOwnerUser && targetOwnerUser !== 'owner' && (h.ownerUsername || '').trim().toLowerCase() === targetOwnerUser));

      if (isDirectMatch || isDuplicatePendingForSameOwner) {
        return { 
          ...h, 
          status: newStatus,
          subscriptionStatus: newStatus === 'Approved' ? ('Active' as const) : h.subscriptionStatus
        };
      }
      return h;
    });
    if (onUpdateHotels) {
      onUpdateHotels(updated);
    }
    if (newStatus === 'Approved') {
      const msg = `✓ Hotel "${targetHotel?.name || 'Property'}" has been approved and activated!`;
      showToast(msg, 'success', 'Property Approved');
      setUserActionToast(msg);
      setTimeout(() => setUserActionToast(null), 5000);
      if (targetHotel?.emailAddress) {
        void sendHotelActivatedEmail({
          name: targetHotel.name || 'DirectStay Hotel',
          ownerName: targetHotel.ownerName || 'Hotel Owner',
          loginUrl: `${window.location.origin}/admin`,
          username: targetHotel.username || targetHotel.emailAddress,
          planName: targetHotel.subscriptionPlan || 'DirectStay SaaS Plan',
          recipientEmail: targetHotel.emailAddress,
        });
      }
    } else if (newStatus === 'Suspended') {
      const msg = `Hotel "${targetHotel?.name || 'Property'}" has been suspended.`;
      showToast(msg, 'warning', 'Property Suspended');
      setUserActionToast(msg);
      setTimeout(() => setUserActionToast(null), 5000);
    } else if (newStatus === 'Rejected') {
      const msg = `Hotel "${targetHotel?.name || 'Property'}" registration was rejected.`;
      showToast(msg, 'error', 'Property Rejected');
      setUserActionToast(msg);
      setTimeout(() => setUserActionToast(null), 5000);
    }
  };

  const handleApproveAllPending = () => {
    const pendingHotels = hotels.filter(h => getHotelStatus(h) === 'Pending');
    if (pendingHotels.length === 0) {
      showToast('No pending hotel requests to approve.', 'info');
      return;
    }
    const updated = hotels.map(h => {
      if (getHotelStatus(h) === 'Pending') {
        return { ...h, status: 'Approved' as const, subscriptionStatus: 'Active' as const };
      }
      return h;
    });
    if (onUpdateHotels) {
      onUpdateHotels(updated);
    }
    pendingHotels.forEach((h) => {
      if (h.emailAddress) {
        void sendHotelActivatedEmail({
          name: h.name || 'DirectStay Hotel',
          ownerName: h.ownerName || 'Hotel Owner',
          loginUrl: `${window.location.origin}/admin`,
          username: h.username || h.emailAddress,
          planName: h.subscriptionPlan || 'DirectStay SaaS Plan',
          recipientEmail: h.emailAddress,
        });
      }
    });
    const msg = `✓ All ${pendingHotels.length} pending hotel properties have been approved!`;
    showToast(msg, 'success', 'Bulk Approval Complete');
    setUserActionToast(msg);
    setTimeout(() => setUserActionToast(null), 5000);
  };

  const handleActivate = (hotelId: string) => {
    const targetHotel = hotels.find((h) => h.id === hotelId);
    const updated = hotels.map(h => {
      if (h.id === hotelId) {
        return { ...h, status: 'Approved' as const, subscriptionStatus: 'Active' as const };
      }
      return h;
    });
    if (onUpdateHotels) {
      onUpdateHotels(updated);
    }
    if (targetHotel?.emailAddress) {
      void sendHotelActivatedEmail({
        name: targetHotel.name || 'DirectStay Hotel',
        ownerName: targetHotel.ownerName || 'Hotel Owner',
        loginUrl: `${window.location.origin}/admin`,
        username: targetHotel.username || targetHotel.emailAddress,
        planName: targetHotel.subscriptionPlan || 'DirectStay SaaS Plan',
        recipientEmail: targetHotel.emailAddress,
      });
    }
  };

  // Subscription Renewal Approval & Invoice Generation State
  const [renewalModalHotel, setRenewalModalHotel] = useState<Hotel | null>(null);
  const [renewalSelectedPkgId, setRenewalSelectedPkgId] = useState<string>('');
  const [renewalSelectedPkgName, setRenewalSelectedPkgName] = useState<string>('Monthly Pro Package');
  const [renewalSelectedPlan, setRenewalSelectedPlan] = useState<'Trial' | 'Monthly' | 'HalfYearly' | 'Yearly'>('Monthly');
  const [renewalBaseAmount, setRenewalBaseAmount] = useState<number>(1899);
  const [renewalIncludeGst, setRenewalIncludeGst] = useState<boolean>(true);
  const [renewalPaymentMethod, setRenewalPaymentMethod] = useState<string>('UPI');
  const [renewalTxnRef, setRenewalTxnRef] = useState<string>('');
  const [renewalNotes, setRenewalNotes] = useState<string>('Payment verified and approved by Super Admin');
  const [viewingSubscriptionInvoice, setViewingSubscriptionInvoice] = useState<SubscriptionInvoice | null>(null);

  const sampleSubscriptionInvoice: SubscriptionInvoice = {
    id: 'SUB-INV-SAMPLE-001',
    invoiceNumber: 'DS-SUB-2026-0101',
    hotelId: hotels[0]?.id || 'hotel-1792867091162',
    hotelName: hotels.find((h) => h.id === 'hotel-1792867091162')?.name || hotels[0]?.name || 'Hotel Test 1',
    ownerName: hotels[0]?.ownerName || 'Harshdeep Singh (Proprietor)',
    hotelAddress: hotels[0]?.address || 'MG Road, Hospitality District, India',
    hotelPhone: hotels[0]?.phoneNumber || '+91 9464165010',
    hotelEmail: hotels[0]?.emailAddress || 'harshdeepbca503@gmail.com',
    hotelGst: hotels[0]?.gstNumber || '21AABCH1234F1Z5',
    packageName: '1-Year Enterprise Growth Package',
    subscriptionPlan: 'Yearly',
    roomCapacityLabel: 'Up to 30 Rooms (Full Property Suite)',
    includedModules: [
      'Front Desk & Walk-In Reservations',
      'GST Tax Invoices & Billing Engine',
      'POS Restaurant & Food Billing',
      'Inventory Store & Purchase Ledger',
      'Housekeeping, Laundry & Audit Trail',
      'Staff Roles & Shift Roster Workspace',
      'Daily Financial & Occupancy Reports',
      'Direct Booking Website CMS',
    ],
    validFrom: getTodayIst(),
    validUntil: new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0],
    baseAmount: 14000,
    gstRate: 18,
    gstAmount: 2520,
    cgstAmount: 1260,
    sgstAmount: 1260,
    totalAmount: 16520,
    paymentMethod: 'UPI / NEFT Bank Transfer',
    transactionReference: 'UTR62849102948',
    paymentStatus: 'Paid',
    approvedBy: 'Super Admin (DirectStay SaaS)',
    createdAt: getTodayIst(),
    notes: 'Annual Enterprise SaaS License verified & activated by Super Admin.',
  };


  return {
    pkgFormName,
    setPkgFormName,
    pkgFormTagline,
    setPkgFormTagline,
    pkgFormBadge,
    setPkgFormBadge,
    pkgFormPriceMonthly,
    setPkgFormPriceMonthly,
    pkgFormPriceYearly,
    setPkgFormPriceYearly,
    pkgFormMaxRooms,
    setPkgFormMaxRooms,
    pkgFormDesc,
    setPkgFormDesc,
    pkgFormModules,
    setPkgFormModules,
    assignPkgModal,
    setAssignPkgModal,
    pkgToast,
    setPkgToast,
    pkgFormGstRate,
    setPkgFormGstRate,
    pkgFormRegularPriceYearly,
    setPkgFormRegularPriceYearly,
    pkgFormDiscountLabel,
    setPkgFormDiscountLabel,
    pkgFormDurationDays,
    setPkgFormDurationDays,
    pkgFormOtaLimit,
    setPkgFormOtaLimit,
    pkgFormOtaLimitLabel,
    setPkgFormOtaLimitLabel,
    pkgFormFeaturesText,
    setPkgFormFeaturesText,
    pkgFormTrialEnabled,
    setPkgFormTrialEnabled,
    pkgFormTrialDays,
    setPkgFormTrialDays,
    pkgFormRenewalGraceDays,
    setPkgFormRenewalGraceDays,
    pkgFormRenewalRulesText,
    setPkgFormRenewalRulesText,
    pkgFormIsActive,
    setPkgFormIsActive,
    pkgFormIsPopular,
    setPkgFormIsPopular,
    handleOpenAddPackage,
    handleOpenEditPackage,
    handleTogglePackageActive,
    handleLoadStandardDirectStayPackages,
    ensurePasswordHash,
    handleSavePackage,
    handleDeletePackage,
    handleAssignPackageToHotel,
    userSearch,
    setUserSearch,
    userFilter,
    setUserFilter,
    assignModalUser,
    setAssignModalUser,
    selectedAssignHotelId,
    setSelectedAssignHotelId,
    showAddUserModal,
    setShowAddUserModal,
    newUserForm,
    setNewUserForm,
    editingUser,
    setEditingUser,
    editUserNewPassword,
    setEditUserNewPassword,
    standaloneUsers,
    setStandaloneUsers,
    updateStandaloneUsers,
    userActionToast,
    setUserActionToast,
    getHotelStatus,
    handleUpdateStatus,
    handleApproveAllPending,
    handleActivate,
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
    viewingSubscriptionInvoice,
    setViewingSubscriptionInvoice,
    sampleSubscriptionInvoice,
  };
}
