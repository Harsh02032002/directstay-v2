import { useState } from 'react';
import { Booking, RoomCategory } from '@directstay/shared/types/pms';
import type { OtaProvider, ApiLog, WebhookLog, SyncJob, OtaManagerViewProps } from '../shared';
import { INITIAL_OTA_PROVIDERS } from '../shared';

export function useOtaManagerState({
  selectedHotelId = 'hotel-1',
  bookings,
  rooms,
  currentRole,
  onUpdateBookings,
  onUpdateRooms,
  onAddAuditLog
}: OtaManagerViewProps): any {
  // Navigation
  const [activeTab, setActiveTab] = useState<'dashboard' | 'wizard' | 'connections' | 'webhooks' | 'logs' | 'admin'>('dashboard');

  // Core OTA simulation state scoped per selectedHotelId
  const [hotelSandboxMap, setHotelSandboxMap] = useState<Record<string, {
    providers: OtaProvider[];
    roomMappings: Record<string, Record<RoomCategory, string>>;
    rateMappings: Record<string, Record<string, string>>;
    syncFrequencies: Record<string, string>;
    apiLogs: ApiLog[];
    webhookLogs: WebhookLog[];
    syncQueue: SyncJob[];
    credentials: Record<string, Record<string, string>>;
  }>>({});

  const currentHotelSandbox = hotelSandboxMap[selectedHotelId] || {
    providers: INITIAL_OTA_PROVIDERS,
    roomMappings: {},
    rateMappings: {},
    syncFrequencies: {},
    apiLogs: [],
    webhookLogs: [],
    syncQueue: [],
    credentials: {},
  };

  const updateCurrentSandbox = (
    updater: (prev: typeof currentHotelSandbox) => typeof currentHotelSandbox
  ) => {
    setHotelSandboxMap((prevMap) => {
      const existing = prevMap[selectedHotelId] || {
        providers: INITIAL_OTA_PROVIDERS,
        roomMappings: {},
        rateMappings: {},
        syncFrequencies: {},
        apiLogs: [],
        webhookLogs: [],
        syncQueue: [],
        credentials: {},
      };
      return {
        ...prevMap,
        [selectedHotelId]: updater(existing),
      };
    });
  };

  const providers = currentHotelSandbox.providers;
  const setProviders = (updater: OtaProvider[] | ((prev: OtaProvider[]) => OtaProvider[])) =>
    updateCurrentSandbox((s) => ({
      ...s,
      providers: typeof updater === 'function' ? updater(s.providers) : updater,
    }));

  const roomMappings = currentHotelSandbox.roomMappings;
  const setRoomMappings = (updater: Record<string, Record<RoomCategory, string>> | ((prev: Record<string, Record<RoomCategory, string>>) => Record<string, Record<RoomCategory, string>>)) =>
    updateCurrentSandbox((s) => ({
      ...s,
      roomMappings: typeof updater === 'function' ? updater(s.roomMappings) : updater,
    }));

  const rateMappings = currentHotelSandbox.rateMappings;
  const setRateMappings = (updater: Record<string, Record<string, string>> | ((prev: Record<string, Record<string, string>>) => Record<string, Record<string, string>>)) =>
    updateCurrentSandbox((s) => ({
      ...s,
      rateMappings: typeof updater === 'function' ? updater(s.rateMappings) : updater,
    }));

  const syncFrequencies = currentHotelSandbox.syncFrequencies;
  const setSyncFrequencies = (updater: Record<string, string> | ((prev: Record<string, string>) => Record<string, string>)) =>
    updateCurrentSandbox((s) => ({
      ...s,
      syncFrequencies: typeof updater === 'function' ? updater(s.syncFrequencies) : updater,
    }));

  const apiLogs = currentHotelSandbox.apiLogs;
  const setApiLogs = (updater: ApiLog[] | ((prev: ApiLog[]) => ApiLog[])) =>
    updateCurrentSandbox((s) => ({
      ...s,
      apiLogs: typeof updater === 'function' ? updater(s.apiLogs) : updater,
    }));

  const webhookLogs = currentHotelSandbox.webhookLogs;
  const setWebhookLogs = (updater: WebhookLog[] | ((prev: WebhookLog[]) => WebhookLog[])) =>
    updateCurrentSandbox((s) => ({
      ...s,
      webhookLogs: typeof updater === 'function' ? updater(s.webhookLogs) : updater,
    }));

  const syncQueue = currentHotelSandbox.syncQueue;
  const setSyncQueue = (updater: SyncJob[] | ((prev: SyncJob[]) => SyncJob[])) =>
    updateCurrentSandbox((s) => ({
      ...s,
      syncQueue: typeof updater === 'function' ? updater(s.syncQueue) : updater,
    }));

  // Selected OTA state in Connections Panel
  const [selectedOtaId, setSelectedOtaId] = useState<string>('booking');
  const selectedOta = providers.find(p => p.id === selectedOtaId) || providers[0];

  // Credentials Storage Mask (scoped per hotel)
  const credentials = currentHotelSandbox.credentials;
  const setCredentials = (updater: Record<string, Record<string, string>> | ((prev: Record<string, Record<string, string>>) => Record<string, Record<string, string>>)) =>
    updateCurrentSandbox((s) => ({
      ...s,
      credentials: typeof updater === 'function' ? updater(s.credentials) : updater,
    }));
  const [decryptOtaId, setDecryptOtaId] = useState<string | null>(null);

  // Setup Wizard Multi-Step States
  const [wizardStep, setWizardStep] = useState(1);
  const [wizardSelectedOta, setWizardSelectedOta] = useState<OtaProvider | null>(null);
  const [wizardCreds, setWizardCreds] = useState<Record<string, string>>({});
  const [wizardTesting, setWizardTesting] = useState(false);
  const [wizardTestPassed, setWizardTestPassed] = useState<boolean | null>(null);
  const [wizardRooms, setWizardRooms] = useState<Record<RoomCategory, string>>({
    'Standard': '',
    'Deluxe': '',
    'Executive Suite': '',
    'Presidential Suite': ''
  });
  const [wizardRates, setWizardRates] = useState<Record<string, string>>({
    'Standard Rate': '',
    'Refundable': '',
    'Non-Refundable': ''
  });
  const [wizardSyncFreq, setWizardSyncFreq] = useState('Every 15 Minutes');
  const [wizardSyncInventory, setWizardSyncInventory] = useState(true);
  const [wizardSyncReservations, setWizardSyncReservations] = useState(true);
  const [wizardSearchTerm, setWizardSearchTerm] = useState('');

  // Webhook Simulator State
  const [webhookOta, setWebhookOta] = useState('booking');
  const [webhookEvent, setWebhookEvent] = useState<'New Booking' | 'Cancellation' | 'Booking Update'>('New Booking');
  const [whGuestName, setWhGuestName] = useState('Sarah Jenkins');
  const [whRoomCategory, setWhRoomCategory] = useState<RoomCategory>('Standard');
  const [whNights, setWhNights] = useState(3);
  const [whAmount, setWhAmount] = useState(13500);
  const [webhookLogOutput, setWebhookLogOutput] = useState<string>('');
  const [simulationSuccess, setSimulationSuccess] = useState<string | null>(null);

  // Notification Banner
  const [alertBanner, setAlertBanner] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);
  const triggerAlert = (message: string, type: 'success' | 'info' | 'error') => {
    setAlertBanner({ message, type });
    setTimeout(() => setAlertBanner(null), 5000);
  };

  // Simulated Master Synchronizer Actions
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const triggerAllSync = () => {
    setIsSyncingAll(true);
    setTimeout(() => {
      setIsSyncingAll(false);
      triggerAlert('Master synchronization completed successfully. Rates, Vacancies and Room allocations updated across 4 channels.', 'success');
      onAddAuditLog('OTA Master Sync', 'Pushed live inventory and rates matrices to Booking, Expedia, Agoda, and Airbnb.');
      
      // Append a fresh positive log
      const newLog: ApiLog = {
        id: String(Date.now()),
        otaName: 'Booking.com',
        endpoint: '/v3.2/bulk-update',
        request: '{"sync_all":true,"vacancy_matrix":"current_pms_state"}',
        response: '{"status":"SUCCESS","processed_jobs":4}',
        status: 200,
        executionTime: '241ms',
        createdAt: new Date().toISOString(),
        retryCount: 0
      };
      setApiLogs(prev => [newLog, ...prev]);
    }, 1500);
  };

  // Simulate Testing connection in Wizard or Settings page
  const handleTestConnection = (otaId: string, testCreds: Record<string, string>) => {
    const p = providers.find(o => o.id === otaId);
    if (!p) return;
    
    // Create new API logs
    const testLogId = String(Date.now());
    const newLog: ApiLog = {
      id: testLogId,
      otaName: p.name,
      endpoint: '/handshake',
      request: JSON.stringify({ credential_verification: testCreds }),
      response: '{"status":"CONNECTIVITY_SUCCESS","ssl_verified":true}',
      status: 200,
      executionTime: '145ms',
      createdAt: new Date().toISOString(),
      retryCount: 0
    };

    setApiLogs(prev => [newLog, ...prev]);
    onAddAuditLog(`OTA Connection Test: ${p.name}`, `Dry-run ping returned 200 OK. Auth type: ${p.authType}.`);
  };

  // Webhook Simulator Action (Injects simulated PMS booking scoped to selectedHotelId)
  const handleTriggerWebhook = () => {
    const ota = providers.find(p => p.id === webhookOta) || providers[0];
    const generatedBookingId = `GP-OTA-${Math.floor(100000 + Math.random() * 900000)}`;
    const checkInDate = '2026-07-15';
    const checkOutDate = '2026-07-18';

    if (webhookEvent === 'New Booking') {
      // Create a simulated booking scoped to selectedHotelId
      const newBkg: Booking = {
        id: generatedBookingId,
        hotelId: selectedHotelId,
        guestName: whGuestName,
        mobile: '+91 9876543210',
        email: whGuestName.toLowerCase().replace(' ', '') + '@example.com',
        aadhaarNumber: '1122 3344 5566',
        address: 'Bhubaneswar, India',
        checkInDate,
        checkOutDate,
        nights: whNights,
        adults: 2,
        children: 0,
        roomNumber: 'Unassigned',
        roomType: whRoomCategory,
        advanceAmount: 0,
        paymentMethod: 'Online',
        bookingSource: ota.name as any,
        status: 'Confirmed',
        notes: `[SANDBOX SIMULATION] Parsed via simulated ${ota.name} Webhook Lab listener.`,
        isCheckedIn: false
      };

      onUpdateBookings(prev => [newBkg, ...prev]);
      
      const payloadObj = {
        mode: 'SANDBOX_SIMULATION',
        hotelId: selectedHotelId,
        transaction: generatedBookingId,
        ota: ota.name,
        guest: whGuestName,
        nights: whNights,
        room: whRoomCategory,
        total_price: whAmount,
        currency: 'INR',
        secure_token: 'wh_sandbox_928491029'
      };

      setWebhookLogOutput(JSON.stringify(payloadObj, null, 2));

      // Log into webhooks database
      const whLog: WebhookLog = {
        id: String(Date.now()),
        otaName: ota.name,
        eventType: 'New Booking',
        payload: JSON.stringify(payloadObj),
        receivedAt: new Date().toISOString(),
        pmsSynced: true
      };
      setWebhookLogs(prev => [whLog, ...prev]);

      // Add API Log to DB
      const apiL: ApiLog = {
        id: String(Date.now() + 1),
        otaName: ota.name,
        endpoint: '/webhook/booking-receive (sandbox)',
        request: 'OTA Sandbox Webhook Push Event',
        response: '{"pms_acknowledgement":"SANDBOX_ACCEPTED","booking_id":"' + generatedBookingId + '"}',
        status: 201,
        executionTime: '88ms',
        createdAt: new Date().toISOString(),
        retryCount: 0
      };
      setApiLogs(prev => [apiL, ...prev]);

      onAddAuditLog('OTA Sandbox Webhook Booking', `Simulated Reservation ${generatedBookingId} from ${ota.name} (Sandbox) for ${whGuestName}.`);
      setSimulationSuccess(`Simulated Booking ${generatedBookingId} for ${whGuestName} from ${ota.name} (Sandbox Mode)!`);
    } 
    else if (webhookEvent === 'Cancellation') {
      // Find a booking from this OTA in current hotel
      const match = bookings.find(b => b.bookingSource === ota.name && b.status !== 'Cancelled' && (!b.hotelId || b.hotelId === selectedHotelId));
      if (!match) {
        setWebhookLogOutput('// Error: No active bookings found for source: ' + ota.name);
        triggerAlert(`No active bookings found for ${ota.name} to cancel in simulation. Try registering one first!`, 'error');
        return;
      }

      onUpdateBookings(prev => prev.map(b => b.id === match.id ? { ...b, status: 'Cancelled' } : b));

      const payloadObj = {
        mode: 'SANDBOX_SIMULATION',
        cancellation_id: 'OTA-CAN-' + Math.floor(1000 + Math.random()*9000),
        original_booking_id: match.id,
        guest_name: match.guestName,
        ota_source: ota.name,
        refund_amount: 0,
        status: 'cancelled_by_guest'
      };
      setWebhookLogOutput(JSON.stringify(payloadObj, null, 2));

      const whLog: WebhookLog = {
        id: String(Date.now()),
        otaName: ota.name,
        eventType: 'Cancellation',
        payload: JSON.stringify(payloadObj),
        receivedAt: new Date().toISOString(),
        pmsSynced: true
      };
      setWebhookLogs(prev => [whLog, ...prev]);

      onAddAuditLog('OTA Sandbox Webhook Cancellation', `Simulated cancellation webhook for ${match.id} (${match.guestName}) from ${ota.name}.`);
      setSimulationSuccess(`Processed simulated cancellation of Booking ${match.id} via ${ota.name} Sandbox Webhook!`);
    } 
    else {
      // Booking Update
      const match = bookings.find(b => b.bookingSource === ota.name && b.status !== 'Cancelled' && (!b.hotelId || b.hotelId === selectedHotelId));
      if (!match) {
        setWebhookLogOutput('// Error: No active bookings found for source: ' + ota.name);
        triggerAlert(`No active bookings found for ${ota.name} to modify in simulation.`, 'error');
        return;
      }

      onUpdateBookings(prev => prev.map(b => b.id === match.id ? { ...b, guestName: b.guestName + ' (Modified)' } : b));

      const payloadObj = {
        mode: 'SANDBOX_SIMULATION',
        modification_id: 'OTA-MOD-' + Math.floor(1000 + Math.random()*9000),
        original_booking_id: match.id,
        updated_guest_name: match.guestName + ' (Modified)',
        notes: 'Extended checkout time request via sandbox API request'
      };
      setWebhookLogOutput(JSON.stringify(payloadObj, null, 2));

      const whLog: WebhookLog = {
        id: String(Date.now()),
        otaName: ota.name,
        eventType: 'Booking Update',
        payload: JSON.stringify(payloadObj),
        receivedAt: new Date().toISOString(),
        pmsSynced: true
      };
      setWebhookLogs(prev => [whLog, ...prev]);
      setSimulationSuccess(`Processed simulated modification on Booking ${match.id} via ${ota.name} Sandbox Webhook!`);
    }
  };

  // Helper for formatting date
  const fmtDate = (iso: string) => {
    return iso.replace('T', ' ').substring(0, 19);
  };

  return {
    selectedHotelId,
    bookings,
    rooms,
    currentRole,
    onUpdateBookings,
    onUpdateRooms,
    onAddAuditLog,
    activeTab,
    setActiveTab,
    hotelSandboxMap,
    setHotelSandboxMap,
    currentHotelSandbox,
    updateCurrentSandbox,
    providers,
    setProviders,
    roomMappings,
    setRoomMappings,
    rateMappings,
    setRateMappings,
    syncFrequencies,
    setSyncFrequencies,
    apiLogs,
    setApiLogs,
    webhookLogs,
    setWebhookLogs,
    syncQueue,
    setSyncQueue,
    selectedOtaId,
    setSelectedOtaId,
    selectedOta,
    credentials,
    setCredentials,
    decryptOtaId,
    setDecryptOtaId,
    wizardStep,
    setWizardStep,
    wizardSelectedOta,
    setWizardSelectedOta,
    wizardCreds,
    setWizardCreds,
    wizardTesting,
    setWizardTesting,
    wizardTestPassed,
    setWizardTestPassed,
    wizardRooms,
    setWizardRooms,
    wizardRates,
    setWizardRates,
    wizardSyncFreq,
    setWizardSyncFreq,
    wizardSyncInventory,
    setWizardSyncInventory,
    wizardSyncReservations,
    setWizardSyncReservations,
    wizardSearchTerm,
    setWizardSearchTerm,
    webhookOta,
    setWebhookOta,
    webhookEvent,
    setWebhookEvent,
    whGuestName,
    setWhGuestName,
    whRoomCategory,
    setWhRoomCategory,
    whNights,
    setWhNights,
    whAmount,
    setWhAmount,
    webhookLogOutput,
    setWebhookLogOutput,
    simulationSuccess,
    setSimulationSuccess,
    alertBanner,
    setAlertBanner,
    triggerAlert,
    isSyncingAll,
    setIsSyncingAll,
    triggerAllSync,
    handleTestConnection,
    handleTriggerWebhook,
    fmtDate,
  };
}
