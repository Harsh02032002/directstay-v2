import React from 'react';
import { LayoutDashboard, Globe, Settings, ShieldAlert, Database, Shield, Zap, RefreshCw, AlertTriangle, Send, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { useOtaManagerView } from '../context';

export const DashboardSection: React.FC = () => {
  const {
    selectedHotelId,
    activeTab,
    setActiveTab,
    providers,
    apiLogs,
    syncQueue,
    setSelectedOtaId,
    alertBanner,
    triggerAlert,
    isSyncingAll,
    triggerAllSync,
  } = useOtaManagerView();
  return (
    <>
{/* Top Banner Alert */}
{alertBanner && (
        <div className={`fixed top-4 right-4 z-50 p-4 rounded-xl shadow-lg border animate-bounce flex items-center gap-3 max-w-md ${
          alertBanner.type === 'success' 
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
            : alertBanner.type === 'error'
            ? 'bg-rose-50 text-rose-800 border-rose-200'
            : 'bg-amber-50 text-amber-800 border-amber-200'
        }`}>
          {alertBanner.type === 'success' && <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />}
          {alertBanner.type === 'error' && <XCircle className="w-5 h-5 text-rose-600 shrink-0" />}
          {alertBanner.type === 'info' && <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />}
          <p className="text-xs font-semibold">{alertBanner.message}</p>
        </div>
      )}
{/* Simulation / Sandbox Disclosure Banner */}
<div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-900">
                OTA Simulation / Sandbox Environment
              </span>
              <span className="text-[10px] font-mono font-bold bg-amber-200/80 text-amber-900 px-2 py-0.5 rounded">
                Hotel Scope: {selectedHotelId}
              </span>
            </div>
            <p className="text-xs text-amber-800">
              All channel connectors, handshakes, and webhook triggers in this module run in <strong>local sandbox simulation mode</strong>. Unconfigured providers remain <strong>Disconnected</strong>, and enabled channels are labeled <strong>Simulated (Sandbox)</strong> rather than live production OTA links.
            </p>
          </div>
        </div>
      </div>
{/* Header and Branding */}
<div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white p-6 rounded-2xl border border-luxury-brown-200/50 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-mono tracking-widest bg-amber-100 text-amber-900 px-2 py-1 rounded font-bold">
              Simulation / Sandbox Mode
            </span>
            <span className="text-[10px] uppercase font-mono tracking-widest bg-luxury-brown-100 text-luxury-brown-800 px-2 py-1 rounded font-bold">
              Channel Adapter Sandbox
            </span>
          </div>
          <h1 className="text-2xl font-serif font-bold text-luxury-brown-950 flex items-center gap-2">
            <Globe className="w-6 h-6 text-luxury-gold-600 animate-pulse" />
            Luxury PMS Channel Controller (Sandbox)
          </h1>
          <p className="text-xs text-luxury-brown-600">
            Sandbox testing environment for simulating OTA inventory sync, rate parity rules, and inbound reservation webhooks for hotel <strong>{selectedHotelId}</strong>.
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <button
            onClick={triggerAllSync}
            disabled={isSyncingAll}
            className="px-4 py-2.5 bg-luxury-gold-500 hover:bg-luxury-gold-600 disabled:bg-luxury-brown-200 text-luxury-brown-950 text-xs font-bold rounded-lg transition-all shadow-md flex items-center gap-2 border border-luxury-gold-600/20"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncingAll ? 'animate-spin' : ''}`} />
            {isSyncingAll ? 'Simulating Sync...' : 'Simulate Sync on Sandbox Channels'}
          </button>
        </div>
      </div>
{/* Tabs Menu */}
<div className="flex flex-wrap border-b border-luxury-brown-200/40 gap-1 overflow-x-auto">
        {[
          { id: 'dashboard', label: '📊 PMS Controller Desk', icon: LayoutDashboard },
          { id: 'wizard', label: '✨ 9-Step Setup Wizard', icon: Zap },
          { id: 'connections', label: '⚙️ Active OTA Settings', icon: Settings },
          { id: 'webhooks', label: '📡 Webhook API Labs', icon: Send },
          { id: 'logs', label: '🗄️ Database Sync Logs', icon: Database },
          { id: 'admin', label: '👑 Super Admin Panel', icon: Shield }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-4 py-3 text-xs font-semibold rounded-t-xl transition-all border-t-2 ${
              activeTab === tab.id 
                ? 'bg-white text-luxury-brown-900 border-luxury-gold-500 shadow-xs' 
                : 'text-luxury-brown-500 hover:bg-luxury-beige-100/30'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
{/* VIEW: DASHBOARD PANEL */}
{activeTab === 'dashboard' && (
        <div className="space-y-6 animate-fade-in">
          {/* Statistical Widget Counters */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-luxury-brown-100 shadow-xs space-y-2">
              <span className="text-[10px] uppercase font-mono text-luxury-brown-400 block font-bold">Simulated OTAs (Sandbox)</span>
              <div className="flex justify-between items-baseline">
                <span className="text-2xl font-serif font-bold text-luxury-brown-900">
                  {providers.filter(p => p.status === 'Simulated (Sandbox)').length}
                </span>
                <span className="text-[10px] text-amber-700 font-bold bg-amber-50 px-1.5 py-0.5 rounded">Sandbox Mode</span>
              </div>
              <p className="text-[10px] text-luxury-brown-500">Unconfigured providers stay Disconnected</p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-luxury-brown-100 shadow-xs space-y-2">
              <span className="text-[10px] uppercase font-mono text-luxury-brown-400 block font-bold">Simulated OTA Volume</span>
              <div className="flex justify-between items-baseline">
                <span className="text-2xl font-serif font-bold text-luxury-gold-700">Sandbox</span>
                <span className="text-[10px] text-luxury-gold-700 font-bold bg-luxury-gold-50 px-1.5 py-0.5 rounded">+12% Markups</span>
              </div>
              <p className="text-[10px] text-luxury-brown-500">Calculated on simulated sandbox channels</p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-luxury-brown-100 shadow-xs space-y-2">
              <span className="text-[10px] uppercase font-mono text-luxury-brown-400 block font-bold">Sandbox Handshake Logs</span>
              <div className="flex justify-between items-baseline">
                <span className="text-2xl font-serif font-bold text-emerald-700">{apiLogs.length} Events</span>
                <span className="text-[10px] text-amber-600 font-bold bg-amber-50 px-1.5 py-0.5 rounded">Simulated</span>
              </div>
              <p className="text-[10px] text-luxury-brown-500">Scoped to {selectedHotelId}</p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-luxury-brown-100 shadow-xs space-y-2">
              <span className="text-[10px] uppercase font-mono text-luxury-brown-400 block font-bold">Sandbox Sync Queue</span>
              <div className="flex justify-between items-baseline">
                <span className="text-2xl font-serif font-bold text-luxury-brown-900">
                  {syncQueue.filter(q => q.status === 'Pending').length} Pending
                </span>
                <span className="text-[10px] text-rose-600 font-bold bg-rose-50 px-1.5 py-0.5 rounded">
                  {syncQueue.filter(q => q.status === 'Failed').length} Blocked
                </span>
              </div>
              <p className="text-[10px] text-luxury-brown-500">Local simulation queue</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* List of 15 OTAs and connection status */}
            <div className="lg:col-span-2 bg-white rounded-xl border border-luxury-brown-200/50 p-6 space-y-4">
              <div className="flex justify-between items-center border-b border-luxury-brown-100 pb-3">
                <h2 className="font-serif font-bold text-base text-luxury-brown-900">
                  15 Channel Connectors Matrix (Simulation / Sandbox)
                </h2>
                <span className="text-[10px] font-mono font-semibold bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
                  Sandbox Mode • {selectedHotelId}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[440px] overflow-y-auto pr-1">
                {providers.map(ota => (
                  <div 
                    key={ota.id} 
                    className={`p-3.5 rounded-xl border transition-all ${
                      ota.status === 'Simulated (Sandbox)' 
                        ? 'bg-amber-50/30 border-amber-300/70 shadow-xs' 
                        : 'bg-white border-luxury-brown-100 hover:bg-luxury-beige-50/50'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex gap-2.5 items-center">
                        <span className="text-2xl">{ota.icon}</span>
                        <div>
                          <strong className="text-xs text-luxury-brown-900 font-serif block">{ota.name}</strong>
                          <span className="text-[10px] text-luxury-brown-500 block">{ota.category} • {ota.apiVersion}</span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold block ${
                          ota.status === 'Simulated (Sandbox)'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-luxury-brown-100 text-luxury-brown-500'
                        }`}>
                          {ota.status === 'Simulated (Sandbox)' ? 'Simulated (Sandbox)' : 'Disconnected'}
                        </span>
                        {ota.status === 'Simulated (Sandbox)' && (
                          <span className="text-[9px] font-mono text-amber-700 font-bold block mt-1">Sandbox Mode</span>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-luxury-brown-100/50 flex justify-between items-center text-[10px]">
                      <span className="text-luxury-brown-500 font-mono">Auth: {ota.authType}</span>
                      <button
                        onClick={() => {
                          setSelectedOtaId(ota.id);
                          setActiveTab('connections');
                        }}
                        className="text-luxury-gold-700 hover:text-luxury-gold-800 font-bold uppercase tracking-wider text-[9px] flex items-center gap-0.5"
                      >
                        Settings &rarr;
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Alerts and Sync Health */}
            <div className="space-y-6">
              <div className="bg-luxury-beige-50/50 rounded-xl border border-luxury-brown-200/50 p-5 space-y-4">
                <h3 className="font-serif font-bold text-sm text-luxury-brown-950 flex items-center gap-1.5 border-b border-luxury-brown-100 pb-2">
                  <ShieldAlert className="w-4 h-4 text-luxury-gold-600" />
                  Rate Integrity Guard
                </h3>
                <p className="text-[11px] text-luxury-brown-600 leading-relaxed">
                  The connector framework enforces automatic price markups on all outbound rates pushes to safeguard against distribution commissions and GST disparities.
                </p>

                <div className="space-y-3 pt-1">
                  <div className="flex justify-between items-center text-xs p-2 bg-white border border-luxury-brown-100 rounded-lg">
                    <span className="text-luxury-brown-700 font-medium">Standard Markup:</span>
                    <strong className="text-luxury-gold-700">+12.00%</strong>
                  </div>
                  <div className="flex justify-between items-center text-xs p-2 bg-white border border-luxury-brown-100 rounded-lg">
                    <span className="text-luxury-brown-700 font-medium">Parity Safeguard:</span>
                    <strong className="text-emerald-700">ON (Strict)</strong>
                  </div>
                </div>
              </div>

              {/* API Handshake errors log */}
              <div className="bg-white rounded-xl border border-luxury-brown-200/50 p-5 space-y-3">
                <h3 className="font-serif font-bold text-xs text-luxury-brown-900 uppercase tracking-wider">
                  Guarded Network Interrupts
                </h3>
                <div className="space-y-2">
                  <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-[10px]">
                    <div className="flex justify-between font-bold">
                      <span>Airbnb System Interrupt</span>
                      <span>15 Min Ago</span>
                    </div>
                    <p className="text-[9px] mt-0.5 text-rose-700 font-mono">Error Code: 429 Rate Limit Exceeded on bulk sync.</p>
                    <div className="mt-1.5 flex justify-end">
                      <button 
                        onClick={() => {
                          triggerAlert('Force resync triggered for Airbnb.', 'success');
                        }}
                        className="bg-rose-600 hover:bg-rose-700 text-white font-bold px-2 py-0.5 rounded text-[8px] uppercase tracking-wider"
                      >
                        Self-Heal Now
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
{/* VIEW: SETUP WIZARD (9 Steps) */}
    </>
  );
};
