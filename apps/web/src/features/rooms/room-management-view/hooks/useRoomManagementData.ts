import React from 'react';
import { Room, RoomStatus, CleaningStatus } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import type { CategoryConfig, RoomCreationMode } from '../shared';
import { readFileAsCompressedDataUrl } from '../../../../shared/lib/imageCompression';

export function useRoomManagementData(ctx: any): any {
  const {
    rooms,
    onUpdateRooms,
    maxRoomsLimit,
    packageName,
    bookings,
    onAddAuditLog,
    setIsFormOpen,
    formMode,
    setFormMode,
    setIsCustomCategoryMode,
    setRoomLimitAlert,
    roomId,
    setRoomId,
    roomNumber,
    setRoomNumber,
    category,
    setCategory,
    rate,
    setRate,
    status,
    setStatus,
    cleaningStatus,
    setCleaningStatus,
    baseOccupancy,
    setBaseOccupancy,
    maxOccupancy,
    setMaxOccupancy,
    extraPersonCharge,
    setExtraPersonCharge,
    floor,
    setFloor,
    bedType,
    setBedType,
    bedTypeTouched,
    setBedTypeTouched,
    rateTouched,
    setRateTouched,
    allowExtraBed,
    setAllowExtraBed,
    selectedRoomAmenities,
    setSelectedRoomAmenities,
    roomImages,
    setRoomImages,
    outOfOrderReason,
    setOutOfOrderReason,
    setFormError,
    addCreationMode,
    setAddCreationMode,
    rangeStartNum,
    rangeEndNum,
    bulkStartRoomNum,
    bulkNumFloors,
    bulkRoomsPerFloor,
    bulkStartFloorNum,
    bulkNumberingPattern,
    bulkDraftRows,
    setBulkDraftRows,
    generateRangeDraftRows,
    generateMultiFloorDraftRows,
    activeHotelId,
    customCategories,
    setDeletedCategoryNames,
    categories,
    newCatName,
    setNewCatName,
    newCatRate,
    setNewCatRate,
    newCatBaseOcc,
    setNewCatBaseOcc,
    newCatMaxOcc,
    setNewCatMaxOcc,
    newCatExtra,
    setNewCatExtra,
    newCatBed,
    setCatError,
    setSelectedRoomForStatus,
    setBlockReasonInput,
    saveCustomCategoriesToStore,
  } = ctx;
  // --- Handlers for Add/Edit Room ---
  const handleEditRoomClick = (room: Room) => {
    setFormMode('edit');
    setIsCustomCategoryMode(false);
    setRoomId(room.id);
    setRoomNumber(String(room.number || '').trim());
    setCategory(String(room.category || '').trim());
    setRate(room.rate);
    setStatus(room.status);
    setCleaningStatus(room.cleaningStatus || 'Clean');
    setBaseOccupancy(room.baseOccupancy ?? 2);
    setMaxOccupancy(room.maxOccupancy ?? 3);
    setExtraPersonCharge(room.extraPersonCharge ?? 0);
    setFloor(String(room.floor || '').trim() || '1st Floor');
    setBedType(String(room.bedType || '').trim() || 'King Size Bed');
    setBedTypeTouched(true);
    setRateTouched(true);
    setAllowExtraBed(room.allowExtraBed !== false);
    setSelectedRoomAmenities(room.amenities || []);
    setRoomImages(room.images?.[0] || '');
    setOutOfOrderReason(room.outOfOrderReason || '');
    setFormError('');
    setIsFormOpen(true);
  };

  const openAddRoomModalWithMode = (initialMode: RoomCreationMode = 'single') => {
    if (rooms.length >= maxRoomsLimit) {
      setRoomLimitAlert(`Package Limit Reached: Your current plan (${packageName}) permits up to ${maxRoomsLimit} room units. Upgrade your package under Super Admin Hub to add more room entities.`);
      return;
    }
    setRoomLimitAlert(null);
    setFormMode('add');
    setAddCreationMode(initialMode);
    setIsCustomCategoryMode(categories.length === 0);
    setRoomId('');
    setRoomNumber('');
    setAllowExtraBed(true);
    setBedTypeTouched(false);
    setRateTouched(false);

    const defaultCat = categories[0]?.name || '';
    setCategory(defaultCat);

    const catConfig = categories.find(
      c => String(c.name || '').trim().toLowerCase() === String(defaultCat || '').trim().toLowerCase()
    );
    const initRate = catConfig ? catConfig.rate : 2000;
    const initBedType = String(catConfig?.bedType || '').trim() || 'King Size Bed';
    if (catConfig) {
      setRate(catConfig.rate);
      setBaseOccupancy(catConfig.baseOcc);
      setMaxOccupancy(catConfig.maxOcc);
      setExtraPersonCharge(catConfig.extra);
      setBedType(initBedType);
      setSelectedRoomAmenities(catConfig.defaultAmenities || []);
    } else {
      setRate(2000);
      setBaseOccupancy(2);
      setMaxOccupancy(3);
      setExtraPersonCharge(500);
      setBedType('King Size Bed');
      setSelectedRoomAmenities([]);
    }

    setStatus('Available');
    setCleaningStatus('Clean');
    setFloor('1st Floor');
    setRoomImages('');
    setOutOfOrderReason('');
    setFormError('');

    if (initialMode === 'range') {
      generateRangeDraftRows(rangeStartNum, rangeEndNum, '1st Floor', defaultCat || 'Standard', initRate, initBedType);
    } else if (initialMode === 'bulk') {
      generateMultiFloorDraftRows(
        bulkStartRoomNum,
        bulkNumFloors,
        bulkRoomsPerFloor,
        bulkStartFloorNum,
        bulkNumberingPattern,
        defaultCat || 'Standard',
        initRate,
        initBedType
      );
    } else {
      setBulkDraftRows([]);
    }
    setIsFormOpen(true);
  };

  const handleAddRoomClick = () => openAddRoomModalWithMode('single');
  const handleBulkAddRoomsClick = () => openAddRoomModalWithMode('bulk');

  const handleRoomImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('Please select a valid image file (JPG, PNG, WEBP).');
      return;
    }

    void readFileAsCompressedDataUrl(file)
      .then((compressedDataUrl) => setRoomImages(compressedDataUrl))
      .catch(() => {});
  };

  const handleSaveRoom = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    // --- BULK / RANGE SAVE PATH ---
    if (formMode === 'add' && (addCreationMode === 'range' || addCreationMode === 'bulk')) {
      if (bulkDraftRows.length === 0) {
        setFormError('No rooms in the list. Click "Generate Room List" first.');
        return;
      }
      if (baseOccupancy <= 0 || maxOccupancy <= 0) {
        setFormError('Occupancy values must be positive integers.');
        return;
      }
      if (baseOccupancy > maxOccupancy) {
        setFormError('Base occupancy cannot exceed maximum occupancy.');
        return;
      }
      const existingSet = new Set(rooms.map(r => String(r.number).trim()));
      const seenInBatch = new Set<string>();
      const dupInBatch: string[] = [];
      for (const row of bulkDraftRows) {
        const cleanNum = String(row.number || '').replace(/\D/g, '').trim();
        if (!cleanNum) {
          setFormError('Every row in the preview list must have a valid numeric Room Number (or remove blank rows).');
          return;
        }
        if (!existingSet.has(cleanNum)) {
          if (seenInBatch.has(cleanNum)) {
            dupInBatch.push(cleanNum);
          } else {
            seenInBatch.add(cleanNum);
          }
        }
      }
      if (dupInBatch.length > 0) {
        setFormError(`Duplicate room number(s) found in preview list: ${Array.from(new Set(dupInBatch)).join(', ')}. Please edit or remove duplicate rows before creating.`);
        return;
      }

      const validRoomsToAdd: Room[] = [];
      let skippedDuplicates = 0;

      for (const row of bulkDraftRows) {
        const cleanNum = String(row.number || '').replace(/\D/g, '').trim();
        if (existingSet.has(cleanNum)) {
          skippedDuplicates += 1;
          continue;
        }
        const rowFloor = String(row.floor || '').trim();
        if (!rowFloor) {
          setFormError(`Room ${cleanNum} is missing a Floor.`);
          return;
        }
        const rowCat = (row.category || category || 'Standard').trim();
        const rowRate = Number(row.rate) > 0 ? Number(row.rate) : Number(rate) || 0;
        const rowBedType = String(row.bedType || bedType || '').trim() || 'King Size Bed';
        if (!rowCat) {
          setFormError(`Room ${cleanNum} is missing a Category / Type.`);
          return;
        }
        if (rowRate <= 0) {
          setFormError(`Room ${cleanNum} must have a positive Base Price (₹).`);
          return;
        }
        validRoomsToAdd.push({
          id: `${activeHotelId}-${cleanNum}`,
          hotelId: activeHotelId,
          number: cleanNum,
          category: rowCat,
          rate: rowRate,
          status,
          cleaningStatus,
          baseOccupancy,
          maxOccupancy,
          extraPersonCharge,
          floor: rowFloor,
          bedType: rowBedType,
          allowExtraBed,
          amenities: selectedRoomAmenities,
          images: roomImages ? [roomImages] : [],
          outOfOrderReason: status === 'Out of Order' || status === 'Maintenance' || status === 'Blocked' ? outOfOrderReason : ''
        });
      }

      if (validRoomsToAdd.length === 0) {
        setFormError('All room numbers in the list already exist in your hotel registry.');
        return;
      }
      if (rooms.length + validRoomsToAdd.length > maxRoomsLimit) {
        setFormError(
          `Package Limit Exceeded: You can add at most ${Math.max(0, maxRoomsLimit - rooms.length)} more room(s) on your ${packageName} plan.`
        );
        return;
      }

      onUpdateRooms([...rooms, ...validRoomsToAdd]);
      const uniqueFloorsCount = new Set(validRoomsToAdd.map(r => r.floor)).size;
      if (onAddAuditLog) {
        onAddAuditLog(
          'Bulk Add Room Entities',
          `Added ${validRoomsToAdd.length} rooms across ${uniqueFloorsCount} floor(s): ${validRoomsToAdd.map(r => r.number).join(', ')}`
        );
      }
      showToast(
        `Added ${validRoomsToAdd.length} room${validRoomsToAdd.length === 1 ? '' : 's'} across ${uniqueFloorsCount} floor${uniqueFloorsCount === 1 ? '' : 's'}!${
          skippedDuplicates > 0 ? ` (${skippedDuplicates} existing duplicate skipped)` : ''
        }`,
        'success'
      );
      setBulkDraftRows([]);
      setIsFormOpen(false);
      return;
    }

    if (!roomNumber.trim()) {
      setFormError('Room number is required.');
      return;
    }

    if (!floor.trim()) {
      setFormError('Floor is required (e.g. Ground Floor, 1st Floor).');
      return;
    }

    if (!category.trim()) {
      setFormError('Room Category / Type is required.');
      return;
    }

    if (rate <= 0) {
      setFormError('Rate must be positive.');
      return;
    }

    if (baseOccupancy <= 0 || maxOccupancy <= 0) {
      setFormError('Occupancy values must be positive integers.');
      return;
    }

    if (baseOccupancy > maxOccupancy) {
      setFormError('Base occupancy cannot exceed maximum occupancy.');
      return;
    }

    const cleanRoomNumber = roomNumber.trim();
    const cleanFloor = floor.trim();
    const cleanCategory = category.trim();
    const cleanBedType = String(bedType || '').trim() || 'King Size Bed';

    const duplicate = rooms.find(r => String(r.number || '').trim() === cleanRoomNumber && r.id !== roomId);
    if (duplicate) {
      setFormError(`Room number ${cleanRoomNumber} is already occupied in the registry.`);
      return;
    }

    if (formMode === 'add') {
      const newRoom: Room = {
        id: `${activeHotelId}-${cleanRoomNumber}`,
        hotelId: activeHotelId,
        number: cleanRoomNumber,
        category: cleanCategory,
        rate,
        status,
        cleaningStatus,
        baseOccupancy,
        maxOccupancy,
        extraPersonCharge,
        floor: cleanFloor,
        bedType: cleanBedType,
        allowExtraBed,
        amenities: selectedRoomAmenities,
        images: roomImages ? [roomImages] : [],
        outOfOrderReason: status === 'Out of Order' || status === 'Maintenance' || status === 'Blocked' ? outOfOrderReason : ''
      };
      onUpdateRooms([...rooms, newRoom]);
      if (onAddAuditLog) onAddAuditLog('Add Room Entity', `Registered Room ${cleanRoomNumber} (${cleanCategory})`);
    } else {
      const updatedList = rooms.map(r => r.id === roomId ? { 
        ...r, 
        number: cleanRoomNumber, 
        category: cleanCategory,
        ...(r.type !== undefined ? { type: cleanCategory } : {}),
        rate,
        ...(r.price !== undefined ? { price: rate } : {}),
        status,
        cleaningStatus,
        baseOccupancy,
        maxOccupancy,
        extraPersonCharge,
        floor: cleanFloor,
        bedType: cleanBedType,
        allowExtraBed,
        amenities: selectedRoomAmenities,
        images: roomImages ? [roomImages] : [],
        outOfOrderReason: status === 'Out of Order' || status === 'Maintenance' ? outOfOrderReason : r.outOfOrderReason
      } : r);
      onUpdateRooms(updatedList);
      if (onAddAuditLog) onAddAuditLog('Update Room Entity', `Modified settings for Room ${cleanRoomNumber}`);
    }

    setIsFormOpen(false);
  };

  const handleDeleteRoom = (id: string, num: string) => {
    const targetRoom = rooms.find(r => r.id === id);
    if (targetRoom && targetRoom.status === 'Occupied') {
      showToast(`Cannot decommission Room ${num} while it is currently Occupied by an active guest. Please check out or transfer the guest first.`, 'error');
      return;
    }
    const activeReservation = bookings.find(
      b => b.roomNumber === num && b.status === 'Confirmed' && !b.isCheckedIn
    );
    if (activeReservation) {
      showToast(`Cannot decommission Room ${num} because it has an active Confirmed reservation (${activeReservation.id} for ${activeReservation.guestName}). Please reassign or cancel the reservation first.`, 'error');
      return;
    }
    if (confirm(`Are you absolutely sure you want to decommission Room ${num}?`)) {
      onUpdateRooms(rooms.filter(r => r.id !== id));
      if (onAddAuditLog) onAddAuditLog('Delete Room Entity', `Decommissioned Room ${num}`);
    }
  };

  // Quick Direct Room Status Change
  const handleUpdateRoomStatusDirect = (targetRoomId: string, newStatus: RoomStatus, newCleaningStatus?: CleaningStatus, reason?: string) => {
    const updated = rooms.map(r => {
      if (r.id === targetRoomId) {
        return {
          ...r,
          status: newStatus,
          cleaningStatus: newCleaningStatus || r.cleaningStatus || (newStatus === 'Dirty' ? 'Dirty' : 'Clean'),
          outOfOrderReason: reason !== undefined ? reason : r.outOfOrderReason
        };
      }
      return r;
    });
    onUpdateRooms(updated);
    setSelectedRoomForStatus(null);
    setBlockReasonInput('');
    if (onAddAuditLog) {
      const roomNum = rooms.find(r => r.id === targetRoomId)?.number;
      onAddAuditLog('Room Status Changed', `Room ${roomNum} status changed to ${newStatus}`);
    }
  };

  // --- Category Handlers ---
  const syncNonCustomBulkRows = (patch: { category?: string; rate?: number; bedType?: string }) => {
    if (formMode !== 'add' || (addCreationMode !== 'range' && addCreationMode !== 'bulk')) return;
    setBulkDraftRows((prev: any[]) =>
      prev.map((row) => ({
        ...row,
        ...(patch.category !== undefined && !row.customCategory ? { category: patch.category } : {}),
        ...(patch.rate !== undefined && patch.rate > 0 && !row.customRate ? { rate: patch.rate } : {}),
        ...(patch.bedType !== undefined && patch.bedType && !row.customBedType ? { bedType: patch.bedType } : {}),
      }))
    );
  };

  const handleCategoryChangeInForm = (catName: string) => {
    setCategory(catName);
    const catConfig = categories.find(
      c => String(c.name || '').trim().toLowerCase() === String(catName || '').trim().toLowerCase()
    );
    let resolvedBulkRate: number | undefined;
    let resolvedBulkBed: string | undefined;
    // Only prefill defaults in Add mode, and never overwrite Bed Type or Rate once the user explicitly selected them.
    if (formMode === 'add' && catConfig) {
      if (!rateTouched && catConfig.rate > 0) {
        setRate(catConfig.rate);
        resolvedBulkRate = catConfig.rate;
      }
      setBaseOccupancy(catConfig.baseOcc);
      setMaxOccupancy(catConfig.maxOcc);
      setExtraPersonCharge(catConfig.extra);
      if (!bedTypeTouched && catConfig.bedType) {
        setBedType(catConfig.bedType);
        resolvedBulkBed = catConfig.bedType;
      }
      if (catConfig.defaultAmenities) setSelectedRoomAmenities(catConfig.defaultAmenities);
    }
    syncNonCustomBulkRows({
      category: catName.trim() || undefined,
      rate: resolvedBulkRate,
      bedType: resolvedBulkBed,
    });
  };

  const handleCustomCategoryInputInForm = (catName: string) => {
    setCategory(catName);
    if (catName.trim()) {
      syncNonCustomBulkRows({ category: catName.trim() });
    }
  };

  const handleBedTypeChangeInForm = (nextBed: string) => {
    setBedType(nextBed);
    setBedTypeTouched(true);
    syncNonCustomBulkRows({ bedType: nextBed });
  };

  const handleRateChangeInForm = (nextRate: number) => {
    setRate(nextRate);
    setRateTouched(true);
    if (nextRate > 0) {
      syncNonCustomBulkRows({ rate: nextRate });
    }
  };

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    setCatError('');

    if (!newCatName.trim()) {
      setCatError('Category name is required.');
      return;
    }

    const trimmed = newCatName.trim();
    if (categories.some(c => c.name.toLowerCase() === trimmed.toLowerCase())) {
      setCatError('A category with this name already exists.');
      return;
    }

    const safeBaseOcc = Math.max(1, Number(newCatBaseOcc) || 1);
    const safeMaxOcc = Math.max(safeBaseOcc, Number(newCatMaxOcc) || safeBaseOcc);

    const newCat: CategoryConfig = {
      name: trimmed,
      rate: newCatRate,
      baseOcc: safeBaseOcc,
      maxOcc: safeMaxOcc,
      extra: newCatExtra,
      bedType: newCatBed,
      defaultAmenities: []
    };

    setDeletedCategoryNames(prev => prev.filter(n => n.toLowerCase() !== trimmed.toLowerCase()));
    const updated = [...customCategories.filter(c => c.name.toLowerCase() !== trimmed.toLowerCase()), newCat];
    saveCustomCategoriesToStore(updated);

    setNewCatName('');
    setNewCatRate(0);
    setNewCatBaseOcc(2);
    setNewCatMaxOcc(4);
    setNewCatExtra(0);
  };

  const handleUpdateCategoryPricing = (name: string, fields: Partial<CategoryConfig>) => {
    const existing = categories.find(c => c.name === name);
    if (!existing) return;
    const updatedCat = { ...existing, ...fields };
    const nextCustom = customCategories.some(c => c.name === name)
      ? customCategories.map(c => c.name === name ? updatedCat : c)
      : [...customCategories, updatedCat];
    saveCustomCategoriesToStore(nextCustom);
  };

  const handleDeleteCategory = (catName: string) => {
    const cleanTarget = String(catName || '').trim().toLowerCase();
    const roomsInCat = rooms.filter(r => String(r.category || '').trim().toLowerCase() === cleanTarget).length;
    if (roomsInCat > 0) {
      showToast(`Cannot delete category "${catName}" because ${roomsInCat} rooms are currently mapped to it.`, 'error');
      return;
    }
    if (confirm(`Delete category "${catName}"?`)) {
      setDeletedCategoryNames(prev => [...prev, catName]);
      const updated = customCategories.filter(c => String(c.name || '').trim().toLowerCase() !== cleanTarget);
      saveCustomCategoriesToStore(updated);
    }
  };

  const handleApplyCategoryToRooms = (catName: string) => {
    const cleanTarget = String(catName || '').trim().toLowerCase();
    const catConfig = categories.find(c => String(c.name || '').trim().toLowerCase() === cleanTarget);
    if (!catConfig) return;

    if (confirm(`Do you want to update standard pricing, occupancies and extra charges for all existing registered rooms belonging to the "${catName}" category?`)) {
      const updatedRooms = rooms.map(r => String(r.category || '').trim().toLowerCase() === cleanTarget ? {
        ...r,
        rate: catConfig.rate,
        baseOccupancy: catConfig.baseOcc,
        maxOccupancy: catConfig.maxOcc,
        extraPersonCharge: catConfig.extra,
        bedType: catConfig.bedType || r.bedType
      } : r);
      onUpdateRooms(updatedRooms);
      showToast(`Standardized all existing "${catName}" rooms in PMS registry.`, 'success');
    }
  };

  return {
    handleEditRoomClick,
    openAddRoomModalWithMode,
    handleAddRoomClick,
    handleBulkAddRoomsClick,
    handleRoomImageFileUpload,
    handleSaveRoom,
    handleDeleteRoom,
    handleUpdateRoomStatusDirect,
    handleCategoryChangeInForm,
    handleCustomCategoryInputInForm,
    handleBedTypeChangeInForm,
    handleRateChangeInForm,
    handleCreateCategory,
    handleUpdateCategoryPricing,
    handleDeleteCategory,
    handleApplyCategoryToRooms,
  };
}
