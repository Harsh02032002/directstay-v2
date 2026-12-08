import React, { useState, useMemo, useEffect } from 'react';
import { Room, RoomStatus, CleaningStatus } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { useRbacMatrix, getRoleModulePermission } from '../../../../app/rbacPermissions';
import type { RoomManagementViewProps, CategoryConfig, AmenityItem, RoomCreationMode } from '../shared';
import { getHotelCategoriesStorageKey } from '../shared';

export function useRoomManagementState({ 
  rooms = [], 
  currentRole, 
  onUpdateRooms,
  maxRoomsLimit = 9999,
  packageName = 'Starter',
  bookings = [],
  onUpdateBookings,
  hotelSettings,
  onUpdateHotelSettings,
  auditLogs = [],
  onAddAuditLog,
  initialSubTab = 'dashboard',
  activeSubTab: propActiveSubTab,
  onSubTabChange,
}: RoomManagementViewProps): any {
  // Main Module Sub-Tab Navigation State
  const [localSubTab, setLocalSubTab] = useState<string>(initialSubTab);
  const activeSubTab = propActiveSubTab ?? localSubTab;
  const setActiveSubTab = (tab: string) => {
    setLocalSubTab(tab);
    if (onSubTabChange) onSubTabChange(tab);
  };
  const [qrModalRoom, setQrModalRoom] = useState<Room | null>(null);
  const [viewRoomDetails, setViewRoomDetails] = useState<Room | null>(null);

  // Common Search & Filters State
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [floorFilter, setFloorFilter] = useState<string>('All');
  const [blockedViewFilter, setBlockedViewFilter] = useState<'all_blocked_occupied' | 'Blocked' | 'Occupied'>('all_blocked_occupied');
  const [inlineNewFloor, setInlineNewFloor] = useState('');
  
  // Room Form Modal State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'add' | 'edit'>('add');
  const [isCustomCategoryMode, setIsCustomCategoryMode] = useState(false);
  const [roomLimitAlert, setRoomLimitAlert] = useState<string | null>(null);

  // Room Form Fields
  const [roomId, setRoomId] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [category, setCategory] = useState<string>('');
  const [rate, setRate] = useState<number>(0);
  const [status, setStatus] = useState<RoomStatus>('Available');
  const [cleaningStatus, setCleaningStatus] = useState<CleaningStatus>('Clean');
  const [baseOccupancy, setBaseOccupancy] = useState<number>(2);
  const [maxOccupancy, setMaxOccupancy] = useState<number>(3);
  const [extraPersonCharge, setExtraPersonCharge] = useState<number>(500);
  const [floor, setFloor] = useState<string>('1st Floor');
  const [bedType, setBedType] = useState<string>('King Size Bed');
  const [bedTypeTouched, setBedTypeTouched] = useState<boolean>(false);
  const [rateTouched, setRateTouched] = useState<boolean>(false);
  const [allowExtraBed, setAllowExtraBed] = useState<boolean>(true);
  const [selectedRoomAmenities, setSelectedRoomAmenities] = useState<string[]>([]);
  const [roomImages, setRoomImages] = useState<string>('');
  const [outOfOrderReason, setOutOfOrderReason] = useState('');
  const [formError, setFormError] = useState('');

  // Room Add Mode: 'single' | 'range' | 'bulk' (Multi-Floor)
  interface BulkDraftRoomRow {
    draftId: string;
    number: string;
    floor: string;
    category: string;
    rate: number;
    bedType?: string;
    customCategory?: boolean;
    customRate?: boolean;
    customBedType?: boolean;
  }
  const [addCreationMode, setAddCreationMode] = useState<RoomCreationMode>('single');
  const [rangeStartNum, setRangeStartNum] = useState<string>('101');
  const [rangeEndNum, setRangeEndNum] = useState<string>('105');
  const [bulkStartRoomNum, setBulkStartRoomNum] = useState<string>('101');
  const [bulkNumFloors, setBulkNumFloors] = useState<string>('3');
  const [bulkRoomsPerFloor, setBulkRoomsPerFloor] = useState<string>('5');
  const [bulkStartFloorNum, setBulkStartFloorNum] = useState<string>('1');
  const [bulkNumberingPattern, setBulkNumberingPattern] = useState<'floor_series' | 'sequential'>('floor_series');
  const [bulkDraftRows, setBulkDraftRows] = useState<BulkDraftRoomRow[]>([]);

  const formatFloorLabel = (floorIdx: number): string => {
    if (floorIdx <= 0) return 'Ground Floor';
    const mod100 = floorIdx % 100;
    const mod10 = floorIdx % 10;
    const suffix =
      mod100 >= 11 && mod100 <= 13
        ? 'th'
        : mod10 === 1
        ? 'st'
        : mod10 === 2
        ? 'nd'
        : mod10 === 3
        ? 'rd'
        : 'th';
    return `${floorIdx}${suffix} Floor`;
  };

  const knownFloorOptions = useMemo(() => {
    const savedCustom = Array.isArray(hotelSettings?.customFloors) && hotelSettings.customFloors.length > 0
      ? hotelSettings.customFloors.map((f) => String(f || '').trim()).filter(Boolean)
      : [
          'Ground Floor',
          '1st Floor',
          '2nd Floor',
          '3rd Floor',
          '4th Floor',
          '5th Floor',
        ];
    const fromRooms = rooms.map(r => String(r.floor || '').trim()).filter(Boolean);
    return Array.from(new Set([...savedCustom, ...fromRooms]));
  }, [rooms, hotelSettings?.customFloors]);

  const handlePersistCustomFloors = (nextFloors: string[]) => {
    const cleaned = Array.from(new Set(nextFloors.map((f) => String(f || '').trim()).filter(Boolean)));
    if (cleaned.length === 0) return;
    if (onUpdateHotelSettings && hotelSettings) {
      onUpdateHotelSettings({
        ...hotelSettings,
        customFloors: cleaned,
      });
    }
    if (onAddAuditLog) {
      onAddAuditLog('Custom Floors Updated', `Configured hotel floors: ${cleaned.join(', ')}`);
    }
  };

  const handleQuickAddCustomFloor = (rawLabel: string) => {
    const clean = String(rawLabel || '').trim();
    if (!clean) {
      showToast('Enter a floor name (e.g., Basement, Mezzanine, 6th Floor, Terrace).', 'warning');
      return;
    }
    if (knownFloorOptions.some((f) => f.toLowerCase() === clean.toLowerCase())) {
      setFloor(clean);
      setInlineNewFloor('');
      return;
    }
    handlePersistCustomFloors([...knownFloorOptions, clean]);
    setFloor(clean);
    setInlineNewFloor('');
    showToast(`Added "${clean}" to custom floors.`, 'success');
  };

  const generateRangeDraftRows = (
    startStr = rangeStartNum,
    endStr = rangeEndNum,
    floorLabel = floor,
    catLabel = category,
    rateVal = rate,
    bedVal = bedType
  ) => {
    const s = parseInt(startStr.replace(/\D/g, ''), 10);
    const e = parseInt(endStr.replace(/\D/g, ''), 10);
    if (Number.isNaN(s) || Number.isNaN(e) || s <= 0 || e < s) {
      setFormError('Please enter a valid numeric range (From Room No. must be ≤ To Room No.).');
      return;
    }
    const count = e - s + 1;
    if (count > 200) {
      setFormError('Maximum 200 rooms can be generated in one batch.');
      return;
    }
    setFormError('');
    const resolvedFloor = floorLabel.trim() || '1st Floor';
    const resolvedCat = catLabel.trim() || categories[0]?.name || 'Standard';
    const resolvedRate = Number(rateVal) || categories[0]?.rate || 2000;
    const resolvedBed = String(bedVal || '').trim() || 'King Size Bed';
    const rows: BulkDraftRoomRow[] = [];
    for (let n = s; n <= e; n++) {
      rows.push({
        draftId: `rng-${Date.now()}-${n}`,
        number: String(n),
        floor: resolvedFloor,
        category: resolvedCat,
        rate: resolvedRate,
        bedType: resolvedBed,
      });
    }
    setBulkDraftRows(rows);
  };

  const generateMultiFloorDraftRows = (
    startRoomStr = bulkStartRoomNum,
    floorsCountStr = bulkNumFloors,
    perFloorStr = bulkRoomsPerFloor,
    startFloorStr = bulkStartFloorNum,
    pattern = bulkNumberingPattern,
    catLabel = category,
    rateVal = rate,
    bedVal = bedType
  ) => {
    const baseRoom = parseInt(startRoomStr.replace(/\D/g, ''), 10);
    const numFloors = parseInt(floorsCountStr.replace(/\D/g, ''), 10);
    const perFloor = parseInt(perFloorStr.replace(/\D/g, ''), 10);
    const startFloor = parseInt(startFloorStr.replace(/[^0-9]/g, ''), 10);
    if (Number.isNaN(baseRoom) || baseRoom <= 0) {
      setFormError('Starting Room Number must be a positive number (e.g. 101).');
      return;
    }
    if (Number.isNaN(numFloors) || numFloors < 1 || numFloors > 50) {
      setFormError('Number of Floors must be between 1 and 50.');
      return;
    }
    if (Number.isNaN(perFloor) || perFloor < 1 || perFloor > 50) {
      setFormError('Rooms per Floor must be between 1 and 50.');
      return;
    }
    if (numFloors * perFloor > 250) {
      setFormError('Maximum 250 rooms can be generated in one batch.');
      return;
    }
    setFormError('');
    const safeStartFloor = Number.isNaN(startFloor) ? 1 : startFloor;
    const resolvedCat = catLabel.trim() || categories[0]?.name || 'Standard';
    const resolvedRate = Number(rateVal) || categories[0]?.rate || 2000;
    const resolvedBed = String(bedVal || '').trim() || 'King Size Bed';
    const rows: BulkDraftRoomRow[] = [];
    let seqCursor = baseRoom;
    for (let f = 0; f < numFloors; f++) {
      const floorNumber = safeStartFloor + f;
      const floorLabel = formatFloorLabel(floorNumber);
      const floorStartNum =
        pattern === 'floor_series'
          ? baseRoom + f * 100
          : seqCursor;
      for (let rIdx = 0; rIdx < perFloor; rIdx++) {
        const rmNum = pattern === 'floor_series' ? floorStartNum + rIdx : seqCursor++;
        rows.push({
          draftId: `blk-${Date.now()}-${f}-${rIdx}`,
          number: String(rmNum),
          floor: floorLabel,
          category: resolvedCat,
          rate: resolvedRate,
          bedType: resolvedBed,
        });
      }
    }
    setBulkDraftRows(rows);
  };

  // Extract Hotel ID for isolated persistence (prefer explicit hotelSettings.id so switching hotels is immediate even when rooms is empty)
  const activeHotelId = hotelSettings?.id || rooms[0]?.hotelId || 'hotel-1';

  // Master Amenities Library State (starts empty; derived from hotel rooms or added by admin)
  const [customAmenities, setCustomAmenities] = useState<AmenityItem[]>([]);
  const [deletedAmenityIds, setDeletedAmenityIds] = useState<string[]>([]);
  const amenities = React.useMemo<AmenityItem[]>(() => {
    const list: AmenityItem[] = [...customAmenities];
    rooms.forEach(r => {
      (Array.isArray(r.amenities) ? r.amenities : []).forEach(amName => {
        const cleanAm = String(amName || '').trim();
        const amId = `am-${cleanAm.toLowerCase().replace(/\s+/g, '-')}`;
        if (
          cleanAm &&
          !deletedAmenityIds.includes(amId) &&
          !list.some(a => String(a.name || '').toLowerCase() === cleanAm.toLowerCase())
        ) {
          list.push({
            id: amId,
            name: cleanAm,
            iconName: 'sparkles',
            category: 'Comfort',
            description: 'Room amenity'
          });
        }
      });
    });
    return list;
  }, [rooms, customAmenities, deletedAmenityIds]);

  const [newAmenityName, setNewAmenityName] = useState('');
  const [newAmenityCategory, setNewAmenityCategory] = useState('Comfort');
  const [newAmenityDesc, setNewAmenityDesc] = useState('');

  // Dynamic Room Categories (hotel-scoped in localStorage so categories/bed types never leak across properties)
  const loadHotelCategories = (hotelId: string): CategoryConfig[] => {
    try {
      if (typeof window === 'undefined') return [];
      const scoped = localStorage.getItem(getHotelCategoriesStorageKey(hotelId));
      if (scoped) {
        const parsed = JSON.parse(scoped);
        return Array.isArray(parsed) ? parsed : [];
      }
      return [];
    } catch {
      return [];
    }
  };
  const [customCategories, setCustomCategories] = useState<CategoryConfig[]>(() =>
    loadHotelCategories(activeHotelId)
  );
  const [deletedCategoryNames, setDeletedCategoryNames] = useState<string[]>([]);

  useEffect(() => {
    setCustomCategories(loadHotelCategories(activeHotelId));
    setDeletedCategoryNames([]);
  }, [activeHotelId]);

  const categories = React.useMemo<CategoryConfig[]>(() => {
    const list: CategoryConfig[] = [...customCategories];
    rooms.forEach(r => {
      const catName = String(r.category || '').trim();
      if (
        catName &&
        !deletedCategoryNames.some(dn => dn.toLowerCase() === catName.toLowerCase()) &&
        !list.some(b => String(b.name || '').trim().toLowerCase() === catName.toLowerCase())
      ) {
        list.push({
          name: catName,
          rate: Number(r.rate || 0),
          baseOcc: Number(r.baseOccupancy || 2),
          maxOcc: Number(r.maxOccupancy || 3),
          extra: Number(r.extraPersonCharge || 0),
          bedType: String(r.bedType || '').trim() || 'King Size Bed',
          defaultAmenities: Array.isArray(r.amenities) ? r.amenities : []
        });
      }
    });
    return list;
  }, [rooms, customCategories, deletedCategoryNames]);

  // Dynamic Pricing Rules State
  const [weekendMultiplier, setWeekendMultiplier] = useState<number>(15); // 15% surcharge
  const [peakSeasonMultiplier, setPeakSeasonMultiplier] = useState<number>(25); // 25% surcharge
  const [taxSlabs, setTaxSlabs] = useState<{ min: number; max: number; gst: number }[]>([
    { min: 0, max: 1000, gst: 0 },
    { min: 1001, max: 7500, gst: 12 },
    { min: 7501, max: 999999, gst: 18 }
  ]);

  // Room Module Settings State
  const [defaultCheckInTime, setDefaultCheckInTime] = useState(hotelSettings?.checkInTime || '12:00 PM');
  const [defaultCheckOutTime, setDefaultCheckOutTime] = useState(hotelSettings?.checkOutTime || '11:00 AM');
  const [earlyCheckInEnabled, setEarlyCheckInEnabled] = useState<boolean>(hotelSettings?.earlyCheckInEnabled === true);
  const [earlyCheckInType, setEarlyCheckInType] = useState<'hourly' | 'fixed'>(hotelSettings?.earlyCheckInType || 'hourly');
  const [earlyCheckInHourlyRate, setEarlyCheckInHourlyRate] = useState<number>(Number(hotelSettings?.earlyCheckInHourlyRate) || 0);
  const [earlyCheckInFixedRate, setEarlyCheckInFixedRate] = useState<number>(Number(hotelSettings?.earlyCheckInFixedRate) || 0);
  const [autoMarkDirtyOnCheckout, setAutoMarkDirtyOnCheckout] = useState(true);
  const [requireInspectionToClean, setRequireInspectionToClean] = useState(true);
  const [overbookingLimitPercent, setOverbookingLimitPercent] = useState(0);
  const [allowBackDatedCheckIn, setAllowBackDatedCheckIn] = useState(hotelSettings?.allowBackDatedCheckIn ?? false);
  const [allowBackDatedFoodBill, setAllowBackDatedFoodBill] = useState(hotelSettings?.allowBackDatedFoodBill ?? true);

  useEffect(() => {
    if (hotelSettings) {
      if (hotelSettings.checkInTime) setDefaultCheckInTime(hotelSettings.checkInTime);
      if (hotelSettings.checkOutTime) setDefaultCheckOutTime(hotelSettings.checkOutTime);
      if (hotelSettings.earlyCheckInEnabled !== undefined) setEarlyCheckInEnabled(Boolean(hotelSettings.earlyCheckInEnabled));
      if (hotelSettings.earlyCheckInType) setEarlyCheckInType(hotelSettings.earlyCheckInType);
      if (hotelSettings.earlyCheckInHourlyRate !== undefined) setEarlyCheckInHourlyRate(Number(hotelSettings.earlyCheckInHourlyRate) || 0);
      if (hotelSettings.earlyCheckInFixedRate !== undefined) setEarlyCheckInFixedRate(Number(hotelSettings.earlyCheckInFixedRate) || 0);
      if (hotelSettings.allowBackDatedCheckIn !== undefined) setAllowBackDatedCheckIn(hotelSettings.allowBackDatedCheckIn);
      if (hotelSettings.allowBackDatedFoodBill !== undefined) setAllowBackDatedFoodBill(hotelSettings.allowBackDatedFoodBill);
      if (hotelSettings.autoMarkDirtyOnCheckout !== undefined) setAutoMarkDirtyOnCheckout(hotelSettings.autoMarkDirtyOnCheckout);
    }
  }, [hotelSettings]);

  // Category Manager State
  const [newCatName, setNewCatName] = useState('');
  const [newCatRate, setNewCatRate] = useState<number>(0);
  const [newCatBaseOcc, setNewCatBaseOcc] = useState<number>(2);
  const [newCatMaxOcc, setNewCatMaxOcc] = useState<number>(4);
  const [newCatExtra, setNewCatExtra] = useState<number>(0);
  const [newCatBed, setNewCatBed] = useState('King Size Bed');
  const [catError, setCatError] = useState('');

  // Modal for Quick Status Change / Block Room
  const [selectedRoomForStatus, setSelectedRoomForStatus] = useState<Room | null>(null);
  const [blockReasonInput, setBlockReasonInput] = useState('');

  // Persist categories helper (strictly scoped per hotel)
  const saveCustomCategoriesToStore = (updatedList: CategoryConfig[]) => {
    setCustomCategories(updatedList);
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem(getHotelCategoriesStorageKey(activeHotelId), JSON.stringify(updatedList));
      }
    } catch {}
  };

  // Persist amenities helper
  const saveAmenitiesToStore = (updatedList: AmenityItem[]) => {
    setCustomAmenities(updatedList);
  };

  const [customAmenityInput, setCustomAmenityInput] = useState('');

  const handleAddCustomAmenityToRoom = () => {
    const trimmed = customAmenityInput.trim();
    if (!trimmed) return;
    if (!selectedRoomAmenities.includes(trimmed)) {
      setSelectedRoomAmenities(prev => [...prev, trimmed]);
    }
    const amId = `am-${trimmed.toLowerCase().replace(/\s+/g, '-')}`;
    if (!customAmenities.some(a => a.name.toLowerCase() === trimmed.toLowerCase())) {
      const newAm: AmenityItem = {
        id: amId,
        name: trimmed,
        category: 'Custom',
        iconName: 'Sparkles',
        description: 'Custom room amenity'
      };
      saveAmenitiesToStore([...customAmenities, newAm]);
    }
    setCustomAmenityInput('');
    showToast(`Added custom amenity: "${trimmed}"`, 'success');
  };

  // Restricted permissions check synced with RBAC Module Permissions Matrix
  const [rbacMatrix] = useRbacMatrix();
  const roomsPerm = getRoleModulePermission(rbacMatrix, currentRole, 'rooms');
  const isRestrictedRole = !roomsPerm.createEdit;
  const canDeleteRoom = roomsPerm.deleteCancel;

  return {
    rooms,
    currentRole,
    onUpdateRooms,
    maxRoomsLimit,
    packageName,
    bookings,
    onUpdateBookings,
    hotelSettings,
    onUpdateHotelSettings,
    auditLogs,
    onAddAuditLog,
    initialSubTab,
    propActiveSubTab,
    onSubTabChange,
    localSubTab,
    setLocalSubTab,
    activeSubTab,
    setActiveSubTab,
    qrModalRoom,
    setQrModalRoom,
    viewRoomDetails,
    setViewRoomDetails,
    search,
    setSearch,
    categoryFilter,
    setCategoryFilter,
    statusFilter,
    setStatusFilter,
    floorFilter,
    setFloorFilter,
    blockedViewFilter,
    setBlockedViewFilter,
    inlineNewFloor,
    setInlineNewFloor,
    isFormOpen,
    setIsFormOpen,
    formMode,
    setFormMode,
    isCustomCategoryMode,
    setIsCustomCategoryMode,
    roomLimitAlert,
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
    formError,
    setFormError,
    addCreationMode,
    setAddCreationMode,
    rangeStartNum,
    setRangeStartNum,
    rangeEndNum,
    setRangeEndNum,
    bulkStartRoomNum,
    setBulkStartRoomNum,
    bulkNumFloors,
    setBulkNumFloors,
    bulkRoomsPerFloor,
    setBulkRoomsPerFloor,
    bulkStartFloorNum,
    setBulkStartFloorNum,
    bulkNumberingPattern,
    setBulkNumberingPattern,
    bulkDraftRows,
    setBulkDraftRows,
    formatFloorLabel,
    knownFloorOptions,
    handlePersistCustomFloors,
    handleQuickAddCustomFloor,
    generateRangeDraftRows,
    generateMultiFloorDraftRows,
    activeHotelId,
    customAmenities,
    setCustomAmenities,
    deletedAmenityIds,
    setDeletedAmenityIds,
    amenities,
    newAmenityName,
    setNewAmenityName,
    newAmenityCategory,
    setNewAmenityCategory,
    newAmenityDesc,
    setNewAmenityDesc,
    customCategories,
    setCustomCategories,
    deletedCategoryNames,
    setDeletedCategoryNames,
    categories,
    weekendMultiplier,
    setWeekendMultiplier,
    peakSeasonMultiplier,
    setPeakSeasonMultiplier,
    taxSlabs,
    setTaxSlabs,
    defaultCheckInTime,
    setDefaultCheckInTime,
    defaultCheckOutTime,
    setDefaultCheckOutTime,
    earlyCheckInEnabled,
    setEarlyCheckInEnabled,
    earlyCheckInType,
    setEarlyCheckInType,
    earlyCheckInHourlyRate,
    setEarlyCheckInHourlyRate,
    earlyCheckInFixedRate,
    setEarlyCheckInFixedRate,
    autoMarkDirtyOnCheckout,
    setAutoMarkDirtyOnCheckout,
    requireInspectionToClean,
    setRequireInspectionToClean,
    overbookingLimitPercent,
    setOverbookingLimitPercent,
    allowBackDatedCheckIn,
    setAllowBackDatedCheckIn,
    allowBackDatedFoodBill,
    setAllowBackDatedFoodBill,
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
    setNewCatBed,
    catError,
    setCatError,
    selectedRoomForStatus,
    setSelectedRoomForStatus,
    blockReasonInput,
    setBlockReasonInput,
    saveCustomCategoriesToStore,
    saveAmenitiesToStore,
    customAmenityInput,
    setCustomAmenityInput,
    handleAddCustomAmenityToRoom,
    rbacMatrix,
    roomsPerm,
    isRestrictedRole,
    canDeleteRoom,
  };
}
