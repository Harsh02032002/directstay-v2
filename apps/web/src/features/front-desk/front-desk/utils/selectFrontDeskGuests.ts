import React from 'react';
import { WaterBottleRecord, AllocatedGuestService, ExtraCharge } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import type { createWaterBottleActions } from '../utils/createWaterBottleActions';

export function selectFrontDeskGuests(model: ReturnType<typeof createWaterBottleActions>) {
  const {
    currentRole, setNewServiceName, setNewServiceAmount, setCreateServiceReqId, setIsSavingService,
    savingServiceLockRef, setShowAddServiceModal, isSavingService, newServiceName, newServiceAmount,
    createServiceReqId, selectedHotelId, hotelSettings, loggedInUser, buildAuthHeaders,
    getActiveSessionToken, onUpdateWaterBottles, waterBottles, onAddAuditLog, occupiedRoomsWithStay,
    savedServices, setSelectedServiceRoomNo, setSelectedServiceId, setChargeServiceToGuest,
    setAllocateServiceReqId, setIsAllocatingService, allocatingServiceLockRef,
    setShowAllocateServiceModal, isAllocatingService, selectedServiceRoomNo, getActiveStayForRoom,
    selectedServiceId, selectedServiceConfig, allocateServiceReqId, chargeServiceToGuest, checkins,
    onUpdateCheckins, activeCheckins, inHouseSearch, matchesInHouseDate, checkoutSearch,
    matchesCheckoutDate, invoices, docSearch, docCategoryFilter,
  } = model;

  const handleOpenAddServiceModal = () => {
    if (currentRole === 'Housekeeping') {
      showToast('Only authorized Front Desk / Admin staff can add services.', 'error');
      return;
    }
    setNewServiceName('');
    setNewServiceAmount('');
    setCreateServiceReqId(`REQ-SRV-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
    setIsSavingService(false);
    savingServiceLockRef.current = false;
    setShowAddServiceModal(true);
  };

  const handleSaveNewService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingServiceLockRef.current || isSavingService) return;

    if (currentRole === 'Housekeeping') {
      showToast('Forbidden: Only authorized hotel staff can create services.', 'error');
      return;
    }

    const trimmedName = newServiceName.trim();
    if (!trimmedName) {
      showToast('Please enter a Service Name.', 'warning');
      return;
    }

    const parsedAmount = Number(newServiceAmount);
    if (newServiceAmount.trim() === '' || !Number.isFinite(parsedAmount) || parsedAmount < 0) {
      showToast('Please enter a valid non-negative Service Amount (₹).', 'warning');
      return;
    }

    savingServiceLockRef.current = true;
    setIsSavingService(true);

    const requestId = createServiceReqId || `REQ-SRV-${Date.now()}`;
    const currentHotelId =
      selectedHotelId ||
      hotelSettings?.id ||
      (typeof window !== 'undefined' && sessionStorage.getItem('pms_hotel_id')) ||
      'hotel-1';
    const roundedAmount = parseFloat(parsedAmount.toFixed(2));
    const nowIso = new Date().toISOString();
    const todayStr = nowIso.split('T')[0];
    const nowDisplay = nowIso.replace('T', ' ').substring(0, 16);
    const serviceId = `SRV-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const fallbackCatalogRecord: WaterBottleRecord = {
      id: serviceId,
      serviceId,
      requestId,
      hotelId: currentHotelId,
      recordType: 'service_catalog',
      serviceName: trimmedName,
      configuredAmount: roundedAmount,
      chargeAmount: roundedAmount,
      isChargeable: true,
      roomNumber: 'CATALOG',
      quantity: 0,
      date: todayStr,
      dateTime: nowDisplay,
      deliveredBy: loggedInUser || currentRole || 'Front Desk Staff'
    };

    try {
      let catalogRecord: WaterBottleRecord = fallbackCatalogRecord;
      try {
        const resp = await fetch('/api/guest-services', {
          method: 'POST',
          headers: buildAuthHeaders(),
          body: JSON.stringify({
            serviceName: trimmedName,
            amount: roundedAmount,
            hotelId: currentHotelId,
            requestId,
            token: getActiveSessionToken(),
            role: currentRole || 'Admin',
            username: loggedInUser || currentRole || 'Front Desk Staff'
          })
        });

        const data = await resp.json().catch(() => null);
        if (resp.ok && data?.success && data?.catalogRecord) {
          catalogRecord = { ...data.catalogRecord, hotelId: currentHotelId };
        } else if (resp.status === 400 || resp.status === 403 || resp.status === 409) {
          showToast(data?.error || 'Failed to save service.', 'error');
          savingServiceLockRef.current = false;
          setIsSavingService(false);
          return;
        }
      } catch {
        // Fallback to local state persistence (synced automatically via PMS state sync)
      }

      if (onUpdateWaterBottles && catalogRecord) {
        const exists = waterBottles.some(w => w.id === catalogRecord.id || (w.requestId && w.requestId === requestId));
        if (!exists) {
          onUpdateWaterBottles([catalogRecord, ...waterBottles]);
        }
      }

      onAddAuditLog(
        'Service Added',
        `Added guest service "${catalogRecord.serviceName}" with configured amount ₹${catalogRecord.configuredAmount}`
      );
      showToast(`Service "${catalogRecord.serviceName}" (₹${catalogRecord.configuredAmount}) saved!`, 'success');
      setShowAddServiceModal(false);
      setNewServiceName('');
      setNewServiceAmount('');
    } finally {
      savingServiceLockRef.current = false;
      setIsSavingService(false);
    }
  };

  // 2. Allocate Service to an Occupied Room
  const handleOpenAllocateServiceModal = (roomNo?: unknown) => {
    if (currentRole === 'Housekeeping') {
      showToast('Only authorized Front Desk / Admin staff can allocate services.', 'error');
      return;
    }
    const presetRoom = typeof roomNo === 'string' ? roomNo : '';
    const defaultRoom = presetRoom || occupiedRoomsWithStay[0]?.number || '';
    const defaultSrv = savedServices[0]?.id || '';
    setSelectedServiceRoomNo(defaultRoom);
    setSelectedServiceId(defaultSrv);
    setChargeServiceToGuest(false);
    setAllocateServiceReqId(`REQ-ALLOC-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
    setIsAllocatingService(false);
    allocatingServiceLockRef.current = false;
    setShowAllocateServiceModal(true);
  };

  const handleAllocateServiceToRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    // Prevent duplicate charges if Save button is clicked multiple times
    if (allocatingServiceLockRef.current || isAllocatingService) return;

    if (currentRole === 'Housekeeping') {
      showToast('Forbidden: Only authorized hotel staff can allocate services.', 'error');
      return;
    }

    if (!selectedServiceRoomNo) {
      showToast('Please select an occupied room.', 'warning');
      return;
    }

    const activeStay = getActiveStayForRoom(selectedServiceRoomNo);
    if (!activeStay) {
      showToast(`Room ${selectedServiceRoomNo} does not have an active guest stay.`, 'error');
      return;
    }

    if (!selectedServiceId || !selectedServiceConfig) {
      showToast('Please select a saved service to allocate.', 'warning');
      return;
    }

    allocatingServiceLockRef.current = true;
    setIsAllocatingService(true);

    const requestId = allocateServiceReqId || `REQ-ALLOC-${Date.now()}`;
    const currentHotelId =
      selectedHotelId ||
      activeStay.hotelId ||
      hotelSettings?.id ||
      (typeof window !== 'undefined' && sessionStorage.getItem('pms_hotel_id')) ||
      'hotel-1';

    const authoritativeAmount = parseFloat(
      Number(selectedServiceConfig.configuredAmount ?? selectedServiceConfig.chargeAmount ?? 0).toFixed(2)
    );
    const authoritativeServiceName = String(selectedServiceConfig.serviceName || 'Room Service').trim();
    const shouldChargeGuest = Boolean(chargeServiceToGuest);
    const chargedAmount = shouldChargeGuest ? authoritativeAmount : 0;
    const nowIso = new Date().toISOString();
    const todayStr = nowIso.split('T')[0];
    const nowDisplay = nowIso.replace('T', ' ').substring(0, 16);
    const fallbackAllocId = `SALLOC-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    let allocation: AllocatedGuestService = {
      id: fallbackAllocId,
      requestId,
      hotelId: currentHotelId,
      serviceId: String(selectedServiceConfig.id),
      serviceName: authoritativeServiceName,
      configuredAmount: authoritativeAmount,
      chargedAmount,
      isChargeable: shouldChargeGuest,
      roomNumber: selectedServiceRoomNo,
      checkInId: String(activeStay.id),
      guestName: String(activeStay.guestName),
      allocatedBy: loggedInUser || currentRole || 'Front Desk Staff',
      dateTime: nowDisplay
    };

    let logRecord: WaterBottleRecord = {
      id: fallbackAllocId,
      requestId,
      hotelId: currentHotelId,
      recordType: 'service_allocation',
      serviceId: String(selectedServiceConfig.id),
      serviceName: authoritativeServiceName,
      configuredAmount: authoritativeAmount,
      chargeAmount: chargedAmount,
      isChargeable: shouldChargeGuest,
      roomNumber: selectedServiceRoomNo,
      checkInId: String(activeStay.id),
      guestName: String(activeStay.guestName),
      quantity: 0,
      date: todayStr,
      dateTime: nowDisplay,
      deliveredBy: loggedInUser || currentRole || 'Front Desk Staff'
    };

    let extraCharge: ExtraCharge | null = shouldChargeGuest
      ? {
          id: fallbackAllocId,
          category: 'Other',
          description: `${authoritativeServiceName} (Room ${selectedServiceRoomNo})`,
          amount: authoritativeAmount,
          dateTime: nowIso
        }
      : null;

    try {
      try {
        const resp = await fetch('/api/guest-services/allocate', {
          method: 'POST',
          headers: buildAuthHeaders(),
          body: JSON.stringify({
            roomNumber: selectedServiceRoomNo,
            serviceId: selectedServiceConfig.id,
            isChargeable: chargeServiceToGuest,
            hotelId: currentHotelId,
            requestId,
            token: getActiveSessionToken(),
            role: currentRole || 'Admin',
            username: loggedInUser || currentRole || 'Front Desk Staff'
          })
        });

        const data = await resp.json().catch(() => null);
        if (resp.ok && data?.success) {
          if (data.allocation) allocation = { ...data.allocation, hotelId: currentHotelId };
          if (data.logRecord) logRecord = { ...data.logRecord, hotelId: currentHotelId };
          if (data.extraCharge !== undefined) extraCharge = data.extraCharge;
        } else if (resp.status === 400 || resp.status === 403 || resp.status === 404 || resp.status === 409) {
          showToast(data?.error || 'Failed to allocate service to room.', 'error');
          if (!data?.duplicate) {
            allocatingServiceLockRef.current = false;
            setIsAllocatingService(false);
          }
          return;
        }
      } catch {
        // Fallback to local state persistence (synced automatically via PMS state sync)
      }

      // Update checkins state with the authoritative allocation & folio charge (added at most once)
      const updatedCheckins = checkins.map(c => {
        if (c.id === activeStay.id) {
          const prevAllocated = c.allocatedServices || [];
          const alreadyAllocated = prevAllocated.some(
            s => s.id === allocation.id || (s.requestId && s.requestId === requestId)
          );
          const nextAllocated = alreadyAllocated ? prevAllocated : [...prevAllocated, allocation];

          const prevExtras = c.extraCharges || [];
          const nextExtras =
            allocation.isChargeable && extraCharge && !prevExtras.some(ec => ec.id === extraCharge.id)
              ? [...prevExtras, extraCharge]
              : prevExtras;

          const nextPending =
            allocation.isChargeable && !alreadyAllocated
              ? parseFloat((Number(c.pendingAmount || 0) + Number(allocation.chargedAmount || 0)).toFixed(2))
              : c.pendingAmount;

          return {
            ...c,
            allocatedServices: nextAllocated,
            extraCharges: nextExtras,
            pendingAmount: nextPending
          };
        }
        return c;
      });

      onUpdateCheckins(updatedCheckins);

      if (onUpdateWaterBottles && logRecord) {
        const exists = waterBottles.some(w => w.id === logRecord.id || (w.requestId && w.requestId === requestId));
        if (!exists) {
          onUpdateWaterBottles([logRecord, ...waterBottles]);
        }
      }

      onAddAuditLog(
        'Room Service Allocated',
        `Allocated "${allocation.serviceName}" to Room ${allocation.roomNumber} (${allocation.guestName}) as ${
          allocation.isChargeable ? `Chargeable (₹${allocation.chargedAmount})` : 'Complimentary (₹0 charged)'
        }`
      );

      showToast(
        allocation.isChargeable
          ? `Allocated "${allocation.serviceName}" to Room ${allocation.roomNumber}. ₹${allocation.chargedAmount} added to ${allocation.guestName}'s folio.`
          : `Allocated "${allocation.serviceName}" to Room ${allocation.roomNumber} as Complimentary (₹0 charged).`,
        'success'
      );

      setShowAllocateServiceModal(false);
    } finally {
      allocatingServiceLockRef.current = false;
      setIsAllocatingService(false);
    }
  };

  // Filtered in-house stays
  const activeInHouseGuests = activeCheckins.filter(c => {
    const q = inHouseSearch.toLowerCase().trim();
    const gName = c.guestName || '';
    const rNo = c.roomNumber || '';
    const mob = c.mobile || '';
    const idStr = c.id || '';
    const matchesSearch =
      !q ||
      gName.toLowerCase().includes(q) ||
      rNo.toLowerCase().includes(q) ||
      mob.includes(q) ||
      idStr.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    return matchesInHouseDate(c.checkInDate, c.checkOutDate, Boolean(c.checkedOutDateTime));
  });

  // Filtered checkouts & pending departures for Departure Settlement Desk
  const filteredCheckoutGuests = activeCheckins.filter(guest => {
    const q = checkoutSearch.toLowerCase().trim();
    const gName = guest.guestName || '';
    const rNo = guest.roomNumber || '';
    const mob = guest.mobile || '';
    const idStr = guest.id || '';
    const matchesSearch =
      !q ||
      gName.toLowerCase().includes(q) ||
      rNo.toLowerCase().includes(q) ||
      mob.includes(q) ||
      idStr.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    return matchesCheckoutDate(guest.checkOutDate, guest.checkInDate);
  });

  // Filtered documents archive
  const documentRecords = [
    ...checkins.map(c => ({
      id: `DOC-GRC-${c.id}`,
      title: `Guest Registration Card (GRC)`,
      type: 'GRC',
      guestName: c.guestName,
      roomNumber: c.roomNumber,
      date: c.checkInDate,
      mobile: c.mobile,
      idProofType: c.idType || 'Aadhaar Card',
      idProofNumber: c.idNumber || c.aadhaarNumber || 'N/A',
      fileData: c.idProofFileData || c.aadhaarUploadData,
      source: c
    })),
    ...invoices.map(inv => ({
      id: `DOC-INV-${inv.id}`,
      title: `Tax Invoice ${inv.invoiceNumber}`,
      type: 'Tax Invoice',
      guestName: inv.guestName,
      roomNumber: inv.roomNumber || 'N/A',
      date: inv.dateCreated || inv.checkInDate || '',
      mobile: inv.guestMobile || 'N/A',
      idProofType: 'GST Invoice',
      idProofNumber: `Amount: ₹${inv.finalAmount || inv.subtotal || 0}`,
      fileData: undefined,
      source: inv
    }))
  ].filter(d => {
    const q = docSearch.toLowerCase();
    const matchesSearch = (d.guestName || '').toLowerCase().includes(q) ||
                          (d.roomNumber || '').toLowerCase().includes(q) ||
                          (d.title || '').toLowerCase().includes(q) ||
                          (d.id || '').toLowerCase().includes(q);
    const matchesCat = docCategoryFilter === 'All' || d.type === docCategoryFilter;
    return matchesSearch && matchesCat;
  });

  return {
    ...model,
    activeInHouseGuests, filteredCheckoutGuests, handleOpenAddServiceModal,
    handleOpenAllocateServiceModal, documentRecords, handleSaveNewService, handleAllocateServiceToRoom,
  };
}
