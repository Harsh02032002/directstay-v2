import { savePmsData, DEFAULT_HOTEL_SETTINGS } from '../../../data/dummyData';
import { appendAuditLogToCloud } from '../../../data/supabaseClient';
import { showToast } from '@directstay/shared/lib/toast';
import { deduplicateInvoicesByBooking, normalizeInvoiceConditions } from '@directstay/shared/billing/invoiceConditions';
import { Room, GuestCheckIn, HotelPolicy, AuditLog, HotelSettings, Hotel } from '@directstay/shared/types/pms';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useAppTenantStateAndHotels(ctx: any): any {
  const {
    hotels,
    packages,
    setHotels,
    selectedHotelId,
    setSelectedHotelId,
    loggedInUser,
    rawRooms,
    setRawRooms,
    rawBookings,
    setRawBookings,
    rawCheckins,
    setRawCheckins,
    rawInvoices,
    setRawInvoices,
    rawExpenses,
    setRawExpenses,
    rawHandovers,
    setRawHandovers,
    rawPolicies,
    setRawPolicies,
    rawWaterBottles,
    setRawWaterBottles,
    rawStaff,
    setRawStaff,
    rawAuditLogs,
    setRawAuditLogs,
    rawRoomVerifications,
    setRawRoomVerifications,
    rawInventoryProducts,
    rawInventoryCategories,
    rawInventorySuppliers,
    rawInventoryPurchases,
    rawInventoryStockMovements,
    rawPosItems,
    rawPosOrders,
    rawPettyCash,
    rawCashBankAccounts,
    rawFinanceVouchers,
    rawVendors,
    rawOwnerPayments,
    rawReimbursements,
    rawDailyClosings,
    rawLaundryItems,
    rawLaundryOrders,
    rawLostAndFoundItems,
    rawCleaningLogs,
    rawDeletedItems,
    rawTravelAgents,
    rawAgentCommissionPayments,
    rawPosAdvanceBookings,
    rawPosCategories,
    rawPosTables,
    rawLeaveRequests,
    currentRole,
    emitNotification,
  } = ctx;
  // Values produced by later hooks: read them at call time from the live context (see index.tsx).
  const live = ctx.__live;
  const handleAddAuditLogDirectly = (...args: any[]) => live.handleAddAuditLogDirectly(...args);

  // Compute active tenant's strictly isolated state (fallback to first hotel if SuperAdmin switched role without picking hotel)
  const effectiveTenantHotelId = selectedHotelId || hotels[0]?.id || '';
  const bookings = rawBookings.filter(b => b.hotelId === effectiveTenantHotelId || (!b.hotelId && effectiveTenantHotelId === hotels[0]?.id));
  const checkins: GuestCheckIn[] = (() => {
    const baseList = rawCheckins
      .filter(c => c.hotelId === effectiveTenantHotelId || (!c.hotelId && effectiveTenantHotelId === hotels[0]?.id))
      .map(c => {
        if (c.checkedOutDateTime) return c;
        const cSt = String(c.status || '').toLowerCase().replace(/[\s_-]/g, '');
        const matchedBkg = bookings.find(b => b.id === c.id || (c as any).bookingId === b.id);
        const bSt = String(matchedBkg?.status || '').toLowerCase().replace(/[\s_-]/g, '');
        const isAlreadyOut =
          cSt === 'checkedout' ||
          cSt === 'completed' ||
          cSt === 'cancelled' ||
          Boolean((c as any).isCheckedOut) ||
          Boolean(c.checkedOutBy) ||
          Boolean(
            matchedBkg &&
              (matchedBkg.isCompleted ||
                (matchedBkg as any).isCheckedOut ||
                bSt === 'checkedout' ||
                bSt === 'completed' ||
                bSt === 'cancelled') &&
              !(c as any).checkoutUndoneAt
          );
        if (!isAlreadyOut) return c;
        const fallbackOutIso = c.checkOutDate
          ? `${String(c.checkOutDate).slice(0, 10)}T11:00:00.000Z`
          : c.checkInDate
          ? `${String(c.checkInDate).slice(0, 10)}T11:00:00.000Z`
          : '2026-01-01T11:00:00.000Z';
        return {
          ...c,
          status: 'Checked Out' as any,
          checkedOutDateTime: fallbackOutIso,
        };
      });
    const list = [...baseList];
    const tenantRooms = rawRooms.filter(r => r.hotelId === effectiveTenantHotelId || (!r.hotelId && effectiveTenantHotelId === hotels[0]?.id));
    bookings.forEach(b => {
      const rawSt = String(b.status || '').toLowerCase();
      const isCheckedOut = Boolean(
        b.isCompleted || (b as any).isCheckedOut || rawSt === 'checked out' || rawSt === 'checkedout'
      );
      const isCheckedIn = Boolean(
        !isCheckedOut && b.status !== 'Cancelled' && (b.isCheckedIn || rawSt === 'checked in')
      );
      if (isCheckedIn) {
        const bNameNorm = String(b.guestName || (b as any).customerName || '').trim().toLowerCase();
        const exists = list.some(c => {
          if (c.id === b.id || (c as any).bookingId === b.id) return true;
          const cNameNorm = String(c.guestName || '').trim().toLowerCase();
          if (c.roomNumber === b.roomNumber && cNameNorm && cNameNorm === bNameNorm) {
            if (!c.checkedOutDateTime || !b.checkInDate || c.checkInDate === b.checkInDate) {
              return true;
            }
          }
          return false;
        });
        if (!exists) {
          const matchedRm = tenantRooms.find(r => r.number === b.roomNumber);
          list.push({
            id: b.id,
            hotelId: b.hotelId || effectiveTenantHotelId,
            guestName: b.guestName || (b as any).customerName || 'Guest',
            mobile: b.mobile || '',
            emailAddress: b.email || '',
            address: b.address || '',
            idType: 'Aadhaar',
            idNumber: b.aadhaarNumber || '',
            roomNumber:
              b.roomNumber ||
              (Array.isArray((b as any).roomNumbers) ? (b as any).roomNumbers[0] : '') ||
              '101',
            roomType: b.roomType || matchedRm?.category || 'Standard',
            roomRate:
              matchedRm?.rate ||
              (b.bookingAmount && b.nights
                ? Math.round(b.bookingAmount / Math.max(1, b.nights))
                : 2000),
            checkInDate: b.checkInDate,
            arrivalTime: (b as any).checkInTime || '12:00 PM',
            checkOutDate: b.checkOutDate,
            departureTime: '11:00 AM',
            numGuests: (Number(b.adults) || 2) + (Number(b.children) || 0),
            adults: Number(b.adults) || 2,
            children: Number(b.children) || 0,
            advanceAmount: Number(b.advanceAmount ?? (b as any).amountPaid) || 0,
            paymentMethod: b.paymentMethod || (b as any).paymentMode || 'Cash',
            status: 'Active',
            hasExtraBed: b.hasExtraBed,
            extraBedCount: b.extraBedCount,
            extraBedRate: b.extraBedRate,
            bookedRooms: b.bookedRooms,
            isGroupCheckIn: b.isGroupCheckIn,
            groupBookingId: b.groupBookingId,
          } as any);
        }
      }
    });
    return list;
  })();
  const rooms = rawRooms
    .filter(r => r.hotelId === effectiveTenantHotelId || (!r.hotelId && effectiveTenantHotelId === hotels[0]?.id))
    .map(r => {
      const hasActiveStay = checkins.some(
        c =>
          !c.checkedOutDateTime &&
          (c.roomNumber === r.number || (c.bookedRooms || []).some(br => br.roomNumber === r.number))
      );
      if (hasActiveStay) {
        return r.status === 'Occupied' ? r : { ...r, status: 'Occupied' as const };
      }
      if (r.status === 'Occupied') {
        return { ...r, status: 'Available' as const };
      }
      return r;
    });
  const invoices = deduplicateInvoicesByBooking(rawInvoices.filter(i => i.hotelId === effectiveTenantHotelId || (!i.hotelId && effectiveTenantHotelId === hotels[0]?.id)));
  const expenses = rawExpenses.filter(e => e.hotelId === effectiveTenantHotelId);
  const handovers = rawHandovers.filter(h => h.hotelId === effectiveTenantHotelId);
  const policies = rawPolicies.filter(p => p.hotelId === effectiveTenantHotelId);
  const waterBottles = rawWaterBottles.filter(
    w => w.hotelId === effectiveTenantHotelId || (!w.hotelId && (effectiveTenantHotelId === hotels[0]?.id || effectiveTenantHotelId === 'hotel-1'))
  );
  const staff = rawStaff.filter(s => s.hotelId === effectiveTenantHotelId);
  const roomVerifications = rawRoomVerifications.filter(v => v.hotelId === effectiveTenantHotelId);
  const pettyCash = rawPettyCash.filter(p => p.hotelId === effectiveTenantHotelId);
  const cashBankAccounts = rawCashBankAccounts.filter(a => a.hotelId === effectiveTenantHotelId);
  const vouchers = rawFinanceVouchers.filter(v => v.hotelId === effectiveTenantHotelId);
  const vendors = rawVendors.filter(v => v.hotelId === effectiveTenantHotelId);
  const ownerPayments = rawOwnerPayments.filter(o => o.hotelId === effectiveTenantHotelId);
  const reimbursements = rawReimbursements.filter(r => r.hotelId === effectiveTenantHotelId);
  const dailyClosings = rawDailyClosings.filter(d => d.hotelId === effectiveTenantHotelId);
  const auditLogs = currentRole === 'SuperAdmin'
    ? rawAuditLogs
    : rawAuditLogs.filter(
        a => !a.hotelId || a.hotelId === effectiveTenantHotelId || a.hotelId === 'GLOBAL' || a.hotelId === 'ALL' || a.hotelId === 'SUPERADMIN' || a.hotelId === 'hotel-1'
      );
  const deletedItems = currentRole === 'SuperAdmin'
    ? rawDeletedItems
    : rawDeletedItems.filter(
        d => !d.hotelId || d.hotelId === effectiveTenantHotelId || d.hotelId === 'hotel-1'
      );
  const laundryItems = rawLaundryItems.some(l => l.hotelId === effectiveTenantHotelId)
    ? rawLaundryItems.filter(l => l.hotelId === effectiveTenantHotelId)
    : rawLaundryItems.filter(l => !l.hotelId || l.hotelId === effectiveTenantHotelId);
  const laundryOrders = rawLaundryOrders.filter(l => l.hotelId === effectiveTenantHotelId);
  const lostAndFoundItems = rawLostAndFoundItems.filter(l => l.hotelId === effectiveTenantHotelId);
  const cleaningLogs = rawCleaningLogs.filter(c => c.hotelId === effectiveTenantHotelId);
  const travelAgents = rawTravelAgents.filter(
    a => a.hotelId === effectiveTenantHotelId || (!a.hotelId && effectiveTenantHotelId === hotels[0]?.id)
  );
  const agentCommissionPayments = rawAgentCommissionPayments.filter(
    p => p.hotelId === effectiveTenantHotelId || (!p.hotelId && effectiveTenantHotelId === hotels[0]?.id)
  );
  const posAdvanceBookings = rawPosAdvanceBookings.filter(
    fb => fb.hotelId === effectiveTenantHotelId || (!fb.hotelId && effectiveTenantHotelId === hotels[0]?.id)
  );
  const posCategories = rawPosCategories.filter(
    c => c.hotelId === effectiveTenantHotelId || (!c.hotelId && effectiveTenantHotelId === hotels[0]?.id)
  );
  const posTables = rawPosTables.filter(
    t => t.hotelId === effectiveTenantHotelId || (!t.hotelId && effectiveTenantHotelId === hotels[0]?.id)
  );
  const leaveRequests = rawLeaveRequests.filter(
    lr => lr.hotelId === effectiveTenantHotelId || (!lr.hotelId && effectiveTenantHotelId === hotels[0]?.id)
  );

  const activeHotel = hotels.find(h => h.id === selectedHotelId) || hotels[0];
  const hotelSettings: HotelSettings = activeHotel ? {
    id: activeHotel.id,
    dailySalesReportSchedule: activeHotel.dailySalesReportSchedule,
    logoUrl: activeHotel.logoUrl,
    name: activeHotel.name,
    address: activeHotel.address,
    gstNumber: activeHotel.gstNumber,
    phoneNumber: activeHotel.phoneNumber,
    emailAddress: activeHotel.emailAddress,
    website: activeHotel.website,
    checkInTime: activeHotel.checkInTime || '12:00 PM',
    checkOutTime: activeHotel.checkOutTime || '11:00 AM',
    earlyCheckInEnabled: activeHotel.earlyCheckInEnabled ?? false,
    earlyCheckInType: activeHotel.earlyCheckInType || 'hourly',
    earlyCheckInHourlyRate: activeHotel.earlyCheckInHourlyRate !== undefined ? Number(activeHotel.earlyCheckInHourlyRate) : 0,
    earlyCheckInFixedRate: activeHotel.earlyCheckInFixedRate !== undefined ? Number(activeHotel.earlyCheckInFixedRate) : 0,
    lateCheckOutEnabled: activeHotel.lateCheckOutEnabled ?? false,
    lateCheckOutType: activeHotel.lateCheckOutType || 'hourly',
    lateCheckOutHourlyRate: Number(activeHotel.lateCheckOutHourlyRate) || 0,
    lateCheckOutFixedRate: Number(activeHotel.lateCheckOutFixedRate) || 0,
    lateCheckOutPercent: Number(activeHotel.lateCheckOutPercent) || 0,
    timeZone: activeHotel.timeZone || 'Asia/Kolkata',
    dateFormat: activeHotel.dateFormat || 'DD/MM/YYYY',
    businessDate: activeHotel.businessDate || getTodayIst(),
    lastNightAuditAt: activeHotel.lastNightAuditAt,
    invoicePrefix: activeHotel.invoicePrefix || 'DS',
    nextInvoiceSequence: activeHotel.nextInvoiceSequence || 1,
    invoiceNumberingSettings: activeHotel.invoiceNumberingSettings,
    isGstEnabled: activeHotel.isGstEnabled ?? true,
    defaultGstRate: activeHotel.defaultGstRate ?? 5,
    foodGstRate: activeHotel.foodGstRate ?? 5,
    inHouseKitchenAvailable: activeHotel.inHouseKitchenAvailable,
    inHouseRestaurantAvailable: activeHotel.inHouseRestaurantAvailable,
    posOutletName: activeHotel.posOutletName,
    posA4InvoiceEnabled: activeHotel.posA4InvoiceEnabled ?? true,
    posDefaultInvoiceFormat: activeHotel.posDefaultInvoiceFormat ?? 'thermal',
    posFssaiNumber: activeHotel.posFssaiNumber,
    posLogoUrl: activeHotel.posLogoUrl,
    posRestaurantName: activeHotel.posRestaurantName,
    invoiceHeaderLayout: activeHotel.invoiceHeaderLayout,
    invoiceTagline: activeHotel.invoiceTagline,
    invoiceStateCode: activeHotel.invoiceStateCode,
    roomSacCode: activeHotel.roomSacCode,
    foodSacCode: activeHotel.foodSacCode,
    attendanceMode: activeHotel.attendanceMode,
    salaryRule: activeHotel.salaryRule,
    posPricesIncludeGst: activeHotel.posPricesIncludeGst ?? false,
    roomRateIncludesGst: activeHotel.roomRateIncludesGst ?? false,
    taxOnAncillary: activeHotel.taxOnAncillary ?? true,
    waterBottleEnabled: activeHotel.waterBottleEnabled ?? false,
    waterBottleRate: activeHotel.waterBottleRate !== undefined ? Number(activeHotel.waterBottleRate) : 20,
    grcPrefix: activeHotel.grcPrefix || 'GRC',
    nextGrcSequence: activeHotel.nextGrcSequence || 1,
    autoMarkDirtyOnCheckout: activeHotel.autoMarkDirtyOnCheckout ?? true,
    allowBackDatedCheckIn: activeHotel.allowBackDatedCheckIn ?? false,
    allowBackDatedFoodBill: activeHotel.allowBackDatedFoodBill ?? true,
    customFloors: Array.isArray(activeHotel.customFloors) ? activeHotel.customFloors : undefined,
    grcTerms: Array.isArray(activeHotel.grcTerms) ? activeHotel.grcTerms : undefined,
    placeOfSupply: activeHotel.placeOfSupply || '',
    panNumber: activeHotel.panNumber || '',
    gstSlabs: Array.isArray(activeHotel.gstSlabs) && activeHotel.gstSlabs.length > 0
      ? activeHotel.gstSlabs
      : [0, 5, 12, 18],
    invoiceConditions: normalizeInvoiceConditions(activeHotel.invoiceConditions, {
      isGstEnabled: activeHotel.isGstEnabled ?? true,
      defaultGstRate: activeHotel.defaultGstRate ?? 5
    })
  } : {
    ...DEFAULT_HOTEL_SETTINGS,
    timeZone: 'Asia/Kolkata',
    dateFormat: 'DD/MM/YYYY',
    businessDate: getTodayIst(),
    isGstEnabled: true,
    defaultGstRate: 5,
    foodGstRate: 5,
    gstSlabs: [0, 5, 12, 18],
    waterBottleEnabled: false,
    autoMarkDirtyOnCheckout: true,
    allowBackDatedCheckIn: false,
    invoiceConditions: normalizeInvoiceConditions(undefined, {
      isGstEnabled: true,
      defaultGstRate: 5
    })
  };

  // Onboard new SaaS property by Super Admin (automatically Approved & Active)
  const handleAddHotel = (inputHotel: Hotel, template: 'Boutique' | 'Luxury' | 'Budget') => {
    const incomingPhone = String(inputHotel.phoneNumber || '').replace(/\D/g, '').slice(-10);
    const incomingEmail = String(inputHotel.emailAddress || '').trim().toLowerCase();
    if (incomingPhone.length === 10) {
      const dupPhoneHotel = hotels.find(
        h => h.id !== inputHotel.id && String(h.phoneNumber || '').replace(/\D/g, '').slice(-10) === incomingPhone
      );
      if (dupPhoneHotel) {
        showToast(
          `Mobile number ${incomingPhone} is already registered with "${dupPhoneHotel.name}". Duplicate mobile numbers are not allowed.`,
          'error',
          'Duplicate Mobile Number'
        );
        return;
      }
    }
    if (incomingEmail) {
      const dupEmailHotel = hotels.find(
        h => h.id !== inputHotel.id && String(h.emailAddress || '').trim().toLowerCase() === incomingEmail
      );
      if (dupEmailHotel) {
        showToast(
          `Email ID "${incomingEmail}" is already registered with "${dupEmailHotel.name}". Duplicate email addresses are not allowed.`,
          'error',
          'Duplicate Email ID'
        );
        return;
      }
    }

    const adminUser = inputHotel.username || 'admin';
    const adminPass = inputHotel.password || 'password';
    const newHotel: Hotel = {
      ...inputHotel,
      status: 'Approved',
      subscriptionStatus: 'Active',
      username: adminUser,
      password: adminPass,
      ownerUsername: inputHotel.ownerUsername || `${adminUser}_owner`,
      ownerPassword: inputHotel.ownerPassword || adminPass
    };

    const updatedHotels = [...hotels, newHotel];
    setHotels(updatedHotels);
    setSelectedHotelId(newHotel.id);

    // Start new hotel with zero static rooms, staff, or policies
    const seedRooms: Room[] = [];
    const mergedRooms = [...rawRooms, ...seedRooms];
    setRawRooms(mergedRooms);

    const mergedStaff = [...rawStaff];
    setRawStaff(mergedStaff);

    const seedPolicies: HotelPolicy[] = [];
    const mergedPolicies = [...rawPolicies, ...seedPolicies];
    setRawPolicies(mergedPolicies);

    // Add Audit Log
    const actorUser = loggedInUser || 'SuperAdmin';
    const newLog: AuditLog = {
      id: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      hotelId: newHotel.id,
      action: 'Property Onboarded',
      performedBy: `${actorUser} (${currentRole})`,
      actorUsername: actorUser,
      actorRole: currentRole,
      outcome: 'success',
      details: `Onboarded & approved property "${newHotel.name}" with a ${template} inventory template.`,
      dateTime: new Date().toISOString()
    };
    setRawAuditLogs(prev => {
      const mergedLogs = [newLog, ...prev];
      savePmsData({
        hotels: updatedHotels,
        rooms: mergedRooms,
        staff: mergedStaff,
        policies: mergedPolicies,
        auditLogs: mergedLogs
      });
      return mergedLogs;
    });
    appendAuditLogToCloud({
      id: newLog.id,
      hotelId: newHotel.id,
      action: newLog.action,
      details: newLog.details
    }).catch(() => {});

    emitNotification({
      hotelId: 'SUPERADMIN',
      recipientRole: 'SuperAdmin',
      title: `Hotel Onboarded & Approved: ${newHotel.name}`,
      message: `${newHotel.name} was provisioned and approved on the ${newHotel.subscriptionPlan || 'Trial'} package (${template} template).`,
      type: 'registration',
      severity: 'success',
      linkPath: '/superadmin/hotels',
      entityId: newHotel.id,
      dedupeKey: `SUPERADMIN:registration:${newHotel.id}`,
    });
    emitNotification({
      hotelId: newHotel.id,
      recipientRole: 'All',
      title: `Property Activated: ${newHotel.name}`,
      message: `Welcome to DirectStay PMS. Your ${template} room inventory (${seedRooms.length} rooms) is active and approved.`,
      type: 'registration',
      severity: 'success',
      linkPath: '/hotelowner/property',
      entityId: newHotel.id,
      dedupeKey: `${newHotel.id}:registration:welcome`,
    });
    showToast(`Hotel "${newHotel.name}" created & auto-approved!`, 'success');
  };

  const handleDeleteHotel = (hotelId: string) => {
    const targetHotel = hotels.find(h => h.id === hotelId);
    // Remove hotel from list
    const updatedHotels = hotels.filter(h => h.id !== hotelId);
    setHotels(updatedHotels);
    savePmsData({ hotels: updatedHotels });

    // Remove operational records while preserving append-only audit logs
    const newRooms = rawRooms.filter(r => r.hotelId !== hotelId);
    const newBookings = rawBookings.filter(b => b.hotelId !== hotelId);
    const newCheckins = rawCheckins.filter(c => c.hotelId !== hotelId);
    const newInvoices = rawInvoices.filter(i => i.hotelId !== hotelId);
    const newExpenses = rawExpenses.filter(e => e.hotelId !== hotelId);
    const newHandovers = rawHandovers.filter(h => h.hotelId !== hotelId);
    const newPolicies = rawPolicies.filter(p => p.hotelId !== hotelId);
    const newWaterBottles = rawWaterBottles.filter(w => w.hotelId !== hotelId);
    const newStaff = rawStaff.filter(s => s.hotelId !== hotelId);
    const newRoomVerifications = rawRoomVerifications.filter(v => v.hotelId !== hotelId);

    setRawRooms(newRooms);
    setRawBookings(newBookings);
    setRawCheckins(newCheckins);
    setRawInvoices(newInvoices);
    setRawExpenses(newExpenses);
    setRawHandovers(newHandovers);
    setRawPolicies(newPolicies);
    setRawWaterBottles(newWaterBottles);
    setRawStaff(newStaff);
    setRawRoomVerifications(newRoomVerifications);

    savePmsData({
      rooms: newRooms,
      bookings: newBookings,
      checkins: newCheckins,
      invoices: newInvoices,
      expenses: newExpenses,
      handovers: newHandovers,
      policies: newPolicies,
      waterBottles: newWaterBottles,
      staff: newStaff,
      roomVerifications: newRoomVerifications
    });

    handleAddAuditLogDirectly(
      'Hotel Property Deleted',
      `Removed hotel property "${targetHotel?.name || hotelId}" (${hotelId}) from active platform registry.`,
      hotelId
    );

    if (selectedHotelId === hotelId) {
      setSelectedHotelId('hotel-1');
    }
    showToast('Hotel property removed', 'info');
  };


  const activeHotelObj = hotels.find(h => h.id === selectedHotelId) || hotels[0];
  const activePackageObj = packages.find(p => p.id === activeHotelObj?.packageId) || packages[0];
  const activeMaxRooms = activePackageObj?.maxRooms || 9999;
  const activePackageName = activePackageObj?.name || 'Starter';
  const tenantProds = rawInventoryProducts.filter(p => p.hotelId === effectiveTenantHotelId);
  const inventoryProducts = tenantProds.filter(
    p => !((p.id?.startsWith('inv-prod-water-') || p.sku === 'WATER-1L') && Number(p.currentStock || 0) === 0)
  );
  const inventoryCategories = rawInventoryCategories.some(c => c.hotelId === effectiveTenantHotelId)
    ? rawInventoryCategories.filter(c => c.hotelId === effectiveTenantHotelId)
    : rawInventoryCategories.filter(c => !c.hotelId || c.hotelId === effectiveTenantHotelId);
  const inventorySuppliers = rawInventorySuppliers.filter(s => s.hotelId === effectiveTenantHotelId);
  const inventoryPurchases = rawInventoryPurchases.filter(p => p.hotelId === effectiveTenantHotelId);
  const inventoryStockMovements = rawInventoryStockMovements.filter(m => m.hotelId === effectiveTenantHotelId);
  const posItems = rawPosItems.filter(i => i.hotelId === effectiveTenantHotelId);
  const posOrders = rawPosOrders.filter(o => o.hotelId === effectiveTenantHotelId);

  return {
    effectiveTenantHotelId,
    activeHotelObj,
    activeMaxRooms,
    activePackageName,
    inventoryProducts,
    inventoryCategories,
    inventorySuppliers,
    inventoryPurchases,
    inventoryStockMovements,
    posItems,
    posOrders,
    bookings,
    checkins,
    rooms,
    invoices,
    expenses,
    handovers,
    policies,
    waterBottles,
    staff,
    roomVerifications,
    pettyCash,
    cashBankAccounts,
    vouchers,
    vendors,
    ownerPayments,
    reimbursements,
    dailyClosings,
    auditLogs,
    deletedItems,
    laundryItems,
    laundryOrders,
    lostAndFoundItems,
    cleaningLogs,
    travelAgents,
    agentCommissionPayments,
    posAdvanceBookings,
    posCategories,
    posTables,
    leaveRequests,
    activeHotel,
    hotelSettings,
    handleAddHotel,
    handleDeleteHotel,
  };
}
