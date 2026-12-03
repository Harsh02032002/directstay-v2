import { Room, LaundryItemMaster, LaundryOrder, LostAndFoundItem, HousekeepingCleaningLog, GuestCheckIn } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';

export function useHousekeepingData(ctx: any): any {
  const {
    rooms,
    onUpdateRooms,
    laundryItems,
    onUpdateLaundryItems,
    laundryOrders,
    onUpdateLaundryOrders,
    lostAndFoundItems,
    onUpdateLostAndFoundItems,
    cleaningLogs,
    onUpdateCleaningLogs,
    onAddAuditLog,
    loggedInUser,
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
    inspectionNotes,
    setIsNewLaundryModalOpen,
    customClothName,
    setCustomClothName,
    customClothRate,
    setCustomClothRate,
    customClothQty,
    setCustomClothQty,
    saveCustomClothToMaster,
    laundrySupplyProductId,
    setLaundrySupplyProductId,
    laundrySupplyQty,
    setLaundrySupplyQty,
    newLaundryOrder,
    setNewLaundryOrder,
    setIsEditingItemModal,
    editingItem,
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
    requireInspectionToClean,
    availableStaffList,
    currentHotelId,
    getActiveStayForRoom,
    validateAndDeductInventorySupply,
    syncLaundryOrderToGuestFolio,
  } = ctx;
  const handleOpenChecklist = (room: Room) => {
    setSelectedRoomForChecklist(room);
    setChecklistItems({
      'Linens Changed': true,
      'Bathroom Disinfected': true,
      'Dusting & Vacuuming': true,
      'Restocked Amenities': true,
      'Mini Bar & Water checked': true
    });
    setChecklistNotes('');
    setChecklistSupplyProductId('');
    setChecklistSupplyQty(1);
    setAssignedStaffInput(availableStaffList[0]?.name || loggedInUser);
  };

  const handleSaveChecklist = () => {
    if (!selectedRoomForChecklist) return;
    const logId = `cl-${Date.now()}`;

    // Priority 3: Validate and deduct optional housekeeping inventory supply before completing checklist
    if (checklistSupplyProductId) {
      const ok = validateAndDeductInventorySupply(
        checklistSupplyProductId,
        checklistSupplyQty,
        logId,
        `Housekeeping room cleaning consumption for Room #${selectedRoomForChecklist.number}`
      );
      if (!ok) return;
    }

    const completedList = Object.entries(checklistItems).filter(([_, checked]) => checked).map(([item]) => item);
    
    const nextStatus = requireInspectionToClean ? 'Inspecting' : 'Clean';
    const nextRoomStatus = requireInspectionToClean ? 'Dirty' : 'Available';

    const updatedRooms = rooms.map(r => {
      if (r.number === selectedRoomForChecklist.number) {
        return {
          ...r,
          cleaningStatus: nextStatus as any,
          status: (r.status === 'Occupied' ? 'Occupied' : nextRoomStatus) as any
        };
      }
      return r;
    });
    onUpdateRooms(updatedRooms);

    const newLog: HousekeepingCleaningLog = {
      id: logId,
      hotelId: currentHotelId,
      roomNumber: selectedRoomForChecklist.number,
      assignedStaff: assignedStaffInput || loggedInUser,
      assignedAt: new Date().toISOString(),
      cleanedAt: new Date().toISOString(),
      status: requireInspectionToClean ? 'In Progress' : 'Cleaned',
      checklistCompleted: completedList,
      notes: checklistNotes || 'Completed standard cleaning checklist'
    };
    onUpdateCleaningLogs([newLog, ...cleaningLogs]);
    onAddAuditLog('Cleaning Checklist Completed', `Room #${selectedRoomForChecklist.number} cleaned by ${assignedStaffInput}. Status set to ${nextStatus}.`);
    setSelectedRoomForChecklist(null);
  };

  const handleSaveInspection = () => {
    if (!selectedRoomForInspection) return;
    const nextStatus = inspectionResult === 'Pass' ? 'Clean' : 'Dirty';
    const nextRoomStatus = inspectionResult === 'Pass' ? 'Available' : 'Dirty';

    const updatedRooms = rooms.map(r => {
      if (r.number === selectedRoomForInspection.number) {
        return {
          ...r,
          cleaningStatus: nextStatus as any,
          status: (r.status === 'Occupied' ? 'Occupied' : nextRoomStatus) as any
        };
      }
      return r;
    });
    onUpdateRooms(updatedRooms);

    const newLog: HousekeepingCleaningLog = {
      id: `cl-${Date.now()}`,
      hotelId: currentHotelId,
      roomNumber: selectedRoomForInspection.number,
      assignedStaff: 'Housekeeping Team',
      assignedAt: new Date().toISOString(),
      inspectedAt: new Date().toISOString(),
      inspectedBy: loggedInUser,
      inspectionResult: inspectionResult,
      status: 'Inspected',
      checklistCompleted: ['Supervisor Inspected'],
      notes: `Inspection Result: ${inspectionResult}. ${inspectionNotes}`
    };
    onUpdateCleaningLogs([newLog, ...cleaningLogs]);
    onAddAuditLog('Room Inspection', `Supervisor ${loggedInUser} inspected Room #${selectedRoomForInspection.number}: ${inspectionResult}.`);
    setSelectedRoomForInspection(null);
  };

  // --- LAUNDRY HANDLERS ---
  const handleAddLaundryOrderItem = (itemId: string) => {
    if (!itemId) return;
    const master = laundryItems.find(i => i.id === itemId);
    const exists = newLaundryOrder.items.find(i => i.itemId === itemId);
    if (exists) {
      setNewLaundryOrder({
        ...newLaundryOrder,
        items: newLaundryOrder.items.map(i => i.itemId === itemId ? { ...i, quantity: i.quantity + 1 } : i)
      });
    } else {
      setNewLaundryOrder({
        ...newLaundryOrder,
        items: [
          ...newLaundryOrder.items,
          {
            itemId,
            name: master?.name || 'Custom Cloth',
            unitPrice: master?.price || 0,
            quantity: 1
          }
        ]
      });
    }
  };

  const handleAddCustomClothToOrder = () => {
    const trimmedName = customClothName.trim();
    const parsedRate = Number(customClothRate);
    const parsedQty = Math.max(1, Number(customClothQty) || 1);

    if (!trimmedName) {
      showToast('Please enter the Type of Cloth / Garment name.', 'warning');
      return;
    }
    if (customClothRate === '' || isNaN(parsedRate) || parsedRate < 0) {
      showToast('Please enter a valid Rate (₹) for the cloth.', 'warning');
      return;
    }

    const customId = `custom-${Date.now()}`;
    const targetCategory: LaundryItemMaster['category'] =
      newLaundryOrder.orderType === 'Hotel Linen Laundry' ? 'Hotel Linen' : 'Guest Garment';

    if (saveCustomClothToMaster) {
      const existingMaster = laundryItems.find(
        i => i.name.toLowerCase() === trimmedName.toLowerCase() && i.category === targetCategory
      );
      if (existingMaster) {
        onUpdateLaundryItems(
          laundryItems.map(i => (i.id === existingMaster.id ? { ...i, price: parsedRate, hotelId: i.hotelId || currentHotelId } : i))
        );
        onAddAuditLog(
          'Laundry Rate Updated',
          `Updated master laundry rate for "${trimmedName}" (${targetCategory}) to ₹${parsedRate}.`
        );
      } else {
        onUpdateLaundryItems([
          ...laundryItems,
          {
            id: `li-${Date.now()}`,
            hotelId: currentHotelId,
            name: trimmedName,
            price: parsedRate,
            category: targetCategory,
            unit: 'piece'
          }
        ]);
        onAddAuditLog(
          'Laundry Item Added',
          `Added custom laundry cloth "${trimmedName}" (${targetCategory}) at ₹${parsedRate}/piece to master catalog.`
        );
      }
    }

    setNewLaundryOrder(prev => ({
      ...prev,
      items: [
        ...prev.items,
        {
          itemId: customId,
          name: trimmedName,
          unitPrice: parsedRate,
          quantity: parsedQty
        }
      ]
    }));

    setCustomClothName('');
    setCustomClothRate('');
    setCustomClothQty(1);
    showToast(`Added "${trimmedName}" (₹${parsedRate}) to laundry order.`, 'success');
  };

  const handleUpdateOrderItemName = (itemId: string, newName: string) => {
    setNewLaundryOrder(prev => ({
      ...prev,
      items: prev.items.map(i => (i.itemId === itemId ? { ...i, name: newName } : i))
    }));
  };

  const handleUpdateOrderItemRate = (itemId: string, newRate: number) => {
    setNewLaundryOrder(prev => ({
      ...prev,
      items: prev.items.map(i => (i.itemId === itemId ? { ...i, unitPrice: Math.max(0, newRate) } : i))
    }));
  };

  const handleUpdateOrderItemQty = (itemId: string, qty: number) => {
    if (qty <= 0) {
      setNewLaundryOrder({
        ...newLaundryOrder,
        items: newLaundryOrder.items.filter(i => i.itemId !== itemId)
      });
    } else {
      setNewLaundryOrder({
        ...newLaundryOrder,
        items: newLaundryOrder.items.map(i => i.itemId === itemId ? { ...i, quantity: qty } : i)
      });
    }
  };

  const calculateNewOrderTotal = () => {
    if (newLaundryOrder.paymentStatus === 'Complimentary') return 0;
    return newLaundryOrder.items.reduce((sum, lineItem) => {
      const master = laundryItems.find(i => i.id === lineItem.itemId);
      const price = lineItem.unitPrice !== undefined ? lineItem.unitPrice : (master?.price || 0);
      return sum + (price * lineItem.quantity);
    }, 0);
  };

  const handleCreateLaundryOrder = () => {
    if (newLaundryOrder.items.length === 0) {
      showToast('Please select or add at least one cloth / laundry item.', 'warning');
      return;
    }

    const isGuestLaundry = newLaundryOrder.orderType === 'Guest Laundry';
    const isRoomBilled = newLaundryOrder.paymentStatus === 'Billed to Room';
    const isComplimentary = newLaundryOrder.paymentStatus === 'Complimentary';
    let activeStay: GuestCheckIn | undefined;

    if (isGuestLaundry) {
      if (!newLaundryOrder.roomNumber) {
        showToast('Please select a Room Number for Guest Laundry.', 'warning');
        return;
      }
      activeStay = getActiveStayForRoom(newLaundryOrder.roomNumber);
      if ((isRoomBilled || isComplimentary) && !activeStay) {
        showToast(
          `Room #${newLaundryOrder.roomNumber} does not have an active checked-in guest stay for ${newLaundryOrder.paymentStatus} laundry.`,
          'error'
        );
        return;
      }
    }

    const orderId = `lo-${Date.now()}`;
    const orderNumber = `LND-${Math.floor(1000 + Math.random() * 9000)}`;

    // Priority 3: Validate & deduct optional laundry supply inventory before creating order
    if (laundrySupplyProductId) {
      const ok = validateAndDeductInventorySupply(
        laundrySupplyProductId,
        laundrySupplyQty,
        orderId,
        `Laundry order #${orderNumber} supply consumption`
      );
      if (!ok) return;
    }

    const totalAmount = isComplimentary ? 0 : calculateNewOrderTotal();
    const orderItems = newLaundryOrder.items.map(lineItem => {
      const master = laundryItems.find(i => i.id === lineItem.itemId);
      const itemName = (lineItem.name && lineItem.name.trim()) ? lineItem.name.trim() : (master?.name || 'Custom Cloth');
      const itemPrice = isComplimentary ? 0 : (lineItem.unitPrice !== undefined ? lineItem.unitPrice : (master?.price || 0));
      return {
        itemId: lineItem.itemId,
        name: itemName,
        unitPrice: itemPrice,
        quantity: lineItem.quantity,
        total: itemPrice * lineItem.quantity
      };
    });

    const newOrder: LaundryOrder = {
      id: orderId,
      hotelId: currentHotelId,
      orderNumber,
      orderType: newLaundryOrder.orderType,
      roomNumber: isGuestLaundry ? newLaundryOrder.roomNumber : '',
      guestName: isGuestLaundry ? (activeStay?.guestName || newLaundryOrder.guestName || 'Guest') : 'Internal Hotel Linen',
      checkInId: activeStay?.id,
      checkinId: activeStay?.id,
      folioChargeId: isGuestLaundry && isRoomBilled && totalAmount > 0 ? `EC-LND-${orderId}` : undefined,
      inventoryProductId: laundrySupplyProductId || undefined,
      inventoryQtyUsed: laundrySupplyProductId ? Number(laundrySupplyQty) || 1 : undefined,
      items: orderItems,
      totalAmount,
      paymentStatus: newLaundryOrder.paymentStatus,
      deliveryStatus: newLaundryOrder.deliveryStatus,
      date: new Date().toISOString().split('T')[0],
      notes: newLaundryOrder.notes,
      handledBy: newLaundryOrder.handledBy
    };

    onUpdateLaundryOrders([newOrder, ...laundryOrders]);

    if (isGuestLaundry) {
      syncLaundryOrderToGuestFolio(newOrder);
    }

    onAddAuditLog(
      'New Laundry Order',
      `Created laundry order #${newOrder.orderNumber} (${newOrder.orderType}, ${newOrder.paymentStatus}) for ₹${totalAmount}${
        isGuestLaundry && isRoomBilled ? ` — billed to Room #${newOrder.roomNumber} (${newOrder.guestName})` : ''
      }.`
    );
    showToast(
      isGuestLaundry && isRoomBilled
        ? `Laundry Order #${newOrder.orderNumber} created. ₹${totalAmount} added to Room #${newOrder.roomNumber} folio!`
        : isComplimentary
          ? `Complimentary Laundry Order #${newOrder.orderNumber} created (₹0 charged).`
          : `Laundry Order #${newOrder.orderNumber} created (₹${totalAmount}).`,
      'success'
    );
    setIsNewLaundryModalOpen(false);
    setLaundrySupplyProductId('');
    setLaundrySupplyQty(1);
    setNewLaundryOrder({
      orderType: 'Guest Laundry',
      roomNumber: '',
      guestName: '',
      items: [],
      paymentStatus: 'Billed to Room',
      deliveryStatus: 'In Wash',
      notes: '',
      handledBy: loggedInUser
    });
  };

  const handleUpdateDeliveryStatus = (orderId: string, status: any) => {
    const updated = laundryOrders.map(o => o.id === orderId ? { ...o, deliveryStatus: status } : o);
    onUpdateLaundryOrders(updated);
    onAddAuditLog('Laundry Status Update', `Order #${orderId} status changed to ${status}.`);
  };

  const handleUpdatePaymentStatus = (orderId: string, status: any) => {
    const existing = laundryOrders.find(o => o.id === orderId);
    if (!existing) return;

    if (existing.orderType === 'Guest Laundry' && (status === 'Billed to Room' || status === 'Room Bill')) {
      const stay = getActiveStayForRoom(existing.roomNumber);
      if (!stay) {
        showToast(`Room #${existing.roomNumber} does not have an active checked-in guest stay.`, 'error');
        return;
      }
    }

    const rawItemsSum = existing.items.reduce((s, it) => s + (Number(it.unitPrice) || 0) * (Number(it.quantity) || 1), 0);
    const nextTotal = status === 'Complimentary' ? 0 : (existing.totalAmount > 0 ? existing.totalAmount : rawItemsSum);
    const updatedOrder: LaundryOrder = {
      ...existing,
      paymentStatus: status,
      totalAmount: nextTotal,
      folioChargeId:
        existing.orderType === 'Guest Laundry' && (status === 'Billed to Room' || status === 'Room Bill') && nextTotal > 0
          ? `EC-LND-${existing.id}`
          : existing.folioChargeId
    };

    const updated = laundryOrders.map(o => (o.id === orderId ? updatedOrder : o));
    onUpdateLaundryOrders(updated);
    if (updatedOrder.orderType === 'Guest Laundry') {
      syncLaundryOrderToGuestFolio(updatedOrder);
    }
    onAddAuditLog('Laundry Payment Update', `Order #${existing.orderNumber || orderId} payment status changed to ${status}.`);
  };

  const handleSaveMasterItem = () => {
    if (!editingItem.name || editingItem.price <= 0) {
      showToast('Please enter item name and valid price.', 'warning');
      return;
    }
    if (editingItem.id) {
      onUpdateLaundryItems(
        laundryItems.map(i => (i.id === editingItem.id ? { ...editingItem, hotelId: editingItem.hotelId || currentHotelId } : i))
      );
      onAddAuditLog(
        'Laundry Rate Updated',
        `Updated laundry item "${editingItem.name}" (${editingItem.category}) rate to ₹${editingItem.price}/${editingItem.unit}.`
      );
    } else {
      const createdId = `li-${Date.now()}`;
      onUpdateLaundryItems([...laundryItems, { ...editingItem, id: createdId, hotelId: currentHotelId }]);
      onAddAuditLog(
        'Laundry Item Added',
        `Added new laundry item "${editingItem.name}" (${editingItem.category}) at ₹${editingItem.price}/${editingItem.unit}.`
      );
    }
    setIsEditingItemModal(false);
  };

  // --- LOST & FOUND HANDLERS ---
  const handleRegisterLostItem = () => {
    if (!newLostItem.itemName || !newLostItem.locationFound) {
      showToast('Please enter item name and found location.', 'warning');
      return;
    }
    const item: LostAndFoundItem = {
      id: `lf-${Date.now()}`,
      itemName: newLostItem.itemName,
      category: newLostItem.category,
      roomNumber: newLostItem.roomNumber,
      locationFound: newLostItem.locationFound,
      foundByStaff: newLostItem.foundByStaff || loggedInUser,
      dateFound: new Date().toISOString().split('T')[0],
      status: 'Registered',
      description: newLostItem.description,
      imagePath: newLostItem.imagePath,
      claimedByGuest: '',
      claimGuestMobile: '',
      claimDate: '',
      returnNotes: ''
    };
    onUpdateLostAndFoundItems([item, ...lostAndFoundItems]);
    onAddAuditLog('Lost & Found Registered', `Registered found item: ${item.itemName} at ${item.locationFound}.`);
    setIsNewLostItemModalOpen(false);
    setNewLostItem({
      itemName: '',
      category: 'Electronics',
      roomNumber: '',
      locationFound: '',
      foundByStaff: loggedInUser,
      description: '',
      imagePath: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&q=80&w=300'
    });
  };

  const handleSubmitClaim = () => {
    if (!selectedItemForClaim || !claimGuestName) {
      showToast('Please provide claimant guest name.', 'warning');
      return;
    }
    const updated = lostAndFoundItems.map(item => {
      if (item.id === selectedItemForClaim.id) {
        return {
          ...item,
          status: 'Claimed' as const,
          claimedByGuest: claimGuestName,
          claimGuestMobile: claimGuestMobile,
          claimDate: new Date().toISOString().split('T')[0],
          returnNotes: claimNotes
        };
      }
      return item;
    });
    onUpdateLostAndFoundItems(updated);
    onAddAuditLog('Lost & Found Claimed', `Item ${selectedItemForClaim.itemName} claimed by guest ${claimGuestName}.`);
    setSelectedItemForClaim(null);
    setClaimGuestName('');
    setClaimGuestMobile('');
    setClaimNotes('');
  };

  return {
    handleOpenChecklist,
    handleSaveChecklist,
    handleSaveInspection,
    handleAddLaundryOrderItem,
    handleAddCustomClothToOrder,
    handleUpdateOrderItemName,
    handleUpdateOrderItemRate,
    handleUpdateOrderItemQty,
    calculateNewOrderTotal,
    handleCreateLaundryOrder,
    handleUpdateDeliveryStatus,
    handleUpdatePaymentStatus,
    handleSaveMasterItem,
    handleRegisterLostItem,
    handleSubmitClaim,
  };
}
