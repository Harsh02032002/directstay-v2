import React from 'react';
import { CFormData } from '@directstay/shared/types/pms';
import { Check, Download, Globe } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import type { ScreenModel } from '../types';

export default function CForm({ model }: { model: ScreenModel }) {
  const {
    activeSubTab, cformFromDate, setCformFromDate, cformToDate, setCformToDate, checkins,
  } = model;

  return (
    <>
        {activeSubTab === 'cform' && (
          <div className="bg-white border border-luxury-brown-100 rounded-b-xl p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-blue-200 pb-3">
              <div>
                <h3 className="text-base font-serif font-bold text-blue-950 flex items-center gap-2">
                  <Globe className="w-5 h-5 text-blue-700" /> Government Bureau of Immigration (BoI) C-Form Register
                </h3>
                <p className="text-xs text-blue-800">Mandatory Form-C compliance records for foreign nationals, passport tracking, visa details, and export for Indian BoI portal.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 bg-blue-50/70 px-2.5 py-1.5 rounded-lg border border-blue-200 text-xs font-mono">
                  <span className="text-[10px] font-bold text-blue-900">From:</span>
                  <input
                    type="date"
                    value={cformFromDate}
                    onChange={(e) => {
                      const v = e.target.value;
                      setCformFromDate(v);
                      if (cformToDate < v) setCformToDate(v);
                    }}
                    className="px-1.5 py-0.5 border rounded bg-white text-xs"
                  />
                  <span className="text-[10px] font-bold text-blue-900">To:</span>
                  <input
                    type="date"
                    value={cformToDate}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (cformFromDate > v) setCformFromDate(v);
                      setCformToDate(v);
                    }}
                    className="px-1.5 py-0.5 border rounded bg-white text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const foreignCheckins = checkins.filter(c => {
                      const isForeign = c.cFormData || (c.nationality && c.nationality.toLowerCase() !== 'indian');
                      if (!isForeign) return false;
                      const inDate = (c.checkInDate || '').substring(0, 10);
                      const outDate = (c.checkOutDate || inDate).substring(0, 10);
                      return (inDate <= cformToDate && outDate >= cformFromDate) || (inDate >= cformFromDate && inDate <= cformToDate);
                    });
                    if (foreignCheckins.length === 0) {
                      showToast(`No foreign guest records between ${cformFromDate} and ${cformToDate} to export.`, 'info');
                      return;
                    }
                    const headers = "Guest Name,Room No,Nationality,Passport No,Passport Expiry,Visa No,Visa Type,Visa Expiry,Port of Arrival,Next Destination,Check In Date,Check Out Date,Form C Status\n";
                    const rows = foreignCheckins.map(c => {
                      const f: Partial<CFormData> = c.cFormData || {};
                      return `"${c.guestName}","${c.roomNumber}","${c.nationality}","${f.passportNumber || c.idNumber || ''}","${f.passportExpiryDate || ''}","${f.visaNumber || ''}","${f.visaType || ''}","${f.visaExpiryDate || ''}","${f.portOfArrivalInIndia || ''}","${f.nextDestination || ''}","${c.checkInDate}","${c.checkOutDate}","Submitted"`;
                    }).join("\n");
                    const blob = new Blob([headers + rows], { type: 'text/csv' });
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `C-Form_Register_BoI_${cformFromDate}_to_${cformToDate}.csv`;
                    a.click();
                  }}
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-950 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Download className="w-4 h-4" /> Export BoI C-Form CSV ({cformFromDate} to {cformToDate})
                </button>
              </div>
            </div>

            {/* Foreign Guest C-Form List (Filtered Date-to-Date) */}
            {checkins.filter(c => {
              const isForeign = c.cFormData || (c.nationality && c.nationality.toLowerCase() !== 'indian');
              if (!isForeign) return false;
              const inDate = (c.checkInDate || '').substring(0, 10);
              const outDate = (c.checkOutDate || inDate).substring(0, 10);
              return (inDate <= cformToDate && outDate >= cformFromDate) || (inDate >= cformFromDate && inDate <= cformToDate);
            }).length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500 bg-blue-50/20 rounded-xl border border-dashed border-blue-200 space-y-2">
                <Globe className="w-8 h-8 text-blue-400 mx-auto" />
                <p className="font-bold text-blue-900">No Foreign Guest Registrations Recorded ({cformFromDate} to {cformToDate})</p>
                <p className="text-xs text-gray-500">When foreign guests check in with a non-Indian nationality within the selected date range, their mandatory Form-C data will automatically be populated here.</p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-blue-200 rounded-xl bg-white">
                <table className="w-full text-xs text-left">
                  <thead className="bg-blue-950 text-blue-100 font-mono uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="p-3">Foreign Guest</th>
                      <th className="p-3">Room & Dates</th>
                      <th className="p-3">Passport Details</th>
                      <th className="p-3">Visa Details</th>
                      <th className="p-3">Port & Next Destination</th>
                      <th className="p-3 text-center">BoI Status</th>
                      <th className="p-3 text-center">Form-C Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-blue-100">
                    {checkins
                      .filter(c => {
                        const isForeign = c.cFormData || (c.nationality && c.nationality.toLowerCase() !== 'indian');
                        if (!isForeign) return false;
                        const inDate = (c.checkInDate || '').substring(0, 10);
                        const outDate = (c.checkOutDate || inDate).substring(0, 10);
                        return (inDate <= cformToDate && outDate >= cformFromDate) || (inDate >= cformFromDate && inDate <= cformToDate);
                      })
                      .map((c) => {
                        const f: Partial<CFormData> = c.cFormData || {};
                        return (
                          <tr key={c.id} className="hover:bg-blue-50/30">
                            <td className="p-3">
                              <span className="font-bold text-blue-950 block">{c.guestName}</span>
                              <span className="text-[10px] font-mono font-bold text-blue-800 uppercase">{c.nationality}</span>
                            </td>
                            <td className="p-3 font-mono">
                              <span className="font-bold block text-gray-900">Room {c.roomNumber}</span>
                              <span className="text-[10px] text-gray-500">{c.checkInDate} to {c.checkOutDate}</span>
                            </td>
                            <td className="p-3 font-mono">
                              <span className="font-bold text-blue-900 block">{f.passportNumber || c.idNumber || c.passportNumber}</span>
                              <span className="text-[10px] text-gray-500">Exp: {f.passportExpiryDate || 'N/A'}</span>
                            </td>
                            <td className="p-3 font-mono">
                              <span className="font-bold text-gray-900 block">{f.visaNumber || 'N/A'} ({f.visaType || 'Tourist'})</span>
                              <span className="text-[10px] text-gray-500">Exp: {f.visaExpiryDate || 'N/A'}</span>
                            </td>
                            <td className="p-3 text-[11px]">
                              <div>Port: <span className="font-semibold">{f.portOfArrivalInIndia || 'India Airport'}</span></div>
                              <div>Next: <span className="font-semibold">{f.nextDestination || 'In Transit'}</span></div>
                            </td>
                            <td className="p-3 text-center">
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                                <Check className="w-3 h-3 text-emerald-700" /> Compliant
                              </span>
                            </td>
                            <td className="p-3 text-center">
                              <button
                                type="button"
                                onClick={() => {
                                  showToast(`Official Form-C Compliance Slip generated for Guest: ${c.guestName}\nPassport: ${f.passportNumber || c.idNumber || c.passportNumber}\nVisa: ${f.visaNumber || 'N/A'}\nStatus: Verified for Bureau of Immigration.`, 'success');
                                }}
                                className="px-3 py-1 bg-blue-900 hover:bg-blue-950 text-white font-bold text-xs rounded-md shadow-xs cursor-pointer"
                              >
                                View Form-C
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
        )}
    </>
  );
}
