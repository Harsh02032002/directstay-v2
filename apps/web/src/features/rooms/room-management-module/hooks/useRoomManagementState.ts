import React, { useState } from 'react';
import { MealPlanType, RoomAsset } from '@directstay/shared/types/hub';
import type { RoomManagementModuleProps } from '../shared';
import { readFileAsCompressedDataUrl } from '../../../../shared/lib/imageCompression';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useRoomManagementState({
  activeSubTab,
  onSubTabChange,
  rooms,
  assetGroups,
  roomBlocks,
  priceHistory,
  onToggleRoomLive,
  onAddRoomAsset,
  onUpdateRoomAsset,
  onDeleteRoomAsset,
  onAddAssetGroup,
  onAddRoomBlock,
  onRemoveRoomBlock,
  onApplyBulkPrice,
  calendarNode,
}: RoomManagementModuleProps): any {
  const [qrRoom, setQrRoom] = useState<RoomAsset | null>(null);
  const [showAddAssetModal, setShowAddAssetModal] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [showAddGroupModal, setShowAddGroupModal] = useState(false);
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [showBulkPriceModal, setShowBulkPriceModal] = useState(false);

  // Full Add/Edit Room Asset Form State (All Original Fields)
  const [newRoomNumber, setNewRoomNumber] = useState('');
  const [newRoomCategory, setNewRoomCategory] = useState(() => assetGroups[0]?.name || 'Standard');
  const [newRoomFloor, setNewRoomFloor] = useState('1st Floor');
  const [newRoomBedType, setNewRoomBedType] = useState('King Size Bed');
  const [newRoomRate, setNewRoomRate] = useState(2000);
  const [newRoomMealsRate, setNewRoomMealsRate] = useState(2500);
  const [newRoomOccupancy, setNewRoomOccupancy] = useState(2);
  const [newRoomMaxOccupancy, setNewRoomMaxOccupancy] = useState(3);
  const [newRoomExtraPaxFee, setNewRoomExtraPaxFee] = useState(500);
  const [newRoomAmenities, setNewRoomAmenities] = useState<string[]>(['AC', 'High-Speed Wi-Fi', '4K Smart TV', '24x7 Hot Geyser']);
  const [customAmenityInput, setCustomAmenityInput] = useState('');
  const [newRoomImage, setNewRoomImage] = useState('');
  const [newRoomStatus, setNewRoomStatus] = useState<RoomAsset['status']>('Available');
  const [newRoomBlockedReason, setNewRoomBlockedReason] = useState('');
  const [newRoomAllowExtraBed, setNewRoomAllowExtraBed] = useState<boolean>(true);

  const openAddRoomModal = () => {
    setEditingRoomId(null);
    setNewRoomNumber('');
    const defaultGrp = assetGroups[0];
    setNewRoomCategory(defaultGrp?.name || 'Standard');
    setNewRoomFloor('1st Floor');
    setNewRoomBedType('King Size Bed');
    setNewRoomRate(defaultGrp?.basePrice || 2000);
    setNewRoomMealsRate((defaultGrp?.basePrice || 2000) + 500);
    setNewRoomOccupancy(2);
    setNewRoomMaxOccupancy(3);
    setNewRoomExtraPaxFee(500);
    setNewRoomAllowExtraBed(true);
    setNewRoomAmenities(['AC', 'High-Speed Wi-Fi', '4K Smart TV', '24x7 Hot Geyser']);
    setNewRoomImage('');
    setNewRoomStatus('Available');
    setNewRoomBlockedReason('');
    setShowAddAssetModal(true);
  };

  const openEditRoomModal = (room: RoomAsset) => {
    setEditingRoomId(room.id);
    setNewRoomNumber(room.number);
    setNewRoomCategory(room.category);
    setNewRoomFloor(room.floor || '1st Floor');
    setNewRoomBedType(room.bedType || 'King Size Bed');
    setNewRoomRate(room.rate);
    setNewRoomMealsRate(room.mealsRate || room.rate + 500);
    setNewRoomOccupancy(room.baseOccupancy || 2);
    setNewRoomMaxOccupancy(room.maxOccupancy || 3);
    setNewRoomExtraPaxFee(room.extraPersonCharge ?? 500);
    setNewRoomAllowExtraBed(room.allowExtraBed !== false);
    setNewRoomAmenities(Array.isArray(room.amenities) && room.amenities.length > 0 ? room.amenities : ['AC', 'High-Speed Wi-Fi']);
    setNewRoomImage(room.images?.[0] || '');
    setNewRoomStatus(room.status || 'Available');
    setNewRoomBlockedReason(room.blockedReason || '');
    setShowAddAssetModal(true);
  };

  const handleRoomImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void readFileAsCompressedDataUrl(file)
      .then((dataUrl) => setNewRoomImage(dataUrl))
      .catch(() => {});
  };

  // Add Asset Group Form
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [pricingMode, setPricingMode] = useState<'Match Pricing' | 'Diff Pricing'>('Diff Pricing');
  const [onlyRoomsPrice, setOnlyRoomsPrice] = useState(2000);
  const [mealsPrice, setMealsPrice] = useState(2500);
  const [epSgPrice, setEpSgPrice] = useState(1800);

  // Block Asset Form
  const [blockRoomNumber, setBlockRoomNumber] = useState(() => rooms[0]?.number || '');
  const [blockStart, setBlockStart] = useState(() => getTodayIst());
  const [blockEnd, setBlockEnd] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [blockReason, setBlockReason] = useState('');

  // Bulk Price Form
  const [bulkGroupId, setBulkGroupId] = useState(() => assetGroups[0]?.id || '');
  const [bulkPlan, setBulkPlan] = useState<MealPlanType>('Only Rooms');
  const [bulkPrice, setBulkPrice] = useState(2000);
  const [bulkStart, setBulkStart] = useState(() => getTodayIst());
  const [bulkEnd, setBulkEnd] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });

  const handleCreateAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomNumber.trim()) return;
    const catName = newRoomCategory.trim() || assetGroups[0]?.name || 'Standard';
    const grp = assetGroups.find((g) => g.name.toLowerCase() === catName.toLowerCase());
    const grpId = grp?.id || `grp-${catName.toLowerCase().replace(/\s+/g, '-')}`;
    if (!grp) {
      onAddAssetGroup({
        id: grpId,
        name: catName,
        description: `${catName} Category`,
        basePrice: newRoomRate,
        taxRate: 5,
        pricingMode: 'Diff Pricing',
        assetCount: 1,
        planPrices: [
          { planName: 'Only Rooms', price: newRoomRate, enabled: true },
          { planName: 'Meals Included', price: newRoomMealsRate || newRoomRate + 500, enabled: true },
          { planName: 'EP(SG)', price: Math.max(500, newRoomRate - 200), enabled: true },
        ],
      });
    }

    const roomPayload: RoomAsset = {
      id: editingRoomId || `rm-${Date.now()}`,
      number: newRoomNumber.trim(),
      name: `Room ${newRoomNumber.trim()}`,
      groupId: grpId,
      category: catName,
      rate: newRoomRate,
      mealsRate: newRoomMealsRate || newRoomRate + 500,
      status: newRoomStatus,
      cleaningStatus: newRoomStatus === 'Dirty' ? 'Dirty' : 'Clean',
      floor: newRoomFloor,
      bedType: newRoomBedType,
      maxOccupancy: newRoomMaxOccupancy,
      baseOccupancy: newRoomOccupancy,
      extraPersonCharge: newRoomExtraPaxFee,
      allowExtraBed: newRoomAllowExtraBed,
      isLive: true,
      amenities: newRoomAmenities.length > 0 ? newRoomAmenities : ['AC', 'High-Speed Wi-Fi'],
      images: newRoomImage ? [newRoomImage] : undefined,
      blockedReason: newRoomStatus === 'Out of Service' ? newRoomBlockedReason || 'Maintenance / Out of Order' : undefined,
    };

    if (editingRoomId && onUpdateRoomAsset) {
      onUpdateRoomAsset(roomPayload);
    } else {
      onAddRoomAsset(roomPayload);
    }
    setEditingRoomId(null);
    setNewRoomNumber('');
    setShowAddAssetModal(false);
  };

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    onAddAssetGroup({
      id: `grp-${Date.now()}`,
      name: groupName.trim(),
      description: groupDesc.trim() || `${groupName.trim()} Category`,
      basePrice: onlyRoomsPrice,
      taxRate: 5,
      pricingMode,
      assetCount: 0,
      planPrices: [
        { planName: 'Only Rooms', price: onlyRoomsPrice, enabled: true },
        { planName: 'Meals Included', price: mealsPrice, enabled: true },
        { planName: 'EP(SG)', price: epSgPrice, enabled: true },
      ],
    });
    setShowAddGroupModal(false);
    setGroupName('');
    setGroupDesc('');
  };

  const handleCreateBlock = (e: React.FormEvent) => {
    e.preventDefault();
    const rm = rooms.find((r) => r.number === blockRoomNumber) || rooms[0];
    if (!rm) return;
    onAddRoomBlock({
      id: `blk-${Date.now()}`,
      category: rm.category,
      roomId: rm.id,
      roomNumber: rm.number,
      roomName: rm.name,
      startDate: blockStart,
      endDate: blockEnd,
      reason: blockReason || 'Maintenance Block',
      createdBy: 'Admin',
      createdAt: new Date().toLocaleString('en-IN'),
    });
    setShowBlockModal(false);
  };

  const handleCreateBulkPrice = (e: React.FormEvent) => {
    e.preventDefault();
    const grp = assetGroups.find((g) => g.id === bulkGroupId) || assetGroups[0];
    if (!grp) return;
    onApplyBulkPrice({
      id: `ph-${Date.now()}`,
      groupId: grp.id,
      groupName: grp.name,
      planName: bulkPlan,
      price: bulkPrice,
      addedOn: new Date().toLocaleString('en-IN'),
      startDate: bulkStart,
      endDate: bulkEnd,
    });
    setShowBulkPriceModal(false);
  };

  const next7Days = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() + idx);
    const dayNum = d.getDay();
    const isWknd = dayNum === 0 || dayNum === 6;
    const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    return { label: isWknd ? `${label} (Wknd)` : label, isWknd };
  });

  return {
    activeSubTab,
    onSubTabChange,
    rooms,
    assetGroups,
    roomBlocks,
    priceHistory,
    onToggleRoomLive,
    onAddRoomAsset,
    onUpdateRoomAsset,
    onDeleteRoomAsset,
    onAddAssetGroup,
    onAddRoomBlock,
    onRemoveRoomBlock,
    onApplyBulkPrice,
    calendarNode,
    qrRoom,
    setQrRoom,
    showAddAssetModal,
    setShowAddAssetModal,
    editingRoomId,
    setEditingRoomId,
    showAddGroupModal,
    setShowAddGroupModal,
    showBlockModal,
    setShowBlockModal,
    showBulkPriceModal,
    setShowBulkPriceModal,
    newRoomNumber,
    setNewRoomNumber,
    newRoomCategory,
    setNewRoomCategory,
    newRoomFloor,
    setNewRoomFloor,
    newRoomBedType,
    setNewRoomBedType,
    newRoomRate,
    setNewRoomRate,
    newRoomMealsRate,
    setNewRoomMealsRate,
    newRoomOccupancy,
    setNewRoomOccupancy,
    newRoomMaxOccupancy,
    setNewRoomMaxOccupancy,
    newRoomExtraPaxFee,
    setNewRoomExtraPaxFee,
    newRoomAmenities,
    setNewRoomAmenities,
    customAmenityInput,
    setCustomAmenityInput,
    newRoomImage,
    setNewRoomImage,
    newRoomStatus,
    setNewRoomStatus,
    newRoomBlockedReason,
    setNewRoomBlockedReason,
    newRoomAllowExtraBed,
    setNewRoomAllowExtraBed,
    openAddRoomModal,
    openEditRoomModal,
    handleRoomImageUpload,
    groupName,
    setGroupName,
    groupDesc,
    setGroupDesc,
    pricingMode,
    setPricingMode,
    onlyRoomsPrice,
    setOnlyRoomsPrice,
    mealsPrice,
    setMealsPrice,
    epSgPrice,
    setEpSgPrice,
    blockRoomNumber,
    setBlockRoomNumber,
    blockStart,
    setBlockStart,
    blockEnd,
    setBlockEnd,
    blockReason,
    setBlockReason,
    bulkGroupId,
    setBulkGroupId,
    bulkPlan,
    setBulkPlan,
    bulkPrice,
    setBulkPrice,
    bulkStart,
    setBulkStart,
    bulkEnd,
    setBulkEnd,
    handleCreateAsset,
    handleCreateGroup,
    handleCreateBlock,
    handleCreateBulkPrice,
    next7Days,
  };
}
