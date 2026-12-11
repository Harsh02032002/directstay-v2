import React from 'react';
import { readFileAsCompressedDataUrl } from '../../../../shared/lib/imageCompression';
import { getCachedCustomGuests } from '../../../guests/customGuestsApi';
import { Printer, Globe, FileText, Search } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import { getPmsData } from '../../../../data/dummyData';
import type { ScreenModel } from '../types';

export default function CheckInGuestActions({ model }: { model: ScreenModel }) {
  const {
    guestSearchTerm, setGuestSearchTerm, hotelSettings, checkins, bookings, setGuestName, setMobile,
    setEmailAddress, setAddress, setCity, setState, setCountry, setCompanyName, setGstNumber, setIdType,
    setIdNumber, setIdTypeLabel, setIdProofFileData, setIdProofFileName, setIdProofBackFileData,
    setIdProofBackFileName, idProofFileName, handleBlankGrcPrint, isCFormRequired, setIsCFormRequired,
    nationality, setNationality,
  } = model;

  return (
    <>
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <h3 className="text-sm sm:text-base font-serif font-bold text-[#263449]">
                        Guest details
                      </h3>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative w-56 sm:w-64">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={guestSearchTerm}
                            onChange={e => setGuestSearchTerm(e.target.value)}
                            placeholder="Search guest by name, email or phone"
                            className="w-full pl-8 pr-2.5 py-1.5 border border-[#DCE3EC] rounded-lg text-xs bg-[#F4F6F9]/60 focus:bg-white focus:border-[color:var(--ds-accent,#C49A3A)] focus:outline-none"
                          />
                          {guestSearchTerm.trim().length >= 2 && (() => {
                            const q = guestSearchTerm.trim().toLowerCase();
                            const activeHotelKey = (hotelSettings as any)?.id || 'default';
                            const registeredGuestProfiles: any[] = [];
                            try {
                              const pmsHotels: any[] = (getPmsData() as any)?.hotels || [];
                              const hObj = pmsHotels.find((h) => h && h.id === activeHotelKey);
                              if (Array.isArray(hObj?.customGuests)) registeredGuestProfiles.push(...hObj.customGuests);
                            } catch {}
                            registeredGuestProfiles.push(...getCachedCustomGuests(activeHotelKey));
                            try {
                              const lsRaw = localStorage.getItem(`hotel_custom_registered_guests_${activeHotelKey}`);
                              if (lsRaw) {
                                const parsed = JSON.parse(lsRaw);
                                if (Array.isArray(parsed)) registeredGuestProfiles.push(...parsed);
                              }
                            } catch {}
                            const matches = [
                              ...registeredGuestProfiles.map((rg: any) => ({
                                id: rg.id || `rg-${rg.name}`,
                                name: rg.name || '',
                                mobile: rg.mobile || '',
                                email: rg.email || '',
                                address: rg.address || '',
                                city: rg.city || '',
                                state: rg.state || '',
                                country: rg.nationality || 'India',
                                idType: rg.idType || (rg.passportNumber ? 'Passport' : rg.panNumber && !rg.aadhaarNumber ? 'PAN' : 'Aadhaar'),
                                idNumber: rg.idNumber || rg.aadhaarNumber || rg.passportNumber || rg.panNumber || '',
                                idTypeLabel: rg.idTypeLabel || '',
                                idFront: rg.idProofFileData || '',
                                idFrontName: rg.idProofFileName || '',
                                idBack: rg.idProofBackFileData || '',
                                idBackName: rg.idProofBackFileName || '',
                                companyName: rg.companyName || '',
                                gstNumber: rg.gstNumber || '',
                              })),
                              ...checkins.map(c => ({
                                id: c.id,
                                name: c.guestName,
                                mobile: c.mobile,
                                email: c.emailAddress || '',
                                address: c.address || '',
                                city: c.city || '',
                                state: c.state || '',
                                country: c.country || 'India',
                                idType: c.idType || 'Aadhaar',
                                idNumber: c.idNumber || c.aadhaarNumber || c.passportNumber || '',
                                idTypeLabel: (c as any).idTypeLabel || '',
                                idFront: c.idProofFileData || '',
                                idFrontName: c.idProofFileName || '',
                                idBack: (c as any).idProofBackFileData || '',
                                idBackName: (c as any).idProofBackFileName || '',
                                companyName: c.companyName || '',
                                gstNumber: c.gstNumber || '',
                              })),
                              ...bookings.map(b => ({
                                id: b.id,
                                name: b.guestName,
                                mobile: b.mobile,
                                email: b.email || '',
                                address: b.address || '',
                                city: '',
                                state: '',
                                country: 'India',
                                idType: b.passportNumber ? 'Passport' : 'Aadhaar',
                                idNumber: b.aadhaarNumber || b.passportNumber || '',
                                idTypeLabel: '',
                                idFront: '',
                                idFrontName: '',
                                idBack: '',
                                idBackName: '',
                                companyName: b.companyName || '',
                                gstNumber: b.gstNumber || '',
                              })),
                            ]
                              .filter(
                                (item, idx, arr) =>
                                  item.name &&
                                  (item.name.toLowerCase().includes(q) ||
                                    item.mobile.toLowerCase().includes(q) ||
                                    item.email.toLowerCase().includes(q)) &&
                                  arr.findIndex(x => x.mobile === item.mobile && x.name === item.name) === idx
                              )
                              .slice(0, 8);
                            if (matches.length === 0) return null;
                            return (
                              <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-[#C2CDD9] rounded-xl shadow-lg z-30 divide-y divide-slate-100 overflow-hidden">
                                {matches.map(m => (
                                  <button
                                    key={`${m.id}-${m.mobile}`}
                                    type="button"
                                    onClick={() => {
                                      setGuestName(m.name);
                                      setMobile(m.mobile);
                                      if (m.email) setEmailAddress(m.email);
                                      if (m.address) setAddress(m.address);
                                      if (m.city) setCity(m.city);
                                      if (m.state) setState(m.state);
                                      if (m.country) setCountry(m.country);
                                      if (m.companyName) setCompanyName(m.companyName);
                                      if (m.gstNumber) setGstNumber(m.gstNumber);
                                      if (m.idNumber) {
                                        setIdType(m.idType);
                                        setIdNumber(m.idNumber);
                                        setIdTypeLabel(m.idTypeLabel || '');
                                      }
                                      // Reuse the ID photos saved in the guest's profile / last stay
                                      if (m.idFront) {
                                        setIdProofFileData(m.idFront);
                                        setIdProofFileName(m.idFrontName || 'Saved ID (front)');
                                      }
                                      if (m.idBack) {
                                        setIdProofBackFileData(m.idBack);
                                        setIdProofBackFileName(m.idBackName || 'Saved ID (back)');
                                      }
                                      setGuestSearchTerm('');
                                      showToast(`Auto-filled guest profile: ${m.name}`, 'success');
                                    }}
                                    className="w-full text-left px-3 py-2 hover:bg-[#FDF8ED] text-xs cursor-pointer"
                                  >
                                    <div className="font-bold text-[#263449]">{m.name}</div>
                                    <div className="text-[10px] font-mono text-slate-500">
                                      {m.mobile} {m.email ? `• ${m.email}` : ''}
                                    </div>
                                  </button>
                                ))}
                              </div>
                            );
                          })()}
                        </div>

                        <input
                          id="redesign-id-proof-input"
                          type="file"
                          className="hidden"
                          accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                          onChange={e => {
                            if (e.target.files && e.target.files.length > 0) {
                              const file = e.target.files[0];
                              setIdProofFileName(file.name);
                              void readFileAsCompressedDataUrl(file).then(setIdProofFileData).catch(() => {});
                              showToast(`ID proof attached: ${file.name}`, 'success');
                            }
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => document.getElementById('redesign-id-proof-input')?.click()}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                            idProofFileName
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                              : 'bg-white hover:bg-[#F4F6F9] border-[#DCE3EC] text-[#263449]'
                          }`}
                        >
                          <FileText className="w-3.5 h-3.5" />
                          {idProofFileName ? 'ID Attached ✓' : 'Attach ID'}
                        </button>
                        <button
                          type="button"
                          onClick={handleBlankGrcPrint}
                          className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#F4F6F9] border border-[#DCE3EC] text-xs font-bold text-[#263449] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" /> Blank GRC
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const nextC = !isCFormRequired;
                            setIsCFormRequired(nextC);
                            if (nextC && nationality.toLowerCase() === 'indian') {
                              setNationality('Foreign');
                            }
                          }}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                            isCFormRequired
                              ? 'bg-[color:var(--ds-accent,#C49A3A)] text-white border-[color:var(--ds-accent,#C49A3A)]'
                              : 'bg-white text-[color:var(--ds-accent-dark,#8B691E)] border-[color:var(--ds-accent,#C49A3A)]/50 hover:bg-[#FDF8ED]'
                          }`}
                        >
                          <Globe className="w-3.5 h-3.5" /> C-Form
                        </button>
                      </div>
                    </div>
    </>
  );
}
