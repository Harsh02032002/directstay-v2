import React from 'react';
import { readFileAsCompressedDataUrl } from '../../../../shared/lib/imageCompression';
import { Contact, ClipboardList, Globe } from 'lucide-react';
import { getIdInputHint, sanitizeIdNumberInput, validateIdProofNumber } from '@directstay/shared/validation/idValidation';
import QuickDateInput from '../../../../shared/ui/QuickDateInput';
import type { ScreenModel } from '../types';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export default function LegacyGuestDetails({ model }: { model: ScreenModel }) {
  const {
    guestName, setGuestName, mobile, setMobile, emailAddress, setEmailAddress, companyName,
    setCompanyName, checkInGstMode, gstPercent, gstNumber, setGstNumber, address, setAddress, city,
    setCity, state, setState, nationality, setNationality, setCountry, idType, setIdType, idNumber,
    setIdNumber, dob, setDob, comingFrom, setComingFrom, goingTo, setGoingTo, arrivalDateInIndia,
    setArrivalDateInIndia, durationOfStayInIndia, setDurationOfStayInIndia, setIsDraggingFile,
    setIdProofFileName, setIdProofFileData, isDraggingFile, idProofFileName, isCFormRequired,
    cFormPassportNumber, setCFormPassportNumber, cFormPassportIssueDate, setCFormPassportIssueDate,
    cFormPassportExpiryDate, setCFormPassportExpiryDate, cFormVisaNumber, setCFormVisaNumber,
    cFormVisaType, setCFormVisaType, cFormVisaExpiryDate, setCFormVisaExpiryDate, cFormPortOfArrival,
    setCFormPortOfArrival, cFormNextDestination, setCFormNextDestination, cFormHomeCountryAddress,
    setCFormHomeCountryAddress,
  } = model;

  return (
    <>
            <div className="space-y-4 border-t border-luxury-brown-100/40 pt-5">
              <div className="flex items-center gap-2 border-b border-luxury-brown-100/60 pb-1.5">
                <Contact className="w-4 h-4 text-[#9E2A2B]" />
                <h3 className="text-xs uppercase font-mono tracking-widest text-[color:var(--ds-accent-2,#C5A059)] font-bold">II. Primary Guest Particulars</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="space-y-1 col-span-2">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="As registered in legal ID"
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-905 font-medium focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Mobile Number *</label>
                  <input
                    type="tel"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                    placeholder="Phone Code"
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-905 focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Email Address (Optional)</label>
                  <input
                    type="email"
                    value={emailAddress}
                    onChange={(e) => setEmailAddress(e.target.value)}
                    placeholder="guest@gmail.com"
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-905 focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Company Name (Optional)</label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Acme Corp"
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-905 focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                  />
                </div>

                {checkInGstMode !== 'non_gst' && gstPercent > 0 && (
                  <div className="space-y-1">
                    <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">GST Number (Optional)</label>
                    <input
                      type="text"
                      value={gstNumber}
                      onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                      placeholder="e.g. 21AAAAA1111A1Z1"
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-905 focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none font-mono"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="space-y-1 col-span-2">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Full Address</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Apartment, Street, Area coordinates"
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-905 focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Berhampur"
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-905 focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">State / Region</label>
                  <input
                    type="text"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="e.g. Odisha"
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-905 focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                  />

                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Nationality</label>
                  <input
                    type="text"
                    value={nationality}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNationality(val);
                      setCountry(val.trim().toLowerCase() === 'indian' ? 'India' : val.trim() || 'India');
                    }}
                    placeholder="e.g. Indian"
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-905 focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none capitalize font-bold"
                  />
                </div>

                {/* ID DETAILS */}
                <div className="space-y-1">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Identity ID Type</label>
                  <CustomizableSelect
                    value={idType}
                    onChange={(e) => setIdType(e.target.value)}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-950 font-bold focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)]"
                  >
                    <option value="Aadhaar">Aadhaar Card</option>
                    <option value="Passport">Passport</option>
                    <option value="Driving License">Driving License</option>
                    <option value="Voter ID">Voter ID Card</option>
                    <option value="Other">Other Government ID</option>
                  </CustomizableSelect>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">ID Card/Proof Number</label>
                  <input
                    type="text"
                    inputMode={getIdInputHint(idType).inputMode}
                    maxLength={getIdInputHint(idType).maxLength}
                    value={idNumber}
                    onChange={(e) => setIdNumber(sanitizeIdNumberInput(idType, e.target.value))}
                    placeholder={getIdInputHint(idType).placeholder}
                    className={`w-full px-3 py-2 border rounded-lg text-sm bg-emerald-50/10 text-luxury-brown-950 font-mono font-bold focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none ${
                      idNumber.trim() && !validateIdProofNumber(idType, idNumber).valid
                        ? 'border-rose-400 text-rose-800'
                        : 'border-[color:var(--ds-accent-2,#C5A059)]'
                    }`}
                  />
                  {idNumber.trim() && !validateIdProofNumber(idType, idNumber).valid && (
                    <p className="text-[10px] text-rose-600 font-semibold">
                      {validateIdProofNumber(idType, idNumber).error}
                    </p>
                  )}
                </div>
              </div>

              {/* Page 2 GRC Travel & Birth Particulars: D.O.B, Coming From, Going To, Arrival in India, Duration in India */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 pt-1">
                <div className="space-y-1">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Date of Birth (D.O.B)</label>
                  <QuickDateInput
                    value={dob}
                    onChange={setDob}
                    maxYear={new Date().getFullYear()}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-950 font-mono focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Coming From</label>
                  <input
                    type="text"
                    value={comingFrom}
                    onChange={(e) => setComingFrom(e.target.value)}
                    placeholder="e.g. Bhubaneswar"
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-905 focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Going To (Next Dest.)</label>
                  <input
                    type="text"
                    value={goingTo}
                    onChange={(e) => setGoingTo(e.target.value)}
                    placeholder="e.g. Puri / Kolkata"
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-905 focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Arrival Date in India</label>
                  <QuickDateInput
                    value={arrivalDateInIndia}
                    onChange={setArrivalDateInIndia}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-950 font-mono focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Duration in India</label>
                  <input
                    type="text"
                    value={durationOfStayInIndia}
                    onChange={(e) => setDurationOfStayInIndia(e.target.value)}
                    placeholder="e.g. 15 Days / Resident"
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-905 focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                  />

                </div>
              </div>

              {/* ID Proof File Drag-and-Drop and Upload Zone */}
              <div className="mt-4 p-4 border border-luxury-brown-100 rounded-xl bg-luxury-beige-50/20">
                <label className="text-xs font-mono text-[#9E2A2B] block uppercase font-bold mb-1.5">Save Guest ID Proof Document</label>
                <div
                  onDragOver={(e) => { e.preventDefault(); setIsDraggingFile(true); }}
                  onDragLeave={() => setIsDraggingFile(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(false);
                    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                      const file = e.dataTransfer.files[0];
                      setIdProofFileName(file.name);
                      void readFileAsCompressedDataUrl(file).then(setIdProofFileData).catch(() => {});
                    }
                  }}
                  className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
                    isDraggingFile 
                      ? 'border-[color:var(--ds-accent-2,#C5A059)] bg-[color:var(--ds-accent-2,#C5A059)]/10' 
                      : 'border-luxury-brown-200 hover:border-[color:var(--ds-accent-2,#C5A059)] bg-white hover:bg-luxury-beige-50/10'
                  }`}
                  onClick={() => document.getElementById('id-proof-file-input')?.click()}
                >
                  <input
                    id="id-proof-file-input"
                    type="file"
                    className="hidden"
                    accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        const file = e.target.files[0];
                        setIdProofFileName(file.name);
                        void readFileAsCompressedDataUrl(file).then(setIdProofFileData).catch(() => {});
                      }
                    }}
                  />
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="p-2 bg-[color:var(--ds-accent-2,#C5A059)]/10 rounded-full text-[color:var(--ds-accent-2,#C5A059)]">
                      <ClipboardList className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-luxury-brown-950">
                        {idProofFileName ? `✓ Selected: ${idProofFileName}` : 'Drag & Drop ID Proof File here'}
                      </p>
                      <p className="text-xs text-luxury-brown-500 mt-1">
                        {idProofFileName ? 'Click to change document' : 'or click to browse from local files'}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono text-gray-400 uppercase tracking-wider">PDF, JPG, PNG, DOCX (Max 5MB)</span>
                  </div>

                </div>
              </div>

              {/* Foreign Guest C-Form Data Section */}
              {(isCFormRequired || (nationality && nationality.toLowerCase() !== 'indian')) && (
                <div className="mt-4 p-4 border border-blue-200 bg-blue-50/40 rounded-xl space-y-4 animate-fade-in">
                  <div className="flex items-center justify-between border-b border-blue-200 pb-2">
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4 text-blue-700" />
                      <h4 className="text-xs font-mono font-bold text-blue-900 uppercase tracking-wider">
                        Bureau of Immigration (BoI) C-Form Mandatory Foreign Guest Particulars
                      </h4>
                    </div>
                    <span className="text-[10px] font-mono bg-blue-100 text-blue-800 px-2 py-0.5 rounded font-bold">
                      Required for Foreign Nationals
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-blue-950 font-bold uppercase block">Passport Number *</label>
                      <input
                        type="text"
                        required={isCFormRequired}
                        value={cFormPassportNumber}
                        onChange={(e) => setCFormPassportNumber(e.target.value.toUpperCase())}
                        placeholder="Passport No."
                        className="w-full px-2.5 py-1.5 border border-blue-300 rounded bg-white text-blue-950 font-mono font-bold"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-blue-950 font-bold uppercase block">Passport Issue Date</label>
                      <input
                        type="date"
                        value={cFormPassportIssueDate}
                        onChange={(e) => setCFormPassportIssueDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-blue-300 rounded bg-white font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-blue-950 font-bold uppercase block">Passport Expiry Date *</label>
                      <input
                        type="date"
                        required={isCFormRequired}
                        value={cFormPassportExpiryDate}
                        onChange={(e) => setCFormPassportExpiryDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-blue-300 rounded bg-white font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-blue-950 font-bold uppercase block">Visa Number *</label>
                      <input
                        type="text"
                        required={isCFormRequired}
                        value={cFormVisaNumber}
                        onChange={(e) => setCFormVisaNumber(e.target.value.toUpperCase())}
                        placeholder="Visa No."
                        className="w-full px-2.5 py-1.5 border border-blue-300 rounded bg-white text-blue-950 font-mono font-bold"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-blue-950 font-bold uppercase block">Visa Type</label>
                      <CustomizableSelect
                        value={cFormVisaType}
                        onChange={(e) => setCFormVisaType(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-blue-300 rounded bg-white font-semibold text-xs"
                      >
                        <option value="Tourist">Tourist (T-1)</option>
                        <option value="Business">Business (B-1)</option>
                        <option value="Employment">Employment (E-1)</option>
                        <option value="Student">Student (S-1)</option>
                        <option value="Medical">Medical (MED-1)</option>
                        <option value="Conference">Conference (C-1)</option>
                      </CustomizableSelect>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-blue-950 font-bold uppercase block">Visa Expiry Date *</label>
                      <input
                        type="date"
                        required={isCFormRequired}
                        value={cFormVisaExpiryDate}
                        onChange={(e) => setCFormVisaExpiryDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-blue-300 rounded bg-white font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-blue-950 font-bold uppercase block">Port of Arrival in India</label>
                      <input
                        type="text"
                        value={cFormPortOfArrival}
                        onChange={(e) => setCFormPortOfArrival(e.target.value)}
                        placeholder="e.g. IGI Airport New Delhi"
                        className="w-full px-2.5 py-1.5 border border-blue-300 rounded bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-blue-950 font-bold uppercase block">Next Destination in India</label>
                      <input
                        type="text"
                        value={cFormNextDestination}
                        onChange={(e) => setCFormNextDestination(e.target.value)}
                        placeholder="e.g. Mumbai / Puri"
                        className="w-full px-2.5 py-1.5 border border-blue-300 rounded bg-white"
                      />
                    </div>
                    <div className="space-y-1 col-span-2">
                      <label className="text-[10px] font-mono text-blue-950 font-bold uppercase block">Permanent Home Address in Country of Origin</label>
                      <input
                        type="text"
                        value={cFormHomeCountryAddress}
                        onChange={(e) => setCFormHomeCountryAddress(e.target.value)}
                        placeholder="Full foreign residential address"
                        className="w-full px-2.5 py-1.5 border border-blue-300 rounded bg-white"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
    </>
  );
}
