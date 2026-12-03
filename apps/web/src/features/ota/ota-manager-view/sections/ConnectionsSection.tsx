import React from 'react';
import { Database, Shield, AlertTriangle, ArrowLeftRight, Clock, Lock, Play } from 'lucide-react';
import { useOtaManagerView } from '../context';

export const ConnectionsSection: React.FC = () => {
  const {
    selectedHotelId,
    currentRole,
    onAddAuditLog,
    activeTab,
    providers,
    setProviders,
    roomMappings,
    rateMappings,
    syncFrequencies,
    setSyncFrequencies,
    webhookLogs,
    selectedOtaId,
    setSelectedOtaId,
    selectedOta,
    credentials,
    decryptOtaId,
    setDecryptOtaId,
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
    setWhAmount,
    webhookLogOutput,
    setWebhookLogOutput,
    simulationSuccess,
    triggerAlert,
    handleTriggerWebhook,
    fmtDate,
  } = useOtaManagerView();
  return (
    <>
{/* VIEW: ACTIVE CONNECTIONS & SETTINGS */}
{activeTab === 'connections' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 animate-fade-in">
          {/* Channels Sidebar List */}
          <div className="lg:col-span-1 bg-white rounded-xl border border-luxury-brown-200/50 p-4 space-y-3">
            <h3 className="font-serif font-bold text-xs text-luxury-brown-900 uppercase tracking-wider border-b border-luxury-brown-100 pb-2">
              Configured Adapters (Sandbox)
            </h3>
            <div className="space-y-1.5 max-h-[400px] overflow-y-auto pr-1">
              {providers.map(ota => (
                <button
                  key={ota.id}
                  onClick={() => setSelectedOtaId(ota.id)}
                  className={`w-full p-2.5 rounded-lg text-left transition-all flex items-center justify-between border ${
                    selectedOtaId === ota.id
                      ? 'bg-luxury-brown-900 text-white border-luxury-brown-900'
                      : 'bg-white text-luxury-brown-800 border-luxury-brown-100 hover:bg-luxury-beige-50/50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{ota.icon}</span>
                    <span className="text-xs font-semibold block">{ota.name}</span>
                  </div>
                  <span className={`w-2 h-2 rounded-full ${
                    ota.status === 'Simulated (Sandbox)' ? 'bg-amber-500' : 'bg-luxury-brown-300'
                  }`} />
                </button>
              ))}
            </div>
          </div>

          {/* Active Settings Panel */}
          <div className="lg:col-span-3 bg-white rounded-xl border border-luxury-brown-200/50 p-6 space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-luxury-brown-100 pb-4">
              <div className="flex gap-3 items-center">
                <span className="text-4xl">{selectedOta.icon}</span>
                <div>
                  <h3 className="text-xl font-serif font-bold text-luxury-brown-950">{selectedOta.name} Adapter Profile (Sandbox)</h3>
                  <p className="text-[11px] text-luxury-brown-500">
                    Category: {selectedOta.category} • API Endpoint standard: {selectedOta.apiVersion} • Status: <strong>{selectedOta.status}</strong>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const nextStatus = selectedOta.status === 'Simulated (Sandbox)' ? 'Disconnected' : 'Simulated (Sandbox)';
                    setProviders(prev => prev.map(p => p.id === selectedOta.id ? { ...p, status: nextStatus } : p));
                    triggerAlert(`Channel ${selectedOta.name} status updated to ${nextStatus}.`, 'info');
                    onAddAuditLog(`OTA Sandbox Status Change: ${selectedOta.name}`, `Set channel status to ${nextStatus}.`);
                  }}
                  className={`px-3 py-1.5 rounded text-xs font-bold transition-all ${
                    selectedOta.status === 'Simulated (Sandbox)'
                      ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                      : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300'
                  }`}
                >
                  {selectedOta.status === 'Simulated (Sandbox)' ? 'Disconnect Sandbox' : 'Enable Sandbox Simulation'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Credentials / Security Vault */}
              <div className="space-y-4">
                <h4 className="font-serif font-bold text-sm text-luxury-brown-950 flex items-center gap-1.5 border-b border-luxury-brown-100 pb-1.5">
                  <Shield className="w-4 h-4 text-luxury-gold-600" />
                  Credentials Encrypted Vault
                </h4>

                <div className="p-4 bg-luxury-beige-50 rounded-xl border border-luxury-brown-100 space-y-3 font-mono text-[11px]">
                  {credentials[selectedOta.id] ? (
                    Object.entries(credentials[selectedOta.id] as Record<string, string>).map(([k, val]) => {
                      const isDecrypted = decryptOtaId === selectedOta.id;
                      return (
                        <div key={k} className="space-y-0.5">
                          <span className="text-luxury-brown-400 uppercase text-[9px] font-bold block">{k}</span>
                          <div className="flex justify-between items-center bg-white p-2 rounded border border-luxury-brown-100">
                            <span className="text-luxury-brown-900 font-semibold">
                              {isDecrypted ? val : '••••••••••••••••••••••••••••••••'}
                            </span>
                            {!isDecrypted && (
                              <span className="text-[8px] bg-rose-50 text-rose-600 px-1 py-0.5 rounded uppercase font-bold">
                                SHA-256 AES-256
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-xs text-luxury-brown-500 italic">No connection credentials configured for this OTA.</p>
                  )}

                  {credentials[selectedOta.id] && (
                    <div className="pt-2 flex justify-end">
                      <button
                        onClick={() => {
                          if (decryptOtaId === selectedOta.id) {
                            setDecryptOtaId(null);
                          } else {
                            if (currentRole === 'Owner' || currentRole === 'Admin') {
                              setDecryptOtaId(selectedOta.id);
                              triggerAlert('Decrypted credential views authorized for Admin.', 'success');
                            } else {
                              triggerAlert('Unauthorized: Only Owners or Admins can unlock key matrices.', 'error');
                            }
                          }
                        }}
                        className="text-luxury-gold-700 hover:text-luxury-gold-800 text-xs font-bold flex items-center gap-1"
                      >
                        <Lock className="w-3 h-3" />
                        {decryptOtaId === selectedOta.id ? 'Mask Credentials' : 'Request Decrypt Key (Admin)'}
                      </button>
                    </div>
                  )}
                </div>

                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-800 space-y-1">
                  <div className="flex items-center gap-1 font-bold">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Security Parity
                  </div>
                  <p className="leading-relaxed">
                    Credentials are encrypted in transit via TLS 1.3 and at rest in our schema utilizing military-grade encryption keys. Plaintext keys are never outputted to standard telemetry logs.
                  </p>
                </div>
              </div>

              {/* Poller configurations and Webhooks mapping */}
              <div className="space-y-4">
                <h4 className="font-serif font-bold text-sm text-luxury-brown-950 flex items-center gap-1.5 border-b border-luxury-brown-100 pb-1.5">
                  <Clock className="w-4 h-4 text-luxury-gold-600" />
                  Synchronizer Core Parameters
                </h4>

                <div className="space-y-3.5 text-xs">
                  <div className="space-y-1 bg-white p-3 border border-luxury-brown-100 rounded-lg">
                    <span className="text-[10px] text-luxury-brown-400 block font-bold uppercase">Polling Frequency</span>
                    <div className="flex justify-between items-center">
                      <strong className="text-luxury-brown-900">{syncFrequencies[selectedOta.id] || 'Manual Synchronize Only'}</strong>
                      <button
                        onClick={() => {
                          const next = syncFrequencies[selectedOta.id] === 'Every 5 Minutes' ? 'Every 15 Minutes' : 'Every 5 Minutes';
                          setSyncFrequencies({ ...syncFrequencies, [selectedOta.id]: next });
                        }}
                        className="text-luxury-gold-700 hover:underline font-bold text-[10px]"
                      >
                        Modify frequency
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1 bg-white p-3 border border-luxury-brown-100 rounded-lg">
                    <span className="text-[10px] text-luxury-brown-400 block font-bold uppercase">Channel Webhook Web Endpoint</span>
                    <div className="p-2 bg-luxury-beige-50 rounded border border-luxury-brown-100 font-mono text-[10px] break-all select-all">
                      https://api.gp-pms.io/v1/ota/{selectedOta.id}/webhook
                    </div>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-luxury-brown-600">Rate Limits:</span>
                    <span className="font-mono text-luxury-brown-900 font-bold bg-luxury-beige-100 px-2 py-0.5 rounded text-[11px]">
                      {selectedOta.rateLimit}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Room Category mappings list */}
            <div className="space-y-3.5 pt-4 border-t border-luxury-brown-100">
              <h4 className="font-serif font-bold text-sm text-luxury-brown-950 flex items-center gap-1.5">
                <ArrowLeftRight className="w-4 h-4 text-luxury-gold-600" />
                Active Class Mappings
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white rounded-xl border border-luxury-brown-100 p-4 space-y-3">
                  <span className="text-[10px] uppercase font-mono text-luxury-brown-400 block font-bold">Room Category Bindings</span>
                  {roomMappings[selectedOta.id] ? (
                    Object.entries(roomMappings[selectedOta.id] as Record<string, string>).map(([k, val]) => (
                      <div key={k} className="flex justify-between items-center text-xs border-b border-luxury-brown-50 pb-2">
                        <span className="text-luxury-brown-700 font-medium">{k}</span>
                        <strong className="text-luxury-brown-950 font-mono">{val}</strong>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs italic text-luxury-brown-500">Not mapped. Connect via the Setup Wizard first.</p>
                  )}
                </div>

                <div className="bg-white rounded-xl border border-luxury-brown-100 p-4 space-y-3">
                  <span className="text-[10px] uppercase font-mono text-luxury-brown-400 block font-bold">Rate Plan Bindings</span>
                  {rateMappings[selectedOta.id] ? (
                    Object.entries(rateMappings[selectedOta.id] as Record<string, string>).map(([k, val]) => (
                      <div key={k} className="flex justify-between items-center text-xs border-b border-luxury-brown-50 pb-2">
                        <span className="text-luxury-brown-700 font-medium">{k} Plan</span>
                        <strong className="text-luxury-brown-950 font-mono">{val}</strong>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs italic text-luxury-brown-500">Not mapped.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
{/* VIEW: WEBHOOK EVENTS LAB SIMULATOR */}
{activeTab === 'webhooks' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in">
          {/* Simulation controller */}
          <div className="lg:col-span-1 bg-white rounded-xl border border-luxury-brown-200/50 p-6 space-y-4">
            <div className="border-b border-luxury-brown-100 pb-3">
              <h3 className="font-serif font-bold text-sm text-luxury-brown-900 uppercase tracking-wider">
                OTA Sandbox Webhook Trigger
              </h3>
              <p className="text-[11px] text-luxury-brown-500">
                Generate simulated inbound events for sandbox-enabled channels to test booking parsing for <strong>{selectedHotelId}</strong>.
              </p>
            </div>

            <div className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="text-[10px] font-mono uppercase font-bold text-luxury-brown-600 block">Select Sandbox Channel Provider</label>
                <select
                  value={webhookOta}
                  onChange={e => setWebhookOta(e.target.value)}
                  className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white"
                >
                  {(providers.filter(p => p.status === 'Simulated (Sandbox)').length > 0
                    ? providers.filter(p => p.status === 'Simulated (Sandbox)')
                    : providers
                  ).map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.status})</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono uppercase font-bold text-luxury-brown-600 block">Webhook Event Type</label>
                <div className="grid grid-cols-3 gap-1 bg-luxury-beige-50 p-1 rounded-lg">
                  {(['New Booking', 'Cancellation', 'Booking Update'] as const).map(evt => (
                    <button
                      key={evt}
                      type="button"
                      onClick={() => setWebhookEvent(evt)}
                      className={`py-1 text-[9px] font-bold rounded-md transition-colors ${
                        webhookEvent === evt
                          ? 'bg-luxury-brown-900 text-white'
                          : 'text-luxury-brown-600 hover:bg-luxury-beige-200/30'
                      }`}
                    >
                      {evt}
                    </button>
                  ))}
                </div>
              </div>

              {webhookEvent === 'New Booking' && (
                <div className="space-y-3.5 pt-2 bg-luxury-beige-50/50 p-3 rounded-lg border border-luxury-brown-100">
                  <div className="space-y-1">
                    <label className="text-[9px] font-mono uppercase font-bold text-luxury-brown-500">Inbound Guest Name</label>
                    <input
                      type="text"
                      value={whGuestName}
                      onChange={e => setWhGuestName(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-luxury-brown-200 rounded text-xs bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[9px] font-mono uppercase font-bold text-luxury-brown-500 block">Room Category</label>
                      <select
                        value={whRoomCategory}
                        onChange={e => setWhRoomCategory(e.target.value as any)}
                        className="w-full px-2 py-1.5 border border-luxury-brown-200 rounded text-xs bg-white"
                      >
                        <option value="Standard">Standard</option>
                        <option value="Deluxe">Deluxe</option>
                        <option value="Executive Suite">Executive Suite</option>
                        <option value="Presidential Suite">Presidential Suite</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-mono uppercase font-bold text-luxury-brown-500 block">Nights Count</label>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={whNights}
                        onChange={e => {
                          const n = parseInt(e.target.value) || 1;
                          setWhNights(n);
                          setWhAmount(n * 4500);
                        }}
                        className="w-full px-2 py-1.5 border border-luxury-brown-200 rounded text-xs bg-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleTriggerWebhook}
                className="w-full py-2.5 bg-luxury-brown-900 hover:bg-luxury-brown-800 text-white font-bold rounded-lg tracking-wider uppercase text-[10px] flex items-center justify-center gap-1"
              >
                <Play className="w-3.5 h-3.5 text-luxury-gold-500" />
                Fire Simulated Webhook Callback
              </button>
            </div>
          </div>

          {/* Webhook Stream Output Log */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-luxury-brown-200/50 p-6 flex flex-col space-y-4">
            <div className="flex justify-between items-center border-b border-luxury-brown-100 pb-3">
              <h3 className="font-serif font-bold text-sm text-luxury-brown-900 uppercase tracking-wider flex items-center gap-1.5">
                <Database className="w-4 h-4 text-luxury-gold-600" />
                Live Webhook API Listener console
              </h3>
              <button 
                onClick={() => setWebhookLogOutput('')}
                className="text-[10px] font-mono font-bold text-luxury-brown-400 hover:text-rose-600"
              >
                Clear Screen
              </button>
            </div>

            {simulationSuccess && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-3 rounded-lg text-xs font-semibold">
                🎉 {simulationSuccess}
              </div>
            )}

            <div className="flex-1 bg-luxury-brown-950 p-4 rounded-xl font-mono text-[11px] text-emerald-400 overflow-y-auto min-h-[220px] max-h-[300px] border border-luxury-brown-900">
              {webhookLogOutput ? (
                <>
                  <p className="text-luxury-brown-400 text-[10px] mb-2">// Webhook Request Payload Ingested Successfully:</p>
                  <pre className="whitespace-pre-wrap">{webhookLogOutput}</pre>
                </>
              ) : (
                <p className="text-luxury-brown-500 italic">// Standby. Awaiting webhook trigger events...</p>
              )}
            </div>

            {/* List of webhook logs database table */}
            <div className="space-y-2 pt-2">
              <span className="text-[10px] font-mono text-luxury-brown-400 block font-bold uppercase">Simulated Webhook Logs Table (DB)</span>
              <div className="overflow-x-auto border border-luxury-brown-100 rounded-lg">
                <table className="w-full text-left text-xs divide-y divide-luxury-brown-100">
                  <thead className="bg-luxury-beige-50 text-luxury-brown-600 font-mono text-[9px] uppercase">
                    <tr>
                      <th className="p-2.5">Channel</th>
                      <th className="p-2.5">Event</th>
                      <th className="p-2.5">Payload Preview</th>
                      <th className="p-2.5">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-luxury-brown-50 font-mono text-[10px]">
                    {webhookLogs.slice(0, 4).map(l => (
                      <tr key={l.id} className="hover:bg-luxury-beige-50/40">
                        <td className="p-2.5 font-bold text-luxury-brown-900">{l.otaName}</td>
                        <td className="p-2.5">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] ${
                            l.eventType === 'New Booking' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                          }`}>
                            {l.eventType}
                          </span>
                        </td>
                        <td className="p-2.5 text-luxury-brown-500 max-w-[120px] truncate">{l.payload}</td>
                        <td className="p-2.5 text-[9px] text-luxury-brown-400">{fmtDate(l.receivedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
{/* VIEW: DATABASE SYNC LOGS */}
    </>
  );
};
