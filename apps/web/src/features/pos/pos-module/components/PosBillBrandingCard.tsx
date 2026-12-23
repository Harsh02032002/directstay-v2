import React, { useEffect, useState } from 'react';

interface Props {
  fssaiNumber: string;
  logoUrl: string;
  restaurantName: string;
  hotelName?: string;
  hotelLogoUrl?: string;
  pricesIncludeGst: boolean;
  onSave: (patch: {
    posFssaiNumber: string;
    posLogoUrl: string;
    posRestaurantName: string;
    posPricesIncludeGst: boolean;
  }) => void;
}

/** Shrinks an uploaded logo to a small PNG/JPEG data URL so it fits in hotel settings and prints sharply. */
function readLogoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('This file is not a valid image.'));
      img.onload = () => {
        const max = 360;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(reader.result || ''));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.9));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const PosBillBrandingCard: React.FC<Props> = ({
  fssaiNumber,
  logoUrl,
  restaurantName,
  hotelName,
  hotelLogoUrl,
  pricesIncludeGst,
  onSave,
}) => {
  const [fssai, setFssai] = useState(fssaiNumber);
  const [name, setName] = useState(restaurantName);
  const [logo, setLogo] = useState(logoUrl);
  const [inclGst, setInclGst] = useState(pricesIncludeGst);
  const [error, setError] = useState('');

  useEffect(() => setFssai(fssaiNumber), [fssaiNumber]);
  useEffect(() => setName(restaurantName), [restaurantName]);
  useEffect(() => setLogo(logoUrl), [logoUrl]);
  useEffect(() => setInclGst(pricesIncludeGst), [pricesIncludeGst]);

  const fssaiDigits = fssai.replace(/\s+/g, '');
  const fssaiInvalid = fssaiDigits !== '' && !/^\d{14}$/.test(fssaiDigits);
  const previewLogo = logo || hotelLogoUrl || '';

  const handleFile = async (file?: File | null) => {
    setError('');
    if (!file) return;
    if (!/^image\//.test(file.type)) return setError('Please choose a PNG or JPG image.');
    if (file.size > 3 * 1024 * 1024) return setError('Logo must be smaller than 3 MB.');
    try {
      setLogo(await readLogoFile(file));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="rounded-2xl border border-[#DFD3BA] bg-white p-4 space-y-4">
      <div>
        <h4 className="text-sm font-extrabold text-[color:var(--ds-primary,#17120F)]">Restaurant Bill Details</h4>
        <p className="text-[11px] text-[#7A6A53]">
          Restaurant name, logo, FSSAI number and GST-inclusive menu pricing for POS / food bills.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
        <div className="space-y-3">
          <div>
            <label className="block text-[10px] font-extrabold uppercase text-[#7A6A53] mb-1">Restaurant Name on Bill</label>
            <input
              type="text"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={hotelName || 'Hotel name'}
              className="w-full px-3 py-2 rounded-xl border border-[#DFD3BA] bg-white text-sm font-bold text-[color:var(--ds-primary,#17120F)]"
            />
            <p className="text-[10px] text-[#7A6A53] mt-1">
              {name.trim() ? 'Shown on POS and food bills.' : 'Empty: the hotel name is used.'}
            </p>
          </div>
          <div>
            <label className="block text-[10px] font-extrabold uppercase text-[#7A6A53] mb-1">FSSAI Licence No.</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={20}
              value={fssai}
              onChange={(e) => setFssai(e.target.value.replace(/[^\d\s]/g, ''))}
              placeholder="14-digit FSSAI number"
              className={`w-full px-3 py-2 rounded-xl border bg-white text-sm font-bold text-[color:var(--ds-primary,#17120F)] ${
                fssaiInvalid ? 'border-red-400' : 'border-[#DFD3BA]'
              }`}
            />
            {fssaiInvalid && <p className="text-[10px] text-red-600 mt-1">FSSAI number has 14 digits.</p>}
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-extrabold uppercase text-[#7A6A53] mb-1">Restaurant Logo</label>
          <div className="flex items-center gap-3">
            <div className="w-16 h-16 rounded-xl border border-[#DFD3BA] bg-[#FAF6EE] flex items-center justify-center overflow-hidden shrink-0">
              {previewLogo ? (
                <img src={previewLogo} alt="Restaurant logo" className="max-w-full max-h-full object-contain" />
              ) : (
                <span className="text-[9px] text-[#7A6A53] text-center px-1">No logo</span>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="inline-block px-3 py-1.5 rounded-lg bg-[#FAF6EE] hover:bg-[#F3E8D0] border border-[#DFC078] text-[11px] font-bold cursor-pointer">
                Upload
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    void handleFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
              {logo && (
                <button type="button" onClick={() => setLogo('')} className="block text-[11px] font-bold text-red-600 cursor-pointer">
                  Remove
                </button>
              )}
            </div>
          </div>
          <p className="text-[10px] text-[#7A6A53] mt-1">
            {logo ? 'Shown on POS and food bills.' : hotelLogoUrl ? 'Empty: the hotel logo is used.' : 'Empty: no logo on POS bills.'}
          </p>
          {error && <p className="text-[10px] text-red-600 mt-1">{error}</p>}
        </div>

        <div>
          <label className="block text-[10px] font-extrabold uppercase text-[#7A6A53] mb-1">Menu Prices</label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { v: false, t: 'GST Extra', d: '₹100 + GST' },
              { v: true, t: 'Including GST', d: '₹100 incl. GST' },
            ].map((o) => (
              <button
                key={String(o.v)}
                type="button"
                onClick={() => setInclGst(o.v)}
                className={`px-2 py-2 rounded-xl border text-left cursor-pointer ${
                  inclGst === o.v
                    ? 'border-[color:var(--ds-primary,#17120F)] bg-[color:var(--ds-primary,#17120F)] text-[#F5D88A]'
                    : 'border-[#DFD3BA] bg-white text-[color:var(--ds-primary,#17120F)]'
                }`}
              >
                <span className="block text-xs font-extrabold">{o.t}</span>
                <span className="block text-[10px] opacity-80">{o.d}</span>
              </button>
            ))}
          </div>
          <p className="text-[10px] text-[#7A6A53] mt-1">
            {inclGst
              ? 'Guest pays the menu price; GST is shown inside it. Applies to new orders.'
              : 'GST is added on top of the menu price.'}
          </p>
        </div>
      </div>

      <button
        type="button"
        disabled={fssaiInvalid}
        onClick={() =>
          onSave({ posFssaiNumber: fssaiDigits, posLogoUrl: logo, posRestaurantName: name.trim(), posPricesIncludeGst: inclGst })
        }
        className="w-full md:w-auto py-2.5 px-5 rounded-xl bg-[color:var(--ds-primary,#17120F)] hover:bg-black text-[#F5D88A] font-extrabold text-xs cursor-pointer disabled:opacity-50"
      >
        Save Restaurant Bill Details
      </button>
    </div>
  );
};
