import React, { useState } from 'react';
import { Room, LaundryItemMaster, LaundryOrder, LostAndFoundItem, HousekeepingCleaningLog, GuestCheckIn, InventoryProduct, InventoryStockMovement, ExtraCharge, AllocatedGuestService } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import type { HousekeepingViewProps } from '../shared';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useHousekeepingState({
  rooms,
  onUpdateRooms,
  staff,
  bookings,
  checkins = [],
  onUpdateCheckins,
  hotelSettings,
  onUpdateHotelSettings,
  laundryItems,
  onUpdateLaundryItems,
  laundryOrders,
  onUpdateLaundryOrders,
  lostAndFoundItems,
  onUpdateLostAndFoundItems,
  cleaningLogs,
  onUpdateCleaningLogs,
  inventoryProducts = [],
  onUpdateInventoryProducts,
  inventoryStockMovements = [],
  onUpdateInventoryMovements,
  selectedHotelId,
  onAddAuditLog,
  currentRole = 'Admin',
  loggedInUser = 'System',
  subTab = 'room_cleaning',
  onSelectSubTab
}: HousekeepingViewProps): any {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'room_cleaning' | 'laundry' | 'lost_found' | 'reports' | 'settings'>(
    (subTab as any) || 'room_cleaning'
  );

  React.useEffect(() => {
    if (subTab && ['dashboard', 'room_cleaning', 'laundry', 'lost_found', 'reports', 'settings'].includes(subTab)) {
      setActiveTab(subTab as any);
    }
  }, [subTab]);

  // Room cleaning filter state
  const [roomFilter, setRoomFilter] = useState<'ALL' | 'Dirty' | 'Clean' | 'Inspecting' | 'Out of Order'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Modal states for Room Cleaning
  const [selectedRoomForChecklist, setSelectedRoomForChecklist] = useState<Room | null>(null);
  const [checklistItems, setChecklistItems] = useState<{ [key: string]: boolean }>({
    'Linens Changed': true,
    'Bathroom Disinfected': true,
    'Dusting & Vacuuming': true,
    'Restocked Amenities': true,
    'Mini Bar & Water checked': true
  });
  const [checklistNotes, setChecklistNotes] = useState('');
  const [assignedStaffInput, setAssignedStaffInput] = useState('');
  const [checklistSupplyProductId, setChecklistSupplyProductId] = useState('');
  const [checklistSupplyQty, setChecklistSupplyQty] = useState(1);

  // Supervisor inspection modal state
  const [selectedRoomForInspection, setSelectedRoomForInspection] = useState<Room | null>(null);
  const [inspectionResult, setInspectionResult] = useState<'Pass' | 'Fail'>('Pass');
  const [inspectionNotes, setInspectionNotes] = useState('');

  // Laundry states
  const [laundrySubTab, setLaundrySubTab] = useState<'orders' | 'master'>('orders');
  const [laundryOrderFilter, setLaundryOrderFilter] = useState<'ALL' | 'Guest Laundry' | 'Hotel Linen Laundry'>('ALL');
  const [isNewLaundryModalOpen, setIsNewLaundryModalOpen] = useState(false);
  const [customClothName, setCustomClothName] = useState('');
  const [customClothRate, setCustomClothRate] = useState('');
  const [customClothQty, setCustomClothQty] = useState(1);
  const [saveCustomClothToMaster, setSaveCustomClothToMaster] = useState(true);
  const [laundrySupplyProductId, setLaundrySupplyProductId] = useState('');
  const [laundrySupplyQty, setLaundrySupplyQty] = useState(1);
  const [newLaundryOrder, setNewLaundryOrder] = useState<{
    orderType: 'Guest Laundry' | 'Hotel Linen Laundry';
    roomNumber: string;
    guestName: string;
    items: { itemId: string; name?: string; unitPrice?: number; quantity: number }[];
    paymentStatus: 'Pending' | 'Billed to Room' | 'Paid' | 'Complimentary';
    deliveryStatus: 'Pending' | 'In Wash' | 'Ironing' | 'Ready for Delivery' | 'Delivered';
    notes: string;
    handledBy: string;
  }>({
    orderType: 'Guest Laundry',
    roomNumber: '',
    guestName: '',
    items: [],
    paymentStatus: 'Billed to Room',
    deliveryStatus: 'In Wash',
    notes: '',
    handledBy: loggedInUser
  });

  // Laundry Master edit state
  const [isEditingItemModal, setIsEditingItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState<LaundryItemMaster>({
    id: '',
    name: '',
    price: 0,
    category: 'Guest Garment',
    unit: 'piece'
  });

  // Lost & Found states
  const [lostFoundTab, setLostFoundTab] = useState<'active' | 'claimed'>('active');
  const [isNewLostItemModalOpen, setIsNewLostItemModalOpen] = useState(false);
  const [newLostItem, setNewLostItem] = useState<{
    itemName: string;
    category: 'Electronics' | 'Clothing' | 'Documents/Wallet' | 'Jewelry' | 'Toiletries' | 'Others';
    roomNumber: string;
    locationFound: string;
    foundByStaff: string;
    description: string;
    imagePath: string;
  }>({
    itemName: '',
    category: 'Electronics',
    roomNumber: '',
    locationFound: '',
    foundByStaff: loggedInUser,
    description: '',
    imagePath: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&q=80&w=300'
  });

  // Claim Modal state
  const [selectedItemForClaim, setSelectedItemForClaim] = useState<LostAndFoundItem | null>(null);
  const [claimGuestName, setClaimGuestName] = useState('');
  const [claimGuestMobile, setClaimGuestMobile] = useState('');
  const [claimNotes, setClaimNotes] = useState('');

  // Settings states
  const [autoMarkDirtyOnCheckout, setAutoMarkDirtyOnCheckout] = useState(hotelSettings?.autoMarkDirtyOnCheckout ?? true);
  const [requireInspectionToClean, setRequireInspectionToClean] = useState((hotelSettings as any)?.requireInspectionToClean ?? false);
  const [notifyGuestOnLaundryReady, setNotifyGuestOnLaundryReady] = useState(true);

  // Housekeeping staff list
  const hkStaff = staff.filter(s => s.department === 'Housekeeping' || (s as any).roleName === 'Housekeeping' || s.designation.toLowerCase().includes('housekeep') || s.designation.toLowerCase().includes('clean'));
  const availableStaffList = hkStaff.length > 0 ? hkStaff : staff;

  // Helper to resolve canonical Housekeeping status for a room
  const getRoomHkStatus = (r: Room): 'Clean' | 'Dirty' | 'Inspecting' | 'Out of Order' => {
    if ((r.cleaningStatus as string) === 'Out of Order' || (r.status as string) === 'Out of Order' || (r.status as string) === 'Maintenance') {
      return 'Out of Order';
    }
    if ((r.cleaningStatus as string) === 'Inspecting' || (r.cleaningStatus as string) === 'In Progress' || (r.status as string) === 'Cleaning') {
      return 'Inspecting';
    }
    if (r.cleaningStatus === 'Dirty' || r.status === 'Dirty') {
      return 'Dirty';
    }
    return 'Clean';
  };

  // --- STATS COMPUTATIONS ---
  const dirtyRoomsCount = rooms.filter(r => getRoomHkStatus(r) === 'Dirty').length;
  const cleanRoomsCount = rooms.filter(r => getRoomHkStatus(r) === 'Clean').length;
  const readyRoomsCount = rooms.filter(r => r.status === 'Available' && getRoomHkStatus(r) === 'Clean').length;
  const underCleaningCount = rooms.filter(r => getRoomHkStatus(r) === 'Inspecting').length;
  const outOfOrderRoomsCount = rooms.filter(r => getRoomHkStatus(r) === 'Out of Order').length;

  const totalLaundryOrders = laundryOrders.length;
  const pendingDeliveryOrders = laundryOrders.filter(o => o.deliveryStatus !== 'Delivered').length;
  const totalLaundryRevenue = laundryOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);

  const totalHkStaff = availableStaffList.length;
  const onDutyStaff = availableStaffList.filter(s => s.status === 'Active').length;

  // --- ROOM CLEANING HANDLERS ---
  const handleChangeRoomHkStatus = (
    roomNumber: string,
    targetStatus: 'Clean' | 'Dirty' | 'Inspecting' | 'Out of Order'
  ) => {
    const updatedRooms = rooms.map(r => {
      if (r.number !== roomNumber) return r;
      const isOccupied = r.status === 'Occupied';
      const isReserved = r.status === 'Reserved';
      let nextRoomStatus = r.status;

      if (targetStatus === 'Out of Order') {
        nextRoomStatus = isOccupied ? 'Occupied' : 'Out of Order';
      } else if (targetStatus === 'Dirty') {
        nextRoomStatus = isOccupied ? 'Occupied' : isReserved ? 'Reserved' : 'Dirty';
      } else if (targetStatus === 'Inspecting') {
        nextRoomStatus = isOccupied ? 'Occupied' : isReserved ? 'Reserved' : 'Dirty';
      } else if (targetStatus === 'Clean') {
        nextRoomStatus = isOccupied ? 'Occupied' : isReserved ? 'Reserved' : 'Available';
      }

      return {
        ...r,
        cleaningStatus: targetStatus as any,
        status: nextRoomStatus as any
      };
    });
    onUpdateRooms(updatedRooms);

    const logStatusMap: Record<typeof targetStatus, HousekeepingCleaningLog['status']> = {
      'Clean': 'Cleaned',
      'Dirty': 'Pending',
      'Inspecting': 'In Progress',
      'Out of Order': 'Pending'
    };

    const newLog: HousekeepingCleaningLog = {
      id: `cl-${Date.now()}`,
      roomNumber,
      assignedStaff: loggedInUser,
      assignedAt: new Date().toISOString(),
      ...(targetStatus === 'Clean' ? { cleanedAt: new Date().toISOString() } : {}),
      ...(targetStatus === 'Inspecting' ? { inspectedAt: new Date().toISOString(), inspectedBy: loggedInUser } : {}),
      status: logStatusMap[targetStatus],
      checklistCompleted: targetStatus === 'Clean' ? ['All Checklist Items Verified'] : [],
      notes: `Room status changed to ${targetStatus} by ${loggedInUser}`
    };
    onUpdateCleaningLogs([newLog, ...cleaningLogs]);
    onAddAuditLog('Housekeeping Status Updated', `Room #${roomNumber} status changed to "${targetStatus}" by ${loggedInUser}.`);
    showToast(`Room #${roomNumber} status updated to ${targetStatus}.`, 'success');
  };

  const handleAssignStaff = (roomNumber: string, staffName: string) => {
    const updatedRooms = rooms.map(r => r.number === roomNumber ? { ...r, cleaningStatus: 'In Progress' as const } : r);
    onUpdateRooms(updatedRooms);

    const newLog: HousekeepingCleaningLog = {
      id: `cl-${Date.now()}`,
      roomNumber,
      assignedStaff: staffName,
      assignedAt: new Date().toISOString(),
      status: 'In Progress',
      checklistCompleted: []
    };
    onUpdateCleaningLogs([newLog, ...cleaningLogs]);
    onAddAuditLog('Housekeeping Assign', `Assigned room ${roomNumber} to ${staffName} for cleaning.`);
    showToast(`Assigned Room #${roomNumber} to ${staffName}.`, 'success');
  };

  const handleMarkRoomReady = (roomNumber: string) => {
    handleChangeRoomHkStatus(roomNumber, 'Clean');
  };

  const currentHotelId =
    selectedHotelId ||
    (typeof window !== 'undefined' && sessionStorage.getItem('pms_hotel_id')) ||
    hotelSettings?.id ||
    'hotel-1';

  const activeCheckins = checkins.filter(
    c =>
      !c.checkedOutBy &&
      !c.checkedOutDateTime &&
      String((c as any).status || '').toLowerCase() !== 'checked out' &&
      String((c as any).status || '').toLowerCase() !== 'completed'
  );

  const getActiveStayForRoom = (roomNo: string): GuestCheckIn | undefined => {
    if (!roomNo) return undefined;
    return activeCheckins.find(
      c =>
        String(c.roomNumber).trim() === String(roomNo).trim() ||
        (c.bookedRooms || []).some(br => String(br.roomNumber).trim() === String(roomNo).trim())
    );
  };

  // Validate and deduct inventory supply product for housekeeping/laundry consumption
  const validateAndDeductInventorySupply = (
    productId: string,
    qtyToUse: number,
    referenceId: string,
    notes: string
  ): boolean => {
    if (!productId) return true;
    const reqQty = Math.max(0, Number(qtyToUse) || 0);
    if (reqQty <= 0) {
      showToast('Please enter a valid inventory supply quantity (> 0).', 'warning');
      return false;
    }
    const prod = inventoryProducts.find(p => p.id === productId);
    if (!prod) {
      showToast('Selected inventory supply product not found.', 'error');
      return false;
    }
    if (Number(prod.currentStock) < reqQty) {
      showToast(
        `Insufficient stock for "${prod.name}": available ${prod.currentStock} ${prod.unit}, required ${reqQty} ${prod.unit}.`,
        'error'
      );
      return false;
    }

    const nowIso = new Date().toISOString();
    const todayStr = nowIso.split('T')[0];
    const prevStock = Number(prod.currentStock) || 0;
    const newStock = Math.max(0, parseFloat((prevStock - reqQty).toFixed(2)));
    const minAlert = Number(prod.minStockAlert) || 0;
    const newStatus: InventoryProduct['status'] =
      newStock <= 0 ? 'Out of Stock' : newStock <= minAlert ? 'Low Stock' : 'In Stock';

    if (onUpdateInventoryProducts) {
      onUpdateInventoryProducts(
        inventoryProducts.map(p =>
          p.id === prod.id
            ? { ...p, currentStock: newStock, status: newStatus, lastUpdated: nowIso }
            : p
        )
      );
    }

    if (onUpdateInventoryMovements) {
      const movement: InventoryStockMovement = {
        id: `MOV-HK-${referenceId}-${prod.id}`,
        productId: prod.id,
        productName: prod.name,
        type: 'OUT',
        quantity: reqQty,
        previousStock: prevStock,
        newStock,
        date: todayStr,
        time: new Date().toLocaleTimeString(),
        referenceType: 'Housekeeping',
        referenceId,
        notes,
        performedBy: loggedInUser || currentRole || 'Housekeeping',
        hotelId: currentHotelId
      };
      onUpdateInventoryMovements([movement, ...inventoryStockMovements]);
    }
    return true;
  };

  // Sync a Guest Laundry order with the active guest stay folio (Room Bill -> EC-LND-*, Complimentary -> ₹0, Paid/Pending -> remove EC-LND-*)
  const syncLaundryOrderToGuestFolio = (order: LaundryOrder) => {
    if (!onUpdateCheckins || order.orderType !== 'Guest Laundry' || !order.roomNumber) return;

    const targetStay =
      checkins.find(c => c.id === (order.checkInId || order.checkinId)) ||
      getActiveStayForRoom(order.roomNumber);
    if (!targetStay) return;

    const chargeId = order.folioChargeId || `EC-LND-${order.id}`;
    const allocId = `ALLOC-LND-${order.id}`;
    const isRoomBill = order.paymentStatus === 'Billed to Room' || (order.paymentStatus as string) === 'Room Bill';
    const isComplimentary = order.paymentStatus === 'Complimentary';
    const amount = isComplimentary ? 0 : Math.max(0, Number(order.totalAmount) || 0);
    const itemsSummary = order.items.map(i => `${i.quantity}x ${i.name}`).join(', ');
    const nowTimeStr = new Date().toISOString().replace('T', ' ').substring(0, 16);

    const updatedCheckins = checkins.map(c => {
      if (c.id !== targetStay.id) return c;
      const prevExtras = c.extraCharges || [];
      const existingIdx = prevExtras.findIndex(
        ec => ec.id === chargeId || (ec.sourceType === 'laundry_order' && ec.sourceId === order.id)
      );
      const prevAllocated = c.allocatedServices || [];

      if (isRoomBill && amount > 0) {
        const newCharge: ExtraCharge = {
          id: chargeId,
          description: `Laundry Order #${order.orderNumber} (${itemsSummary})`,
          amount,
          date: order.date || getTodayIst(),
          dateTime: nowTimeStr,
          addedBy: order.handledBy || loggedInUser,
          sourceType: 'laundry_order',
          sourceId: order.id
        };
        let nextExtras: ExtraCharge[];
        let deltaPending = 0;
        if (existingIdx >= 0) {
          const oldAmt = Number(prevExtras[existingIdx].amount) || 0;
          deltaPending = amount - oldAmt;
          nextExtras = prevExtras.map((ec, i) => (i === existingIdx ? newCharge : ec));
        } else {
          deltaPending = amount;
          nextExtras = [...prevExtras, newCharge];
        }

        const allocEntry: AllocatedGuestService = {
          id: allocId,
          hotelId: currentHotelId,
          serviceId: order.id,
          serviceName: `Laundry #${order.orderNumber} (${itemsSummary})`,
          configuredAmount: amount,
          chargedAmount: amount,
          isChargeable: true,
          roomNumber: order.roomNumber,
          checkInId: c.id,
          guestName: c.guestName,
          allocatedBy: order.handledBy || loggedInUser,
          dateTime: nowTimeStr
        };
        const nextAllocated = prevAllocated.some(s => s.id === allocId)
          ? prevAllocated.map(s => (s.id === allocId ? allocEntry : s))
          : [...prevAllocated, allocEntry];

        return {
          ...c,
          extraCharges: nextExtras,
          allocatedServices: nextAllocated,
          pendingAmount: Math.max(0, parseFloat((Number(c.pendingAmount || 0) + deltaPending).toFixed(2)))
        };
      }

      // If Complimentary or Paid/Pending, remove any existing EC-LND-* from extraCharges
      let nextExtras = prevExtras;
      let nextPending = Number(c.pendingAmount || 0);
      if (existingIdx >= 0) {
        const oldAmt = Number(prevExtras[existingIdx].amount) || 0;
        nextExtras = prevExtras.filter((_, i) => i !== existingIdx);
        nextPending = Math.max(0, parseFloat((nextPending - oldAmt).toFixed(2)));
      }

      let nextAllocated = prevAllocated;
      if (isComplimentary) {
        const compAlloc: AllocatedGuestService = {
          id: allocId,
          hotelId: currentHotelId,
          serviceId: order.id,
          serviceName: `Laundry #${order.orderNumber} (${itemsSummary} - Complimentary)`,
          configuredAmount: 0,
          chargedAmount: 0,
          isChargeable: false,
          roomNumber: order.roomNumber,
          checkInId: c.id,
          guestName: c.guestName,
          allocatedBy: order.handledBy || loggedInUser,
          dateTime: nowTimeStr
        };
        nextAllocated = prevAllocated.some(s => s.id === allocId)
          ? prevAllocated.map(s => (s.id === allocId ? compAlloc : s))
          : [...prevAllocated, compAlloc];
      }

      return {
        ...c,
        extraCharges: nextExtras,
        allocatedServices: nextAllocated,
        pendingAmount: nextPending
      };
    });

    onUpdateCheckins(updatedCheckins);
  };

  return {
    rooms,
    onUpdateRooms,
    staff,
    bookings,
    checkins,
    onUpdateCheckins,
    hotelSettings,
    onUpdateHotelSettings,
    laundryItems,
    onUpdateLaundryItems,
    laundryOrders,
    onUpdateLaundryOrders,
    lostAndFoundItems,
    onUpdateLostAndFoundItems,
    cleaningLogs,
    onUpdateCleaningLogs,
    inventoryProducts,
    onUpdateInventoryProducts,
    inventoryStockMovements,
    onUpdateInventoryMovements,
    selectedHotelId,
    onAddAuditLog,
    currentRole,
    loggedInUser,
    subTab,
    onSelectSubTab,
    activeTab,
    setActiveTab,
    roomFilter,
    setRoomFilter,
    searchTerm,
    setSearchTerm,
    selectedRoomForChecklist,
    setSelectedRoomForChecklist,
    checklistItems,
    setChecklistItems,
    checklistNotes,
    setChecklistNotes,
    assignedStaffInput,
    setAssignedStaffInput,
    checklistSupplyProductId,
    setChecklistSupplyProductId,
    checklistSupplyQty,
    setChecklistSupplyQty,
    selectedRoomForInspection,
    setSelectedRoomForInspection,
    inspectionResult,
    setInspectionResult,
    inspectionNotes,
    setInspectionNotes,
    laundrySubTab,
    setLaundrySubTab,
    laundryOrderFilter,
    setLaundryOrderFilter,
    isNewLaundryModalOpen,
    setIsNewLaundryModalOpen,
    customClothName,
    setCustomClothName,
    customClothRate,
    setCustomClothRate,
    customClothQty,
    setCustomClothQty,
    saveCustomClothToMaster,
    setSaveCustomClothToMaster,
    laundrySupplyProductId,
    setLaundrySupplyProductId,
    laundrySupplyQty,
    setLaundrySupplyQty,
    newLaundryOrder,
    setNewLaundryOrder,
    isEditingItemModal,
    setIsEditingItemModal,
    editingItem,
    setEditingItem,
    lostFoundTab,
    setLostFoundTab,
    isNewLostItemModalOpen,
    setIsNewLostItemModalOpen,
    newLostItem,
    setNewLostItem,
    selectedItemForClaim,
    setSelectedItemForClaim,
    claimGuestName,
    setClaimGuestName,
    claimGuestMobile,
    setClaimGuestMobile,
    claimNotes,
    setClaimNotes,
    autoMarkDirtyOnCheckout,
    setAutoMarkDirtyOnCheckout,
    requireInspectionToClean,
    setRequireInspectionToClean,
    notifyGuestOnLaundryReady,
    setNotifyGuestOnLaundryReady,
    hkStaff,
    availableStaffList,
    getRoomHkStatus,
    dirtyRoomsCount,
    cleanRoomsCount,
    readyRoomsCount,
    underCleaningCount,
    outOfOrderRoomsCount,
    totalLaundryOrders,
    pendingDeliveryOrders,
    totalLaundryRevenue,
    totalHkStaff,
    onDutyStaff,
    handleChangeRoomHkStatus,
    handleAssignStaff,
    handleMarkRoomReady,
    currentHotelId,
    activeCheckins,
    getActiveStayForRoom,
    validateAndDeductInventorySupply,
    syncLaundryOrderToGuestFolio,
  };
}
