import React from 'react';
import { readFileAsCompressedDataUrl } from '../../../../shared/lib/imageCompression';
import { Plus, Trash2, Globe } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import { getIdInputHint, sanitizeIdNumberInput, validateIdProofNumber } from '@directstay/shared/validation/idValidation';
import QuickDateInput from '../../../../shared/ui/QuickDateInput';
import type { ScreenModel } from '../types';
import CheckInGuestActions from '../forms/CheckInGuestActions';
import { autofillFromIdPhotos } from '../utils/idPhotoAutofill';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export default function CheckInGuestDetails({ model }: { model: ScreenModel }) {
  const {
    guestName, setGuestName, mobile, setMobile, emailAddress, setEmailAddress, address, setAddress,
    addressLine2, setAddressLine2, country, setCountry, state, setState, city, setCity, pincode,
    setPincode, idType, setIdType, idTypeLabel, setIdTypeLabel, idNumber, setIdNumber, nationality,
    setNationality, dob, setDob, idProofFileName, idProofFileData, setIdProofFileName, setIdProofFileData,
    idProofBackFileName, idProofBackFileData, setIdProofBackFileName, setIdProofBackFileData, comingFrom,
    setComingFrom, goingTo, setGoingTo, tourNo, setTourNo, isCFormRequired, cFormPassportCountry,
    setCFormPassportCountry, cFormPassportNumber, setCFormPassportNumber, cFormVisaNumber,
    setCFormVisaNumber, secondaryGuests, handleAddSecondaryGuest, handleUpdateSecondaryGuest,
    handleRemoveSecondaryGuest,
  } = model;

  return (
    <>
                  <section className="bg-white border border-[#DCE3EC] rounded-2xl shadow-xs p-5 space-y-4">
        <CheckInGuestActions model={model} />

                    {/* Row 1: Full Name | Phone | Email */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#263449] block">
                          Full name / First name <span className="text-[color:var(--ds-accent-dark,#A8812B)]">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={guestName}
                          onChange={e => setGuestName(e.target.value)}
                          placeholder="e.g. Rajesh Sharma"
                          className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs bg-white font-semibold focus:border-[color:var(--ds-accent,#C49A3A)] focus:outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#263449] block">
                          Phone / Contact number <span className="text-[color:var(--ds-accent-dark,#A8812B)]">*</span>
                        </label>
                        <input
                          type="tel"
                          required
                          value={mobile}
                          onChange={e => setMobile(e.target.value)}
                          placeholder="+91 98XXXXXXXX"
                          className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs font-mono font-bold bg-white focus:border-[color:var(--ds-accent,#C49A3A)] focus:outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#263449] block">Email</label>
                        <input
                          type="email"
                          value={emailAddress}
                          onChange={e => setEmailAddress(e.target.value)}
                          placeholder="guest@email.com"
                          className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs bg-white focus:border-[color:var(--ds-accent,#C49A3A)] focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Row 2: Address Line 1 | Address Line 2 */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#263449] block">Address Line 1</label>
                        <input
                          type="text"
                          value={address}
                          onChange={e => setAddress(e.target.value)}
                          placeholder="Flat / House No, Street name, Area"
                          className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs bg-white focus:border-[color:var(--ds-accent,#C49A3A)] focus:outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#263449] block">Address Line 2</label>
                        <input
                          type="text"
                          value={addressLine2}
                          onChange={e => setAddressLine2(e.target.value)}
                          placeholder="Landmark, Suite, Apartment (Optional)"
                          className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs bg-white focus:border-[color:var(--ds-accent,#C49A3A)] focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Row 3: Country | State | City | Pincode */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#263449] block">Country *</label>
                        <input
                          type="text"
                          value={country}
                          onChange={e => setCountry(e.target.value)}
                          placeholder="India"
                          className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs bg-white font-semibold"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#263449] block">State</label>
                        <input
                          type="text"
                          value={state}
                          onChange={e => setState(e.target.value)}
                          placeholder="e.g. Maharashtra"
                          className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#263449] block">City</label>
                        <input
                          type="text"
                          value={city}
                          onChange={e => setCity(e.target.value)}
                          placeholder="e.g. Mumbai"
                          className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#263449] block">Pincode / Postal Code</label>
                        <input
                          type="text"
                          value={pincode}
                          onChange={e => setPincode(e.target.value)}
                          placeholder="e.g. 400001"
                          className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs font-mono bg-white"
                        />
                      </div>
                    </div>

                    {/* Row 4: ID Proof Type | ID Number | Nationality | DOB */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-1">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#263449] block">ID Proof Type</label>
                        <CustomizableSelect
                          value={idType}
                          onChange={e => setIdType(e.target.value)}
                          className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs font-bold bg-white"
                        >
                          <option value="Aadhaar">Aadhaar Card</option>
                          <option value="PAN">PAN Card</option>
                          <option value="Passport">Passport</option>
                          <option value="Driving License">Driving Licence</option>
                          <option value="Voter ID">Voter ID</option>
                          <option value="Other">Other / Custom ID</option>
                        </CustomizableSelect>
                        {idType === 'Other' && (
                          <input
                            type="text"
                            value={idTypeLabel}
                            onChange={e => setIdTypeLabel(e.target.value)}
                            placeholder="ID name (e.g. Company ID, Ration Card)"
                            className="w-full mt-1 px-3 py-1.5 border border-[#DCE3EC] rounded-xl text-[11px] bg-white"
                          />
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#263449] block">ID Number / Ref</label>
                        <input
                          type="text"
                          inputMode={getIdInputHint(idType).inputMode}
                          maxLength={getIdInputHint(idType).maxLength}
                          value={idNumber}
                          onChange={e => setIdNumber(sanitizeIdNumberInput(idType, e.target.value))}
                          placeholder={getIdInputHint(idType).placeholder}
                          className={`w-full px-3 py-2 border rounded-xl text-xs font-mono font-bold bg-white ${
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
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#263449] block">Nationality</label>
                        <input
                          type="text"
                          value={nationality}
                          onChange={e => setNationality(e.target.value)}
                          placeholder="Indian"
                          className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#263449] block">Date of Birth</label>
                        <QuickDateInput
                          value={dob}
                          onChange={setDob}
                          maxYear={new Date().getFullYear()}
                          className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs font-mono bg-white"
                        />
                      </div>
                    </div>

                    {/* Row 4b: ID proof photos (front / back) — saved with the stay and in the guest's profile */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {([
                        {
                          side: 'front' as const,
                          label: idType === 'Aadhaar' ? 'Aadhaar Front (Photo side)' : 'ID Photo (Front)',
                          name: idProofFileName,
                          data: idProofFileData,
                          setName: setIdProofFileName,
                          setData: setIdProofFileData,
                        },
                        {
                          side: 'back' as const,
                          label: idType === 'Aadhaar' ? 'Aadhaar Back (Address side)' : 'ID Photo (Back, optional)',
                          name: idProofBackFileName,
                          data: idProofBackFileData,
                          setName: setIdProofBackFileName,
                          setData: setIdProofBackFileData,
                        },
                      ]).map(slot => {
                        const inputId = `guest-id-photo-${slot.side}`;
                        const isImage = slot.data.startsWith('data:image') || slot.data.startsWith('/api/media/');
                        return (
                          <div key={slot.side} className="space-y-1">
                            <label className="text-xs font-bold text-[#263449] block">{slot.label}</label>
                            <input
                              id={inputId}
                              type="file"
                              accept="image/*,.pdf"
                              className="hidden"
                              onChange={e => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                slot.setName(file.name);
                                void readFileAsCompressedDataUrl(file)
                                  .then(dataUrl => {
                                    slot.setData(dataUrl);
                                    showToast(`ID ${slot.side} attached: ${file.name}`, 'success');
                                    // Read the Aadhaar (QR / text) and fill the fields that are still empty.
                                    void autofillFromIdPhotos(
                                      slot.side === 'front' ? [dataUrl, idProofBackFileData] : [idProofFileData, dataUrl],
                                      { guestName, setGuestName, dob, setDob, address, setAddress, city, setCity, state, setState,
                                        pincode, setPincode, idType, setIdType, idNumber, setIdNumber, nationality, setNationality },
                                    );
                                  })
                                  .catch(() => showToast('Could not read this file. Please try another photo.', 'error'));
                              }}
                            />
                            {slot.data ? (
                              <div className="flex items-center gap-3 p-2 border border-emerald-300 bg-emerald-50/60 rounded-xl">
                                {isImage ? (
                                  <img src={slot.data} alt={slot.label} className="w-20 h-14 object-cover rounded-lg border border-emerald-200 bg-white" />
                                ) : (
                                  <div className="w-20 h-14 rounded-lg border border-emerald-200 bg-white flex items-center justify-center text-[10px] font-bold text-emerald-800">PDF</div>
                                )}
                                <div className="flex-1 min-w-0">
                                  <div className="text-[11px] font-bold text-emerald-800 truncate">{slot.name || 'ID attached'}</div>
                                  <div className="flex gap-2 mt-1">
                                    <button
                                      type="button"
                                      onClick={() => document.getElementById(inputId)?.click()}
                                      className="text-[10px] font-bold text-[#263449] underline cursor-pointer"
                                    >
                                      Replace
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        slot.setName('');
                                        slot.setData('');
                                      }}
                                      className="text-[10px] font-bold text-rose-700 underline cursor-pointer"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => document.getElementById(inputId)?.click()}
                                className="w-full px-3 py-3 border-2 border-dashed border-[#DCE3EC] hover:border-[color:var(--ds-accent,#C49A3A)] rounded-xl text-[11px] font-bold text-[#263449] bg-white hover:bg-[#FDF8ED] cursor-pointer"
                              >
                                📷 Take photo / Upload ID ({slot.side === 'front' ? 'front' : 'back'})
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Row 5: Coming From | Going To | Tour Number */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#263449] block">Coming From</label>
                        <input
                          type="text"
                          value={comingFrom}
                          onChange={e => setComingFrom(e.target.value)}
                          placeholder="e.g. Delhi / Origin City"
                          className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs bg-white focus:border-[color:var(--ds-accent,#C49A3A)] focus:outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#263449] block">Going To</label>
                        <input
                          type="text"
                          value={goingTo}
                          onChange={e => setGoingTo(e.target.value)}
                          placeholder="e.g. Jaipur / Next Destination"
                          className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs bg-white focus:border-[color:var(--ds-accent,#C49A3A)] focus:outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#263449] block">Tour Number</label>
                        <input
                          type="text"
                          value={tourNo}
                          onChange={e => setTourNo(e.target.value.toUpperCase())}
                          placeholder="e.g. TOUR-2026-109"
                          className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs font-mono font-semibold bg-white focus:border-[color:var(--ds-accent,#C49A3A)] focus:outline-none"
                        />
                      </div>
                    </div>

                    {idProofFileName && (
                      <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
                        <span className="font-mono font-bold text-emerald-900">✓ Attached ID Scan: {idProofFileName}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setIdProofFileName('');
                            setIdProofFileData('');
                            setIdProofBackFileName('');
                            setIdProofBackFileData('');
                            setIdTypeLabel('');
                          }}
                          className="text-slate-600 hover:underline font-bold cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    )}

                    {/* Foreign Guest C-Form / FRRO Details */}
                    {(isCFormRequired || (nationality && nationality.toLowerCase() !== 'indian' && nationality.toLowerCase() !== 'india')) && (
                      <div className="p-3.5 rounded-xl bg-blue-50/50 border border-blue-200 space-y-2.5">
                        <span className="text-[11px] font-mono font-bold uppercase text-blue-900 flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5" /> Bureau of Immigration (BoI) Form C / FRRO Details
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                          <input
                            type="text"
                            value={cFormPassportCountry}
                            onChange={e => setCFormPassportCountry(e.target.value)}
                            placeholder="Passport Country *"
                            className="px-2.5 py-1.5 border border-blue-300 rounded-lg bg-white font-semibold"
                          />
                          <input
                            type="text"
                            value={cFormPassportNumber}
                            onChange={e => setCFormPassportNumber(e.target.value.toUpperCase())}
                            placeholder="Passport Number *"
                            className="px-2.5 py-1.5 border border-blue-300 rounded-lg bg-white font-mono font-bold"
                          />
                          <input
                            type="text"
                            value={cFormVisaNumber}
                            onChange={e => setCFormVisaNumber(e.target.value.toUpperCase())}
                            placeholder="Visa Number *"
                            className="px-2.5 py-1.5 border border-blue-300 rounded-lg bg-white font-mono font-bold"
                          />
                        </div>
                      </div>
                    )}

                    {/* ADDITIONAL GUEST DETAILS HEADER & CARDS */}
                    <div className="pt-3 border-t border-[#DCE3EC] space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono font-extrabold uppercase tracking-wider text-[#263449]">
                          ADDITIONAL GUEST DETAILS ({secondaryGuests.length})
                        </span>
                        <button
                          type="button"
                          onClick={handleAddSecondaryGuest}
                          className="px-3 py-1.5 rounded-lg bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[color:var(--ds-accent-dark,#A8812B)] text-white border border-[color:var(--ds-accent-dark,#A8812B)] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          Add Guest <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {secondaryGuests.length > 0 && (
                        <div className="space-y-2.5">
                          {secondaryGuests.map((sg, idx) => (
                            <div
                              key={idx}
                              className="p-3 rounded-xl bg-[#F4F6F9] border border-[#DCE3EC] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                            >
                              <div className="sm:col-span-3 space-y-1">
                                <label className="text-[10px] font-mono uppercase text-slate-500 font-bold block">
                                  Guest #{idx + 1} Full Name *
                                </label>
                                <input
                                  type="text"
                                  value={sg.fullName}
                                  onChange={e => handleUpdateSecondaryGuest(idx, 'fullName', e.target.value)}
                                  placeholder="Accompanying guest name"
                                  className="w-full px-2.5 py-1.5 border border-[#DCE3EC] rounded-lg text-xs bg-white font-semibold"
                                />
                              </div>
                              <div className="sm:col-span-2 space-y-1">
                                <label className="text-[10px] font-mono uppercase text-slate-500 font-bold block">Mobile</label>
                                <input
                                  type="tel"
                                  value={sg.mobile || ''}
                                  onChange={e => handleUpdateSecondaryGuest(idx, 'mobile', e.target.value)}
                                  placeholder="Phone"
                                  className="w-full px-2.5 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-mono bg-white"
                                />
                              </div>
                              <div className="sm:col-span-2 space-y-1">
                                <label className="text-[10px] font-mono uppercase text-slate-500 font-bold block">Age / Gender</label>
                                <div className="grid grid-cols-2 gap-1">
                                  <input
                                    type="number"
                                    min={1}
                                    value={sg.age ?? ''}
                                    onChange={e => handleUpdateSecondaryGuest(idx, 'age', e.target.value)}
                                    placeholder="Age"
                                    className="w-full px-2 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-mono bg-white"
                                  />
                                  <select
                                    value={sg.gender || 'Male'}
                                    onChange={e => handleUpdateSecondaryGuest(idx, 'gender', e.target.value)}
                                    className="w-full px-1 py-1.5 border border-[#DCE3EC] rounded-lg text-[11px] bg-white"
                                  >
                                    <option value="Male">M</option>
                                    <option value="Female">F</option>
                                    <option value="Other">O</option>
                                  </select>
                                </div>
                              </div>
                              <div className="sm:col-span-2 space-y-1">
                                <label className="text-[10px] font-mono uppercase text-slate-500 font-bold block">ID Type</label>
                                <CustomizableSelect
                                  value={sg.idType || 'Aadhaar'}
                                  onChange={e => handleUpdateSecondaryGuest(idx, 'idType', e.target.value)}
                                  className="w-full px-2 py-1.5 border border-[#DCE3EC] rounded-lg text-xs bg-white font-semibold"
                                >
                                  <option value="Aadhaar">Aadhaar</option>
                                  <option value="Passport">Passport</option>
                                  <option value="Driving License">DL</option>
                                  <option value="Voter ID">Voter ID</option>
                                </CustomizableSelect>
                              </div>
                              <div className="sm:col-span-2 space-y-1">
                                <label className="text-[10px] font-mono uppercase text-slate-500 font-bold block">ID Number</label>
                                <input
                                  type="text"
                                  inputMode={getIdInputHint(sg.idType || 'Aadhaar').inputMode}
                                  maxLength={getIdInputHint(sg.idType || 'Aadhaar').maxLength}
                                  value={sg.idNumber || ''}
                                  onChange={e =>
                                    handleUpdateSecondaryGuest(
                                      idx,
                                      'idNumber',
                                      sanitizeIdNumberInput(sg.idType || 'Aadhaar', e.target.value)
                                    )
                                  }
                                  placeholder={getIdInputHint(sg.idType || 'Aadhaar').placeholder}
                                  className="w-full px-2.5 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-mono bg-white"
                                />
                              </div>
                              <div className="sm:col-span-1 flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSecondaryGuest(idx)}
                                  className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-amber-50 cursor-pointer"
                                  title="Remove Extra Guest"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>
    </>
  );
}
