import React from 'react';
import { User } from 'lucide-react';
import type { EditCheckoutModel } from '../hooks/useEditCheckout';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export default function GuestInformation({ model }: { model: EditCheckoutModel }) {
  const {
    editGuestName, setEditGuestName, editGuestMobile, setEditGuestMobile, editGuestEmail,
    setEditGuestEmail, editGuestCompanyName, setEditGuestCompanyName, editGuestGstNumber,
    setEditGuestGstNumber, editGuestNumGuests, setEditGuestNumGuests, editGuestIdType, setEditGuestIdType,
    editGuestIdNumber, setEditGuestIdNumber, editGuestAddress, setEditGuestAddress,
  } = model;

  return (
    <>
          {/* Guest Information & Corporate GST Details */}
          <div className="bg-[#FAF7F2] p-4 rounded-xl border border-luxury-brown-200 space-y-3">
            <div className="flex items-center justify-between border-b border-luxury-brown-200/70 pb-2">
              <span className="text-[11px] font-mono uppercase font-bold text-luxury-brown-900 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" /> Guest Information &amp; Corporate GST Details
              </span>
              <span className="text-[10px] text-slate-500 font-mono">Invoice Recipient &amp; Tax Info</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">
                  Guest Name *
                </label>
                <input
                  type="text"
                  required
                  value={editGuestName}
                  onChange={(e) => setEditGuestName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-xs text-[#263449] font-semibold"
                />
              </div>

              <div>
                <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">
                  Mobile Number *
                </label>
                <input
                  type="text"
                  required
                  value={editGuestMobile}
                  onChange={(e) => setEditGuestMobile(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-xs text-[#263449] font-mono"
                />
              </div>

              <div>
                <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={editGuestEmail}
                  onChange={(e) => setEditGuestEmail(e.target.value)}
                  placeholder="direct.walkin@grandpavilion.in"
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-xs text-[#263449]"
                />
              </div>

              <div>
                <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">
                  Company Name (Optional GST Bill)
                </label>
                <input
                  type="text"
                  value={editGuestCompanyName}
                  onChange={(e) => setEditGuestCompanyName(e.target.value)}
                  placeholder="Corporate / Company Name"
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-xs text-[#263449]"
                />
              </div>

              <div>
                <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">
                  Customer GSTIN Number
                </label>
                <input
                  type="text"
                  value={editGuestGstNumber}
                  onChange={(e) => setEditGuestGstNumber(e.target.value.toUpperCase())}
                  placeholder="22AAAAA0000A1Z5"
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-xs text-[#263449] font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">
                  Occupants (Guests)
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={editGuestNumGuests}
                  onWheel={(e) => e.currentTarget.blur()}
                  onChange={(e) => setEditGuestNumGuests(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-xs text-[#263449] font-mono"
                />
              </div>

              <div>
                <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">
                  ID Document Type
                </label>
                <CustomizableSelect
                  value={editGuestIdType}
                  onChange={(e) => setEditGuestIdType(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-xs text-[#263449]"
                >
                  <option value="Aadhaar">Aadhaar Card</option>
                  <option value="Passport">Passport</option>
                  <option value="Driving License">Driving License</option>
                  <option value="Voter ID">Voter ID</option>
                  <option value="Other">Other ID</option>
                </CustomizableSelect>
              </div>

              <div>
                <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">
                  ID Proof Number
                </label>
                <input
                  type="text"
                  value={editGuestIdNumber}
                  onChange={(e) => setEditGuestIdNumber(e.target.value.toUpperCase())}
                  placeholder="1234569870"
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-xs text-[#263449] font-mono"
                />
              </div>

              <div>
                <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">
                  Address
                </label>
                <input
                  type="text"
                  value={editGuestAddress}
                  onChange={(e) => setEditGuestAddress(e.target.value)}
                  placeholder="BHATAGAON R, C.G."
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-xs text-[#263449]"
                />
              </div>
            </div>
          </div>
    </>
  );
}
