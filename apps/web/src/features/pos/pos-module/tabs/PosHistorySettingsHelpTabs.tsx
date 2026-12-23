import React from 'react';
import { Utensils, Trash2, Printer, ChefHat, Search, FileText, HelpCircle } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { showToast } from '@directstay/shared/lib/toast';
import { usePosModule } from '../context';
import { PosBillBrandingCard } from '../components/PosBillBrandingCard';

export const PosHistorySettingsHelpTabs: React.FC = () => {
  const {
    activeSubTab,
    onSubTabChange,
    menuItems,
    orders,
    hotelName,
    onDeletePosOrder,
    posCapabilities,
    outletNameInput,
    setOutletNameInput,
    fnbGstRateInput,
    setFnbGstRateInput,
    handleSavePosFacilitySettings,
    hotelSettings,
    historySearch,
    setHistorySearch,
    historyDateFilter,
    setHistoryDateFilter,
    historyModeFilter,
    setHistoryModeFilter,
    setPrintingFoodOrder,
    tableConfigs,
    setOrderPaymentModal,
    setOrderPayAmtInput,
    setVoidModalOrder,
    setVoidReasonInput,
    setRefundAmountInput,
  } = usePosModule();
  return (
    <>
      {activeSubTab === 'orders_history' && (
        <div className="bg-white p-5 rounded-2xl border border-[#E8DEC8] shadow-2xs space-y-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-base font-serif font-extrabold text-[color:var(--ds-primary,#17120F)]">
                POS Order History &amp; Invoices
              </h3>
              <p className="text-xs text-slate-500">
                Complete historical ledger of all POS orders (Dine-In, Takeaway &amp; Room Service), custom item prices, GST invoices and payment settlements.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search order #, guest, room/table..."
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-[#FAF7F0] text-xs w-56"
                />
              </div>
              <input
                type="date"
                value={historyDateFilter}
                onChange={(e) => setHistoryDateFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
              />
              {historyDateFilter && (
                <button
                  type="button"
                  onClick={() => setHistoryDateFilter('')}
                  className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer"
                >
                  All Dates
                </button>
              )}
              <select
                value={historyModeFilter}
                onChange={(e) => setHistoryModeFilter(e.target.value as any)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"
              >
                <option value="ALL">All Order Modes</option>
                <option value="Dine In">Dine In</option>
                <option value="Takeaway">Takeaway</option>
                <option value="Room Service">Room Service</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] font-extrabold uppercase text-slate-500">
                  <th className="py-2.5 px-3">Order / KOT</th>
                  <th className="py-2.5 px-3">Date &amp; Time</th>
                  <th className="py-2.5 px-3">Mode &amp; Target</th>
                  <th className="py-2.5 px-3">Guest</th>
                  <th className="py-2.5 px-3">Items Ordered</th>
                  <th className="py-2.5 px-3 text-right">Subtotal / GST</th>
                  <th className="py-2.5 px-3 text-right">Grand Total</th>
                  <th className="py-2.5 px-3">Payment Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders
                  .filter((o) => {
                    if (o.isHeld) return false;
                    if (historyModeFilter !== 'ALL' && o.orderType !== historyModeFilter) return false;
                    if (historyDateFilter && !String(o.dateTime || '').startsWith(historyDateFilter)) {
                      return false;
                    }
                    const q = historySearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      o.orderNumber.toLowerCase().includes(q) ||
                      String(o.kotNumber || '').toLowerCase().includes(q) ||
                      o.customerName.toLowerCase().includes(q) ||
                      String(o.roomNumber || o.tableNumber || '').toLowerCase().includes(q) ||
                      o.items.some((i) => i.name.toLowerCase().includes(q))
                    );
                  })
                  .map((ord) => (
                    <tr key={ord.id} className="hover:bg-[#FAF7F0]">
                      <td className="py-2.5 px-3 font-mono font-bold text-[color:var(--ds-primary,#17120F)]">
                        <div>{ord.orderNumber}</div>
                        {ord.kotNumber && posCapabilities.kotEnabled && (
                          <div className="text-[10px] text-[#8C7355]">{ord.kotNumber}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{ord.dateTime}</td>
                      <td className="py-2.5 px-3">
                        <span className="font-bold text-slate-800">{ord.orderType}</span>
                        <div className="text-[10px] text-amber-800 font-semibold">
                          {ord.roomNumber
                            ? `Room ${ord.roomNumber}`
                            : ord.tableNumber
                            ? `Table ${ord.tableNumber}`
                            : 'Counter'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-800">{ord.customerName}</div>
                        {ord.customerPhone && (
                          <div className="text-[10px] text-slate-400 font-mono">{ord.customerPhone}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 max-w-[260px]">
                        <div className="truncate font-medium text-slate-700">
                          {ord.items
                            .map((i) => `${i.qty}x ${i.name} (₹${i.price})`)
                            .join(', ')}
                        </div>
                        {ord.priceOverrides && ord.priceOverrides.length > 0 && (
                          <div className="text-[10px] font-bold text-amber-700 mt-0.5">
                            Custom Price Override ({ord.priceOverrides.length})
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                        <div>{formatCurrency(ord.subtotal)}</div>
                        <div className="text-[10px] text-slate-400">
                          GST: {formatCurrency(ord.taxAmount)}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-extrabold text-[color:var(--ds-primary,#17120F)]">
                        {formatCurrency(ord.grandTotal)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            ord.kotStatus === 'Cancelled'
                              ? 'bg-rose-100 text-rose-800'
                              : ord.paymentStatus === 'Paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : ord.paymentStatus === 'Unpaid (Room Folio)'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {ord.kotStatus === 'Cancelled' ? 'Void / Cancelled' : ord.paymentStatus}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPrintingFoodOrder(ord)}
                            className="px-2.5 py-1 rounded-lg bg-[color:var(--ds-primary,#17120F)] text-[#F5D88A] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3 h-3" /> Invoice
                          </button>
                          {ord.kotStatus !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => {
                                setVoidModalOrder(ord);
                                setVoidReasonInput('');
                                setRefundAmountInput(ord.amountPaid || '');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 font-bold text-[11px] cursor-pointer"
                              title="Void / Cancel this order"
                            >
                              Void
                            </button>
                          )}
                          {ord.kotStatus === 'Cancelled' && onDeletePosOrder && (
                            <button
                              type="button"
                              onClick={() => {
                                if (!window.confirm(`Permanently delete Food Bill ${ord.orderNumber} and remove any linked room folio charge?`)) return;
                                onDeletePosOrder(ord);
                                showToast(`Food Bill ${ord.orderNumber} permanently deleted.`, 'info');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 hover:bg-rose-100 hover:text-rose-700 border border-slate-200 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                              title="Permanently delete cancelled Food Bill"
                            >
                              <Trash2 className="w-3 h-3" /> Delete
                            </button>
                          )}
                          {ord.kotStatus !== 'Cancelled' &&
                            ord.paymentStatus !== 'Unpaid (Room Folio)' &&
                            (ord.balanceDue ?? 0) > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOrderPaymentModal(ord);
                                  setOrderPayAmtInput(ord.balanceDue || 0);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[11px] cursor-pointer"
                              >
                                Settle
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 9. POS CONFIGURATION SETTINGS (/pos/settings)                         */}
      {/* ===================================================================== */}
      {activeSubTab === 'settings' && (
        <div className="max-w-4xl mx-auto space-y-5">
          <div className="bg-white p-6 rounded-2xl border border-[#E8DEC8] shadow-2xs space-y-5">
            <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-100 text-amber-900">
                  Property-Scoped POS Settings
                </span>
                <h2 className="text-lg font-serif font-extrabold text-[color:var(--ds-primary,#17120F)] mt-1">
                  POS Configuration Settings — {hotelName}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure kitchen KOT/KDS operations and café/restaurant dining modes for this property. Existing orders, menus, tables and folios are always preserved when switching modes.
                </p>
              </div>
            </div>

            {/* TWO CORE ON/OFF SWITCHES */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Switch 1: In-House Kitchen Available? */}
              <div
                className={`p-5 rounded-2xl border-2 transition ${
                  posCapabilities.inHouseKitchenAvailable
                    ? 'border-emerald-300 bg-emerald-50/40'
                    : 'border-slate-200 bg-slate-50/60'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-extrabold text-[color:var(--ds-primary,#17120F)] flex items-center gap-2">
                      <ChefHat className="w-4 h-4 text-[color:var(--ds-accent-dark,#B08326)]" />
                      <span>In-House Kitchen Available?</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      <strong>YES:</strong> Enables KOT generation, 80mm thermal KOT printing, supplementary KOTs and live Kitchen Display System (KDS).
                      <br />
                      <strong>NO:</strong> Hides/disables KOT printing and Kitchen Display options for direct billing &amp; delivery.
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/70 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    Current Status:{' '}
                    <strong
                      className={
                        posCapabilities.inHouseKitchenAvailable
                          ? 'text-emerald-700'
                          : 'text-slate-600'
                      }
                    >
                      {posCapabilities.inHouseKitchenAvailable ? 'YES (Enabled)' : 'NO (Disabled)'}
                    </strong>
                  </span>
                  <div className="inline-flex rounded-xl bg-white p-1 border border-slate-200 shadow-2xs">
                    <button
                      type="button"
                      data-testid="toggle-kitchen-yes"
                      onClick={() =>
                        handleSavePosFacilitySettings({ inHouseKitchenAvailable: true })
                      }
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                        posCapabilities.inHouseKitchenAvailable
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      YES
                    </button>
                    <button
                      type="button"
                      data-testid="toggle-kitchen-no"
                      onClick={() =>
                        handleSavePosFacilitySettings({ inHouseKitchenAvailable: false })
                      }
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                        !posCapabilities.inHouseKitchenAvailable
                          ? 'bg-slate-900 text-amber-400 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      NO
                    </button>
                  </div>
                </div>
              </div>

              {/* Switch 2: In-House Café / Restaurant Available? */}
              <div
                className={`p-5 rounded-2xl border-2 transition ${
                  posCapabilities.inHouseRestaurantAvailable
                    ? 'border-amber-300 bg-amber-50/40'
                    : 'border-blue-200 bg-blue-50/40'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-extrabold text-[color:var(--ds-primary,#17120F)] flex items-center gap-2">
                      <Utensils className="w-4 h-4 text-[color:var(--ds-accent-dark,#B08326)]" />
                      <span>In-House Café / Restaurant Available?</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      <strong>YES:</strong> Enables Dine-In, Restaurant Tables, Table Reservations, Takeaway and Room Service.
                      <br />
                      <strong>NO:</strong> Shows <strong>only Room Service</strong> in the POS interface while preserving all historical Dine-In &amp; Reservation records.
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/70 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    Current Status:{' '}
                    <strong
                      className={
                        posCapabilities.inHouseRestaurantAvailable
                          ? 'text-amber-800'
                          : 'text-blue-800'
                      }
                    >
                      {posCapabilities.inHouseRestaurantAvailable
                        ? 'YES (Full Outlet)'
                        : 'NO (Room Service Only)'}
                    </strong>
                  </span>
                  <div className="inline-flex rounded-xl bg-white p-1 border border-slate-200 shadow-2xs">
                    <button
                      type="button"
                      data-testid="toggle-restaurant-yes"
                      onClick={() =>
                        handleSavePosFacilitySettings({ inHouseRestaurantAvailable: true })
                      }
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                        posCapabilities.inHouseRestaurantAvailable
                          ? 'bg-[color:var(--ds-primary,#17120F)] text-[#F5D88A] shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      YES
                    </button>
                    <button
                      type="button"
                      data-testid="toggle-restaurant-no"
                      onClick={() =>
                        handleSavePosFacilitySettings({ inHouseRestaurantAvailable: false })
                      }
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                        !posCapabilities.inHouseRestaurantAvailable
                          ? 'bg-blue-700 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      NO
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* DYNAMIC FOOD BILL INVOICE FORMAT SETTINGS (HOTEL-WISE THERMAL + A4) */}
            <div className="p-5 rounded-2xl border-2 border-[#DFC078] bg-[#FFFDF8] space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-extrabold text-[color:var(--ds-primary,#17120F)] flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[color:var(--ds-accent-dark,#B08326)]" />
                    <span>POS Food Bill Invoice Format Settings (80mm Thermal &amp; A4 Invoice)</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Enable or disable A4 Food Invoice preview, print &amp; PDF download for <strong>{hotelName}</strong> and choose the default invoice format. Both Thermal and A4 share the exact same invoice number without duplication.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#E8DEC8]">
                <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-white border border-slate-200">
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">
                      Enable A4 Food Invoice (Preview / Print / PDF)
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Status:{' '}
                      <strong className={posCapabilities.posA4InvoiceEnabled ? 'text-emerald-700' : 'text-slate-600'}>
                        {posCapabilities.posA4InvoiceEnabled ? 'ENABLED' : 'DISABLED (Thermal Only)'}
                      </strong>
                    </div>
                  </div>
                  <div className="inline-flex rounded-xl bg-slate-50 p-1 border border-slate-200 shrink-0">
                    <button
                      type="button"
                      data-testid="toggle-pos-a4-yes"
                      onClick={() => handleSavePosFacilitySettings({ posA4InvoiceEnabled: true })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                        posCapabilities.posA4InvoiceEnabled
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      ON
                    </button>
                    <button
                      type="button"
                      data-testid="toggle-pos-a4-no"
                      onClick={() => handleSavePosFacilitySettings({ posA4InvoiceEnabled: false })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                        !posCapabilities.posA4InvoiceEnabled
                          ? 'bg-slate-900 text-amber-400 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      OFF
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-white border border-slate-200">
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">
                      Default Food Invoice Format
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Opens first when generating or viewing a food bill
                    </div>
                  </div>
                  <div className="inline-flex rounded-xl bg-slate-50 p-1 border border-slate-200 shrink-0">
                    <button
                      type="button"
                      data-testid="default-pos-fmt-thermal"
                      onClick={() => handleSavePosFacilitySettings({ posDefaultInvoiceFormat: 'thermal' })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                        posCapabilities.posDefaultInvoiceFormat === 'thermal'
                          ? 'bg-amber-500 text-slate-950 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      80mm Thermal
                    </button>
                    <button
                      type="button"
                      data-testid="default-pos-fmt-a4"
                      disabled={!posCapabilities.posA4InvoiceEnabled}
                      onClick={() => handleSavePosFacilitySettings({ posDefaultInvoiceFormat: 'a4' })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        posCapabilities.posA4InvoiceEnabled && posCapabilities.posDefaultInvoiceFormat === 'a4'
                          ? 'bg-[color:var(--ds-primary,#17120F)] text-[#F5D88A] shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      A4 Invoice
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Outlet Name & F&B Tax Configuration */}
            <div className="p-4 rounded-2xl bg-[#FAF7F0] border border-[#E8DEC8] grid grid-cols-1 md:grid-cols-3 gap-3 items-end text-xs">
              <div>
                <label className="block text-[10px] font-extrabold uppercase text-[#7A6A53] mb-1">
                  POS Outlet Display Name
                </label>
                <input
                  type="text"
                  value={outletNameInput}
                  onChange={(e) => setOutletNameInput(e.target.value)}
                  placeholder="e.g. Main Restaurant & Room Service"
                  className="w-full px-3 py-2 rounded-xl border border-[#DFD3BA] bg-white font-bold text-[color:var(--ds-primary,#17120F)]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-extrabold uppercase text-[#7A6A53] mb-1">
                  Default F&amp;B GST Rate (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={28}
                  value={fnbGstRateInput}
                  onChange={(e) => setFnbGstRateInput(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-xl border border-[#DFD3BA] bg-white font-bold text-[color:var(--ds-primary,#17120F)]"
                />
              </div>
              <div>
                <button
                  type="button"
                  onClick={() =>
                    handleSavePosFacilitySettings({
                      posOutletName: outletNameInput,
                      foodGstRate: fnbGstRateInput,
                    })
                  }
                  className="w-full py-2.5 px-4 rounded-xl bg-[color:var(--ds-primary,#17120F)] hover:bg-black text-[#F5D88A] font-extrabold text-xs cursor-pointer"
                >
                  Save Outlet &amp; Tax Preferences
                </button>
              </div>
            </div>

            <PosBillBrandingCard
              fssaiNumber={posCapabilities.posFssaiNumber || ''}
              logoUrl={posCapabilities.posLogoUrl || ''}
              restaurantName={posCapabilities.posRestaurantName || ''}
              hotelName={(hotelSettings as any)?.name || hotelName || ''}
              hotelLogoUrl={(hotelSettings as any)?.logoUrl || ''}
              pricesIncludeGst={Boolean(posCapabilities.posPricesIncludeGst)}
              onSave={(patch) => handleSavePosFacilitySettings(patch)}
            />

            {/* Quick Management Links */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => onSubTabChange('catalog')}
                className="px-4 py-2 rounded-xl bg-[#FAF6EE] hover:bg-[#F3E8D0] border border-[#DFC078] text-[color:var(--ds-primary,#17120F)] font-bold text-xs cursor-pointer"
              >
                Manage Menu &amp; Recipe Master ({menuItems.length} Products) →
              </button>
              {posCapabilities.tablesEnabled && (
                <button
                  type="button"
                  onClick={() => onSubTabChange('tables')}
                  className="px-4 py-2 rounded-xl bg-[#FAF6EE] hover:bg-[#F3E8D0] border border-[#DFC078] text-[color:var(--ds-primary,#17120F)] font-bold text-xs cursor-pointer"
                >
                  Manage Restaurant Tables ({tableConfigs.length} Tables) →
                </button>
              )}
              <button
                type="button"
                onClick={() => onSubTabChange('reports')}
                className="px-4 py-2 rounded-xl bg-[#FAF6EE] hover:bg-[#F3E8D0] border border-[#DFC078] text-[color:var(--ds-primary,#17120F)] font-bold text-xs cursor-pointer"
              >
                View F&amp;B Sales &amp; Audit Summary →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 10. POS HELP GUIDE (/pos/help)                                        */}
      {/* ===================================================================== */}
      {activeSubTab === 'help' && (
        <div className="max-w-4xl mx-auto bg-white p-6 rounded-2xl border border-[#E8DEC8] shadow-2xs space-y-5 text-xs">
          <div className="border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2 text-[color:var(--ds-accent-dark,#B08326)] font-extrabold uppercase tracking-wider text-[11px]">
              <HelpCircle className="w-4 h-4" />
              <span>DirectStay POS Operations Manual</span>
            </div>
            <h2 className="text-lg font-serif font-extrabold text-[color:var(--ds-primary,#17120F)] mt-1">
              POS Quick Reference &amp; Cashier Guide
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-[#FAF7F0] border border-[#E8DEC8] space-y-1.5">
              <div className="font-extrabold text-[color:var(--ds-primary,#17120F)] text-sm">
                1. Taking Dine-In, Takeaway &amp; Room Service Orders
              </div>
              <p className="text-slate-600 leading-relaxed">
                Click <strong>Take Order</strong> or <strong>+ New Order</strong>, choose the order mode, click items from the menu grid to add to the ticket, and select <strong>Send KOT (Open)</strong> for running table checks or <strong>Proceed to Settlement</strong> for instant billing.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF7F0] border border-[#E8DEC8] space-y-1.5">
              <div className="font-extrabold text-[color:var(--ds-primary,#17120F)] text-sm">
                2. Custom Product Price Per Order
              </div>
              <p className="text-slate-600 leading-relaxed">
                Need a custom rate for a single order (e.g. Veg Biryani ₹210 → ₹180)? Click <strong>Proceed to Price Edit, KOT, Discount &amp; Settlement</strong> and edit the <strong>Order ₹</strong> or <strong>Disc ₹</strong> field inside the <strong>Item-Wise Price &amp; Discount Adjustments</strong> section. Invoice &amp; GST recalculate live while the master menu price stays unchanged.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF7F0] border border-[#E8DEC8] space-y-1.5">
              <div className="font-extrabold text-[color:var(--ds-primary,#17120F)] text-sm">
                3. Room Service &amp; Guest Folio Sync
              </div>
              <p className="text-slate-600 leading-relaxed">
                Select <strong>Room Service</strong>, pick the occupied room &amp; checked-in guest, and choose <strong>Post to Room Folio</strong>. Charges post directly to that guest&apos;s PMS stay bill without duplicate entries or double GST.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF7F0] border border-[#E8DEC8] space-y-1.5">
              <div className="font-extrabold text-[color:var(--ds-primary,#17120F)] text-sm">
                4. Kitchen &amp; Restaurant ON/OFF Modes
              </div>
              <p className="text-slate-600 leading-relaxed">
                Under <strong>Settings</strong>, toggle <strong>In-House Kitchen Available?</strong> to show/hide KOT &amp; KDS, and toggle <strong>In-House Café / Restaurant Available?</strong> to switch between full Restaurant + Takeaway + Room Service or Room-Service-Only mode.
              </p>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onSubTabChange('take_order')}
              className="px-4 py-2 rounded-xl bg-[color:var(--ds-primary,#17120F)] text-[#F5D88A] font-bold cursor-pointer"
            >
              Go to Take Order →
            </button>
            <button
              type="button"
              onClick={() => onSubTabChange('settings')}
              className="px-4 py-2 rounded-xl border border-[#DFC078] bg-[#FAF6EE] text-[color:var(--ds-primary,#17120F)] font-bold cursor-pointer"
            >
              Open POS Settings →
            </button>
          </div>
        </div>
      )}
    </>
  );
};
