import React from 'react';
import { RefreshCw, CheckCircle2, AlertCircle, KeyRound, Plus, Zap, Layers, DollarSign, Trash2, Sliders, Send } from 'lucide-react';
import AiosellChannelPanel from '../../AiosellChannelPanel';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { useOtaManagerModule } from '../context';
import { SUB_TABS } from '../shared';

export const ChannelsSection: React.FC = () => {
  const {
    activeSubTab,
    onSubTabChange,
    rooms,
    assetGroups,
    selectedHotelId,
    remoteState,
    isLoadingState,
    banner,
    setBanner,
    getAuthHeaders,
    fetchOtaState,
    activeChannels,
    setIsMappingModalOpen,
    setMappingChannelId,
    setMappingPmsCat,
    setIsRateModalOpen,
    setRatePmsCat,
    setIsBulkRateModalOpen,
    setBulkChannels,
    setBulkPmsCat,
    setPushType,
    setPushChannelId,
    isPushing,
    handleOpenCredentialModal,
    handleToggleConnection,
    handleDeleteMapping,
    handleExecutePush,
    otaBookings,
    totalOtaGmv,
  } = useOtaManagerModule();
  return (
    <>
{/* Top Header & Executive Toolbar */}
<div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3.5 sm:space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 sm:gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-md bg-amber-500/10 text-amber-900 border border-amber-500/20 text-[10px] font-black tracking-widest uppercase">
                2-Way Channel Manager
              </span>
              <span className="text-[11px] sm:text-xs font-bold text-slate-500 truncate">
                DirectStay PMS • Hotel ID: <strong className="font-mono text-slate-800">{selectedHotelId}</strong>
              </span>
            </div>
            <h1 className="text-lg sm:text-2xl font-black text-slate-900 mt-1 leading-snug">
              OTA Channel Manager & Real-Time Sync Vault
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              End-to-End Rate Parity, 2-Way ARI Push, Automated Inbound Webhooks & Commission Ledger across MakeMyTrip, Goibibo, Booking.com & Agoda.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <button
              type="button"
              onClick={fetchOtaState}
              disabled={isLoadingState}
              className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isLoadingState ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPushType('FULL_ARI');
                setPushChannelId('all');
                handleExecutePush();
              }}
              disabled={isPushing}
              className="flex-1 sm:flex-initial px-3.5 sm:px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Send className={`w-3.5 h-3.5 shrink-0 ${isPushing ? 'animate-bounce' : ''}`} />
              <span>Push All Rates & Inventory Now</span>
            </button>
          </div>
        </div>

        {/* Sub-Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-slate-100">
          {SUB_TABS.map((tab) => {
            const isActive =
              activeSubTab === tab.id || (activeSubTab === 'dashboard' && tab.id === 'channels');
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSubTabChange(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-900 text-amber-400 shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Global Alert Banner */}
        {banner && (
          <div
            className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between transition-all ${
              banner.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : banner.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : 'bg-blue-50 border-blue-200 text-blue-900'
            }`}
          >
            <div className="flex items-center gap-2">
              {banner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : banner.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              ) : (
                <Zap className="w-4 h-4 text-blue-600 shrink-0" />
              )}
              <span>{banner.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-slate-400 hover:text-slate-600 text-xs px-2 py-1 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}
      </div>
{/* ================================================================ */}
{/* SUB-TAB 1: OTA CHANNELS & CREDENTIALS VAULT                      */}
{/* ================================================================ */}
{(activeSubTab === 'channels' || activeSubTab === 'dashboard') && (
        <div className="space-y-5">
          {/* Official Aiosell 2-Way Channel Manager Panel */}
          <AiosellChannelPanel
            selectedHotelId={selectedHotelId}
            getAuthHeaders={getAuthHeaders}
            onAfterSync={fetchOtaState}
            assetGroups={assetGroups}
            rooms={rooms}
            inventoryMatrix={remoteState.inventoryMatrix}
            rateRules={remoteState.rateRules}
          />

          {/* Quick Metrics Bar */}
          <div className="ds-mobile-kpi-row grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
              <span className="text-[10px] font-bold uppercase text-slate-400">Connected Channels</span>
              <div className="text-xl font-black text-slate-900 mt-0.5">
                {activeChannels.filter((c) => c.connected).length} / {activeChannels.length}
              </div>
              <span className="text-[11px] text-emerald-600 font-bold">API Verified</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
              <span className="text-[10px] font-bold uppercase text-slate-400">Total OTA Bookings</span>
              <div className="text-xl font-black text-slate-900 mt-0.5">{otaBookings.length}</div>
              <span className="text-[11px] text-slate-500 font-medium">All connected channels</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
              <span className="text-[10px] font-bold uppercase text-slate-400">OTA Gross Revenue</span>
              <div className="text-xl font-black text-amber-800 mt-0.5">{formatCurrency(totalOtaGmv)}</div>
              <span className="text-[11px] text-amber-700 font-medium">5% GST included</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
              <span className="text-[10px] font-bold uppercase text-slate-400">Active Room Mappings</span>
              <div className="text-xl font-black text-slate-900 mt-0.5">{remoteState.roomMappings.length}</div>
              <span className="text-[11px] text-blue-600 font-bold">Categories mapped</span>
            </div>
          </div>

          {/* Channels Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {activeChannels.map((ch) => {
              const chBookings = otaBookings.filter(
                (b) => b.source?.toLowerCase() === ch.name.toLowerCase()
              );
              const chRevenue = chBookings
                .filter((b) => b.status !== 'Cancelled')
                .reduce((s, b) => s + (Number(b.totalPayable) || 0), 0);
              const isConfigured = Boolean(ch.hotelCode && ch.hotelCode !== 'Not Configured');

              return (
                <div
                  key={ch.id}
                  className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between space-y-4 hover:border-amber-400 transition"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-slate-900 text-amber-400 font-black text-sm flex items-center justify-center shadow-xs">
                          {ch.logoBadge}
                        </div>
                        <div>
                          <h3 className="text-base font-black text-slate-900">{ch.name}</h3>
                          <div className="text-[11px] text-slate-500 font-mono">
                            Code: <strong className="text-slate-800">{ch.hotelCode || 'Pending Config'}</strong>
                          </div>
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                          ch.connected
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : isConfigured
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        {ch.connected ? 'Connected' : isConfigured ? 'Paused' : 'Pending Config'}
                      </span>
                    </div>

                    {/* Masked API Credentials Box */}
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
                      <div className="flex items-center justify-between text-[10px] font-bold text-slate-400">
                        <span className="flex items-center gap-1">
                          <KeyRound className="w-3 h-3 text-amber-600" /> API KEY VAULT
                        </span>
                        <span className="text-emerald-700 font-mono">{ch.authType || 'API Key + Secret'}</span>
                      </div>
                      <div className="font-mono text-[11px] font-bold text-slate-700 bg-white px-2 py-1 rounded border border-slate-200 truncate">
                        {ch.apiKey
                          ? `${ch.apiKey.slice(0, 4)}••••••••${ch.apiKey.slice(-4)}`
                          : 'Not Configured'}
                      </div>
                    </div>

                    {/* Channel Financial Stats */}
                    <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                      <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/60">
                        <div className="text-[10px] text-slate-400 font-bold">Commission</div>
                        <div className="font-black text-slate-900">{ch.commissionPercent || 15}%</div>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/60">
                        <div className="text-[10px] text-slate-400 font-bold">Bookings</div>
                        <div className="font-black text-slate-900">{chBookings.length}</div>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200/60 text-xs">
                      <div className="text-[10px] text-amber-700 font-bold">Channel GMV</div>
                      <div className="text-sm font-black text-amber-950">{formatCurrency(chRevenue)}</div>
                    </div>

                    <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1">
                      <span>Last ARI Push:</span>
                      <strong className="text-slate-700 font-mono text-[10px]">{ch.lastSync || 'Never'}</strong>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleOpenCredentialModal(ch)}
                      className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-black text-xs flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Configure API & Webhook
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPushType('FULL_ARI');
                          setPushChannelId(ch.id);
                          handleExecutePush();
                        }}
                        className="flex-1 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3 text-amber-700" />
                        Sync Now
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleConnection(ch.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                          ch.connected
                            ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        }`}
                      >
                        {ch.connected ? 'Disconnect' : 'Connect'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
{/* ================================================================ */}
{/* SUB-TAB 2: ROOM MAPPING MANAGEMENT                               */}
{/* ================================================================ */}
{activeSubTab === 'mappings' && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-600" />
                PMS Room Category ↔ OTA Room Type Mappings
              </h2>
              <p className="text-xs text-slate-500">
                Map PMS categories to OTA channel rooms with configured occupancy and meal plans to prevent booking rejections.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setMappingChannelId(activeChannels[0]?.id || '');
                setMappingPmsCat(assetGroups[0]?.name || '');
                setIsMappingModalOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-black text-xs flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              + Add Room Mapping
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] border-b border-slate-200">
                  <th className="p-3">Channel</th>
                  <th className="p-3">PMS Room Category</th>
                  <th className="p-3">OTA Room Type Code</th>
                  <th className="p-3">OTA Room Name</th>
                  <th className="p-3 text-center">Max Occupancy</th>
                  <th className="p-3">Meal Plan</th>
                  <th className="p-3">Rate Plan Code</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {remoteState.roomMappings.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-8 text-center text-slate-400">
                      No room mappings created yet. Click "+ Add Room Mapping" above to map PMS categories with OTA channels.
                    </td>
                  </tr>
                ) : (
                  remoteState.roomMappings.map((m) => {
                    const channel = activeChannels.find((c) => c.id === m.channelId);
                    return (
                      <tr key={m.id} className="hover:bg-slate-50/80">
                        <td className="p-3 font-bold text-slate-900 flex items-center gap-2">
                          <span className="w-6 h-6 rounded bg-slate-900 text-amber-400 font-bold text-[10px] flex items-center justify-center">
                            {channel?.logoBadge || 'OTA'}
                          </span>
                          {m.channelName || channel?.name || 'Channel'}
                        </td>
                        <td className="p-3 font-black text-slate-800">{m.pmsCategoryName}</td>
                        <td className="p-3 font-mono text-[11px] text-blue-700 font-bold">{m.otaRoomTypeCode}</td>
                        <td className="p-3 text-slate-700">{m.otaRoomTypeName}</td>
                        <td className="p-3 text-center font-bold">{m.maxOccupancy} Guests</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 font-bold text-[10px]">
                            {m.mealPlan || 'EP'}
                          </span>
                        </td>
                        <td className="p-3 font-mono text-[10px] text-slate-500">{m.ratePlanCode || 'BAR01'}</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                            {m.status || 'Active'}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteMapping(m.id)}
                            className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 cursor-pointer"
                            title="Delete Mapping"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
{/* ================================================================ */}
{/* SUB-TAB 3: RATE MANAGEMENT & RESTRICTIONS                        */}
{/* ================================================================ */}
{activeSubTab === 'rates' && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-amber-600" />
                OTA Rate Plans, Weekend Pricing & Min/Max Stay Restrictions
              </h2>
              <p className="text-xs text-slate-500">
                Configure OTA-specific tariffs, weekday/weekend premiums, extra adult charges, and bulk seasonal pricing.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setBulkChannels(activeChannels.map((c) => c.id));
                  setBulkPmsCat(assetGroups[0]?.name || '');
                  setIsBulkRateModalOpen(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Sliders className="w-3.5 h-3.5 text-amber-700" />
                Bulk Seasonal Update
              </button>
              <button
                type="button"
                onClick={() => {
                  setRatePmsCat(assetGroups[0]?.name || '');
                  setIsRateModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-black text-xs flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                + Set Rate Rule
              </button>
            </div>
          </div>

          {/* Rate Rules Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] border-b border-slate-200">
                  <th className="p-3">Target Channel</th>
                  <th className="p-3">Room Category</th>
                  <th className="p-3">OTA Base Price</th>
                  <th className="p-3">Weekday Price</th>
                  <th className="p-3">Weekend Price</th>
                  <th className="p-3">Extra Adult</th>
                  <th className="p-3">Min / Max Stay</th>
                  <th className="p-3">Stop Sell</th>
                  <th className="p-3 text-right">Last Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {remoteState.rateRules.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-8 text-center text-slate-400">
                      No custom rate rules configured. Direct base pricing from Room Categories is currently pushed.
                    </td>
                  </tr>
                ) : (
                  remoteState.rateRules.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/80">
                      <td className="p-3 font-bold text-slate-900">
                        {r.channelId === 'all' ? 'All Channels' : r.channelName || r.channelId}
                      </td>
                      <td className="p-3 font-black text-slate-800">{r.pmsCategoryName}</td>
                      <td className="p-3 font-bold text-slate-900">{formatCurrency(r.otaBasePrice)}</td>
                      <td className="p-3 font-bold text-blue-700">{formatCurrency(r.weekdayRate)}</td>
                      <td className="p-3 font-bold text-indigo-700">{formatCurrency(r.weekendRate)}</td>
                      <td className="p-3 text-slate-600">+{formatCurrency(r.extraPersonCharge || 0)}</td>
                      <td className="p-3 font-mono text-slate-700">
                        {r.minStay || 1}N min / {r.maxStay || 30}N max
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            r.stopSell ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {r.stopSell ? 'Stop Sell Active' : 'Sellable'}
                        </span>
                      </td>
                      <td className="p-3 text-right font-mono text-[10px] text-slate-400">
                        {r.updatedAt ? new Date(r.updatedAt).toLocaleDateString('en-IN') : 'Live'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
{/* ================================================================ */}
{/* SUB-TAB 4: CENTRALIZED INVENTORY & MATRIX                        */}
{/* ================================================================ */}
    </>
  );
};
