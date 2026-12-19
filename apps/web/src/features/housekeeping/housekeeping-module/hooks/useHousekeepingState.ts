import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LostFoundRecord, RoomAsset } from '@directstay/shared/types/hub';
import { showToast } from '@directstay/shared/lib/toast';
import { normalizeCategory } from '../../../../shared/lib/roomCategory';
import type { HkStage, HkPriority, RoomHousekeepingPatch, HousekeepingModuleProps } from '../shared';
import { PREFERRED_CATEGORY_ORDER, resolveRoomHkStage } from '../shared';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useHousekeepingState({
  activeSubTab,
  onSubTabChange,
  rooms,
  staff = [],
  tasks,
  laundryOrders,
  lostFound,
  autoMarkDirtyOnCheckout = true,
  onToggleAutoMarkDirty,
  onUpdateRoomHousekeeping,
  onCompleteTask,
  onAddTask,
  onAddLaundryOrder,
  onAddLostFound,
  onUpdateLostFound,
  onUpdateAllLostFound,
  loggedInUser,
}: HousekeepingModuleProps): any {
  const sortedStaff = useMemo(() => {
    return [...staff].sort((a, b) => {
      const aHk = a.department === 'Housekeeping' || a.role === 'Housekeeping' ? 0 : 1;
      const bHk = b.department === 'Housekeeping' || b.role === 'Housekeeping' ? 0 : 1;
      return aHk - bHk;
    });
  }, [staff]);

  // Board / Table / By Attendant View & Filters
  const [viewLayout, setViewLayout] = useState<'board' | 'table' | 'attendant'>('board');
  const [globalSearch, setGlobalSearch] = useState('');
  const [roomBoxSearch, setRoomBoxSearch] = useState('');
  const [selectedFloor, setSelectedFloor] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'Clean' | 'Dirty' | 'In Progress' | 'Inspection' | 'Out of Service'
  >('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | HkPriority>('ALL');

  // Automatic Current Date & Date Filter (Asia/Kolkata timezone, Default: Today)
  const todayStr = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    } catch {
      return getTodayIst();
    }
  }, []);

  const [datePreset, setDatePreset] = useState<'today' | 'yesterday' | 'this_week' | 'this_month' | 'all' | 'custom'>('today');
  const [fromDate, setFromDate] = useState<string>(todayStr);
  const [toDate, setToDate] = useState<string>(todayStr);

  const applyDatePreset = (preset: 'today' | 'yesterday' | 'this_week' | 'this_month' | 'all') => {
    setDatePreset(preset);
    const now = new Date();
    if (preset === 'all') {
      setFromDate('');
      setToDate('');
    } else if (preset === 'today') {
      setFromDate(todayStr);
      setToDate(todayStr);
    } else if (preset === 'yesterday') {
      const y = new Date(now.getTime() - 86400000).toISOString().slice(0, 10);
      setFromDate(y);
      setToDate(y);
    } else if (preset === 'this_week') {
      const w = new Date(now.getTime() - 6 * 86400000).toISOString().slice(0, 10);
      setFromDate(w);
      setToDate(todayStr);
    } else if (preset === 'this_month') {
      setFromDate(`${todayStr.slice(0, 7)}-01`);
      setToDate(todayStr);
    }
  };

  const matchesDateRange = useCallback((dateStr?: string): boolean => {
    if (datePreset === 'all' && !fromDate && !toDate) return true;
    if (!dateStr) return datePreset === 'all';
    const norm = String(dateStr).slice(0, 10);
    if (fromDate && norm < fromDate) return false;
    if (toDate && norm > toDate) return false;
    return true;
  }, [datePreset, fromDate, toDate]);

  // Room Detail & Status Progression Modal
  const [editingRoom, setEditingRoom] = useState<RoomAsset | null>(null);
  const [modalStage, setModalStage] = useState<HkStage>('Clean');
  const [modalStaff, setModalStaff] = useState('');
  const [modalCustomStaff, setModalCustomStaff] = useState(false);
  const [modalPriority, setModalPriority] = useState<HkPriority>('Normal');
  const [modalNotes, setModalNotes] = useState('');
  const [modalOutOfOrder, setModalOutOfOrder] = useState(false);
  const [modalOutOfOrderReason, setModalOutOfOrderReason] = useState('');
  const [modalCheckedSop, setModalCheckedSop] = useState<Record<string, boolean>>({});

  // Bulk "+ Assign Staff" Modal
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [bulkSelectedRooms, setBulkSelectedRooms] = useState<string[]>([]);
  const [bulkStaff, setBulkStaff] = useState('');
  const [bulkCustomStaff, setBulkCustomStaff] = useState(false);
  const [bulkStage, setBulkStage] = useState<HkStage>('Dirty');
  const [bulkPriority, setBulkPriority] = useState<HkPriority>('Normal');
  const [bulkNotes, setBulkNotes] = useState('');

  // Legacy Queue / Laundry / Lost & Found states (100% preserved)
  const [selectedRoomNumber, setSelectedRoomNumber] = useState(() => rooms[0]?.number || '');
  const [taskDesc, setTaskDesc] = useState('');
  const [assignedTo, setAssignedTo] = useState(() => sortedStaff[0]?.name || '');
  const [taskPriority, setTaskPriority] = useState<HkPriority>('Normal');
  const [isCustomStaff, setIsCustomStaff] = useState(false);

  const [laundryRoom, setLaundryRoom] = useState(() => rooms[0]?.number || '');
  const [laundryItems, setLaundryItems] = useState('');
  const [laundryAmount, setLaundryAmount] = useState(0);

  useEffect(() => {
    if (!selectedRoomNumber && rooms.length > 0) setSelectedRoomNumber(rooms[0].number);
    if (!laundryRoom && rooms.length > 0) setLaundryRoom(rooms[0].number);
  }, [rooms, selectedRoomNumber, laundryRoom]);

  useEffect(() => {
    if (!assignedTo && sortedStaff.length > 0 && !isCustomStaff) {
      setAssignedTo(sortedStaff[0].name);
    }
    if (!bulkStaff && sortedStaff.length > 0 && !bulkCustomStaff) {
      setBulkStaff(sortedStaff[0].name);
    }
  }, [sortedStaff, assignedTo, isCustomStaff, bulkStaff, bulkCustomStaff]);

  const [localLostFound, setLocalLostFound] = useState<LostFoundRecord[]>(lostFound);
  useEffect(() => setLocalLostFound(lostFound), [lostFound]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) =>
      matchesDateRange((t as any).createdAt || (t as any).date || (t as any).timing || todayStr)
    );
  }, [tasks, matchesDateRange, todayStr]);

  const filteredLaundryOrders = useMemo(() => {
    return laundryOrders.filter((o) => o.orderType !== 'Hotel Linen').filter((o) =>
      matchesDateRange((o as any).createdAt || (o as any).orderDate || (o as any).date || todayStr)
    );
  }, [laundryOrders, matchesDateRange, todayStr]);

  const filteredLostFound = useMemo(() => {
    return localLostFound.filter((lf) =>
      matchesDateRange(lf.dateFound || lf.dateReported || (lf as any).foundDate || lf.createdAt || todayStr)
    );
  }, [localLostFound, matchesDateRange, todayStr]);

  const [lfItemName, setLfItemName] = useState('');
  const [lfCategory, setLfCategory] = useState('Electronics');
  const [lfRoom, setLfRoom] = useState('');
  const [lfFoundBy, setLfFoundBy] = useState(() => sortedStaff[0]?.name || '');

  // SOP Checklist
  const DEFAULT_SOP_CHECKLIST = [
    'Strip & replace bedsheets, duvet cover & pillow cases',
    'Sanitize washroom, WC, mirror & floor with disinfectant',
    'Restock guest toiletries (soap, dental kit, fresh bath towels)',
    'Check & replenish 2x 1L complimentary water bottles',
    'Verify AC remote, Smart TV remote & kettle operation',
  ];

  const [sopChecklist, setSopChecklist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('ds_housekeeping_sop_checklist_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_SOP_CHECKLIST;
  });
  const [newChecklistStep, setNewChecklistStep] = useState('');
  const [checkedSopSteps, setCheckedSopSteps] = useState<Record<string, boolean>>({});

  const saveSopChecklist = (nextList: string[]) => {
    setSopChecklist(nextList);
    try {
      localStorage.setItem('ds_housekeeping_sop_checklist_v1', JSON.stringify(nextList));
    } catch {}
  };

  // Enrich each room with latest active task metadata (staff, priority, notes, completion time)
  const enrichedRooms = useMemo(() => {
    return rooms.map((rm) => {
      const rmTasks = tasks.filter((t) => t.roomNumber === rm.number);
      const openTask = rmTasks.find((t) => t.status !== 'Completed');
      const latestCompleted = rmTasks.find((t) => t.status === 'Completed');
      const stage = resolveRoomHkStage(rm);
      const effectiveStaff =
        rm.assignedStaff ||
        openTask?.assignedTo ||
        (stage !== 'Clean' ? '' : latestCompleted?.assignedTo || '');
      const effectivePriority: HkPriority =
        rm.housekeepingPriority || openTask?.priority || (stage === 'Dirty' ? 'Normal' : 'Normal');
      const effectiveNotes =
        rm.housekeepingNotes || openTask?.notes || openTask?.description || '';
      const completedTimestamp =
        rm.cleaningCompletedAt ||
        rm.verificationTime ||
        latestCompleted?.completedAt ||
        latestCompleted?.inspectedAt ||
        '';
      return {
        room: rm,
        stage,
        effectiveStaff:
          effectiveStaff && effectiveStaff !== 'Unassigned' ? effectiveStaff : '',
        effectivePriority,
        effectiveNotes,
        completedTimestamp,
        openTask,
      };
    });
  }, [rooms, tasks]);

  // Distinct Floors for Floor Filter Pills
  const uniqueFloors = useMemo(() => {
    const set = new Set<string>();
    rooms.forEach((r) => {
      const f = String(r.floor || '1st Floor').trim();
      if (f) set.add(f);
    });
    return Array.from(set);
  }, [rooms]);

  // KPI Counts
  const totalRoomsCount = rooms.length;
  const cleanCount = enrichedRooms.filter(
    (x) => x.room.status !== 'Out of Service' && x.stage === 'Clean'
  ).length;
  const dirtyCount = enrichedRooms.filter(
    (x) => x.room.status !== 'Out of Service' && x.stage === 'Dirty'
  ).length;
  const inProgressCount = enrichedRooms.filter(
    (x) => x.room.status !== 'Out of Service' && x.stage === 'In Progress'
  ).length;
  const inspectionCount = enrichedRooms.filter(
    (x) => x.room.status !== 'Out of Service' && x.stage === 'Inspection'
  ).length;
  const cleanPct = totalRoomsCount > 0 ? Math.round((cleanCount / totalRoomsCount) * 100) : 0;
  const dirtyPct = totalRoomsCount > 0 ? Math.round((dirtyCount / totalRoomsCount) * 100) : 0;

  // Filtered Rooms for Board / Table / Attendant Views
  const filteredRooms = useMemo(() => {
    const q1 = globalSearch.trim().toLowerCase();
    const q2 = roomBoxSearch.trim().toLowerCase();
    return enrichedRooms.filter((item) => {
      const { room, stage, effectiveStaff, effectivePriority, effectiveNotes } = item;
      const floorLabel = String(room.floor || '1st Floor').trim();
      if (selectedFloor !== 'ALL' && floorLabel !== selectedFloor) return false;

      if (statusFilter === 'Out of Service') {
        if (room.status !== 'Out of Service') return false;
      } else if (statusFilter !== 'ALL') {
        if (room.status === 'Out of Service' || stage !== statusFilter) return false;
      }

      if (priorityFilter !== 'ALL' && effectivePriority !== priorityFilter) return false;

      if (q1) {
        const hay = `${room.number} ${room.category} ${floorLabel} ${effectiveStaff} ${effectiveNotes} ${
          room.currentGuestName || ''
        }`.toLowerCase();
        if (!hay.includes(q1)) return false;
      }
      if (q2) {
        const hay2 = `${room.number} ${room.category} ${floorLabel}`.toLowerCase();
        if (!hay2.includes(q2)) return false;
      }
      return true;
    });
  }, [
    enrichedRooms,
    selectedFloor,
    statusFilter,
    priorityFilter,
    globalSearch,
    roomBoxSearch,
  ]);

  // Distinct sorted categories for category-wise board grouping (Deluxe, Executive, Standard, Family, ...)
  const hkCategories = useMemo(() => {
    const unique = Array.from(
      new Set(filteredRooms.map((item) => normalizeCategory(item.room.category)).filter(Boolean))
    );

    return unique.sort((a, b) => {
      const idxA = PREFERRED_CATEGORY_ORDER.indexOf(a);
      const idxB = PREFERRED_CATEGORY_ORDER.indexOf(b);

      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [filteredRooms]);

  // Apply Room Housekeeping Update (Status / Staff / Priority / Notes / Out-of-Order)
  const applyHousekeepingPatch = (roomNums: string[], patch: RoomHousekeepingPatch) => {
    if (roomNums.length === 0) return;
    if (onUpdateRoomHousekeeping) {
      onUpdateRoomHousekeeping(roomNums, patch);
      return;
    }
    // Fallback if legacy handler only
    roomNums.forEach((rn) => {
      const rm = rooms.find((r) => r.number === rn);
      if (!rm) return;
      if (patch.cleaningStatus === 'Clean') {
        const openT = tasks.find((t) => t.roomNumber === rn && t.status !== 'Completed');
        if (openT) onCompleteTask(openT.id);
      } else {
        onAddTask({
          roomId: rm.id,
          roomName: rm.name,
          roomNumber: rm.number,
          category: rm.category,
          floor: rm.floor,
          description: patch.notes || 'Room Cleaning & Turnaround',
          notes: patch.notes,
          priority: patch.priority || 'Normal',
          taskType: patch.cleaningStatus === 'Inspection' ? 'Inspection' : 'Cleaning',
          assignedTo: patch.assignedStaff || 'Housekeeping Staff',
          timing: new Date().toLocaleString('en-IN'),
          status:
            patch.cleaningStatus === 'In Progress'
              ? 'In Progress'
              : patch.cleaningStatus === 'Inspection'
              ? 'Inspection'
              : 'Pending',
          checklist: sopChecklist,
        });
      }
    });
  };

  // Open Single-Room Modal
  const openRoomDetailModal = (item: (typeof enrichedRooms)[number]) => {
    setEditingRoom(item.room);
    setModalStage(item.stage);
    setModalStaff(item.effectiveStaff || sortedStaff[0]?.name || '');
    setModalCustomStaff(false);
    setModalPriority(item.effectivePriority || 'Normal');
    setModalNotes(item.effectiveNotes || '');
    setModalOutOfOrder(item.room.status === 'Out of Service');
    setModalOutOfOrderReason(item.room.blockedReason || '');
    const initialSop: Record<string, boolean> = {};
    sopChecklist.forEach((s) => {
      initialSop[s] = item.stage === 'Clean' || item.stage === 'Inspection';
    });
    setModalCheckedSop(initialSop);
  };

  const handleSaveRoomModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRoom) return;
    const completedSteps = sopChecklist.filter((s) => modalCheckedSop[s]);
    applyHousekeepingPatch([editingRoom.number], {
      cleaningStatus: modalStage,
      assignedStaff: modalStaff.trim() || 'Unassigned',
      priority: modalPriority,
      notes: modalNotes.trim(),
      markOutOfOrder: modalOutOfOrder,
      outOfOrderReason: modalOutOfOrder ? modalOutOfOrderReason.trim() || 'Maintenance / Out of Order' : undefined,
      checklist: completedSteps,
    });
    showToast(
      modalOutOfOrder
        ? `Room ${editingRoom.number} marked Out of Order.`
        : `Updated Room ${editingRoom.number} -> ${modalStage}${
            modalStaff.trim() ? ` (${modalStaff.trim()})` : ''
          }.`,
      'success'
    );
    setEditingRoom(null);
  };

  // Open Bulk "+ Assign Staff" Modal
  const openBulkAssignModal = () => {
    const dirtyRoomNums = enrichedRooms
      .filter((x) => x.stage !== 'Clean' && x.room.status !== 'Out of Service')
      .map((x) => x.room.number);
    setBulkSelectedRooms(dirtyRoomNums);
    setBulkStaff(sortedStaff[0]?.name || '');
    setBulkCustomStaff(false);
    setBulkStage('Dirty');
    setBulkPriority('High');
    setBulkNotes('');
    setShowAssignModal(true);
  };

  const handleConfirmBulkAssign = (e: React.FormEvent) => {
    e.preventDefault();
    if (bulkSelectedRooms.length === 0) {
      showToast('Please select at least one room to assign.', 'warning');
      return;
    }
    if (!bulkStaff.trim()) {
      showToast('Please select or enter a housekeeping staff name.', 'warning');
      return;
    }
    applyHousekeepingPatch(bulkSelectedRooms, {
      cleaningStatus: bulkStage,
      assignedStaff: bulkStaff.trim(),
      priority: bulkPriority,
      notes: bulkNotes.trim() || `Assigned to ${bulkStaff.trim()}`,
      checklist: sopChecklist,
    });
    showToast(
      `Assigned ${bulkStaff.trim()} to ${bulkSelectedRooms.length} room(s) (${bulkPriority} priority).`,
      'success'
    );
    setShowAssignModal(false);
  };

  return {
    activeSubTab,
    onSubTabChange,
    rooms,
    staff,
    tasks,
    laundryOrders,
    lostFound,
    autoMarkDirtyOnCheckout,
    onToggleAutoMarkDirty,
    onUpdateRoomHousekeeping,
    onCompleteTask,
    onAddTask,
    onAddLaundryOrder,
    onAddLostFound,
    onUpdateLostFound,
    onUpdateAllLostFound,
    loggedInUser,
    sortedStaff,
    viewLayout,
    setViewLayout,
    globalSearch,
    setGlobalSearch,
    roomBoxSearch,
    setRoomBoxSearch,
    selectedFloor,
    setSelectedFloor,
    statusFilter,
    setStatusFilter,
    priorityFilter,
    setPriorityFilter,
    todayStr,
    datePreset,
    setDatePreset,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    applyDatePreset,
    matchesDateRange,
    editingRoom,
    setEditingRoom,
    modalStage,
    setModalStage,
    modalStaff,
    setModalStaff,
    modalCustomStaff,
    setModalCustomStaff,
    modalPriority,
    setModalPriority,
    modalNotes,
    setModalNotes,
    modalOutOfOrder,
    setModalOutOfOrder,
    modalOutOfOrderReason,
    setModalOutOfOrderReason,
    modalCheckedSop,
    setModalCheckedSop,
    showAssignModal,
    setShowAssignModal,
    bulkSelectedRooms,
    setBulkSelectedRooms,
    bulkStaff,
    setBulkStaff,
    bulkCustomStaff,
    setBulkCustomStaff,
    bulkStage,
    setBulkStage,
    bulkPriority,
    setBulkPriority,
    bulkNotes,
    setBulkNotes,
    selectedRoomNumber,
    setSelectedRoomNumber,
    taskDesc,
    setTaskDesc,
    assignedTo,
    setAssignedTo,
    taskPriority,
    setTaskPriority,
    isCustomStaff,
    setIsCustomStaff,
    laundryRoom,
    setLaundryRoom,
    laundryItems,
    setLaundryItems,
    laundryAmount,
    setLaundryAmount,
    localLostFound,
    setLocalLostFound,
    filteredTasks,
    filteredLaundryOrders,
    filteredLostFound,
    lfItemName,
    setLfItemName,
    lfCategory,
    setLfCategory,
    lfRoom,
    setLfRoom,
    lfFoundBy,
    setLfFoundBy,
    DEFAULT_SOP_CHECKLIST,
    sopChecklist,
    setSopChecklist,
    newChecklistStep,
    setNewChecklistStep,
    checkedSopSteps,
    setCheckedSopSteps,
    saveSopChecklist,
    enrichedRooms,
    uniqueFloors,
    totalRoomsCount,
    cleanCount,
    dirtyCount,
    inProgressCount,
    inspectionCount,
    cleanPct,
    dirtyPct,
    filteredRooms,
    hkCategories,
    applyHousekeepingPatch,
    openRoomDetailModal,
    handleSaveRoomModal,
    openBulkAssignModal,
    handleConfirmBulkAssign,
  };
}
