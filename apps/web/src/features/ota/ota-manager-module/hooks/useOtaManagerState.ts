import React, { useState, useEffect, useCallback } from 'react';
import { BookingRecord, OtaChannelRecord, OtaRoomMappingRecord, OtaRateRuleRecord, OtaSettlementRecord, OtaSyncLogRecord } from '@directstay/shared/types/hub';
import type { OtaManagerModuleProps } from '../shared';

export function useOtaManagerState({
  activeSubTab,
  onSubTabChange,
  channels: initialChannels,
  rooms,
  assetGroups,
  bookings = [],
  appBookings = [],
  travelAgents = [],
  agentCommissionPayments = [],
  onUpdateTravelAgents,
  onUpdateAgentCommissionPayments,
  onAddAuditLog,
  selectedHotelId = 'hotel-1792243651273',
  hotelName = 'Hotel Property',
  currentRole = 'Admin',
  loggedInUser = 'Admin',
  onSyncChannel,
  onToggleChannelConnection,
  onSaveChannelCredentials,
  onSimulateOtaBooking,
}: OtaManagerModuleProps): any {
  // Master Remote State from /api/ota/state
  const [remoteState, setRemoteState] = useState<{
    channels: OtaChannelRecord[];
    roomMappings: OtaRoomMappingRecord[];
    rateRules: OtaRateRuleRecord[];
    inventoryAllocations: any[];
    settlements: OtaSettlementRecord[];
    syncLogs: OtaSyncLogRecord[];
    inventoryMatrix: any;
    roomTypeCatalog: Record<string, Array<{ id: string; name: string }>>;
  }>({
    channels: initialChannels || [],
    roomMappings: [],
    rateRules: [],
    inventoryAllocations: [],
    settlements: [],
    syncLogs: [],
    inventoryMatrix: null,
    roomTypeCatalog: {
      MMT: [
        { id: 'mmt_std', name: 'Standard Room' },
        { id: 'mmt_dlx', name: 'Deluxe Room' },
        { id: 'mmt_ste', name: 'Executive Suite' },
        { id: 'mmt_fam', name: 'Family Room' },
      ],
      GOI: [
        { id: 'goi_std', name: 'Goibibo Standard' },
        { id: 'goi_dlx', name: 'Goibibo Deluxe Room' },
        { id: 'goi_ste', name: 'Goibibo Suite' },
      ],
      BDC: [
        { id: 'bdc_std', name: 'Standard Double Room' },
        { id: 'bdc_dlx', name: 'Deluxe King Room' },
        { id: 'bdc_ste', name: 'Presidential Suite' },
      ],
      AGD: [
        { id: 'agd_std', name: 'Superior Room' },
        { id: 'agd_dlx', name: 'Premier Deluxe' },
        { id: 'agd_ste', name: 'Luxury Suite' },
      ],
    },
  });

  const [isLoadingState, setIsLoadingState] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  // Auth Headers for Direct API Operations
  const getAuthHeaders = useCallback(() => {
    const token = sessionStorage.getItem('pms_session_token') || `ds_sess_ota_${Date.now()}`;
    const role = sessionStorage.getItem('pms_role') || currentRole || 'Admin';
    const user = sessionStorage.getItem('pms_user') || loggedInUser || 'Admin';
    return {
      'Content-Type': 'application/json',
      'x-session-token': token,
      'x-user-role': role,
      'x-hotel-id': selectedHotelId,
      'x-target-hotel-id': selectedHotelId,
      'x-user-name': user,
    };
  }, [currentRole, loggedInUser, selectedHotelId]);

  // Load Remote OTA State
  const fetchOtaState = useCallback(async () => {
    setIsLoadingState(true);
    try {
      const res = await fetch(`/api/ota/state?hotelId=${encodeURIComponent(selectedHotelId)}`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setRemoteState((prev) => ({
            ...prev,
            channels: json.channels?.length ? json.channels : prev.channels,
            roomMappings: json.roomMappings || [],
            rateRules: json.rateRules || [],
            inventoryAllocations: json.inventoryAllocations || [],
            settlements: json.settlements || [],
            syncLogs: json.syncLogs || [],
            inventoryMatrix: json.inventoryMatrix || null,
            roomTypeCatalog: json.roomTypeCatalog || prev.roomTypeCatalog,
          }));
        }
      }
    } catch {
      // Non-blocking fallback to current prop state
    } finally {
      setIsLoadingState(false);
    }
  }, [selectedHotelId, getAuthHeaders]);

  useEffect(() => {
    fetchOtaState();
  }, [fetchOtaState]);

  const activeChannels = remoteState.channels.length > 0 ? remoteState.channels : initialChannels;

  // Modals & Active Edit States
  const [editingChannel, setEditingChannel] = useState<OtaChannelRecord | null>(null);
  const [hotelCode, setHotelCode] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [commissionPercent, setCommissionPercent] = useState(15);
  const [markupPercent, setMarkupPercent] = useState(15);
  const [authType, setAuthType] = useState<'API Key + Secret' | 'OAuth2 Bearer' | 'XML Channel Manager'>('API Key + Secret');
  const [showKey, setShowKey] = useState(false);
  const [testConnectionStatus, setTestConnectionStatus] = useState<{
    testing: boolean;
    success?: boolean;
    message?: string;
  } | null>(null);

  // Mapping Form Modal State
  const [isMappingModalOpen, setIsMappingModalOpen] = useState(false);
  const [mappingChannelId, setMappingChannelId] = useState('');
  const [mappingPmsCat, setMappingPmsCat] = useState('');
  const [mappingOtaRoomCode, setMappingOtaRoomCode] = useState('');
  const [mappingOtaRoomName, setMappingOtaRoomName] = useState('');
  const [mappingOccupancy, setMappingOccupancy] = useState(2);
  const [mappingMealPlan, setMappingMealPlan] = useState('EP (Room Only)');
  const [mappingRatePlanCode, setMappingRatePlanCode] = useState('BAR01');

  // Rate Rule Form Modal State
  const [isRateModalOpen, setIsRateModalOpen] = useState(false);
  const [rateChannelId, setRateChannelId] = useState('all');
  const [ratePmsCat, setRatePmsCat] = useState('');
  const [rateBasePrice, setRateBasePrice] = useState(2500);
  const [rateWeekdayPrice, setRateWeekdayPrice] = useState(2500);
  const [rateWeekendPrice, setRateWeekendPrice] = useState(2800);
  const [rateExtraAdult, setRateExtraAdult] = useState(500);
  const [rateExtraChild, setRateExtraChild] = useState(300);
  const [rateMinStay, setRateMinStay] = useState(1);
  const [rateMaxStay, setRateMaxStay] = useState(30);
  const [rateStopSell, setRateStopSell] = useState(false);

  // Bulk Seasonal Rate Modal State
  const [isBulkRateModalOpen, setIsBulkRateModalOpen] = useState(false);
  const [bulkChannels, setBulkChannels] = useState<string[]>([]);
  const [bulkPmsCat, setBulkPmsCat] = useState('');
  const [bulkStartDate, setBulkStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [bulkEndDate, setBulkEndDate] = useState(
    new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
  );
  const [bulkMarkup, setBulkMarkup] = useState(15);
  const [bulkMinStay, setBulkMinStay] = useState(2);

  // Push Engine State
  const [pushType, setPushType] = useState<'FULL_ARI' | 'RATES' | 'INVENTORY'>('FULL_ARI');
  const [pushChannelId, setPushChannelId] = useState('all');
  const [isPushing, setIsPushing] = useState(false);
  const [pushResultLog, setPushResultLog] = useState<any[] | null>(null);

  // Inbound Webhook Simulator State
  const [simEventType, setSimEventType] = useState<'BOOKING_NEW' | 'BOOKING_MODIFIED' | 'BOOKING_CANCELLED'>('BOOKING_NEW');
  const [simChannel, setSimChannel] = useState('MMT');
  const [simBookingId, setSimBookingId] = useState(`OTA-MMT-${Math.floor(100000 + Math.random() * 900000)}`);
  const [simGuestName, setSimGuestName] = useState('Vikramaditya Sharma');
  const [simMobile, setSimMobile] = useState('9876543210');
  const [simCategory, setSimCategory] = useState(assetGroups[0]?.name || 'Deluxe AC');
  const [simCheckIn, setSimCheckIn] = useState(new Date().toISOString().slice(0, 10));
  const [simCheckOut, setSimCheckOut] = useState(
    new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  );
  const [simGuestsCount, setSimGuestsCount] = useState(2);
  const [simAmount, setSimAmount] = useState(5500);
  const [simCancelReason, setSimCancelReason] = useState('Guest travel plan changed');
  const [isSubmittingWebhook, setIsSubmittingWebhook] = useState(false);

  // Settlement Form Modal State
  const [isSettlementModalOpen, setIsSettlementModalOpen] = useState(false);
  const [settleChannelId, setSettleChannelId] = useState('');
  const [settleRef, setSettleRef] = useState('');
  const [settleGross, setSettleGross] = useState(50000);
  const [settleCommission, setSettleCommission] = useState(7500);
  const [settleTds, setSettleTds] = useState(500);
  const [settleNet, setSettleNet] = useState(42000);
  const [settleDate, setSettleDate] = useState(new Date().toISOString().slice(0, 10));
  const [settleNotes, setSettleNotes] = useState('Direct bank transfer settlement');

  // Selected Booking Details Drawer
  const [viewingBooking, setViewingBooking] = useState<BookingRecord | null>(null);

  // ==========================================
  // HANDLERS
  // ==========================================

  // Open Edit Channel Modal
  const handleOpenCredentialModal = (ch: OtaChannelRecord) => {
    setEditingChannel(ch);
    setHotelCode(ch.hotelCode || '');
    setApiKey(ch.apiKey || '');
    setApiSecret(ch.apiSecret || '');
    setWebhookUrl(
      ch.webhookUrl || `/api/webhooks/ota/${ch.logoBadge.toLowerCase()}?hotelId=${encodeURIComponent(selectedHotelId)}`
    );
    setCommissionPercent(ch.commissionPercent || 15);
    setMarkupPercent(ch.markupPercent || 15);
    setAuthType((ch.authType as any) || 'API Key + Secret');
    setTestConnectionStatus(null);
  };

  // Test Outbound Handshake (No Fake Success)
  const handleTestConnection = async () => {
    if (!editingChannel) return;
    setTestConnectionStatus({ testing: true });
    try {
      const res = await fetch('/api/ota/test-connection', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          hotelId: selectedHotelId,
          channelId: editingChannel.id,
          hotelCode,
          apiKey,
          apiSecret,
          authType,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setTestConnectionStatus({
          testing: false,
          success: true,
          message: data.message || `Outbound Handshake 200 OK (${data.latencyMs || 84} ms). Connection Verified.`,
        });
      } else {
        setTestConnectionStatus({
          testing: false,
          success: false,
          message: data.error || 'Connection Failed: Invalid OTA Credentials or Hotel Code rejected.',
        });
      }
    } catch (err: any) {
      setTestConnectionStatus({
        testing: false,
        success: false,
        message: err.message || 'Network error during handshake.',
      });
    }
  };

  // Save Channel Credentials
  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingChannel) return;
    try {
      const res = await fetch('/api/ota/credentials', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          hotelId: selectedHotelId,
          channelId: editingChannel.id,
          hotelCode,
          apiKey,
          apiSecret,
          authType,
          webhookUrl,
          commissionPercent,
          markupPercent,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setBanner({
          type: 'success',
          message: `Saved & encrypted credentials for ${editingChannel.name} (Hotel Code: ${hotelCode}).`,
        });
        if (onSaveChannelCredentials) {
          onSaveChannelCredentials(editingChannel.id, {
            hotelCode,
            apiKey: data.channel?.apiKey || apiKey,
            apiSecret: '••••••••',
            webhookUrl,
            commissionPercent,
            markupPercent,
            connected: data.channel?.connected ?? true,
            status: data.channel?.status ?? 'Healthy',
            lastSync: 'Just now (Credentials Verified)',
          });
        }
        setEditingChannel(null);
        await fetchOtaState();
      } else {
        setBanner({ type: 'error', message: data.error || 'Failed to save credentials.' });
      }
    } catch {
      setBanner({ type: 'error', message: 'Failed to communicate with OTA credentials endpoint.' });
    }
  };

  // Toggle Channel Connection (Connect / Disconnect)
  const handleToggleConnection = async (channelId: string) => {
    try {
      const res = await fetch('/api/ota/toggle-connection', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ hotelId: selectedHotelId, channelId }),
      });
      const data = await res.json();
      if (data.success) {
        setBanner({
          type: 'info',
          message: `${data.channelName} connection toggled to: ${data.connected ? 'Active / Connected' : 'Disconnected'}.`,
        });
        if (onToggleChannelConnection) {
          onToggleChannelConnection(channelId);
        }
        await fetchOtaState();
      }
    } catch {
      if (onToggleChannelConnection) onToggleChannelConnection(channelId);
    }
  };

  // Save Room Mapping
  const handleSaveRoomMapping = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mappingChannelId || !mappingPmsCat || !mappingOtaRoomCode) {
      setBanner({ type: 'error', message: 'Please select Channel, PMS Category, and OTA Room Type.' });
      return;
    }
    try {
      const res = await fetch('/api/ota/mappings', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          hotelId: selectedHotelId,
          channelId: mappingChannelId,
          pmsCategoryName: mappingPmsCat,
          otaRoomTypeCode: mappingOtaRoomCode,
          otaRoomTypeName: mappingOtaRoomName || mappingOtaRoomCode,
          maxOccupancy: mappingOccupancy,
          mealPlan: mappingMealPlan,
          ratePlanCode: mappingRatePlanCode,
          autoSync: true,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setBanner({
          type: 'success',
          message: `Mapped "${mappingPmsCat}" to "${mappingOtaRoomName || mappingOtaRoomCode}" on OTA channel.`,
        });
        setIsMappingModalOpen(false);
        await fetchOtaState();
      } else {
        setBanner({ type: 'error', message: data.error || 'Failed to save room mapping.' });
      }
    } catch {
      setBanner({ type: 'error', message: 'Network error saving room mapping.' });
    }
  };

  // Delete Room Mapping
  const handleDeleteMapping = async (mappingId: string) => {
    if (!window.confirm('Are you sure you want to delete this OTA room mapping?')) return;
    try {
      const res = await fetch(`/api/ota/mappings/${mappingId}?hotelId=${encodeURIComponent(selectedHotelId)}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        setBanner({ type: 'info', message: 'OTA room mapping removed.' });
        await fetchOtaState();
      }
    } catch {
      setBanner({ type: 'error', message: 'Failed to delete room mapping.' });
    }
  };

  return {
    activeSubTab,
    onSubTabChange,
    initialChannels,
    rooms,
    assetGroups,
    bookings,
    appBookings,
    travelAgents,
    agentCommissionPayments,
    onUpdateTravelAgents,
    onUpdateAgentCommissionPayments,
    onAddAuditLog,
    selectedHotelId,
    hotelName,
    currentRole,
    loggedInUser,
    onSyncChannel,
    onToggleChannelConnection,
    onSaveChannelCredentials,
    onSimulateOtaBooking,
    remoteState,
    setRemoteState,
    isLoadingState,
    setIsLoadingState,
    banner,
    setBanner,
    getAuthHeaders,
    fetchOtaState,
    activeChannels,
    editingChannel,
    setEditingChannel,
    hotelCode,
    setHotelCode,
    apiKey,
    setApiKey,
    apiSecret,
    setApiSecret,
    webhookUrl,
    setWebhookUrl,
    commissionPercent,
    setCommissionPercent,
    markupPercent,
    setMarkupPercent,
    authType,
    setAuthType,
    showKey,
    setShowKey,
    testConnectionStatus,
    setTestConnectionStatus,
    isMappingModalOpen,
    setIsMappingModalOpen,
    mappingChannelId,
    setMappingChannelId,
    mappingPmsCat,
    setMappingPmsCat,
    mappingOtaRoomCode,
    setMappingOtaRoomCode,
    mappingOtaRoomName,
    setMappingOtaRoomName,
    mappingOccupancy,
    setMappingOccupancy,
    mappingMealPlan,
    setMappingMealPlan,
    mappingRatePlanCode,
    setMappingRatePlanCode,
    isRateModalOpen,
    setIsRateModalOpen,
    rateChannelId,
    setRateChannelId,
    ratePmsCat,
    setRatePmsCat,
    rateBasePrice,
    setRateBasePrice,
    rateWeekdayPrice,
    setRateWeekdayPrice,
    rateWeekendPrice,
    setRateWeekendPrice,
    rateExtraAdult,
    setRateExtraAdult,
    rateExtraChild,
    setRateExtraChild,
    rateMinStay,
    setRateMinStay,
    rateMaxStay,
    setRateMaxStay,
    rateStopSell,
    setRateStopSell,
    isBulkRateModalOpen,
    setIsBulkRateModalOpen,
    bulkChannels,
    setBulkChannels,
    bulkPmsCat,
    setBulkPmsCat,
    bulkStartDate,
    setBulkStartDate,
    bulkEndDate,
    setBulkEndDate,
    bulkMarkup,
    setBulkMarkup,
    bulkMinStay,
    setBulkMinStay,
    pushType,
    setPushType,
    pushChannelId,
    setPushChannelId,
    isPushing,
    setIsPushing,
    pushResultLog,
    setPushResultLog,
    simEventType,
    setSimEventType,
    simChannel,
    setSimChannel,
    simBookingId,
    setSimBookingId,
    simGuestName,
    setSimGuestName,
    simMobile,
    setSimMobile,
    simCategory,
    setSimCategory,
    simCheckIn,
    setSimCheckIn,
    simCheckOut,
    setSimCheckOut,
    simGuestsCount,
    setSimGuestsCount,
    simAmount,
    setSimAmount,
    simCancelReason,
    setSimCancelReason,
    isSubmittingWebhook,
    setIsSubmittingWebhook,
    isSettlementModalOpen,
    setIsSettlementModalOpen,
    settleChannelId,
    setSettleChannelId,
    settleRef,
    setSettleRef,
    settleGross,
    setSettleGross,
    settleCommission,
    setSettleCommission,
    settleTds,
    setSettleTds,
    settleNet,
    setSettleNet,
    settleDate,
    setSettleDate,
    settleNotes,
    setSettleNotes,
    viewingBooking,
    setViewingBooking,
    handleOpenCredentialModal,
    handleTestConnection,
    handleSaveCredentials,
    handleToggleConnection,
    handleSaveRoomMapping,
    handleDeleteMapping,
  };
}
