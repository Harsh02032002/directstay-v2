import { AssetGroup, BookingRecord, OtaChannelRecord, RoomAsset } from '@directstay/shared/types/hub';
import { type Booking, type TravelAgent, type AgentCommissionPayment } from '@directstay/shared/types/pms';

export interface OtaManagerModuleProps {
  activeSubTab: string;
  onSubTabChange: (subTab: string) => void;
  channels: OtaChannelRecord[];
  rooms: RoomAsset[];
  assetGroups: AssetGroup[];
  bookings?: BookingRecord[];
  appBookings?: Booking[];
  travelAgents?: TravelAgent[];
  agentCommissionPayments?: AgentCommissionPayment[];
  onUpdateTravelAgents?: (agents: TravelAgent[]) => void;
  onUpdateAgentCommissionPayments?: (payments: AgentCommissionPayment[]) => void;
  onAddAuditLog?: (action: string, details: string) => void;
  selectedHotelId?: string;
  hotelName?: string;
  currentRole?: string;
  loggedInUser?: string;
  onSyncChannel?: (channelId: string) => void;
  onToggleChannelConnection?: (channelId: string) => void;
  onSaveChannelCredentials?: (
    channelId: string,
    updates: Partial<OtaChannelRecord>
  ) => void;
  onSimulateOtaBooking?: (channelName: string) => void;
}
export const SUB_TABS = [
  { id: 'calendar', label: 'Rate Calendar' },
  { id: 'channels', label: '1. Channels & API Vault' },
  { id: 'mappings', label: '2. Room Mapping' },
  { id: 'rates', label: '3. Rate & Restrictions' },
  { id: 'inventory', label: '4. Centralized Inventory' },
  { id: 'sync', label: '5. Two-Way Push Engine' },
  { id: 'bookings', label: '6. OTA Booking Feed' },
  { id: 'cancellations', label: '7. Webhooks & Inbound Sim' },
  { id: 'settlements', label: '8. Commission & Revenue' },
  { id: 'logs', label: '9. Webhook & Sync Logs' },
  { id: 'travel_agents', label: '10. Travel Agents & Partners' },
];
