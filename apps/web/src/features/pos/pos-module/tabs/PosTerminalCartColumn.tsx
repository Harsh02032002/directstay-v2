import React from 'react';
import { Utensils, Plus, Minus, Printer, X, Calendar, Pencil, Check } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { findVariantMatchingBasePrice } from '@directstay/shared/billing/posBilling';
import { getIstTodayStr } from '../utils/posHelpers';
import { usePosModule } from '../context';

export const PosTerminalCartColumn: React.FC = () => {
  const {
    posCapabilities,
    orderType,
    setOrderType,
    selectedBookingId,
    setSelectedBookingId,
    tableNumber,
    setTableNumber,
    dineInPax,
    setDineInPax,
    waiterName,
    setWaiterName,
    customerNameInput,
    setCustomerNameInput,
    customerPhoneInput,
    setCustomerPhoneInput,
    packagingCharge,
    setPackagingCharge,
    pickupTime,
    setPickupTime,
    advanceDepositCredit,
    cart,
    editingOrder,
    tableConfigs,
    setShowAdditionalModal,
    inHouseBookings,
    getLineConfiguredInfo,
    getEffectiveLineUnitPrice,
    isCartLinePriceOverridden,
    updateQty,
    taxSettings,
    configuredFnbGst,
    gstEnabled,
    operationalDateRef,
    customOrderDate,
    setCustomOrderDate,
    customOrderTime,
    setCustomOrderTime,
    extraPkg,
    subtotal,
    taxAmount,
    grandTotal,
    discountAmount,
    alreadyPaidOnEditingOrder,
    netPayableAfterDeposit,
    setLineNotes,
    setLineVariant,
    toggleLineAddon,
    openChecks,
    rawOpenCheckForCurrentTable,
    openCheckForCurrentTable,
    handleLoadOrderIntoTicket,
    handleCancelEditOrder,
    handleHoldCurrentOrder,
    handleFinalizeOrder,
  } = usePosModule();
  return (
    <>
          <div
            className={`xl:col-span-4 min-w-0 bg-white p-4 rounded-2xl border shadow-sm flex flex-col justify-between space-y-3.5 h-fit xl:sticky xl:top-20 transition-all ${
              editingOrder ? 'border-amber-400 ring-2 ring-amber-100' : 'border-slate-200/80'
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Utensils className="w-4 h-4 text-amber-500" />
                  <span>{editingOrder ? 'Edit POS Order Ticket' : 'Current POS Order Ticket'}</span>
                </h3>
                <span className="text-xs font-bold text-slate-400">
                  {cart.reduce((s, c) => s + c.qty, 0)} Qty ({cart.length} Items)
                </span>
              </div>

              {/* Active Order Edit Banner */}
              {editingOrder && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-extrabold text-amber-950 flex items-center gap-1.5 min-w-0">
                      <Pencil className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span className="truncate">
                        Editing {editingOrder.kotNumber || editingOrder.orderNumber}
                        {editingOrder.tableNumber ? ` • Table ${editingOrder.tableNumber}` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {orderType === 'Dine In' && (
                        <button
                          type="button"
                          onClick={() => handleCancelEditOrder(true)}
                          title="Start a separate new Supplementary KOT on this table"
                          className="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] cursor-pointer"
                        >
                          + Supp. KOT
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCancelEditOrder(false)}
                        title="Exit edit mode"
                        className="px-2 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-[10px] inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        <X className="w-3 h-3" /> Cancel
                      </button>
                    </div>
                  </div>

                  {rawOpenCheckForCurrentTable && rawOpenCheckForCurrentTable.orders.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-amber-200/80">
                      <span className="text-[10px] font-bold text-amber-800 mr-1">Table KOTs:</span>
                      {rawOpenCheckForCurrentTable.orders.map((ko, idx) => (
                        <button
                          key={ko.id}
                          type="button"
                          onClick={() => handleLoadOrderIntoTicket(ko, true)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                            ko.id === editingOrder.id
                              ? 'bg-slate-900 text-amber-400'
                              : 'bg-white border border-amber-300 text-amber-900'
                          }`}
                        >
                          KOT #{idx + 1} ({formatCurrency(ko.grandTotal)})
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Order Type Toggle: Dynamic per In-House Café / Restaurant Setting */}
              <div
                className={`grid ${
                  posCapabilities.allowedOrderTypes.length === 1 ? 'grid-cols-1' : 'grid-cols-3'
                } gap-1 bg-slate-100 p-1 rounded-xl`}
              >
                {posCapabilities.allowedOrderTypes.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setOrderType(t)}
                    className={`py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      orderType === t ? 'bg-slate-900 text-amber-400 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {/* Mode-Specific Context Fields */}
              {orderType === 'Room Service' ? (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-amber-900">
                    Occupied In-House Room &amp; Guest Folio *
                  </label>
                  <select
                    value={selectedBookingId}
                    onChange={(e) => setSelectedBookingId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-bold text-slate-900"
                  >
                    {inHouseBookings.length === 0 ? (
                      <option value="">-- No Active Checked-In Rooms --</option>
                    ) : (
                      inHouseBookings.map((b) => (
                        <option key={b.id} value={b.id}>
                          Room {b.roomNumbers.join(', ')} — {b.customerName} (#{b.bookingNo})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              ) : orderType === 'Dine In' ? (
                <div className="space-y-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">Table *</label>
                      <select
                        value={tableNumber}
                        onChange={(e) => {
                          const nextTbl = e.target.value;
                          setTableNumber(nextTbl);
                          if (!editingOrder && cart.length === 0) {
                            const foundOpen = openChecks.find((g) => g.table === nextTbl);
                            if (foundOpen && foundOpen.orders.length > 0) {
                              handleLoadOrderIntoTicket(foundOpen.orders[foundOpen.orders.length - 1]);
                            }
                          }
                        }}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 font-bold bg-white"
                      >
                        {tableConfigs.map((t) => (
                          <option key={t.tableNumber} value={t.tableNumber}>
                            {t.tableNumber} ({t.capacity}p)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">PAX (Guests)</label>
                      <input
                        type="number"
                        min={1}
                        value={dineInPax}
                        onChange={(e) => setDineInPax(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 font-bold bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">Waiter</label>
                      <input
                        type="text"
                        value={waiterName}
                        onChange={(e) => setWaiterName(e.target.value)}
                        placeholder="Staff"
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={customerNameInput}
                      onChange={(e) => setCustomerNameInput(e.target.value)}
                      placeholder="Guest name (optional)"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                    />
                    <input
                      type="text"
                      value={customerPhoneInput}
                      onChange={(e) => setCustomerPhoneInput(e.target.value)}
                      placeholder="Mobile (optional)"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                    />
                  </div>
                </div>
              ) : (
                /* TAKEAWAY FIELDS */
                <div className="space-y-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">Customer Name *</label>
                      <input
                        type="text"
                        value={customerNameInput}
                        onChange={(e) => setCustomerNameInput(e.target.value)}
                        placeholder="Customer name"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">Mobile Number</label>
                      <input
                        type="text"
                        value={customerPhoneInput}
                        onChange={(e) => setCustomerPhoneInput(e.target.value)}
                        placeholder="10-digit mobile"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">Packaging Charge (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={packagingCharge}
                        onChange={(e) => setPackagingCharge(e.target.value === '' ? '' : Math.max(0, Number(e.target.value) || 0))}
                        placeholder="0"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">Pickup Time</label>
                      <input
                        type="time"
                        value={pickupTime}
                        onChange={(e) => setPickupTime(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Bill Date & Time (Back-Date Allowed — Directly Visible on Order Ticket for KOT, Hold, Edit & Settlement) */}
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase text-slate-600 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-amber-600" />
                    Food Bill Date &amp; Time
                  </span>
                  {customOrderDate !== getIstTodayStr() && (
                    <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                      Back-Dated
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={customOrderDate}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      setCustomOrderDate(nextVal);
                      if (nextVal) operationalDateRef.current = nextVal;
                    }}
                    title="Food Bill Date (Back-Date Allowed)"
                    className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-800 focus:outline-none focus:border-amber-500"
                  />
                  <input
                    type="time"
                    value={customOrderTime}
                    onChange={(e) => setCustomOrderTime(e.target.value)}
                    title="Food Bill Time"
                    className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-800 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Running Check / Advance Deposit Banner */}
              {openCheckForCurrentTable && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-[11px] space-y-1.5">
                  <div className="flex items-center justify-between font-bold text-amber-950">
                    <span>Running Check on Table {tableNumber} ({openCheckForCurrentTable.orders.length} KOTs)</span>
                    <span>Previous Due: {formatCurrency(openCheckForCurrentTable.due)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] text-amber-800">
                      New items below generate a <strong>Supplementary KOT</strong>, or click Edit to modify existing KOT.
                    </p>
                    {!editingOrder && (
                      <button
                        type="button"
                        onClick={() =>
                          handleLoadOrderIntoTicket(
                            openCheckForCurrentTable.orders[openCheckForCurrentTable.orders.length - 1]
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-amber-200 hover:bg-amber-300 text-amber-950 font-bold text-[10px] shrink-0 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-2.5 h-2.5" /> Edit KOT
                      </button>
                    )}
                  </div>
                </div>
              )}

              {advanceDepositCredit > 0 && (
                <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] flex items-center justify-between font-bold text-emerald-900">
                  <span>Advance Booking Deposit Applied:</span>
                  <span>− {formatCurrency(advanceDepositCredit)}</span>
                </div>
              )}

              {/* Cart Items (Order Taking — Price & Discount Adjustments happen cleanly in Final Settlement Modal) */}
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {cart.map((line) => {
                  const { lineId, item, qty, variant, addons, itemNotes, itemDiscount } = line;
                  const { configuredUnitPrice } = getLineConfiguredInfo(line);
                  const eff = getEffectiveLineUnitPrice(line);
                  const overridden = isCartLinePriceOverridden(line);
                  return (
                    <div
                      key={lineId}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate">
                            {item.name}
                            {variant ? (
                              <span className="ml-1.5 px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 text-[10px] font-extrabold">
                                {variant}
                              </span>
                            ) : null}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {formatCurrency(eff)} x {qty}
                            {overridden && (
                              <span className="ml-1.5 text-amber-700 font-semibold">
                                (configured {formatCurrency(configuredUnitPrice)})
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateQty(lineId, -1)}
                            className="w-6 h-6 rounded-lg bg-white border border-slate-200 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-bold w-4 text-center">{qty}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(lineId, 1)}
                            className="w-6 h-6 rounded-lg bg-white border border-slate-200 flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <span className="font-extrabold text-slate-900 w-14 text-right">
                            {formatCurrency(r2(eff * qty))}
                          </span>
                        </div>
                      </div>

                      {item.variants && item.variants.length > 0 && (() => {
                        const hasBaseVariantOption = Number(item.price) > 0 && !findVariantMatchingBasePrice(item);
                        return (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-bold text-slate-500">Portion:</span>
                            <select
                              value={variant ?? (hasBaseVariantOption ? '' : item.variants[0].name)}
                              onChange={(e) => setLineVariant(lineId, e.target.value)}
                              className="px-2 py-0.5 rounded border border-slate-200 bg-white text-[11px] font-bold"
                            >
                              {hasBaseVariantOption && (
                                <option value="">Full / Base (₹{item.price})</option>
                              )}
                              {item.variants.map((v, vIdx) => (
                                <option key={v.id || `${v.name}-${vIdx}`} value={v.name}>
                                  {v.name} (₹{v.price})
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      })()}

                      {item.addons && item.addons.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="text-[10px] font-bold text-slate-500">Add-ons:</span>
                          {item.addons.map((ad, adIdx) => {
                            const selected = Boolean(addons?.includes(ad.name));
                            return (
                              <button
                                key={ad.id || `${ad.name}-${adIdx}`}
                                type="button"
                                onClick={() => toggleLineAddon(lineId, ad.name)}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                                  selected
                                    ? 'bg-slate-900 text-amber-400 border-slate-900'
                                    : 'bg-white text-slate-600 border-slate-200 hover:border-amber-400'
                                }`}
                              >
                                {selected ? '✓ ' : '+ '}
                                {ad.name} (₹{ad.price})
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={itemNotes || ''}
                          onChange={(e) => setLineNotes(lineId, e.target.value)}
                          placeholder="Chef note (e.g. less spicy)"
                          className="flex-1 min-w-0 px-2 py-1 rounded-lg border border-slate-200 text-[11px] bg-white"
                        />
                        {overridden && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold shrink-0">
                            Edited ₹{eff}
                          </span>
                        )}
                        {(itemDiscount || 0) > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                            −₹{itemDiscount}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Totals & Action Buttons (Hold Bill | Send KOT | Settle & Bill) */}
            <div className="space-y-2.5 pt-3 border-t border-slate-200 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Food Subtotal{extraPkg > 0 ? ` (incl. ₹${extraPkg} Pkg)` : ''}</span>
                <span className="font-bold">{formatCurrency(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount / Adjustment (before GST)</span>
                  <span className="font-bold">− {formatCurrency(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>
                  {gstEnabled
                    ? `F&B GST (${configuredFnbGst}% = ${taxSettings.fnbCgst}% CGST + ${taxSettings.fnbSgst}% SGST)`
                    : 'GST not applied (Bill of Supply)'}
                </span>
                <span className="font-bold">{formatCurrency(taxAmount)}</span>
              </div>
              <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-1.5 border-t border-slate-100">
                <span>{editingOrder ? 'Updated Order Total' : 'Current Ticket Total'}</span>
                <span className="text-amber-600">{formatCurrency(grandTotal)}</span>
              </div>
              {editingOrder && alreadyPaidOnEditingOrder > 0 && (
                <div className="flex justify-between text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-200">
                  <span>Already Paid ({formatCurrency(alreadyPaidOnEditingOrder)}) • Balance Due:</span>
                  <span>{formatCurrency(netPayableAfterDeposit)}</span>
                </div>
              )}
              {openCheckForCurrentTable && (
                <div className="flex justify-between text-xs font-extrabold text-slate-800 bg-amber-50 px-2.5 py-1.5 rounded-lg border border-amber-200">
                  <span>Consolidated Table Bill (Prev + New)</span>
                  <span>{formatCurrency(r2(openCheckForCurrentTable.due + grandTotal))}</span>
                </div>
              )}

              {editingOrder ? (
                <>
                  <div className={`grid ${posCapabilities.kotEnabled ? 'grid-cols-2' : 'grid-cols-1'} gap-2 pt-1`}>
                    <button
                      type="button"
                      disabled={cart.length === 0}
                      onClick={() => handleFinalizeOrder('UPDATE_ONLY')}
                      className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Update Order
                    </button>
                    {posCapabilities.kotEnabled && (
                      <button
                        type="button"
                        disabled={cart.length === 0}
                        onClick={() => handleFinalizeOrder('KOT_OPEN')}
                        className="py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" /> Update &amp; KOT
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={cart.length === 0}
                    onClick={() => setShowAdditionalModal(true)}
                    className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 font-extrabold text-xs uppercase tracking-wider shadow-sm transition cursor-pointer"
                  >
                    Update Price, Discount, Bill &amp; Settle →
                  </button>
                </>
              ) : (
                <>
                  <div className={`grid ${posCapabilities.kotEnabled && posCapabilities.dineInEnabled ? 'grid-cols-2' : 'grid-cols-1'} gap-2 pt-1`}>
                    <button
                      type="button"
                      disabled={cart.length === 0}
                      onClick={handleHoldCurrentOrder}
                      className="py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 disabled:opacity-40 text-slate-800 font-bold text-xs cursor-pointer"
                    >
                      Hold Bill
                    </button>
                    {posCapabilities.kotEnabled && posCapabilities.dineInEnabled && (
                      <button
                        type="button"
                        disabled={cart.length === 0 || orderType !== 'Dine In'}
                        onClick={() => handleFinalizeOrder('KOT_OPEN')}
                        title="Send KOT to kitchen and keep table check open"
                        className="py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-bold text-xs cursor-pointer"
                      >
                        {openCheckForCurrentTable ? 'Send Supp. KOT' : 'Send KOT (Open)'}
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={cart.length === 0}
                    onClick={() => setShowAdditionalModal(true)}
                    className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 font-extrabold text-xs uppercase tracking-wider shadow-sm transition cursor-pointer"
                  >
                    {posCapabilities.kotEnabled
                      ? 'Proceed to Price Edit, KOT, Discount & Settlement →'
                      : 'Proceed to Price Edit, Discount & Settlement →'}
                  </button>
                </>
              )}
            </div>
          </div>
    </>
  );
};
