import React from 'react';
import { Printer, Send, Download, Sliders } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function GuestRegistrationPreview({ model }: { model: ScreenModel }) {
  const {
    activePrintDocument, checkins, setActivePrintDocument, handlePrintOfficialGrc, handleSendWhatsAppPDF,
    handleEditCheckIn,
  } = model;

  return (
    <>
        {activePrintDocument && (() => {
          const liveDoc = checkins.find(c => c.id === activePrintDocument.id) || activePrintDocument;
          const docServices = liveDoc.allocatedServices || [];
          return (
          <div className="bg-gradient-to-r from-emerald-600 to-teal-700 p-6 rounded-2xl text-white shadow-lg space-y-4 animate-fade-in no-print">
            <div className="flex justify-between items-start">
              <div className="space-y-1">
                <span className="bg-white/20 text-white font-mono text-[9px] font-bold tracking-widest px-2 py-0.5 rounded uppercase">Guest Registration Slip</span>
                <h3 className="text-base font-serif font-bold">Guest Slip & Registration Summary — Room {liveDoc.roomNumber}</h3>
                <p className="text-xs text-emerald-50 leading-relaxed max-w-xl">
                  Guest <span className="font-bold underline">{liveDoc.guestName}</span> is recorded in Room <span className="font-bold">{liveDoc.roomNumber}</span> ({liveDoc.checkInDate} to {liveDoc.checkOutDate}). Print this slip below or download A4 PDF.
                </p>
              </div>
              <button 
                onClick={() => setActivePrintDocument(null)} 
                className="text-white hover:text-emerald-100 text-xs font-bold bg-white/10 px-2.5 py-1 rounded border border-white/20"
              >
                Hide Slip
              </button>
            </div>

            {docServices.length > 0 && (
              <div className="bg-white/95 text-slate-900 rounded-xl p-3.5 border border-white/30 shadow-inner">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-slate-700">
                    Allocated Room Services on Guest Slip ({docServices.length})
                  </span>
                  <span className="text-[11px] font-mono font-bold text-emerald-800">
                    Total Charged to Guest: ₹{docServices.reduce((sum, s) => sum + (s.isChargeable ? Number(s.chargedAmount || 0) : 0), 0).toLocaleString()}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left font-mono">
                    <thead className="bg-slate-100 text-slate-600 text-[10px] uppercase border-b border-slate-200">
                      <tr>
                        <th className="p-2">Service Name</th>
                        <th className="p-2 text-right">Service Price</th>
                        <th className="p-2 text-center">Billing Status</th>
                        <th className="p-2 text-right">Charged to Guest</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {docServices.map((srv) => (
                        <tr key={srv.id}>
                          <td className="p-2 font-sans font-bold text-slate-900">{srv.serviceName}</td>
                          <td className="p-2 text-right text-slate-600">₹{Number(srv.configuredAmount ?? srv.amount ?? 0).toLocaleString()}</td>
                          <td className="p-2 text-center">
                            {srv.isChargeable ? (
                              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">Chargeable</span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">Complimentary</span>
                            )}
                          </td>
                          <td className="p-2 text-right font-bold">
                            {srv.isChargeable ? `₹${Number(srv.chargedAmount ?? srv.amount ?? 0).toLocaleString()}` : '₹0 (Complimentary)'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-2 border-t border-white/25">
              <button
                type="button"
                onClick={() => handlePrintOfficialGrc(liveDoc)}
                className="px-4 py-2 bg-white text-emerald-800 hover:bg-emerald-50 rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-md transition-all active:scale-95 cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Print GRC
              </button>
              <button
                type="button"
                onClick={() => handlePrintOfficialGrc(liveDoc)}
                className="px-4 py-2 bg-emerald-900 hover:bg-emerald-950 border border-emerald-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-md transition-all active:scale-95 cursor-pointer"
              >
                <Download className="w-4 h-4" /> Save GRC as PDF
              </button>
              <button
                onClick={handleSendWhatsAppPDF}
                className="px-4 py-2 bg-[#25D366] hover:bg-[#20ba59] text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-md transition-all active:scale-95 cursor-pointer"
              >
                <Send className="w-4 h-4" /> WhatsApp PDF to Guest
              </button>
              <button
                type="button"
                onClick={() => handleEditCheckIn(liveDoc)}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-md transition-all active:scale-95 cursor-pointer"
              >
                <Sliders className="w-4 h-4" /> Edit Guest & Stay Details
              </button>
            </div>
          </div>
          );
        })()}
    </>
  );
}
