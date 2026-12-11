import React from 'react';
import { ShieldCheck, X, Printer } from 'lucide-react';
import { useGuestUserList } from '../context';

export const DocumentSection: React.FC = () => {
  const {
    hotelName,
    viewingDocument,
    setViewingDocument,
  } = useGuestUserList();
  return (
    <>
{viewingDocument && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-luxury-brown-200 relative max-h-[92vh] overflow-y-auto">
            <button
              onClick={() => setViewingDocument(null)}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-luxury-beige-100 hover:bg-luxury-beige-200 text-luxury-brown-600 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Document Header */}
            <div className="border-b border-luxury-brown-200 pb-4 mb-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="px-2.5 py-0.5 rounded text-[10px] font-bold font-mono uppercase bg-amber-100 text-amber-900 border border-amber-300">
                    {viewingDocument.type}
                  </span>
                  <h3 className="text-xl font-serif font-bold text-luxury-brown-950 mt-1">
                    {viewingDocument.type === 'GRC'
                      ? 'Guest Registration Card (GRC)'
                      : viewingDocument.type === 'Tax Invoice'
                      ? 'Official GST Tax Invoice'
                      : 'Government Identity Proof Record'}
                  </h3>
                  <p className="text-xs text-luxury-brown-500 font-mono">
                    Ref ID: {viewingDocument.idProofNumber} • Date: {viewingDocument.date || 'Current Stay'}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs font-serif font-bold text-luxury-gold-700 block">
                    {hotelName}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">Digital Archive</span>
                </div>
              </div>
            </div>

            {/* Document Body (Printable Card) */}
            <div className="p-5 rounded-2xl bg-luxury-beige-50/50 border border-luxury-brown-200 space-y-4 text-xs font-sans">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 border-b border-luxury-brown-200/60 pb-3">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Guest Full Name</span>
                  <span className="font-bold text-slate-900 text-sm">{viewingDocument.guestName}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Contact Mobile</span>
                  <span className="font-mono font-bold text-slate-900 text-sm">{viewingDocument.mobile}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Allocated Room</span>
                  <span className="font-mono font-bold text-luxury-gold-800 text-sm">Room {viewingDocument.roomNumber}</span>
                </div>
              </div>

              {viewingDocument.type === 'GRC' && (
                <div className="space-y-3">
                  <div className="p-3 bg-white rounded-xl border border-amber-200 space-y-1.5">
                    <span className="text-[11px] font-bold text-amber-950 block uppercase font-mono">
                      Stay &amp; Registration Particulars
                    </span>
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                      <div>Check-In Date: <strong className="text-slate-800">{viewingDocument.checkInDate || viewingDocument.date}</strong></div>
                      <div>Check-Out Date: <strong className="text-slate-800">{viewingDocument.checkOutDate || 'Open Stay'}</strong></div>
                      <div>GRC Number: <strong className="text-slate-800">{viewingDocument.idProofNumber}</strong></div>
                      <div>Tariff: <strong className="text-emerald-700">₹{Number(viewingDocument.amount || 0).toLocaleString('en-IN')}</strong></div>
                    </div>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
                    <span className="text-[10px] font-bold text-slate-700 uppercase block font-mono">
                      Hotel Terms &amp; Conditions (Sarai Act Compliant)
                    </span>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      1. Check-out time is strictly 11:00 AM. Late checkout is subject to availability and charges.<br />
                      2. Valid Govt Photo ID submitted and registered in accordance with Sarai Act 1867 &amp; Local Police instructions.<br />
                      3. Hotel management is not responsible for valuables not deposited in the front desk security locker.<br />
                      4. Smoking and unlawful activities are strictly prohibited inside hotel premises.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200 text-center text-xs">
                    <div className="space-y-8">
                      <span className="text-[10px] font-bold text-slate-400 block uppercase">Guest Signature</span>
                      <div className="border-t border-dashed border-slate-400 pt-1 font-serif text-slate-800 italic">
                        {viewingDocument.guestName}
                      </div>
                    </div>
                    <div className="space-y-8">
                      <span className="text-[10px] font-bold text-slate-400 block uppercase">Duty Manager / Receptionist</span>
                      <div className="border-t border-dashed border-slate-400 pt-1 font-serif text-slate-800 italic">
                        Authorized Signatory
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {viewingDocument.type === 'Tax Invoice' && (
                <div className="space-y-3">
                  <div className="p-3 bg-white rounded-xl border border-emerald-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-emerald-950 uppercase font-mono">
                        Tax Invoice Summary ({viewingDocument.idProofNumber})
                      </span>
                      <span className="text-sm font-mono font-black text-emerald-700">
                        Total: ₹{Number(viewingDocument.amount || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      Standard GST Invoice issued to {viewingDocument.guestName} ({viewingDocument.mobile}) for Room {viewingDocument.roomNumber}.
                    </p>
                  </div>
                </div>
              )}

              {['Aadhaar Card', 'Passport', 'Driving License / ID'].includes(viewingDocument.type) && (
                <div className="space-y-3">
                  <div className="p-4 bg-white rounded-xl border border-blue-200 space-y-2 text-center">
                    <ShieldCheck className="w-8 h-8 text-blue-600 mx-auto" />
                    <div className="text-xs font-mono font-bold uppercase text-blue-950">
                      Verified Identity Document
                    </div>
                    <div className="text-lg font-mono font-black text-slate-900 tracking-wider">
                      {viewingDocument.idProofNumber}
                    </div>
                    <p className="text-xs text-slate-500">
                      Document verified in accordance with Government Identity norms and Police Sarai reporting guidelines.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Print & Action Footer */}
            <div className="flex items-center justify-between gap-3 pt-5 mt-5 border-t border-luxury-brown-100">
              <span className="text-[11px] text-slate-400 font-mono">
                System Verification Record • {new Date().toLocaleDateString()}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewingDocument(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#B0862B] text-[color:var(--ds-primary,#17120F)] flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Print Document
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
