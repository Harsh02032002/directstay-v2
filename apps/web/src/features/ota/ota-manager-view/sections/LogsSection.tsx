import React from 'react';
import { Shield } from 'lucide-react';
import { useOtaManagerView } from '../context';

export const LogsSection: React.FC = () => {
  const {
    onAddAuditLog,
    activeTab,
    providers,
    setProviders,
    apiLogs,
    setApiLogs,
    syncQueue,
    setSyncQueue,
    triggerAlert,
    fmtDate,
  } = useOtaManagerView();
  return (
    <>
{activeTab === 'logs' && (
        <div className="bg-white rounded-xl border border-luxury-brown-200/50 p-6 space-y-4 animate-fade-in">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-luxury-brown-100 pb-3">
            <div>
              <h2 className="font-serif font-bold text-base text-luxury-brown-900">
                API Logs & Outbound Database Records
              </h2>
              <p className="text-[11px] text-luxury-brown-500">
                Tracks exact XML/JSON payloads, status codes and latencies dispatched by the Channel Connector modules.
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setApiLogs([]);
                  triggerAlert('API Logs table cleared.', 'info');
                }}
                className="px-3 py-1.5 border border-luxury-brown-200 text-luxury-brown-700 text-xs font-bold rounded-lg hover:bg-luxury-beige-50"
              >
                Clear Table
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-luxury-brown-100">
            <table className="w-full text-left text-xs divide-y divide-luxury-brown-100">
              <thead className="bg-luxury-beige-50 text-luxury-brown-600 font-mono text-[10px] uppercase font-bold">
                <tr>
                  <th className="p-3">OTA</th>
                  <th className="p-3">Endpoint</th>
                  <th className="p-3">Request Payload</th>
                  <th className="p-3">API Response</th>
                  <th className="p-3">HTTP Status</th>
                  <th className="p-3">Latency</th>
                  <th className="p-3">Dispatched At</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-luxury-brown-50 font-mono text-[11px] text-luxury-brown-800">
                {apiLogs.map(log => (
                  <tr key={log.id} className="hover:bg-luxury-beige-50/20">
                    <td className="p-3 font-bold text-luxury-brown-900">{log.otaName}</td>
                    <td className="p-3 text-luxury-gold-700">{log.endpoint}</td>
                    <td className="p-3 max-w-[150px] truncate" title={log.request}>{log.request}</td>
                    <td className="p-3 max-w-[150px] truncate" title={log.response}>{log.response}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                        log.status === 200 || log.status === 201
                          ? 'bg-emerald-100 text-emerald-800'
                          : log.status === 429
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}>
                        {log.status}
                      </span>
                    </td>
                    <td className="p-3 text-[10px] text-luxury-brown-500">{log.executionTime}</td>
                    <td className="p-3 text-[10px] text-luxury-brown-400">{fmtDate(log.createdAt)}</td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => {
                          triggerAlert(`Retrying job payload to ${log.otaName}...`, 'info');
                          setTimeout(() => {
                            // Update this specific row to 200 OK
                            setApiLogs(prev => prev.map(l => l.id === log.id ? { ...l, status: 200, response: '{"retry":"SUCCESS","synced":true}', retryCount: l.retryCount + 1 } : l));
                            triggerAlert(`Payload retry to ${log.otaName} returned 200 OK!`, 'success');
                          }, 1000);
                        }}
                        className="text-luxury-gold-700 hover:text-luxury-gold-900 font-bold uppercase tracking-wider text-[10px]"
                      >
                        Retry Push
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
{/* VIEW: SUPER ADMIN PANEL */}
{activeTab === 'admin' && (
        <div className="space-y-6 animate-fade-in">
          {/* Section stats */}
          <div className="bg-white border border-luxury-brown-200/50 p-6 rounded-2xl shadow-xs space-y-4">
            <div className="border-b border-luxury-brown-100 pb-3">
              <h2 className="text-base font-serif font-bold text-luxury-brown-950 flex items-center gap-2">
                <Shield className="w-5 h-5 text-luxury-gold-600" />
                Global OTA Microservice Adapter Controls
              </h2>
              <p className="text-xs text-luxury-brown-500">
                Enable or Disable individual adapters platform-wide, verify cluster latencies, and update REST API version hooks.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {providers.map(ota => (
                <div key={ota.id} className="p-4 bg-luxury-beige-50/50 border border-luxury-brown-100 rounded-xl flex justify-between items-center">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xl">{ota.icon}</span>
                      <strong className="text-xs font-serif text-luxury-brown-900">{ota.name}</strong>
                    </div>
                    <div className="flex gap-2 text-[10px] font-mono text-luxury-brown-500">
                      <span>API: <strong>{ota.apiVersion}</strong></span>
                      <span>Rate: <strong>{ota.rateLimit}</strong></span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        const updated = ota.apiVersion === 'v4.0' ? 'v4.1' : 'v4.0';
                        setProviders(prev => prev.map(p => p.id === ota.id ? { ...p, apiVersion: updated } : p));
                        triggerAlert(`Updated ${ota.name} version to ${updated}.`, 'success');
                      }}
                      className="px-2 py-1 border border-luxury-brown-300 rounded text-[9px] font-mono hover:bg-white text-luxury-brown-800"
                    >
                      Bump v4.x
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Sync Queue Manager */}
          <div className="bg-white border border-luxury-brown-200/50 p-6 rounded-2xl shadow-xs space-y-4">
            <div className="flex justify-between items-center border-b border-luxury-brown-100 pb-3">
              <div>
                <h3 className="font-serif font-bold text-sm text-luxury-brown-900 uppercase tracking-wider">
                  Sync Queue & Dead-Letter Job Registry
                </h3>
                <p className="text-[11px] text-luxury-brown-500">
                  Tracks asynchronous outbox workers pushed to background workers.
                </p>
              </div>

              <button
                onClick={() => {
                  setSyncQueue(prev => prev.map(q => ({ ...q, status: 'Completed', attempts: q.attempts + 1 })));
                  triggerAlert('All pending and failed sync payloads resolved successfully!', 'success');
                  onAddAuditLog('OTA Dead-Letter Cleaned', 'Triggered platform-wide self-healing on blocked API queues.');
                }}
                className="px-3 py-1.5 bg-luxury-brown-900 hover:bg-luxury-brown-800 text-white text-xs font-bold rounded-lg"
              >
                Force Self-Heal Queue
              </button>
            </div>

            <div className="overflow-x-auto border border-luxury-brown-100 rounded-xl">
              <table className="w-full text-left text-xs divide-y divide-luxury-brown-100">
                <thead className="bg-luxury-beige-50 text-luxury-brown-600 font-mono text-[9px] uppercase">
                  <tr>
                    <th className="p-3">Job ID</th>
                    <th className="p-3">Channel</th>
                    <th className="p-3">Payload Type</th>
                    <th className="p-3">Outbound Data Block</th>
                    <th className="p-3">Attempts</th>
                    <th className="p-3">Last API Response Fault</th>
                    <th className="p-3 text-right">Job Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-50 font-mono text-[10px]">
                  {syncQueue.map(q => (
                    <tr key={q.id}>
                      <td className="p-3 text-luxury-gold-700">{q.id}</td>
                      <td className="p-3 font-bold text-luxury-brown-900">{q.otaName}</td>
                      <td className="p-3">{q.type}</td>
                      <td className="p-3 max-w-[120px] truncate text-luxury-brown-500">{q.payload}</td>
                      <td className="p-3">{q.attempts}</td>
                      <td className="p-3 text-rose-700 font-semibold">{q.lastError || 'None'}</td>
                      <td className="p-3 text-right">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                          q.status === 'Completed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : q.status === 'Pending'
                            ? 'bg-amber-100 text-amber-800 animate-pulse'
                            : 'bg-rose-100 text-rose-800'
                        }`}>
                          {q.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
