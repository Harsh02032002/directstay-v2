import React from 'react';
import { AssetGroup, PriceHistoryRecord, RoomAsset, RoomBlockRecord } from '@directstay/shared/types/hub';

export interface RoomManagementModuleProps {
  activeSubTab: string;
  onSubTabChange: (subTab: string) => void;
  rooms: RoomAsset[];
  assetGroups: AssetGroup[];
  roomBlocks: RoomBlockRecord[];
  priceHistory: PriceHistoryRecord[];
  onToggleRoomLive: (roomId: string) => void;
  onAddRoomAsset: (newRoom: RoomAsset) => void;
  onUpdateRoomAsset?: (updatedRoom: RoomAsset) => void;
  onDeleteRoomAsset?: (roomId: string) => void;
  onAddAssetGroup: (newGroup: AssetGroup) => void;
  onAddRoomBlock: (newBlock: RoomBlockRecord) => void;
  onRemoveRoomBlock: (blockId: string) => void;
  onApplyBulkPrice: (record: PriceHistoryRecord) => void;
  calendarNode?: React.ReactNode;
}
export const DEFAULT_AMENITIES_LIST = [
  'AC',
  'High-Speed Wi-Fi',
  '4K Smart TV',
  '24x7 Hot Geyser',
  'Tea / Coffee Kettle',
  'Mini Fridge',
  'Electronic Safe',
  'Work Desk & Chair',
  'Complimentary Water',
  'Balcony View',
];
export const SUB_TABS = [
  { id: 'dashboard', label: 'Assets (All Rooms)' },
  { id: 'categories', label: 'Asset Groups & Plans' },
  { id: 'blockAssets', label: 'Block Assets' },
  { id: 'availability', label: 'Room Calendar Matrix' },
  { id: 'priceHistory', label: 'Bulk Pricing & History' },
  { id: 'amenities', label: 'Room Amenities' },
  { id: 'status', label: 'Live Status Board' },
  { id: 'settings', label: 'Tariff Rules' },
];
