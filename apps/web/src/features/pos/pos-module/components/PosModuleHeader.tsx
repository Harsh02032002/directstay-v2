import React from 'react';
import { QrCode, Calendar, RefreshCw, Settings } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { usePosModule } from '../context';

export const PosModuleHeader: React.FC = () => {
  const {
    activeSubTab,
    onSubTabChange,
    orders,
    posCapabilities,
    lastSyncTime,
    handleManualSync,
    heldOrdersList,
    visibleSubTabs,
  } = usePosModule();
  return (
    <>
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-[#E8DEC8] shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-serif font-extrabold text-[color:var(--ds-primary,#17120F)] leading-snug">
                {posCapabilities.inHouseRestaurantAvailable
                  ? 'POS Restaurant & Room Service Terminal'
                  : 'In-Room Dining (Room Service POS)'}
              </h1>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  posCapabilities.inHouseKitchenAvailable
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                Kitchen: {posCapabilities.inHouseKitchenAvailable ? 'ON (KOT + KDS)' : 'OFF'}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  posCapabilities.inHouseRestaurantAvailable
                    ? 'bg-amber-50 text-amber-900 border-amber-200'
                    : 'bg-blue-50 text-blue-800 border-blue-200'
                }`}
              >
                {posCapabilities.inHouseRestaurantAvailable
                  ? 'Café / Restaurant: ON'
                  : 'Room Service Only'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              {posCapabilities.inHouseRestaurantAvailable
                ? 'Dine-In Tables, Takeaway & Room Service • Custom Order Pricing • GST Billing & Hybrid Settlement'
                : 'In-House Café/Restaurant is OFF — Room Service orders post directly to active PMS guest folios'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] sm:text-xs w-full md:w-auto">
            {posCapabilities.kotEnabled && (
              <span className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-900 font-bold text-center whitespace-nowrap shrink-0">
                Active KOTs:{' '}
                {
                  orders.filter(
                    (o) => !o.isHeld && o.kotStatus !== 'Served' && o.kotStatus !== 'Cancelled'
                  ).length
                }
              </span>
            )}
            <span className="px-3 py-1.5 rounded-xl bg-purple-100 text-purple-900 font-bold text-center whitespace-nowrap shrink-0">
              Held: {heldOrdersList.length}
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-900 font-bold text-center whitespace-nowrap shrink-0">
              Sales:{' '}
              {formatCurrency(
                orders
                  .filter((o) => o.kotStatus !== 'Cancelled' && !o.isHeld)
                  .reduce((s, o) => s + o.grandTotal, 0)
              )}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            {visibleSubTabs.map((t) => {
              const normalizedActive =
                activeSubTab === 'dashboard' || activeSubTab === 'take_order'
                  ? 'terminal'
                  : activeSubTab === 'orders'
                  ? 'orders_current'
                  : activeSubTab;
              const isActive = normalizedActive === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSubTabChange(t.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    isActive
                      ? 'bg-[color:var(--ds-primary,#17120F)] text-[#F5D88A] shadow-xs'
                      : 'bg-[#FAF6EE] text-slate-700 border border-[#E2D6BE] hover:bg-[#F3E9D4]'
                  }`}
                >
                  {t.id === 'qr_menu' && <QrCode className="w-3.5 h-3.5" />}
                  {t.id === 'advance_booking' && <Calendar className="w-3.5 h-3.5" />}
                  {t.id === 'settings' && <Settings className="w-3.5 h-3.5" />}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2 ml-auto text-[11px]">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-800 font-bold border border-emerald-200 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Live Sync Active <span className="text-[10px] text-emerald-600 font-normal">({lastSyncTime})</span>
            </span>
            <button
              type="button"
              onClick={handleManualSync}
              className="px-2.5 py-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-1 cursor-pointer shadow-2xs"
              title="Broadcast & Refresh POS data across devices"
            >
              <RefreshCw className="w-3 h-3 text-slate-500" /> Sync
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
