import React from 'react';
import { RefreshCw, Terminal, Plus, Zap, Wallet } from 'lucide-react';
import TravelAgentManagerView from '../../../front-desk/TravelAgentManagerView';
import { formatCurrency, formatDate } from '../../../../shared/lib/formatters';
import { useOtaManagerModule } from '../context';

export const CancellationsSection: React.FC = () => {
  const {
    activeSubTab,
    assetGroups,
    appBookings,
    travelAgents,
    agentCommissionPayments,
    onUpdateTravelAgents,
    onUpdateAgentCommissionPayments,
    onAddAuditLog,
    hotelName,
    loggedInUser,
    remoteState,
    fetchOtaState,
    activeChannels,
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
    simAmount,
    setSimAmount,
    simCancelReason,
    setSimCancelReason,
    isSubmittingWebhook,
    setIsSettlementModalOpen,
    setSettleChannelId,
    handleTriggerWebhook,
    handleRetryLog,
    totalOtaGmv,
    totalOtaCommission,
    totalSettlementsReceived,
    estimatedNetReceivable,
  } = useOtaManagerModule();
  return (
    <>
{activeSubTab === 'cancellations' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-6">
          <div className="pb-4 border-b border-slate-100">
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Zap className="w-5 h-5 text-amber-600" />
              Inbound OTA Webhook Test Bench & Change Synchronizer
            </h2>
            <p className="text-xs text-slate-500">
              Dispatches live HTTP webhooks to <code>/api/webhooks/ota/:channel</code> to verify idempotency, auto-room assignment, date modification, and cancellation inventory restoration.
            </p>
          </div>

          <form onSubmit={handleTriggerWebhook} className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Webhook Event Type</label>
              <select
                value={simEventType}
                onChange={(e) => setSimEventType(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
              >
                <option value="BOOKING_NEW">BOOKING_NEW (New Reservation)</option>
                <option value="BOOKING_MODIFIED">BOOKING_MODIFIED (Date / Guest Modification)</option>
                <option value="BOOKING_CANCELLED">BOOKING_CANCELLED (Guest Cancellation)</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Source OTA Channel</label>
              <select
                value={simChannel}
                onChange={(e) => setSimChannel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
              >
                <option value="MMT">MakeMyTrip</option>
                <option value="GOI">Goibibo</option>
                <option value="BDC">Booking.com</option>
                <option value="AGD">Agoda</option>
                <option value="EXP">Expedia</option>
                <option value="ABB">Airbnb</option>
                <option value="TRP">Trip.com</option>
                <option value="HWD">Hostelworld</option>
                <option value="GGL">Google Hotels</option>
                <option value="TRA">Tripadvisor</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">OTA Booking ID</label>
              <input
                type="text"
                value={simBookingId}
                onChange={(e) => setSimBookingId(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
              />
            </div>

            {simEventType !== 'BOOKING_CANCELLED' && (
              <>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Guest Name</label>
                  <input
                    type="text"
                    value={simGuestName}
                    onChange={(e) => setSimGuestName(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Guest Phone</label>
                  <input
                    type="text"
                    value={simMobile}
                    onChange={(e) => setSimMobile(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Room Category</label>
                  <select
                    value={simCategory}
                    onChange={(e) => setSimCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                  >
                    {assetGroups.map((g) => (
                      <option key={g.id} value={g.name}>
                        {g.name} (₹{g.basePrice})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Check-In Date</label>
                  <input
                    type="date"
                    value={simCheckIn}
                    onChange={(e) => setSimCheckIn(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Check-Out Date</label>
                  <input
                    type="date"
                    value={simCheckOut}
                    onChange={(e) => setSimCheckOut(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Gross Booking Amount (₹)</label>
                  <input
                    type="number"
                    value={simAmount}
                    onChange={(e) => setSimAmount(Number(e.target.value))}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
              </>
            )}

            {simEventType === 'BOOKING_CANCELLED' && (
              <div className="col-span-3">
                <label className="block font-bold text-slate-700 mb-1">Cancellation Reason</label>
                <input
                  type="text"
                  value={simCancelReason}
                  onChange={(e) => setSimCancelReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                />
              </div>
            )}

            <div className="col-span-3 pt-2">
              <button
                type="submit"
                disabled={isSubmittingWebhook}
                className="py-2.5 px-6 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs flex items-center gap-2 cursor-pointer shadow-sm"
              >
                <Zap className={`w-4 h-4 ${isSubmittingWebhook ? 'animate-spin' : ''}`} />
                {isSubmittingWebhook ? 'Executing Webhook...' : `Dispatch ${simEventType} Webhook`}
              </button>
            </div>
          </form>
        </div>
      )}
{/* ================================================================ */}
{/* SUB-TAB 8: COMMISSION & REVENUE DASHBOARD                        */}
{/* ================================================================ */}
{activeSubTab === 'settlements' && (
        <div className="space-y-5">
          {/* Revenue KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <span className="text-[10px] font-bold uppercase text-slate-400">Total Gross GMV</span>
              <div className="text-xl font-black text-slate-900 mt-1">{formatCurrency(totalOtaGmv)}</div>
              <span className="text-[11px] text-slate-500 font-medium">All OTA Bookings</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <span className="text-[10px] font-bold uppercase text-slate-400">OTA Commission (Avg 15%)</span>
              <div className="text-xl font-black text-rose-700 mt-1">{formatCurrency(totalOtaCommission)}</div>
              <span className="text-[11px] text-rose-600 font-bold">Payable to Channels</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <span className="text-[10px] font-bold uppercase text-slate-400">Actual Settlements Received</span>
              <div className="text-xl font-black text-emerald-700 mt-1">
                {formatCurrency(totalSettlementsReceived)}
              </div>
              <span className="text-[11px] text-emerald-600 font-bold">Bank Payouts</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <span className="text-[10px] font-bold uppercase text-slate-400">Pending Receivables</span>
              <div className="text-xl font-black text-amber-800 mt-1">
                {formatCurrency(estimatedNetReceivable)}
              </div>
              <span className="text-[11px] text-amber-700 font-bold">Unsettled Net Balance</span>
            </div>
          </div>

          {/* Settlements Register */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-amber-600" />
                  OTA Bank Settlement & Payout Register
                </h3>
                <p className="text-xs text-slate-500">
                  Track actual net payouts transferred to the hotel's bank account after OTA commission & TDS deductions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSettleChannelId(activeChannels[0]?.id || '');
                  setIsSettlementModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-black text-xs flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                + Record OTA Settlement
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] border-b border-slate-200">
                    <th className="p-3">Payout Date</th>
                    <th className="p-3">Channel</th>
                    <th className="p-3">Settlement UTR / Ref</th>
                    <th className="p-3">Gross GMV</th>
                    <th className="p-3">Commission Deducted</th>
                    <th className="p-3">TDS Deducted</th>
                    <th className="p-3">Net Settled Amount</th>
                    <th className="p-3">Recorded By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {remoteState.settlements.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-400">
                        No settlements recorded yet. Click "+ Record OTA Settlement" when you receive a payout.
                      </td>
                    </tr>
                  ) : (
                    remoteState.settlements.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="p-3 font-mono">{formatDate(s.payoutDate)}</td>
                        <td className="p-3 font-bold text-slate-900">{s.channelName}</td>
                        <td className="p-3 font-mono font-bold text-blue-700">{s.settlementRef}</td>
                        <td className="p-3 font-bold text-slate-800">{formatCurrency(s.grossBookingValue)}</td>
                        <td className="p-3 text-rose-700 font-bold">-{formatCurrency(s.commissionDeducted)}</td>
                        <td className="p-3 text-slate-600">-{formatCurrency(s.tdsOrTaxDeducted)}</td>
                        <td className="p-3 font-black text-emerald-700">{formatCurrency(s.netSettledAmount)}</td>
                        <td className="p-3 text-slate-500 font-mono text-[10px]">{s.recordedBy || 'Admin'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
{/* ================================================================ */}
{/* SUB-TAB 9: WEBHOOK & API SYNC LOGS                               */}
{/* ================================================================ */}
{activeSubTab === 'logs' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Terminal className="w-4 h-4 text-amber-600" />
                Live OTA Webhook & REST/XML Handshake Logs
              </h3>
              <p className="text-xs text-slate-500">
                Detailed transaction audit log with latency tracking and retry capability.
              </p>
            </div>
            <button
              type="button"
              onClick={fetchOtaState}
              className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh Logs
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200 font-bold">
                  <th className="py-3 px-4">Time</th>
                  <th className="py-3 px-4">Channel</th>
                  <th className="py-3 px-4">Event Type</th>
                  <th className="py-3 px-4">Endpoint</th>
                  <th className="py-3 px-4">Status & Latency</th>
                  <th className="py-3 px-4">Payload Preview</th>
                  <th className="py-3 px-4 text-right">Retry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {remoteState.syncLogs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      No logs recorded yet. Outbound pushes and inbound webhooks will log here.
                    </td>
                  </tr>
                ) : (
                  remoteState.syncLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap font-mono text-[11px]">
                        {new Date(log.timestamp).toLocaleTimeString('en-IN')}
                      </td>
                      <td className="py-3 px-4 font-black text-slate-800">{log.channelName}</td>
                      <td className="py-3 px-4 font-mono text-[11px] font-bold text-blue-800">{log.eventType}</td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600 truncate max-w-xs">
                        {log.endpoint || (log.channelBadge === 'AIOSELL' ? '/api/ota/aiosell' : '—')}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded font-black text-[10px] ${
                            log.httpStatus === 200 || log.status === '200 OK' || log.status === 'SUCCESS'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {log.httpStatus || log.status} ({log.latencyMs || log.latency || '84ms'})
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[10px] text-slate-500 max-w-xs truncate">
                        {(() => {
                          const raw = log.payload ?? log.sanitizedPayload ?? log.payloadPreview ?? log.message ?? '';
                          return typeof raw === 'string' ? raw : JSON.stringify(raw);
                        })()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleRetryLog(log.id)}
                          className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[10px] cursor-pointer"
                        >
                          Retry
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
{activeSubTab === 'travel_agents' && (
        <TravelAgentManagerView
          travelAgents={travelAgents}
          commissionPayments={agentCommissionPayments}
          bookings={appBookings}
          hotelSettings={{ name: hotelName, address: '', gstNumber: '', phoneNumber: '', emailAddress: '', website: '', logoUrl: '' }}
          loggedInUser={loggedInUser}
          onUpdateTravelAgents={(updated) => {
            if (onUpdateTravelAgents) onUpdateTravelAgents(updated);
          }}
          onUpdateCommissionPayments={(updated) => {
            if (onUpdateAgentCommissionPayments) onUpdateAgentCommissionPayments(updated);
          }}
          onAddAuditLog={onAddAuditLog}
        />
      )}
{/* ================================================================ */}
{/* MODAL 1: CONFIGURE OTA API KEY & WEBHOOK CREDENTIALS             */}
{/* ================================================================ */}
    </>
  );
};
