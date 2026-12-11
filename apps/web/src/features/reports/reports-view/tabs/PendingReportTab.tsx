import React from 'react';
import { ShieldAlert, Clock, Activity, Copy, Check, ExternalLink } from 'lucide-react';
import { useReportsView } from '../context';

export const PendingReportTab: React.FC = () => {
  const {
    checkins,
    reportType,
    selectedPendingGuestId,
    setSelectedPendingGuestId,
    copiedReminderId,
    computedRangeStart,
    computedRangeEnd,
    selectedDates,
    activePendingGuests,
    checkedOutPendingGuests,
    totalOutstandingActiveDues,
    totalOutstandingHistoricalDues,
    getWhatsAppReminderText,
    handleCopyReminder,
  } = useReportsView();
  return (
    <>
      {reportType === 'pendingReport' && (
        <div className="space-y-6">
          
          <div className="border-b pb-2 hidden print:block mb-4">
            <h2 className="text-lg font-serif font-bold text-luxury-brown-950 uppercase tracking-wider">III. Pending Receivables & Outstanding Accounts Audit</h2>
            <p className="text-[10px] text-gray-600">Audit interval from {computedRangeStart} to {computedRangeEnd}. Analysis conducted across {selectedDates.length} selected working dates.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-rose-200 p-4 rounded-xl shadow-2xs text-center bg-rose-50/5">
              <span className="text-rose-600 text-[10px] uppercase font-mono block font-bold">Outstanding Active Guest Dues</span>
              <span className="text-2xl font-bold font-serif text-rose-700 mt-1 block">₹{totalOutstandingActiveDues.toLocaleString()}</span>
              <span className="text-[11px] text-gray-400">Across {activePendingGuests.length} currently residing accounts</span>
            </div>
            <div className="bg-white border border-gray-200 p-4 rounded-xl shadow-2xs text-center">
              <span className="text-gray-500 text-[10px] uppercase font-mono block font-bold">Outstanding Historical Dues</span>
              <span className="text-2xl font-bold font-serif text-gray-700 mt-1 block">₹{totalOutstandingHistoricalDues.toLocaleString()}</span>
              <span className="text-[11px] text-gray-400 font-mono">Across {checkedOutPendingGuests.length} checked-out accounts</span>
            </div>
          </div>

          {/* WhatsApp Payment Reminder Assistant (No Print) */}
          <div className="bg-luxury-beige-50/70 border border-luxury-beige-200 p-5 rounded-2xl shadow-xs space-y-3 no-print">
            <div className="flex items-center gap-2 text-luxury-brown-950">
              <Activity className="w-5 h-5 text-emerald-600" />
              <h3 className="text-xs font-mono uppercase tracking-wider font-bold">DirectStay Polite Payment Reminder Assistant</h3>
            </div>
            <p className="text-xs text-luxury-brown-700 leading-relaxed">
              Generate customizable, professional, and compliant payment reminder messages in one click. Choose an outstanding guest from the active ledger list below, copy the text or launch direct WhatsApp messaging.
            </p>

            {selectedPendingGuestId ? (() => {
              const activeGuest = checkins.find(c => c.id === selectedPendingGuestId);
              if (!activeGuest) return <p className="text-xs italic text-gray-400">Select a guest from the table to write draft.</p>;
              const messageText = getWhatsAppReminderText(activeGuest);
              return (
                <div className="space-y-3 bg-white p-4 rounded-xl border border-luxury-beige-200 font-mono text-xs">
                  <div className="flex justify-between items-center border-b pb-2 mb-2">
                    <span className="font-sans font-bold text-luxury-brown-950">Message Draft for {activeGuest.guestName}</span>
                    <span className="text-[10px] text-gray-400">Cell: +91 {activeGuest.mobile}</span>
                  </div>
                  <pre className="whitespace-pre-wrap text-[11px] text-luxury-brown-800 bg-slate-50 p-3 rounded-lg border max-h-48 overflow-y-auto leading-normal">
                    {messageText}
                  </pre>
                  <div className="flex gap-2 justify-end pt-1">
                    <button
                      onClick={() => handleCopyReminder(activeGuest)}
                      className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      {copiedReminderId === activeGuest.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedReminderId === activeGuest.id ? 'Copied Draft!' : 'Copy to Clipboard'}
                    </button>
                    <a
                      href={`https://wa.me/${activeGuest.mobile.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(messageText)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Send on WhatsApp
                    </a>
                  </div>
                </div>
              );
            })() : (
              <div className="text-center py-6 bg-white/50 rounded-xl border border-dashed border-luxury-beige-200">
                <p className="text-xs italic text-gray-400">💡 Click "Draft Reminder" on any guest record in the tables below to automatically compile their customized template.</p>
              </div>
            )}
          </div>

          {/* Active outstanding table */}
          <div className="bg-white border rounded-2xl p-5 shadow-2xs">
            <h3 className="text-sm font-serif font-bold text-luxury-brown-950 mb-3 border-b pb-2 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#9E2A2B]" /> Active Staying Guest Outstanding Ledger
            </h3>
            
            {activePendingGuests.length === 0 ? (
              <p className="text-xs italic text-gray-400 text-center py-6">✓ Perfect! No active staying guests currently carry outstanding balances.</p>
            ) : (
              <div className="overflow-x-auto text-xs">
                <table className="w-full text-left divide-y">
                  <thead className="bg-slate-50 uppercase text-[10px] font-bold text-gray-600">
                    <tr>
                      <th className="p-3">Guest Stay Profile</th>
                      <th className="p-3 font-mono">Room</th>
                      <th className="p-3">Stay Term</th>
                      <th className="p-3 text-right">Total Tariff</th>
                      <th className="p-3 text-right text-emerald-700">Paid Base</th>
                      <th className="p-3 text-right text-rose-700">Dues Outstanding</th>
                      <th className="p-3 text-right no-print">Collection Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y font-medium text-luxury-brown-900">
                    {activePendingGuests.map(c => {
                      const due = c.pendingAmount ?? (c.totalAmount - c.advanceAmount);
                      const isSelectedForReminder = selectedPendingGuestId === c.id;
                      return (
                        <tr key={c.id} className={`hover:bg-slate-50/50 ${isSelectedForReminder ? 'bg-amber-50/20' : ''}`}>
                          <td className="p-3">
                            <span className="font-bold text-luxury-brown-950 block">{c.guestName}</span>
                            <span className="text-[10px] font-mono text-gray-400">Tel: {c.mobile}</span>
                          </td>
                          <td className="p-3 font-mono font-bold text-[#9E2A2B]">Room {c.roomNumber}</td>
                          <td className="p-3 text-gray-600">{c.checkInDate} to {c.checkOutDate}</td>
                          <td className="p-3 text-right">₹{Number(c.totalAmount || 0).toLocaleString()}</td>
                          <td className="p-3 text-right text-emerald-700">₹{(c.totalAmount - due).toLocaleString()}</td>
                          <td className="p-3 text-right text-rose-700 font-mono font-bold text-sm">₹{due.toLocaleString()}</td>
                          <td className="p-3 text-right no-print">
                            <button
                              onClick={() => setSelectedPendingGuestId(c.id)}
                              className={`px-2.5 py-1 text-[10px] font-bold border rounded transition-all cursor-pointer ${
                                isSelectedForReminder 
                                  ? 'bg-[color:var(--ds-accent-2,#C5A059)] border-[color:var(--ds-accent-2,#C5A059)] text-white' 
                                  : 'bg-white hover:bg-slate-50 text-luxury-brown-900'
                              }`}
                            >
                              Draft Reminder
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Checked out outstanding table */}
          <div className="bg-white border rounded-2xl p-5 shadow-2xs">
            <h3 className="text-sm font-serif font-bold text-luxury-brown-950 mb-3 border-b pb-2 flex items-center gap-2 text-gray-600">
              <Clock className="w-4 h-4 text-gray-500" /> Unresolved Historical Checked Out Guest Ledger
            </h3>
            
            {checkedOutPendingGuests.length === 0 ? (
              <p className="text-xs italic text-gray-400 text-center py-6">✓ Good! No historic checked-out accounts have unresolved balances.</p>
            ) : (
              <div className="overflow-x-auto text-xs">
                <table className="w-full text-left divide-y">
                  <thead className="bg-slate-50 uppercase text-[10px] font-bold text-gray-600">
                    <tr>
                      <th className="p-3">Guest Profile</th>
                      <th className="p-3 font-mono">Room Number</th>
                      <th className="p-3">Departure Date</th>
                      <th className="p-3 text-right text-rose-700">Unresolved Dues</th>
                      <th className="p-3 text-right no-print font-sans">Draft Helper</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y font-medium text-luxury-brown-900">
                    {checkedOutPendingGuests.map(c => {
                      const isSelectedForReminder = selectedPendingGuestId === c.id;
                      const due = c.pendingAmount ?? 0;
                      return (
                        <tr key={c.id} className={`hover:bg-slate-50/50 ${isSelectedForReminder ? 'bg-amber-50/20' : ''}`}>
                          <td className="p-3">
                            <span className="font-bold text-luxury-brown-950 block">{c.guestName}</span>
                            <span className="text-[10px] font-mono text-gray-400">Tel: {c.mobile}</span>
                          </td>
                          <td className="p-3 font-mono font-bold text-gray-500">Room {c.roomNumber}</td>
                          <td className="p-3 text-gray-600">{c.checkedOutDateTime ? c.checkedOutDateTime.substring(0, 10) : c.checkOutDate}</td>
                          <td className="p-3 text-right text-rose-700 font-mono font-bold text-sm">₹{due.toLocaleString()}</td>
                          <td className="p-3 text-right no-print">
                            <button
                              onClick={() => setSelectedPendingGuestId(c.id)}
                              className={`px-2.5 py-1 text-[10px] font-bold border rounded transition-all cursor-pointer ${
                                isSelectedForReminder 
                                  ? 'bg-[color:var(--ds-accent-2,#C5A059)] border-[color:var(--ds-accent-2,#C5A059)] text-white' 
                                  : 'bg-white hover:bg-slate-50 text-luxury-brown-900'
                              }`}
                            >
                              Draft Reminder
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>
      )}
    </>
  );
};
