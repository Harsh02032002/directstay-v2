import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Globe,
  Send,
  RefreshCw,
  Copy,
  CheckCircle2,
  KeyRound,
  ShieldCheck,
  Zap,
  Calendar,
  Plus,
  Trash2,
  Radio,
} from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';

interface AiosellRatePlanItem {
  rateplanCode: string;
  label?: string;
  mealPlan?: string;
  baseRate?: number;
}

interface AiosellMappingRow {
  pmsCategory: string;
  roomCode: string;
  ratePlansText: string;
  available: number;
  baseRate: number;
}

interface AiosellChannelPanelProps {
  selectedHotelId: string;
  getAuthHeaders: () => Record<string, string>;
  onAfterSync?: () => void;
  assetGroups?: Array<{ id: string; name: string; basePrice?: number }>;
  rooms?: Array<{ id?: string; category?: string; status?: string; rate?: number; isLive?: boolean }>;
  inventoryMatrix?: any;
  rateRules?: any[];
}

function slugifyCode(input: string, fallback = 'standard'): string {
  const s = String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || fallback;
}

export const AiosellChannelPanel: React.FC<AiosellChannelPanelProps> = ({
  selectedHotelId,
  getAuthHeaders,
  onAfterSync,
  assetGroups = [],
  rooms = [],
  inventoryMatrix,
  rateRules = [],
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const tomorrowIso = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const [enabled, setEnabled] = useState(false);
  const [autoSyncInventory, setAutoSyncInventory] = useState(false);
  const [isSandbox, setIsSandbox] = useState(true);
  const [hotelCode, setHotelCode] = useState('sandbox-pms');
  const [pmsSlug, setPmsSlug] = useState('sample-pms');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [hasSavedPassword, setHasSavedPassword] = useState(false);
  const [connectedChannelsText, setConnectedChannelsText] = useState('gommt, agoda, booking.com');
  const [webhookUrl, setWebhookUrl] = useState('https://directstay.online/api/ota/aiosell/webhook');

  // Date Range & Restrictions
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(tomorrowIso);
  const [minStay, setMinStay] = useState<number>(1);
  const [maxStay, setMaxStay] = useState<number>(14);
  const [stopSell, setStopSell] = useState<boolean>(false);
  const [closeOnArrival, setCloseOnArrival] = useState<boolean>(false);
  const [closeOnDeparture, setCloseOnDeparture] = useState<boolean>(false);

  // Dynamic Room & Rate Plan Mapping Rows
  const [mappingRows, setMappingRows] = useState<AiosellMappingRow[]>([]);

  const [isSavingCfg, setIsSavingCfg] = useState(false);
  const [isPushing, setIsPushing] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [isFetchingMapping, setIsFetchingMapping] = useState(false);
  const [isTestingWebhook, setIsTestingWebhook] = useState(false);
  const [liveSnapshot, setLiveSnapshot] = useState<any>(null);
  const [lastPushResult, setLastPushResult] = useState<any>(null);

  const categoryMetaMap = useMemo(() => {
    const map = new Map<string, { avail: number; baseRate: number }>();
    for (const cat of inventoryMatrix?.dateWiseByCategory || []) {
      const key = String(cat.categoryName || '').toLowerCase();
      const firstDay = cat.daily?.[0];
      map.set(key, {
        avail: firstDay ? Number(firstDay.availableRooms ?? 0) : Number(cat.totalRooms ?? 0),
        baseRate: Number(cat.basePrice ?? 2000),
      });
    }
    for (const grp of assetGroups) {
      const key = String(grp.name || '').toLowerCase();
      if (!map.has(key)) {
        const catRooms = rooms.filter((r) => String(r.category || '').toLowerCase() === key);
        const avail = catRooms.filter((r) => r.status === 'Available' && r.isLive !== false).length;
        map.set(key, {
          avail,
          baseRate: Number(grp.basePrice ?? catRooms[0]?.rate ?? 2000),
        });
      }
    }
    for (const rule of rateRules) {
      const key = String(rule?.pmsCategoryName || '').toLowerCase();
      if (!key) continue;
      const prev = map.get(key);
      const rPrice = Number(rule.otaBasePrice || rule.weekdayRate || 0);
      if (prev && rPrice > 0) {
        map.set(key, { ...prev, baseRate: rPrice });
      }
    }
    return map;
  }, [inventoryMatrix, assetGroups, rooms, rateRules]);

  const toUiRows = useCallback(
    (rawMappings: any[]): AiosellMappingRow[] => {
      if (!Array.isArray(rawMappings) || rawMappings.length === 0) return [];
      return rawMappings.map((m) => {
        const cat = String(m.pmsCategory || m.pmsCategoryName || '').trim() || 'Standard';
        const roomCode = String(m.roomCode || slugifyCode(cat)).trim();
        const rpList: AiosellRatePlanItem[] = Array.isArray(m.ratePlans)
          ? m.ratePlans.map((rp: any) =>
              typeof rp === 'string'
                ? { rateplanCode: rp }
                : { rateplanCode: String(rp?.rateplanCode || ''), baseRate: rp?.baseRate }
            )
          : [];
        const codes = rpList.map((r) => r.rateplanCode).filter(Boolean);
        const meta = categoryMetaMap.get(cat.toLowerCase());
        const savedRate = rpList.find((r) => Number(r.baseRate) > 0)?.baseRate;
        return {
          pmsCategory: cat,
          roomCode,
          ratePlansText: codes.length > 0 ? codes.join(', ') : `${roomCode}-ep`,
          available: meta ? meta.avail : 1,
          baseRate: Number(savedRate || meta?.baseRate || 2000),
        };
      });
    },
    [categoryMetaMap]
  );

  const loadConfig = useCallback(async () => {
    try {
      const res = await fetch(`/api/ota/aiosell/config?hotelId=${encodeURIComponent(selectedHotelId)}`, {
        headers: getAuthHeaders(),
      });
      if (!res.ok) return;
      const json = await res.json();
      if (json.success && json.config) {
        setEnabled(Boolean(json.config.enabled));
        setAutoSyncInventory(Boolean(json.config.autoSyncInventory));
        setIsSandbox(Boolean(json.config.isSandbox));
        setHotelCode(json.config.hotelCode || 'sandbox-pms');
        setPmsSlug(json.config.pmsSlug || 'sample-pms');
        setUsername(json.config.username || '');
        setHasSavedPassword(Boolean(json.config.hasPassword));
        setPassword('');
        if (Array.isArray(json.config.connectedChannels) && json.config.connectedChannels.length > 0) {
          setConnectedChannelsText(json.config.connectedChannels.join(', '));
        }
        if (Array.isArray(json.config.roomMappings)) {
          setMappingRows(toUiRows(json.config.roomMappings));
        }
        if (json.productionWebhookUrl) setWebhookUrl(json.productionWebhookUrl);
      }
    } catch {
      // ignore initial fetch error
    }
  }, [selectedHotelId, getAuthHeaders, toUiRows]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  // Refresh live available counts in mapping rows when inventoryMatrix updates
  useEffect(() => {
    if (!inventoryMatrix?.dateWiseByCategory?.length) return;
    setMappingRows((prev) =>
      prev.map((row) => {
        const meta = categoryMetaMap.get(row.pmsCategory.toLowerCase());
        if (!meta) return row;
        return { ...row, available: meta.avail };
      })
    );
  }, [inventoryMatrix, categoryMetaMap]);

  const buildRoomMappingsPayload = () =>
    mappingRows
      .filter((r) => r.pmsCategory.trim() || r.roomCode.trim())
      .map((r) => {
        const cleanCat = r.pmsCategory.trim() || r.roomCode.trim();
        const cleanCode = r.roomCode.trim() || slugifyCode(cleanCat);
        const codes = r.ratePlansText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        return {
          pmsCategory: cleanCat,
          roomCode: cleanCode,
          ratePlans: (codes.length > 0 ? codes : [`${cleanCode}-ep`]).map((code) => ({
            rateplanCode: code,
            baseRate: Math.max(0, Number(r.baseRate) || 0),
          })),
        };
      });

  const parsedChannelsList = () =>
    connectedChannelsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSaveConfig = async () => {
    setIsSavingCfg(true);
    try {
      const res = await fetch('/api/ota/aiosell/config', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          hotelId: selectedHotelId,
          enabled,
          autoSyncInventory,
          hotelCode,
          pmsSlug,
          username,
          ...(password.trim() ? { password: password.trim() } : {}),
          connectedChannels: parsedChannelsList(),
          roomMappings: buildRoomMappingsPayload(),
        }),
      });
      const json = await res.json();
      if (json.success) {
        if (json.config) {
          setIsSandbox(Boolean(json.config.isSandbox));
          setHasSavedPassword(Boolean(json.config.hasPassword));
          setPassword('');
          if (Array.isArray(json.config.roomMappings)) {
            setMappingRows(toUiRows(json.config.roomMappings));
          }
        }
        showToast('Aiosell Channel Manager configuration & room mappings saved!', 'success');
      } else {
        showToast(json.error || 'Failed to save Aiosell settings', 'error');
      }
    } catch {
      showToast('Network error saving Aiosell configuration', 'error');
    } finally {
      setIsSavingCfg(false);
    }
  };

  const handlePushToAiosell = async (mode: 'INVENTORY' | 'RATES' | 'RESTRICTIONS' | 'FULL_ARI', useLivePmsMatrix = false) => {
    setIsPushing(true);
    try {
      const normalizedMappings = buildRoomMappingsPayload();
      const roomsPayload = normalizedMappings.map((m, idx) => ({
        roomCode: m.roomCode,
        available: Math.max(0, Number(mappingRows[idx]?.available ?? 0)),
      }));
      const ratesPayload = normalizedMappings.flatMap((m, idx) =>
        m.ratePlans.map((rp) => ({
          roomCode: m.roomCode,
          rateplanCode: rp.rateplanCode,
          rate: Math.max(0, Number(mappingRows[idx]?.baseRate ?? rp.baseRate ?? 0)),
        }))
      );

      const res = await fetch('/api/ota/aiosell/push', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          hotelId: selectedHotelId,
          mode,
          startDate,
          endDate,
          useDynamicMappings: useLivePmsMatrix,
          config: {
            hotelCode,
            pmsSlug,
            username,
            ...(password.trim() ? { password: password.trim() } : {}),
            connectedChannels: parsedChannelsList(),
            roomMappings: normalizedMappings,
          },
          toChannels: parsedChannelsList(),
          ...(useLivePmsMatrix
            ? {}
            : {
                rooms: roomsPayload,
                rates: ratesPayload,
              }),
          restrictionRooms: normalizedMappings.map((m) => m.roomCode),
          restrictions: {
            stopSell,
            minimumStay: minStay,
            maximumStay: maxStay,
            closeOnArrival,
            closeOnDeparture,
          },
        }),
      });
      const json = await res.json();
      setLastPushResult(json);
      if (json.success) {
        showToast(`Aiosell ${mode} push succeeded! Updates live on Aiosell.`, 'success');
        onAfterSync?.();
      } else {
        showToast(json.error || 'Aiosell push returned an error — check response log below.', 'warning');
      }
    } catch {
      showToast('Network error pushing to Aiosell API', 'error');
    } finally {
      setIsPushing(false);
    }
  };

  const handleFetchPropertyMapping = async () => {
    setIsFetchingMapping(true);
    try {
      const res = await fetch('/api/ota/aiosell/fetch', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          hotelId: selectedHotelId,
          type: 'property_details',
          config: {
            hotelCode,
            pmsSlug,
            username,
            ...(password.trim() ? { password: password.trim() } : {}),
          },
        }),
      });
      const json = await res.json();
      if (json.success && json.parsed) {
        setLiveSnapshot(json.data);
        if (Array.isArray(json.parsed.roomMappings) && json.parsed.roomMappings.length > 0) {
          setMappingRows(toUiRows(json.parsed.roomMappings));
        }
        if (Array.isArray(json.parsed.connectedChannels) && json.parsed.connectedChannels.length > 0) {
          setConnectedChannelsText(json.parsed.connectedChannels.join(', '));
        }
        showToast(
          `Loaded ${json.parsed.roomMappings?.length || 0} room mapping(s) & ${json.parsed.connectedChannels?.length || 0} connected channel(s) from Aiosell! Click Save Config to persist.`,
          'success'
        );
      } else {
        setLiveSnapshot(json.response || json);
        showToast(json.error || 'Failed to fetch Aiosell property mapping', 'error');
      }
    } catch {
      showToast('Network error fetching Aiosell property details', 'error');
    } finally {
      setIsFetchingMapping(false);
    }
  };

  const handleFetchLiveAiosell = async (fetchType: 'all' | 'reservation' = 'all') => {
    setIsFetching(true);
    try {
      const res = await fetch('/api/ota/aiosell/fetch', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          hotelId: selectedHotelId,
          startDate,
          endDate,
          type: fetchType,
          config: {
            hotelCode,
            pmsSlug,
            username,
            ...(password.trim() ? { password: password.trim() } : {}),
          },
        }),
      });
      const json = await res.json();
      if (json.success) {
        setLiveSnapshot(json.data);
        showToast(
          fetchType === 'reservation'
            ? 'Fetched OTA reservations from Aiosell!'
            : 'Fetched live Inventory & Rates from Aiosell!',
          'success'
        );
      } else {
        setLiveSnapshot(json.data || json);
        showToast(json.error || 'Failed to fetch Aiosell data', 'error');
      }
    } catch {
      showToast('Network error fetching from Aiosell', 'error');
    } finally {
      setIsFetching(false);
    }
  };

  const handleSimulateWebhook = async (action: 'book' | 'modify' | 'cancel') => {
    setIsTestingWebhook(true);
    const sampleBookingId = 'AIO-SANDBOX-TEST-101';
    const firstRow = mappingRows[0];
    const sampleRoomCode = firstRow?.roomCode || 'executive';
    const sampleRatePlan = firstRow?.ratePlansText?.split(',')[0]?.trim() || `${sampleRoomCode}-ep`;
    const sampleBase = Number(firstRow?.baseRate || 2600);
    const sampleBeforeTax = action === 'modify' ? Math.round(sampleBase * 1.1) : sampleBase;
    const sampleTax = Math.round(sampleBeforeTax * 0.05);

    try {
      const res = await fetch(`/api/ota/aiosell/webhook?hotelId=${encodeURIComponent(selectedHotelId)}`, {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          ...(password.trim() ? { Authorization: 'Basic ' + btoa(`${username}:${password.trim()}`) } : {}),
        },
        body: JSON.stringify({
          action,
          hotelCode,
          bookingId: sampleBookingId,
          cmBookingId: 'CM-998877',
          channel: 'Booking.com',
          bookedOn: `${todayIso} 12:00:00`,
          checkin: startDate,
          checkout: endDate > startDate ? endDate : tomorrowIso,
          pah: false,
          amount: {
            amountBeforeTax: sampleBeforeTax,
            tax: sampleTax,
            amountAfterTax: sampleBeforeTax + sampleTax,
            currency: 'INR',
          },
          guest: {
            firstName: 'Aiosell',
            lastName: action === 'modify' ? 'Test Guest (Modified)' : 'Test Guest',
            phone: '9876543210',
            email: 'sandbox@aiosell.com',
          },
          rooms: [
            {
              roomCode: sampleRoomCode,
              rateplanCode: sampleRatePlan,
              occupancy: { adults: 2, children: 0 },
              guestName: 'Aiosell Test Guest',
            },
          ],
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(`Webhook [${action.toUpperCase()}] verified! Booking #${sampleBookingId} synced.`, 'success');
        onAfterSync?.();
      } else {
        showToast(json.message || 'Webhook test failed', 'error');
      }
    } catch {
      showToast('Network error testing Aiosell webhook', 'error');
    } finally {
      setIsTestingWebhook(false);
    }
  };

  const handleAddMappingRow = () => {
    const unusedGroup = assetGroups.find(
      (g) => !mappingRows.some((r) => r.pmsCategory.toLowerCase() === g.name.toLowerCase())
    );
    const catName = unusedGroup?.name || `Category ${mappingRows.length + 1}`;
    const code = slugifyCode(catName);
    const meta = categoryMetaMap.get(catName.toLowerCase());
    setMappingRows((prev) => [
      ...prev,
      {
        pmsCategory: catName,
        roomCode: code,
        ratePlansText: `${code}-ep`,
        available: meta?.avail ?? 1,
        baseRate: meta?.baseRate ?? Number(unusedGroup?.basePrice ?? 2500),
      },
    ]);
  };

  const updateRow = (idx: number, patch: Partial<AiosellMappingRow>) => {
    setMappingRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const removeRow = (idx: number) => {
    setMappingRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const statusBadge = enabled && autoSyncInventory
    ? { label: 'Live Auto-Sync ON', cls: 'bg-emerald-50 text-emerald-800 border-emerald-300' }
    : enabled
    ? { label: 'Enabled (Manual Push)', cls: 'bg-blue-50 text-blue-800 border-blue-300' }
    : isSandbox
    ? { label: 'Sandbox / Not Enabled', cls: 'bg-amber-50 text-amber-900 border-amber-300' }
    : { label: 'Configured (Paused)', cls: 'bg-slate-100 text-slate-700 border-slate-300' };

  return (
    <div className="bg-white rounded-2xl border-2 border-[color:var(--ds-accent,#C49A3A)]/40 shadow-sm p-4 sm:p-5 space-y-4">
      {/* Header + Copyable Webhook URL */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300 text-[10px] font-mono font-extrabold uppercase tracking-wider flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-600" /> Official Aiosell 2-Way Channel Manager
            </span>
            <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-mono font-extrabold uppercase tracking-wider flex items-center gap-1 ${statusBadge.cls}`}>
              <Radio className="w-3 h-3" /> {statusBadge.label}
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              All OTAs via 1 Hub (MMT, Goibibo, Booking.com, Agoda, Expedia, Airbnb)
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-black text-slate-900 mt-1 flex items-center gap-2">
            <Globe className="w-4 h-4 text-[color:var(--ds-accent,#C49A3A)]" /> Aiosell REST API Connector &amp; Reservation Webhook
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 bg-[#FAF7F2] px-3 py-2 rounded-xl border border-[color:var(--ds-accent,#C49A3A)]/40">
          <div className="text-[10.5px]">
            <span className="font-bold text-slate-600 block uppercase font-mono">Share Webhook URL with Aiosell:</span>
            <code className="font-mono font-bold text-slate-900 break-all">{webhookUrl}</code>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(webhookUrl);
              showToast('Aiosell Webhook URL copied to clipboard!', 'success');
            }}
            className="px-2.5 py-1.5 rounded-lg bg-[color:var(--ds-primary,#17120F)] hover:bg-slate-800 text-[#E5C158] text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Copy className="w-3.5 h-3.5" /> Copy URL
          </button>
        </div>
      </div>

      {/* Row 1: Credentials & Auto-Sync Switches */}
      <div className="bg-slate-50/80 p-3.5 rounded-xl border border-slate-200 space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="font-bold text-slate-600 block mb-1 uppercase font-mono text-[10px]">Hotel Code *</label>
            <input
              type="text"
              value={hotelCode}
              onChange={(e) => setHotelCode(e.target.value)}
              placeholder="e.g. directstay-jaipur-01"
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold text-slate-900"
            />
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1 uppercase font-mono text-[10px]">PMS Partner Slug *</label>
            <input
              type="text"
              value={pmsSlug}
              onChange={(e) => setPmsSlug(e.target.value)}
              placeholder="e.g. directstay-pms"
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold text-slate-900"
            />
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1 uppercase font-mono text-[10px]">Basic Auth User</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Partner username"
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-slate-900"
            />
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1 uppercase font-mono text-[10px]">Basic Auth Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={hasSavedPassword ? '•••••••• (saved)' : 'Enter Aiosell password'}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-slate-900"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              disabled={isSavingCfg}
              onClick={handleSaveConfig}
              className="w-full py-1.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
              <span>{isSavingCfg ? 'Saving...' : 'Save Config'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 pt-2 border-t border-slate-200/80">
          <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="accent-emerald-600 w-3.5 h-3.5"
            />
            <span>Enable Aiosell 2-Way Connection</span>
          </label>
          <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={autoSyncInventory}
              disabled={!enabled}
              onChange={(e) => setAutoSyncInventory(e.target.checked)}
              className="accent-amber-600 w-3.5 h-3.5"
            />
            <span className={!enabled ? 'text-slate-400' : ''}>
              Auto-Sync 14-Day Inventory on Front Desk Booking / Checkout / Cancel / Stop Sell
            </span>
          </label>
        </div>
      </div>

      {/* Row 2: Dynamic Room & Rate Plan Mapping + Date Range + Restrictions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
        <div className="lg:col-span-8 p-3.5 rounded-xl border border-slate-200 bg-white space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-extrabold text-slate-800">
              1. Dynamic Room &amp; Rate Plan Mappings (PMS ↔ Aiosell)
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={isFetchingMapping}
                onClick={handleFetchPropertyMapping}
                className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${isFetchingMapping ? 'animate-spin' : ''}`} />
                <span>{isFetchingMapping ? 'Fetching...' : 'Fetch Aiosell Mapping'}</span>
              </button>
              <button
                type="button"
                onClick={handleAddMappingRow}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Add Category Row
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px] border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono uppercase text-slate-500">
                  <th className="py-1.5 px-2">PMS Category</th>
                  <th className="py-1.5 px-2">Aiosell Room Code</th>
                  <th className="py-1.5 px-2">Rate Plan Code(s)</th>
                  <th className="py-1.5 px-2 w-20">Avail</th>
                  <th className="py-1.5 px-2 w-24">Rate (₹)</th>
                  <th className="py-1.5 px-1 w-8"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mappingRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-4 text-center text-slate-400">
                      No room mappings configured. Click &ldquo;Add Category Row&rdquo; to map your PMS categories.
                    </td>
                  </tr>
                ) : (
                  mappingRows.map((row, idx) => (
                    <tr key={`${row.pmsCategory}-${idx}`}>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="text"
                          value={row.pmsCategory}
                          onChange={(e) => updateRow(idx, { pmsCategory: e.target.value })}
                          placeholder="Deluxe"
                          className="w-full px-2 py-1 border border-slate-300 rounded-lg font-bold text-slate-900"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="text"
                          value={row.roomCode}
                          onChange={(e) => updateRow(idx, { roomCode: e.target.value })}
                          placeholder="deluxe"
                          className="w-full px-2 py-1 border border-slate-300 rounded-lg font-mono font-bold text-slate-800"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="text"
                          value={row.ratePlansText}
                          onChange={(e) => updateRow(idx, { ratePlansText: e.target.value })}
                          placeholder="deluxe-ep, deluxe-cp"
                          className="w-full px-2 py-1 border border-slate-300 rounded-lg font-mono text-slate-700"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="number"
                          min={0}
                          value={row.available}
                          onChange={(e) => updateRow(idx, { available: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                          className="w-full px-2 py-1 border border-slate-300 rounded-lg font-mono font-bold text-emerald-800"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="number"
                          min={0}
                          value={row.baseRate}
                          onChange={(e) => updateRow(idx, { baseRate: Math.max(0, parseFloat(e.target.value) || 0) })}
                          className="w-full px-2 py-1 border border-slate-300 rounded-lg font-mono font-bold text-slate-900"
                        />
                      </td>
                      <td className="py-1.5 px-1 text-center">
                        <button
                          type="button"
                          onClick={() => removeRow(idx)}
                          title="Remove mapping row"
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-4 p-3.5 rounded-xl border border-slate-200 bg-white space-y-2.5">
          <div className="font-extrabold text-slate-800 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-amber-600" /> 2. Date Range &amp; Restrictions
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-mono text-slate-500 uppercase block">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-2 py-1 border border-slate-300 rounded-lg font-mono text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] font-mono text-slate-500 uppercase block">End Date</label>
              <input
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-2 py-1 border border-slate-300 rounded-lg font-mono text-xs"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-mono text-slate-500 block">Min Stay</label>
              <input
                type="number"
                min={1}
                value={minStay}
                onChange={(e) => setMinStay(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-full px-2 py-1 border border-slate-300 rounded-lg font-mono font-bold"
              />
            </div>
            <div>
              <label className="text-[10px] font-mono text-slate-500 block">Max Stay</label>
              <input
                type="number"
                min={1}
                value={maxStay}
                onChange={(e) => setMaxStay(Math.max(1, parseInt(e.target.value, 10) || 14))}
                className="w-full px-2 py-1 border border-slate-300 rounded-lg font-mono font-bold"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-3 pt-1">
            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={stopSell} onChange={(e) => setStopSell(e.target.checked)} className="accent-rose-600" />
              <span>Stop Sell</span>
            </label>
            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={closeOnArrival} onChange={(e) => setCloseOnArrival(e.target.checked)} className="accent-amber-600" />
              <span>CTA</span>
            </label>
            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={closeOnDeparture} onChange={(e) => setCloseOnDeparture(e.target.checked)} className="accent-amber-600" />
              <span>CTD</span>
            </label>
          </div>
          <div className="pt-1">
            <label className="text-[10px] font-mono text-slate-500 uppercase block mb-0.5">
              Target Channels (for Restrictions)
            </label>
            <input
              type="text"
              value={connectedChannelsText}
              onChange={(e) => setConnectedChannelsText(e.target.value)}
              placeholder="gommt, agoda, booking.com"
              className="w-full px-2 py-1 border border-slate-300 rounded-lg font-mono text-[11px] text-slate-800"
            />
          </div>
        </div>
      </div>

      {/* Action Buttons Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isPushing}
            onClick={() => handlePushToAiosell('FULL_ARI', true)}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isPushing ? 'Pushing to Aiosell...' : 'Push Live PMS Inventory + Rates'}</span>
          </button>
          <button
            type="button"
            disabled={isPushing}
            onClick={() => handlePushToAiosell('FULL_ARI', false)}
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-amber-400 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Push Manual Override</span>
          </button>
          <button
            type="button"
            disabled={isFetching}
            onClick={() => handleFetchLiveAiosell('all')}
            className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span>Pull Live Aiosell Data</span>
          </button>
          <button
            type="button"
            disabled={isFetching}
            onClick={() => handleFetchLiveAiosell('reservation')}
            className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-blue-600" />
            <span>Fetch OTA Bookings</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10.5px] font-mono font-bold text-slate-500 uppercase mr-1">Webhook Self-Test:</span>
          {(['book', 'modify', 'cancel'] as const).map((act) => (
            <button
              key={act}
              type="button"
              disabled={isTestingWebhook}
              onClick={() => handleSimulateWebhook(act)}
              className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 font-mono font-bold text-[11px] uppercase cursor-pointer flex items-center gap-1"
            >
              <Zap className="w-3 h-3 text-amber-600" /> {act}
            </button>
          ))}
        </div>
      </div>

      {/* Live Response / Calendar Preview */}
      {(lastPushResult || liveSnapshot) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
          {lastPushResult && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Last Aiosell Push Response
              </div>
              <pre className="text-[10.5px] font-mono text-slate-700 overflow-x-auto max-h-36 bg-white p-2 rounded border border-slate-200">
                {JSON.stringify(lastPushResult.steps || lastPushResult, null, 2)}
              </pre>
            </div>
          )}
          {liveSnapshot && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-blue-600" /> Live Aiosell Calendar Data
              </div>
              <pre className="text-[10.5px] font-mono text-slate-700 overflow-x-auto max-h-36 bg-white p-2 rounded border border-slate-200">
                {JSON.stringify(liveSnapshot, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
export default AiosellChannelPanel;
