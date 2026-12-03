import React from 'react';
import { AllocatedGuestService } from '@directstay/shared/types/pms';
import { normalizeBillSettings } from '@directstay/shared/billing/billCalculator';
import { toGrcPrintData } from '@directstay/shared/billing/stayBilling';
import { defaultGrcTerms, renderGrcHtml } from '@directstay/shared/print/printTemplates';
import { Printer, RefreshCw, X } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function GuestRegistrationCard({ model }: { model: ScreenModel }) {
  const {
    viewingGrc, checkins, serviceAllocationRecords, bookings, rooms, hotelSettings, setViewingGrc,
    handleOpenEditInHouseGuest, handlePrintGuestGrc,
  } = model;

  return (
    <>
      {viewingGrc && (() => {
        const liveGrc = checkins.find(c => c.id === viewingGrc.id) || viewingGrc;
        const allocatedList: AllocatedGuestService[] = [
          ...(liveGrc.allocatedServices || []),
          ...serviceAllocationRecords
            .filter(
              r =>
                (r.checkInId === liveGrc.id || r.roomNumber === liveGrc.roomNumber) &&
                !(liveGrc.allocatedServices || []).some(s => s.id === r.id)
            )
            .map(r => ({
              id: r.id,
              requestId: r.requestId,
              hotelId: r.hotelId,
              serviceId: r.serviceId || r.id,
              serviceName: r.serviceName || 'Service',
              configuredAmount: Number(r.configuredAmount ?? r.chargeAmount ?? 0),
              chargedAmount: r.isChargeable ? Number(r.chargeAmount ?? r.configuredAmount ?? 0) : 0,
              isChargeable: Boolean(r.isChargeable),
              roomNumber: r.roomNumber,
              checkInId: liveGrc.id,
              guestName: liveGrc.guestName,
              allocatedBy: r.deliveredBy,
              dateTime: r.dateTime || r.date
            }))
        ];

        const grcMatchedBooking =
          bookings.find(
            b =>
              b.id === liveGrc.id ||
              ((liveGrc as any).bookingId && b.id === (liveGrc as any).bookingId)
          ) || null;
        const grcRoomObj = rooms.find(r => r.number === liveGrc.roomNumber);
        const grcBillSettings = normalizeBillSettings(hotelSettings);
        const grcTermsList = Array.isArray(hotelSettings?.grcTerms)
          ? hotelSettings.grcTerms.filter(t => String(t || '').trim().length > 0)
          : undefined;
        const officialGrcRegNo =
          String((liveGrc as any).grcNumber || (grcMatchedBooking as any)?.grcNumber || '').trim() ||
          'PENDING (Assigned by Server)';
        const officialGrcHtml = renderGrcHtml(
          toGrcPrintData({
            hotel: hotelSettings,
            regNo: officialGrcRegNo,
            booking: grcMatchedBooking,
            checkin: liveGrc,
            roomRate: Number(liveGrc.roomRate) || grcRoomObj?.rate,
            roomType: liveGrc.roomType || grcRoomObj?.category,
            settings: grcBillSettings,
            terms: grcTermsList && grcTermsList.length > 0 ? grcTermsList : defaultGrcTerms(),
          })
        );

        return (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <div className="bg-white text-gray-900 rounded-2xl p-6 max-w-4xl w-full space-y-4 shadow-2xl relative border-2 border-luxury-gold-500 max-h-[92vh] overflow-y-auto">
              <button onClick={() => setViewingGrc(null)} className="absolute top-4 right-4 text-gray-500 hover:text-black cursor-pointer">
                <X className="w-5 h-5" />
              </button>
              <div className="border-b pb-3 flex flex-wrap items-center justify-between gap-2 pr-8">
                <div>
                  <h3 className="text-lg font-serif font-bold text-luxury-brown-950">GUEST REGISTRATION CARD (GRC)</h3>
                  <p className="text-xs text-gray-500 font-mono">
                    REG No: <strong className="text-amber-800">{officialGrcRegNo}</strong> • Booking Ref: {liveGrc.id}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 font-mono text-xs font-bold">
                  {officialGrcRegNo}
                </span>
              </div>

              {/* Official Rendered GRC Document Preview (Exact Print/PDF Replica) */}
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-100">
                <iframe
                  srcDoc={officialGrcHtml}
                  title={`Official GRC ${officialGrcRegNo}`}
                  className="w-full h-[54vh] bg-white border-0"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-gray-400 uppercase text-[10px] font-bold block">Guest Name</span>
                  <p className="font-bold text-gray-900">{liveGrc.guestName}</p>
                </div>
                <div>
                  <span className="text-gray-400 uppercase text-[10px] font-bold block">Assigned Room</span>
                  <p className="font-bold text-luxury-gold-700 font-mono">Room {liveGrc.roomNumber}</p>
                </div>
                <div>
                  <span className="text-gray-400 uppercase text-[10px] font-bold block">Mobile / Phone</span>
                  <p className="font-mono text-gray-800">{liveGrc.mobile}</p>
                </div>
                <div>
                  <span className="text-gray-400 uppercase text-[10px] font-bold block">ID Proof</span>
                  <p className="font-mono text-gray-800">{liveGrc.idType || 'Aadhaar'} ({liveGrc.idNumber || liveGrc.aadhaarNumber})</p>
                </div>
                <div>
                  <span className="text-gray-400 uppercase text-[10px] font-bold block">D.O.B &amp; Nationality</span>
                  <p className="font-mono text-gray-800">{liveGrc.dob || '—'} • {liveGrc.nationality || 'Indian'}</p>
                </div>
                <div>
                  <span className="text-gray-400 uppercase text-[10px] font-bold block">Persons (M / F / Ch) &amp; Plan</span>
                  <p className="font-mono text-gray-800">
                    {liveGrc.maleCount ?? '—'}M · {liveGrc.femaleCount ?? '—'}F · {liveGrc.childCount ?? 0}Ch | Plan: {liveGrc.mealPlan || 'EP'}
                  </p>
                </div>
                <div>
                  <span className="text-gray-400 uppercase text-[10px] font-bold block">Coming From → Going To</span>
                  <p className="text-gray-800">{liveGrc.comingFrom || '—'} → {liveGrc.goingTo || '—'}</p>
                </div>
                <div>
                  <span className="text-gray-400 uppercase text-[10px] font-bold block">Purpose of Visit</span>
                  <p className="text-gray-800">{liveGrc.purposeOfVisit || 'Leisure'}</p>
                </div>
                {(liveGrc.arrivalDateInIndia || liveGrc.durationOfStayInIndia) && (
                  <div className="col-span-2">
                    <span className="text-gray-400 uppercase text-[10px] font-bold block">Arrival Date &amp; Duration in India</span>
                    <p className="font-mono text-gray-800">{liveGrc.arrivalDateInIndia || '—'} • {liveGrc.durationOfStayInIndia || '—'}</p>
                  </div>
                )}
                {(liveGrc.travelAgentName || liveGrc.voucherNumber) && (
                  <div className="col-span-2">
                    <span className="text-gray-400 uppercase text-[10px] font-bold block">Travel Agent / Voucher No.</span>
                    <p className="font-mono text-gray-800">{liveGrc.travelAgentName || 'Direct'} {liveGrc.voucherNumber ? `(Voucher: ${liveGrc.voucherNumber})` : ''}</p>
                  </div>
                )}
              </div>

              {/* Allocated Services on Guest Slip */}
              <div className="border border-luxury-brown-200 rounded-xl overflow-hidden text-xs">
                <div className="bg-luxury-beige-100/80 px-3 py-2 border-b border-luxury-brown-200 flex justify-between items-center">
                  <span className="font-serif font-bold text-luxury-brown-950">Allocated Room Services on Guest Slip</span>
                  <span className="text-[10px] font-mono font-bold text-luxury-brown-600">{allocatedList.length} Service(s)</span>
                </div>
                {allocatedList.length > 0 ? (
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-gray-50 border-b text-gray-600 font-mono uppercase text-[10px]">
                        <th className="p-2">Service Name</th>
                        <th className="p-2">Service Price</th>
                        <th className="p-2">Billing Type</th>
                        <th className="p-2 text-right">Charged to Guest</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {allocatedList.map(srv => (
                        <tr key={srv.id}>
                          <td className="p-2 font-bold text-gray-900">{srv.serviceName}</td>
                          <td className="p-2 font-mono text-gray-600">₹{Number(srv.configuredAmount || 0).toLocaleString()}</td>
                          <td className="p-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                srv.isChargeable ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {srv.isChargeable ? 'Chargeable' : 'Complimentary'}
                            </span>
                          </td>
                          <td className="p-2 text-right font-mono font-bold">
                            {srv.isChargeable ? (
                              <span className="text-amber-900">₹{Number(srv.chargedAmount || 0).toLocaleString()}</span>
                            ) : (
                              <span className="text-emerald-700">₹0 (Complimentary)</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="p-3 text-center text-gray-400 italic text-[11px]">
                    No additional room services allocated to this stay.
                  </p>
                )}
              </div>

              {(liveGrc.idProofFileData || liveGrc.aadhaarUploadData) && (
                <div className="bg-gray-100 p-2 rounded-lg text-center border">
                  <span className="text-[10px] text-gray-500 block mb-1">Attached ID Proof Scan</span>
                  <img src={liveGrc.idProofFileData || liveGrc.aadhaarUploadData} alt="Guest ID Proof" className="max-h-40 mx-auto object-contain rounded" />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = liveGrc;
                    setViewingGrc(null);
                    handleOpenEditInHouseGuest(target);
                  }}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" /> Edit Stay Details
                </button>
                <button
                  type="button"
                  onClick={() => handlePrintGuestGrc(liveGrc)}
                  className="px-4 py-2 bg-luxury-brown-900 text-luxury-gold-300 font-bold text-xs rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" /> Print GRC
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}
