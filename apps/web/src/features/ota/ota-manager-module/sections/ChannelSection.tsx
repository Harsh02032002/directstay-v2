import React from 'react';
import { CheckCircle2, AlertCircle, Eye, EyeOff, Copy, X, Zap } from 'lucide-react';
import { useOtaManagerModule } from '../context';

export const ChannelSection: React.FC = () => {
  const {
    assetGroups,
    remoteState,
    setBanner,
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
    commissionPercent,
    setCommissionPercent,
    authType,
    setAuthType,
    showKey,
    setShowKey,
    testConnectionStatus,
    isMappingModalOpen,
    setIsMappingModalOpen,
    mappingChannelId,
    setMappingChannelId,
    mappingPmsCat,
    setMappingPmsCat,
    mappingOtaRoomCode,
    setMappingOtaRoomCode,
    setMappingOtaRoomName,
    mappingOccupancy,
    setMappingOccupancy,
    mappingMealPlan,
    setMappingMealPlan,
    mappingRatePlanCode,
    setMappingRatePlanCode,
    handleTestConnection,
    handleSaveCredentials,
    handleSaveRoomMapping,
  } = useOtaManagerModule();
  return (
    <>
{editingChannel && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 font-black text-sm flex items-center justify-center">
                  {editingChannel.logoBadge}
                </div>
                <div>
                  <h3 className="text-sm font-black text-amber-400">
                    Configure {editingChannel.name} API Credentials
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    Secure 2-Way Channel Manager Protocol & Webhook Endpoint
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingChannel(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCredentials} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    OTA Property / Hotel Code *
                  </label>
                  <input
                    type="text"
                    value={hotelCode}
                    onChange={(e) => setHotelCode(e.target.value)}
                    required
                    placeholder="e.g. MMT-10294"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Authentication Protocol</label>
                  <select
                    value={authType}
                    onChange={(e) => setAuthType(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                  >
                    <option value="API Key + Secret">API Key + Secret</option>
                    <option value="OAuth2 Bearer">OAuth2 Bearer Token</option>
                    <option value="XML Channel Manager">HTNG / XML Channel Manager</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700">Production API Key *</label>
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="text-[11px] font-bold text-blue-700 flex items-center gap-1 cursor-pointer"
                  >
                    {showKey ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    {showKey ? 'Hide' : 'Reveal'}
                  </button>
                </div>
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Enter OTA API Key"
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  API Secret / Private Token *
                </label>
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiSecret}
                  onChange={(e) => setApiSecret(e.target.value)}
                  placeholder="Enter OTA Secret Key"
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">
                    Incoming Booking Webhook URL
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={webhookUrl}
                      readOnly
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-[10px] bg-slate-50 text-slate-600 truncate"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(webhookUrl);
                        setBanner({ type: 'info', message: 'Webhook URL copied to clipboard!' });
                      }}
                      className="p-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 cursor-pointer"
                      title="Copy Webhook URL"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Commission %</label>
                  <input
                    type="number"
                    min={0}
                    max={40}
                    value={commissionPercent}
                    onChange={(e) => setCommissionPercent(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
              </div>

              {/* Handshake Result */}
              {testConnectionStatus && (
                <div
                  className={`p-3 rounded-xl border font-bold text-xs flex items-center gap-2 ${
                    testConnectionStatus.success
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  {testConnectionStatus.success ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>{testConnectionStatus.message}</span>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={testConnectionStatus?.testing}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Zap className={`w-3.5 h-3.5 text-amber-600 ${testConnectionStatus?.testing ? 'animate-spin' : ''}`} />
                  {testConnectionStatus?.testing ? 'Verifying Handshake...' : 'Test Connection'}
                </button>

                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black cursor-pointer shadow-sm"
                >
                  Save API Key & Encrypt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
{/* ================================================================ */}
{/* MODAL 2: ADD ROOM MAPPING                                        */}
{/* ================================================================ */}
{isMappingModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden animate-fade-in">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="text-sm font-black text-amber-400">Add OTA Room Category Mapping</h3>
              <button
                type="button"
                onClick={() => setIsMappingModalOpen(false)}
                className="p-1 rounded hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRoomMapping} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Target OTA Channel *</label>
                <select
                  value={mappingChannelId}
                  onChange={(e) => {
                    setMappingChannelId(e.target.value);
                    const ch = activeChannels.find((c) => c.id === e.target.value);
                    const catalog =
                      remoteState.roomTypeCatalog[ch?.logoBadge || 'MMT'] ||
                      remoteState.roomTypeCatalog.MMT;
                    if (catalog?.[0]) {
                      setMappingOtaRoomCode(catalog[0].id);
                      setMappingOtaRoomName(catalog[0].name);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                >
                  {activeChannels.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.logoBadge})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">PMS Room Category *</label>
                <select
                  value={mappingPmsCat}
                  onChange={(e) => setMappingPmsCat(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                >
                  {assetGroups.map((g) => (
                    <option key={g.id} value={g.name}>
                      {g.name} (Base ₹{g.basePrice})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Supported OTA Room Type *</label>
                {(() => {
                  const ch = activeChannels.find((c) => c.id === mappingChannelId);
                  const catalog =
                    remoteState.roomTypeCatalog[ch?.logoBadge || 'MMT'] ||
                    remoteState.roomTypeCatalog.MMT ||
                    [];
                  return (
                    <select
                      value={mappingOtaRoomCode}
                      onChange={(e) => {
                        setMappingOtaRoomCode(e.target.value);
                        const found = catalog.find((c) => c.id === e.target.value);
                        setMappingOtaRoomName(found?.name || e.target.value);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                    >
                      <option value="">Select OTA room type...</option>
                      {catalog.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.id})
                        </option>
                      ))}
                    </select>
                  );
                })()}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Max Occupancy</label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={mappingOccupancy}
                    onChange={(e) => setMappingOccupancy(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Meal Plan</label>
                  <select
                    value={mappingMealPlan}
                    onChange={(e) => setMappingMealPlan(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                  >
                    <option value="EP (Room Only)">EP (Room Only)</option>
                    <option value="CP (Breakfast Included)">CP (Breakfast Included)</option>
                    <option value="MAP (Breakfast + Dinner)">MAP (Breakfast + Dinner)</option>
                    <option value="AP (All Meals)">AP (All Meals)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Rate Plan Code</label>
                <input
                  type="text"
                  value={mappingRatePlanCode}
                  onChange={(e) => setMappingRatePlanCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs cursor-pointer shadow-sm"
                >
                  Save & Validate Room Mapping
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
{/* ================================================================ */}
{/* MODAL 3: SET RATE RULE                                           */}
{/* ================================================================ */}
    </>
  );
};
