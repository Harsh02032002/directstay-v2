import React from 'react';
import { Phone, Mail, MapPin, ShieldCheck, MessageCircle, FileText, X, Crown, Bed, Eye, Printer, Receipt } from 'lucide-react';
import { findGuestIdImages } from '../../guestIdProfile';
import { useGuestUserList } from '../context';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export const GuestForDetailsSection: React.FC = () => {
  const {
    checkins,
    invoices,
    hotelName,
    onNavigateToCheckIn,
    customGuests,
    selectedGuestForDetails,
    setSelectedGuestForDetails,
    setViewingDocument,
    documentRecords,
  } = useGuestUserList();
  return (
    <>
{selectedGuestForDetails && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-luxury-brown-200 relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setSelectedGuestForDetails(null)}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-luxury-beige-100 hover:bg-luxury-beige-200 text-luxury-brown-600 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Profile Header */}
            <div className="flex items-start gap-4 pb-6 border-b border-luxury-brown-100">
              <div className="w-14 h-14 rounded-2xl bg-[#FBF4E0] border-2 border-[color:var(--ds-accent,#C49A3A)]/40 text-[color:var(--ds-accent-dark,#8B691E)] font-serif font-bold text-xl flex items-center justify-center shadow-2xs">
                {selectedGuestForDetails.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-serif font-bold text-luxury-brown-950">
                    {selectedGuestForDetails.name}
                  </h3>
                  {selectedGuestForDetails.isVip && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold border border-amber-300 flex items-center gap-1">
                      <Crown className="w-3 h-3 text-amber-600" />
                      VIP
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs text-luxury-brown-500 mt-1">
                  <span className="flex items-center gap-1 font-mono font-medium text-luxury-brown-800">
                    <Phone className="w-3.5 h-3.5 text-luxury-brown-400" />
                    {selectedGuestForDetails.mobile}
                  </span>
                  {selectedGuestForDetails.email && (
                    <span className="flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-luxury-brown-400" />
                      {selectedGuestForDetails.email}
                    </span>
                  )}
                  {selectedGuestForDetails.city && (
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-luxury-brown-400" />
                      {selectedGuestForDetails.city}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Summary Highlights */}
            <div className="grid grid-cols-3 gap-3 my-5">
              <div className="bg-luxury-beige-50 rounded-xl p-3 border border-luxury-brown-100 text-center">
                <div className="text-[10px] uppercase font-bold text-luxury-brown-400">Total Visits</div>
                <div className="text-lg font-serif font-bold text-luxury-brown-950 mt-0.5">{selectedGuestForDetails.totalStays}</div>
              </div>
              <div className="bg-luxury-beige-50 rounded-xl p-3 border border-luxury-brown-100 text-center">
                <div className="text-[10px] uppercase font-bold text-luxury-brown-400">Total Lifetime Spend</div>
                <div className="text-lg font-serif font-bold text-luxury-gold-700 mt-0.5">₹{Number(selectedGuestForDetails.totalSpent || 0).toLocaleString('en-IN')}</div>
              </div>
              <div className="bg-luxury-beige-50 rounded-xl p-3 border border-luxury-brown-100 text-center">
                <div className="text-[10px] uppercase font-bold text-luxury-brown-400">Current Status</div>
                <div className="text-xs font-bold text-emerald-700 mt-1">{selectedGuestForDetails.currentStatus}</div>
              </div>
            </div>

            {/* Detailed Particulars */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-luxury-brown-500">Government Identity Particulars</h4>
              <div className="bg-luxury-beige-50/60 rounded-xl p-4 border border-luxury-brown-100 space-y-2 text-xs">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-luxury-brown-400 block text-[10px]">Aadhaar Number</span>
                    <span className="font-mono font-bold text-luxury-brown-900">{selectedGuestForDetails.aadhaarNumber || 'Not submitted'}</span>
                  </div>
                  <div>
                    <span className="text-luxury-brown-400 block text-[10px]">Passport (Foreign)</span>
                    <span className="font-mono font-bold text-luxury-brown-900">{selectedGuestForDetails.passportNumber || 'N/A'}</span>
                  </div>
                </div>
                {(() => {
                  // ID saved in the guest's profile (from Check-In / Reservation), else from their latest stay
                  const idInfo = findGuestIdImages(selectedGuestForDetails.mobile, customGuests as any[], checkins as any[]);
                  const idTypeName =
                    idInfo.idType === 'Other' ? idInfo.idTypeLabel || 'Custom ID' : idInfo.idType === 'PAN' ? 'PAN Card' : idInfo.idType;
                  if (!idInfo.front && !idInfo.back && !idInfo.idNumber) return null;
                  return (
                    <div className="pt-2 border-t border-luxury-brown-100 space-y-2">
                      {idInfo.idNumber && (
                        <div>
                          <span className="text-luxury-brown-400 block text-[10px]">{idTypeName || 'ID'} Number</span>
                          <span className="font-mono font-bold text-luxury-brown-900">{idInfo.idNumber}</span>
                        </div>
                      )}
                      {(idInfo.front || idInfo.back) && (
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { label: 'ID Front', src: idInfo.front },
                            { label: 'ID Back', src: idInfo.back },
                          ]
                            .filter((x) => x.src)
                            .map((x) => (
                              <a key={x.label} href={x.src} target="_blank" rel="noreferrer" className="block">
                                <span className="text-luxury-brown-400 block text-[10px] mb-1">{x.label}</span>
                                {String(x.src).startsWith('data:application/pdf') ? (
                                  <span className="block px-2 py-3 text-center rounded-lg border border-luxury-brown-200 bg-white font-bold">
                                    Open PDF
                                  </span>
                                ) : (
                                  <img
                                    src={x.src}
                                    alt={x.label}
                                    className="w-full h-24 object-cover rounded-lg border border-luxury-brown-200 bg-white"
                                  />
                                )}
                              </a>
                            ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
                {selectedGuestForDetails.address && (
                  <div className="pt-2 border-t border-luxury-brown-100">
                    <span className="text-luxury-brown-400 block text-[10px]">Permanent Address</span>
                    <span className="text-luxury-brown-800">{selectedGuestForDetails.address}</span>
                  </div>
                )}
              </div>

              {/* Stay History List */}
              <h4 className="text-xs font-bold uppercase tracking-wider text-luxury-brown-500 pt-2">Stay History & Reservations</h4>
              {selectedGuestForDetails.history.length === 0 ? (
                <div className="p-4 rounded-xl bg-luxury-beige-50 text-center text-xs text-luxury-brown-400">
                  No previous check-in or stay records logged yet for this guest.
                </div>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {selectedGuestForDetails.history.map((h, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-luxury-beige-50/70 border border-luxury-brown-100 text-xs">
                      <div>
                        <div className="font-bold text-luxury-brown-950 flex items-center gap-2">
                          <Bed className="w-3.5 h-3.5 text-luxury-gold-600" />
                          <span>Room {h.roomNumber || 'Assigned'}</span>
                          <span className="text-[10px] font-normal px-2 py-0.2 rounded-full bg-luxury-brown-100 text-luxury-brown-700">
                            {h.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-luxury-brown-400 mt-0.5">
                          Check-In: {h.date} {h.checkOutDate ? `➔ Check-Out: ${h.checkOutDate}` : ''}
                        </div>
                      </div>
                      <div className="font-serif font-bold text-luxury-brown-950 text-right">
                        ₹{Number(h.amount || 0).toLocaleString('en-IN')}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Guest Uploaded Documents & Archival Records */}
              <h4 className="text-xs font-bold uppercase tracking-wider text-luxury-brown-500 pt-3 flex items-center justify-between border-t border-luxury-brown-100">
                <span>📁 Uploaded Documents &amp; Digital Records</span>
                <span className="text-[10px] text-slate-500 font-normal">Compliant with Police Sarai Act</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Aadhaar / ID Card */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                        Aadhaar / Govt ID Proof
                      </span>
                      <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                        {selectedGuestForDetails.aadhaarNumber ? 'Verified' : 'Pending'}
                      </span>
                    </div>
                    <div className="text-xs font-mono font-bold text-slate-900 mt-2">
                      {selectedGuestForDetails.aadhaarNumber || 'Not Submitted'}
                    </div>
                  </div>
                  {selectedGuestForDetails.aadhaarNumber && (
                    <button
                      type="button"
                      onClick={() => {
                        const rec = documentRecords.find(d => d.guestName === selectedGuestForDetails.name && d.type === 'Aadhaar Card') || {
                          id: `adh_view_${selectedGuestForDetails.id}`,
                          guestName: selectedGuestForDetails.name,
                          mobile: selectedGuestForDetails.mobile,
                          roomNumber: selectedGuestForDetails.lastRoomNumber || '-',
                          type: 'Aadhaar Card',
                          idProofNumber: selectedGuestForDetails.aadhaarNumber,
                          date: selectedGuestForDetails.lastStayDate || '',
                          status: 'Verified',
                          details: `Govt Aadhaar ID proof for ${selectedGuestForDetails.name}`
                        };
                        setViewingDocument(rec);
                      }}
                      className="mt-2 text-[10px] font-bold text-indigo-700 hover:text-indigo-900 underline flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" /> Inspect ID Slip
                    </button>
                  )}
                </div>

                {/* GRC Card */}
                <div className="p-3 rounded-xl bg-amber-50/50 border border-amber-200 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-amber-950 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-amber-700" />
                        Guest Registration (GRC)
                      </span>
                      <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                        Digital
                      </span>
                    </div>
                    <div className="text-[11px] text-amber-900 mt-1">
                      Registration card with stay terms &amp; guest signature
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const matchedCheckin = checkins.find(c => c.guestName === selectedGuestForDetails.name || c.mobile === selectedGuestForDetails.mobile);
                      const rec = {
                        id: `grc_${selectedGuestForDetails.id}`,
                        guestName: selectedGuestForDetails.name,
                        mobile: selectedGuestForDetails.mobile,
                        roomNumber: selectedGuestForDetails.lastRoomNumber || 'Assigned',
                        type: 'GRC',
                        idProofNumber: matchedCheckin?.grcNumber || `GRC-${selectedGuestForDetails.id.slice(-6)}`,
                        date: selectedGuestForDetails.lastStayDate || getTodayIst(),
                        checkInDate: matchedCheckin?.checkInDate || selectedGuestForDetails.lastStayDate,
                        checkOutDate: matchedCheckin?.checkOutDate,
                        amount: matchedCheckin?.totalAmount || selectedGuestForDetails.totalSpent,
                        status: 'System Generated',
                        details: `Digital GRC Form for ${selectedGuestForDetails.name}`,
                        rawCheckin: matchedCheckin
                      };
                      setViewingDocument(rec);
                    }}
                    className="mt-2 text-[10px] font-bold text-amber-800 hover:text-amber-950 underline flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3 h-3" /> View / Print GRC Card
                  </button>
                </div>

                {/* Tax Invoices */}
                <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200 flex flex-col justify-between sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-950 flex items-center gap-1.5">
                      <Receipt className="w-3.5 h-3.5 text-emerald-700" />
                      GST Tax Invoices &amp; Folios
                    </span>
                    <span className="text-[10px] font-mono font-bold text-emerald-800">
                      Total Spent: ₹{Number(selectedGuestForDetails.totalSpent || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {invoices.filter(i => i.guestName === selectedGuestForDetails.name || (i.guestMobile && i.guestMobile.slice(-10) === selectedGuestForDetails.mobile.slice(-10))).length > 0 ? (
                      invoices.filter(i => i.guestName === selectedGuestForDetails.name || (i.guestMobile && i.guestMobile.slice(-10) === selectedGuestForDetails.mobile.slice(-10))).map(inv => (
                        <button
                          key={inv.id}
                          type="button"
                          onClick={() => {
                            setViewingDocument({
                              id: `inv_${inv.id}`,
                              guestName: inv.guestName || selectedGuestForDetails.name,
                              mobile: inv.guestMobile || selectedGuestForDetails.mobile,
                              roomNumber: inv.roomNumber || '-',
                              type: 'Tax Invoice',
                              idProofNumber: inv.invoiceNumber || `INV-${inv.id}`,
                              date: inv.date || '',
                              amount: Number(inv.totalAmount ?? (inv as any).grandTotal ?? 0),
                              status: 'System Generated',
                              details: `GST Tax Invoice ${inv.invoiceNumber}`,
                              rawInvoice: inv
                            });
                          }}
                          className="px-2.5 py-1 bg-white border border-emerald-300 rounded text-[10px] font-mono font-bold text-emerald-900 hover:bg-emerald-100 flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>{inv.invoiceNumber || 'Invoice'}</span>
                          <span className="text-emerald-700">₹{Number(inv.totalAmount || 0).toLocaleString('en-IN')}</span>
                        </button>
                      ))
                    ) : (
                      <span className="text-[11px] text-slate-500 italic">No separate invoices generated yet.</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Action Footer */}
            <div className="flex items-center justify-between gap-3 pt-6 mt-6 border-t border-luxury-brown-100">
              <a
                href={`https://wa.me/91${selectedGuestForDetails.mobile.replace(/\D/g, '').slice(-10)}?text=Hello%20${encodeURIComponent(selectedGuestForDetails.name)},%20greetings%20from%20${encodeURIComponent(hotelName)}!`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp Message
              </a>

              <div className="flex items-center gap-2">
                {onNavigateToCheckIn && selectedGuestForDetails.currentStatus !== 'In-House' && (
                  <button
                    type="button"
                    onClick={() => {
                      const g = selectedGuestForDetails;
                      setSelectedGuestForDetails(null);
                      onNavigateToCheckIn({
                        name: g.name,
                        mobile: g.mobile,
                        aadhaar: g.aadhaarNumber,
                        address: g.address || g.city
                      });
                    }}
                    className="px-4 py-2 rounded-xl bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs transition-all cursor-pointer shadow-xs"
                  >
                    Quick Check-In
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedGuestForDetails(null)}
                  className="px-4 py-2 rounded-xl bg-luxury-brown-100 hover:bg-luxury-brown-200 text-luxury-brown-800 font-semibold text-xs transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
{/* MODAL 3: DOCUMENT INSPECTION & PRINT MODAL */}
    </>
  );
};
