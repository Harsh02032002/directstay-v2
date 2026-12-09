import React, { useMemo } from 'react';
import { LostFoundRecord } from '@directstay/shared/types/hub';
import { showToast } from '@directstay/shared/lib/toast';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useHousekeepingData(ctx: any): any {
  const {
    activeSubTab,
    rooms,
    onUpdateRoomHousekeeping,
    onAddTask,
    onAddLaundryOrder,
    onAddLostFound,
    sortedStaff,
    selectedRoomNumber,
    taskDesc,
    setTaskDesc,
    assignedTo,
    taskPriority,
    laundryRoom,
    laundryItems,
    setLaundryItems,
    laundryAmount,
    setLaundryAmount,
    setLocalLostFound,
    lfItemName,
    setLfItemName,
    lfCategory,
    lfRoom,
    setLfRoom,
    lfFoundBy,
    setLfFoundBy,
    DEFAULT_SOP_CHECKLIST,
    sopChecklist,
    newChecklistStep,
    setNewChecklistStep,
    saveSopChecklist,
    enrichedRooms,
    filteredRooms,
  } = ctx;
  // CSV Export Report
  const handleExportCsv = () => {
    const headers = [
      'Room Number',
      'Category',
      'Floor',
      'Front Office Status',
      'Housekeeping Status',
      'Assigned Staff',
      'Priority',
      'Cleaning Notes',
      'Completed / Verified At',
      'Verified By',
    ];
    const escapeCsv = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = enrichedRooms.map((item) => [
      item.room.number,
      item.room.category,
      item.room.floor || '1st Floor',
      item.room.status,
      item.room.status === 'Out of Service' ? 'Out of Order' : item.stage,
      item.effectiveStaff || 'Unassigned',
      item.effectivePriority,
      item.effectiveNotes,
      item.completedTimestamp,
      item.room.verifiedBy || '',
    ]);
    const csv = [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DirectStay_Housekeeping_Report_${getTodayIst()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Exported Housekeeping Report CSV.', 'success');
  };

  // Legacy Form Handlers (Queue / Laundry / Lost & Found / SOP)
  const handleAddChecklistStep = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newChecklistStep.trim();
    if (!trimmed) return;
    if (!sopChecklist.includes(trimmed)) {
      saveSopChecklist([...sopChecklist, trimmed]);
    }
    setNewChecklistStep('');
  };

  const handleRemoveChecklistStep = (stepToRemove: string) => {
    saveSopChecklist(sopChecklist.filter((s) => s !== stepToRemove));
  };

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    const rm = rooms.find((r) => r.number === selectedRoomNumber) || rooms[0];
    const roomNum = rm?.number || selectedRoomNumber.trim() || '101';
    const chosenStaff = assignedTo.trim() || sortedStaff[0]?.name || 'Housekeeping Staff';
    if (onUpdateRoomHousekeeping) {
      onUpdateRoomHousekeeping([roomNum], {
        cleaningStatus: 'Dirty',
        assignedStaff: chosenStaff,
        priority: taskPriority,
        notes: taskDesc.trim() || 'Room Cleaning & Sanitization',
        checklist: sopChecklist.length > 0 ? sopChecklist : DEFAULT_SOP_CHECKLIST,
      });
    } else {
      onAddTask({
        roomId: rm?.id || `rm-${roomNum}`,
        roomName: rm?.name || `Room ${roomNum}`,
        roomNumber: roomNum,
        category: rm?.category || 'Standard',
        floor: rm?.floor || '1st Floor',
        description: taskDesc.trim() || 'Room Cleaning & Sanitization',
        notes: taskDesc.trim(),
        priority: taskPriority,
        taskType: 'Cleaning',
        assignedTo: chosenStaff,
        timing: new Date().toLocaleString('en-IN'),
        status: 'Pending',
        checklist: sopChecklist.length > 0 ? sopChecklist : DEFAULT_SOP_CHECKLIST,
      });
    }
    showToast(`Queued cleaning task for Room ${roomNum} (${chosenStaff}).`, 'success');
    setTaskDesc('');
  };

  const handleCreateLaundry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!laundryItems.trim()) return;
    const rm = rooms.find((r) => r.number === laundryRoom) || rooms[0];
    onAddLaundryOrder({
      orderNumber: `LND-${Math.floor(1000 + Math.random() * 9000)}`,
      orderType: 'Guest Laundry',
      roomNumber: laundryRoom || rm?.number || '101',
      guestName: rm?.currentGuestName || 'In-House Guest',
      itemsSummary: laundryItems.trim(),
      totalAmount: laundryAmount,
      paymentStatus: 'Billed to Room',
      deliveryStatus: 'In Wash',
      date: new Date().toLocaleString('en-IN'),
      handledBy: assignedTo.trim() || 'Laundry Desk',
    });
    setLaundryItems('');
    setLaundryAmount(0);
  };

  const handleCreateLostFound = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lfItemName.trim()) return;
    const newItem: Omit<LostFoundRecord, 'id'> = {
      itemName: lfItemName.trim(),
      category: lfCategory,
      roomNumber: lfRoom.trim() || rooms[0]?.number || 'Lobby',
      foundBy: lfFoundBy.trim() || 'Housekeeping Staff',
      dateFound: getTodayIst(),
      status: 'Registered',
    };
    setLocalLostFound((prev) => [{ id: `lf-${Date.now()}`, ...newItem }, ...prev]);
    if (onAddLostFound) onAddLostFound(newItem);
    setLfItemName('');
    setLfRoom('');
    setLfFoundBy('');
  };

  // Group rooms by Attendant for "By Attendant" View
  const attendantGroups = useMemo(() => {
    const map = new Map<string, typeof filteredRooms>();
    sortedStaff.forEach((s) => {
      if (s.department === 'Housekeeping' || s.role === 'Housekeeping') {
        map.set(s.name, []);
      }
    });
    filteredRooms.forEach((item) => {
      const key = item.effectiveStaff || 'Unassigned';
      const existing = map.get(key) || [];
      existing.push(item);
      map.set(key, existing);
    });
    return Array.from(map.entries()).filter(
      ([name, list]) => list.length > 0 || name !== 'Unassigned'
    );
  }, [filteredRooms, sortedStaff]);

  const normalizedSub =
    activeSubTab === 'settings' ? 'reports' : activeSubTab || 'dashboard';

  return {
    handleExportCsv,
    handleAddChecklistStep,
    handleRemoveChecklistStep,
    handleCreateTask,
    handleCreateLaundry,
    handleCreateLostFound,
    attendantGroups,
    normalizedSub,
  };
}
