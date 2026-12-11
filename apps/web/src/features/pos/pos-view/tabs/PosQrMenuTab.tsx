import React from 'react';
import DigitalMenuView, { FALLBACK_DIGITAL_MENU_ITEMS } from '../../DigitalMenuView';
import { showToast } from '@directstay/shared/lib/toast';
import { Printer, Utensils, Smartphone, ExternalLink, Copy, Download } from 'lucide-react';
import { usePosView } from '../context';

export const PosQrMenuTab: React.FC = () => {
  const {
    items,
    onUpdateItems,
    orders,
    onUpdateOrders,
    rooms,
    checkins,
    onUpdateCheckins,
    selectedHotelId,
    hotelName,
    activeTab,
  } = usePosView();
  return (
    <>
      {activeTab === 'qr_menu' && (() => {
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        const targetHotelId = selectedHotelId || 'hotel-1';
        const digitalMenuUrl = `${origin}/?digitalMenu=${encodeURIComponent(targetHotelId)}`;
        const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=340x340&margin=14&data=${encodeURIComponent(digitalMenuUrl)}`;

        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT 5 COLS: PRINTABLE UNIVERSAL QR CODE STANDEE */}
              <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3 no-print">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-widest text-amber-600 font-bold block">
                      1 Single Universal QR For All Rooms
                    </span>
                    <h3 className="text-base font-bold text-slate-900">
                      Hotel Digital Food Menu QR Code
                    </h3>
                  </div>
                  {items.length === 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateItems(
                          FALLBACK_DIGITAL_MENU_ITEMS.map(it => ({
                            ...it,
                            hotelId: targetHotelId
                          }))
                        );
                        showToast('Sample Hotel Menu loaded into POS Catalog!', 'success');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs cursor-pointer transition"
                    >
                      + Load Sample Menu
                    </button>
                  )}
                </div>

                {/* PRINTABLE QR STANDEE CARD */}
                <div
                  id="printable-digital-menu-qr"
                  className="bg-gradient-to-b from-[color:var(--ds-primary,#17120F)] via-[#221A15] to-[color:var(--ds-primary,#17120F)] text-white rounded-3xl p-6 border-2 border-[color:var(--ds-accent,#C49A3A)] shadow-xl text-center space-y-4"
                >
                  <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[color:var(--ds-accent,#C49A3A)]/20 border border-[color:var(--ds-accent,#C49A3A)]/40 text-[#E5C158] text-[10px] font-mono uppercase tracking-widest font-bold">
                    <Utensils className="w-3 h-3" /> In-Room Dining & Digital Menu
                  </div>

                  <div>
                    <h2 className="text-xl font-serif font-bold text-white tracking-wide">
                      {hotelName || 'Hotel Room Service'}
                    </h2>
                    <p className="text-xs text-[#E5C158] mt-0.5 font-medium">
                      Scan QR Code to Browse Menu & Order Directly to Your Room
                    </p>
                  </div>

                  <div className="bg-white p-4 rounded-2xl shadow-lg inline-block mx-auto border-4 border-[color:var(--ds-accent,#C49A3A)]">
                    <img
                      src={qrImgUrl}
                      alt="Hotel Digital Menu QR Code"
                      className="w-52 h-52 object-contain mx-auto"
                      crossOrigin="anonymous"
                    />
                  </div>

                  <div className="bg-black/35 rounded-2xl p-3.5 border border-white/10 text-left space-y-1.5 text-xs">
                    <div className="font-bold text-[#E5C158] text-[11px] uppercase tracking-wider text-center mb-1">
                      How To Order From Your Room:
                    </div>
                    <div className="flex items-center gap-2 text-slate-200">
                      <span className="w-5 h-5 rounded-full bg-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)] font-extrabold text-[11px] flex items-center justify-center shrink-0">1</span>
                      <span>Scan this QR Code with your phone camera</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-200">
                      <span className="w-5 h-5 rounded-full bg-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)] font-extrabold text-[11px] flex items-center justify-center shrink-0">2</span>
                      <span>Search & select dishes from our Digital Menu</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-200">
                      <span className="w-5 h-5 rounded-full bg-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)] font-extrabold text-[11px] flex items-center justify-center shrink-0">3</span>
                      <span>Enter your <strong>Room No.</strong> & <strong>Mobile No.</strong> to Place Order</span>
                    </div>
                  </div>

                  <div className="text-[10px] font-mono text-slate-400 break-all px-2">
                    {digitalMenuUrl}
                  </div>
                </div>

                {/* ACTION BUTTONS */}
                <div className="grid grid-cols-2 gap-2.5 no-print">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="py-2.5 px-4 bg-[color:var(--ds-primary,#17120F)] hover:bg-black text-[#E5C158] rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition border border-[color:var(--ds-accent,#C49A3A)]/50 shadow-sm"
                  >
                    <Printer className="w-4 h-4" /> Print QR Standee
                  </button>

                  <a
                    href={qrImgUrl}
                    download={`Digital-Menu-QR-${targetHotelId}.png`}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2.5 px-4 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <Download className="w-4 h-4" /> Download QR PNG
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(digitalMenuUrl);
                      showToast('Digital Menu link copied to clipboard!', 'success');
                    }}
                    className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <Copy className="w-4 h-4" /> Copy Menu Link
                  </button>

                  <a
                    href={digitalMenuUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition shadow-xs"
                  >
                    <ExternalLink className="w-4 h-4" /> Open Public Link
                  </a>
                </div>
              </div>

              {/* RIGHT 7 COLS: LIVE INTERACTIVE GUEST MENU PREVIEW */}
              <div className="lg:col-span-7 space-y-3 no-print">
                <div className="flex items-center justify-between bg-white px-4 py-3 rounded-2xl border border-slate-200 shadow-xs">
                  <div className="flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-amber-600" />
                    <span className="text-xs font-extrabold text-slate-800">
                      Live Guest Mobile Menu Preview (Test Ordering Below)
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 font-bold">
                    {items.length > 0 ? `${items.length} Custom Dishes` : '12 Default Dishes Active'}
                  </span>
                </div>

                <DigitalMenuView
                  hotelId={targetHotelId}
                  hotelName={hotelName}
                  items={items}
                  rooms={rooms}
                  checkins={checkins}
                  orders={orders}
                  onUpdateOrders={onUpdateOrders}
                  onUpdateCheckins={onUpdateCheckins}
                  isEmbeddedPreview={true}
                />
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
};
