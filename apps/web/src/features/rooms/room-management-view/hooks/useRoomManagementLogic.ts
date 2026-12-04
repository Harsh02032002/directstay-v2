import React, { useMemo } from 'react';
import { RoomStatus } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { Plus, Tag, LayoutDashboard, Sparkles, Settings as SettingsIcon, Layers, Building } from 'lucide-react';
import { normalizeCategory } from '../../../../shared/lib/roomCategory';
import type { AmenityItem } from '../shared';
import { PREFERRED_CATEGORY_ORDER } from '../shared';

export function useRoomManagementLogic(ctx: any): any {
  const {
    rooms,
    hotelSettings,
    onUpdateHotelSettings,
    search,
    categoryFilter,
    statusFilter,
    floorFilter,
    blockedViewFilter,
    customAmenities,
    setDeletedAmenityIds,
    amenities,
    newAmenityName,
    setNewAmenityName,
    newAmenityCategory,
    newAmenityDesc,
    setNewAmenityDesc,
    categories,
    defaultCheckInTime,
    defaultCheckOutTime,
    earlyCheckInEnabled,
    earlyCheckInType,
    earlyCheckInHourlyRate,
    earlyCheckInFixedRate,
    autoMarkDirtyOnCheckout,
    allowBackDatedCheckIn,
    allowBackDatedFoodBill,
    saveAmenitiesToStore,
  } = ctx;
  // --- Amenity Handlers ---
  const handleAddAmenity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAmenityName.trim()) return;
    const amId = `am-${newAmenityName.trim().toLowerCase().replace(/\s+/g, '-')}`;
    const newAm: AmenityItem = {
      id: amId,
      name: newAmenityName.trim(),
      iconName: 'sparkles',
      category: newAmenityCategory,
      description: newAmenityDesc || 'Room amenity'
    };
    setDeletedAmenityIds(prev => prev.filter(id => id !== amId));
    saveAmenitiesToStore([...customAmenities.filter(a => a.id !== amId), newAm]);
    setNewAmenityName('');
    setNewAmenityDesc('');
  };

  const handleDeleteAmenity = (id: string) => {
    if (confirm('Delete this amenity from master library?')) {
      setDeletedAmenityIds(prev => [...prev, id]);
      saveAmenitiesToStore(customAmenities.filter(a => a.id !== id));
    }
  };

  // Settings Save Handler
  const handleSaveRoomSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (onUpdateHotelSettings && hotelSettings) {
      onUpdateHotelSettings({
        ...hotelSettings,
        checkInTime: defaultCheckInTime,
        checkOutTime: defaultCheckOutTime,
        earlyCheckInEnabled,
        earlyCheckInType,
        earlyCheckInHourlyRate: Math.max(0, Number(earlyCheckInHourlyRate) || 0),
        earlyCheckInFixedRate: Math.max(0, Number(earlyCheckInFixedRate) || 0),
        autoMarkDirtyOnCheckout,
        allowBackDatedCheckIn,
        allowBackDatedFoodBill
      });
    }
    showToast('Room Module & Early Check-In settings saved successfully!', 'success');
  };

  // Metrics Calculations for Dashboard
  const totalRooms = rooms.length;
  const availableRooms = rooms.filter(r => r.status === 'Available').length;
  const occupiedRooms = rooms.filter(r => r.status === 'Occupied').length;
  const reservedRooms = rooms.filter(r => r.status === 'Reserved').length;
  const dirtyRooms = rooms.filter(r => r.status === 'Dirty' || r.cleaningStatus === 'Dirty').length;
  const outOfOrderRooms = rooms.filter(r => r.status === 'Out of Order' || r.status === 'Blocked' || r.status === 'Maintenance').length;
  const outOfServiceRooms = rooms.filter(r => r.status === 'Out of Service').length;
  const occupancyPercent = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;

  // Filtered rooms listing
  const filteredRooms = rooms.filter(room => {
    const q = String(search || '').toLowerCase();
    const matchesSearch = String(room.number || '').toLowerCase().includes(q) || 
                          String(room.category || '').toLowerCase().includes(q) ||
                          String(room.floor || '').toLowerCase().includes(q);
    const matchesCategory = categoryFilter === 'All' || room.category === categoryFilter;
    const matchesStatus = statusFilter === 'All' || room.status === statusFilter;
    const matchesFloor = floorFilter === 'All' || String(room.floor || '').trim() === floorFilter;
    return matchesSearch && matchesCategory && matchesStatus && matchesFloor;
  });

  // Strictly Blocked / Occupied rooms for the "Blocked Rooms" view (excludes Available, Clean, Dirty, Maintenance, Inspection, OOO, OOS, Reserved)
  const blockedAndOccupiedRooms = useMemo(() => {
    const q = String(search || '').toLowerCase().trim();
    return rooms.filter(room => {
      const isBlockedOrOccupied = room.status === 'Blocked' || room.status === 'Occupied';
      if (!isBlockedOrOccupied) return false;
      if (blockedViewFilter === 'Blocked' && room.status !== 'Blocked') return false;
      if (blockedViewFilter === 'Occupied' && room.status !== 'Occupied') return false;
      if (floorFilter !== 'All' && String(room.floor || '').trim() !== floorFilter) return false;
      if (categoryFilter !== 'All' && room.category !== categoryFilter) return false;
      if (q) {
        const match =
          String(room.number || '').toLowerCase().includes(q) ||
          String(room.category || '').toLowerCase().includes(q) ||
          String(room.floor || '').toLowerCase().includes(q) ||
          String(room.outOfOrderReason || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [rooms, blockedViewFilter, floorFilter, categoryFilter, search]);

  const roomCategories = useMemo(() => {
    const unique = Array.from(
      new Set<string>(filteredRooms.map((r: any) => normalizeCategory(r.category)).filter(Boolean))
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

  const getStatusBadge = (st: RoomStatus) => {
    switch (st) {
      case 'Available': return 'bg-emerald-50 text-emerald-700 border-emerald-300';
      case 'Occupied': return 'bg-rose-50 text-rose-700 border-rose-300';
      case 'Reserved': return 'bg-blue-50 text-blue-700 border-blue-300';
      case 'Maintenance': return 'bg-amber-50 text-amber-700 border-amber-300';
      case 'Dirty': return 'bg-amber-100 text-amber-900 border-amber-400';
      case 'Clean': return 'bg-teal-50 text-teal-800 border-teal-300';
      case 'Inspection': return 'bg-purple-50 text-purple-800 border-purple-300';
      case 'Out of Order': return 'bg-red-100 text-red-900 border-red-300';
      case 'Out of Service': return 'bg-gray-100 text-gray-800 border-gray-300';
      case 'Blocked': return 'bg-zinc-100 text-zinc-900 border-zinc-400';
      default: return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  // Nav Sub-Tabs Configuration
  const roomSubTabs = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, badge: `${occupancyPercent}% Occ` },
    { id: 'buildingFloor', label: 'Building & Floor Setup', icon: Building, badge: null },
    { id: 'addRoom', label: 'Add Room', icon: Plus, badge: null },
    { id: 'categories', label: 'Room Categories / Types', icon: Tag, badge: categories.length },
    { id: 'amenities', label: 'Amenities', icon: Sparkles, badge: amenities.length },
    { id: 'status', label: 'Room Status', icon: Layers, badge: dirtyRooms > 0 ? `${dirtyRooms} Dirty` : null },
    { id: 'settings', label: 'Settings', icon: SettingsIcon, badge: null },
  ];

  return {
    handleAddAmenity,
    handleDeleteAmenity,
    handleSaveRoomSettings,
    totalRooms,
    availableRooms,
    occupiedRooms,
    reservedRooms,
    dirtyRooms,
    outOfOrderRooms,
    outOfServiceRooms,
    occupancyPercent,
    filteredRooms,
    blockedAndOccupiedRooms,
    roomCategories,
    getStatusBadge,
    roomSubTabs,
  };
}
