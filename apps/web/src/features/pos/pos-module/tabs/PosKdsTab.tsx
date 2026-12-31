import React, { useState } from 'react';
import { getTodayIst, getYesterdayIst, getIstDateParts } from '@directstay/shared/dates/reportingDates';
import { Printer, Pencil, Receipt } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { cleanOrderItemBaseName } from '@directstay/shared/billing/posBilling';
import { usePosModule } from '../context';
import { PosDeleteOrderButton } from '../components/PosDeleteOrderButton';

export const PosKdsTab: React.FC = () => {
  const {
    activeSubTab,
    menuItems,
    orders,
    onUpdatePosOrder,
    posCapabilities,
    setPrintingFoodOrder,
    setPrintingKotOrder,
    setOrderPaymentModal,
    setOrderPayAmtInput,
    setOrderPayCashTendered,
    setOrderPayUpiUtr,
    setOrderPayUpiVerified,
    setVoidModalOrder,
    setVoidReasonInput,
    setRefundAmountInput,
    handleLoadOrderIntoTicket,
    handleAdvanceKotStage,
    handleToggleSingleItemStatus,
    handleReprintKot,
    setReverseStockOnVoid,
    getLiveOrderStageLabel,
    kdsStationFilter,
    setKdsStationFilter,
  } = usePosModule();
  // Orders are shown one day at a time (today by default) so old orders don't pile up with today's.
  const today = getTodayIst();
  const [orderDay, setOrderDay] = useState<string>(today);
  const yesterday = getYesterdayIst();
  // createdAt is a UTC timestamp: read it as an Indian date so a 1 AM order counts for that day, not the day before.
  const orderDayOf = (o: any) => {
    const raw = String(o.dateTime || o.date || o.createdAt || '');
    if (/T\d{2}:\d{2}/.test(raw) && /(Z|[+-]\d{2}:?\d{2})$/.test(raw)) {
      const d = new Date(raw);
      if (!Number.isNaN(d.getTime())) return getIstDateParts(d).ymd;
    }
    return raw.slice(0, 10);
  };
  const dayChips: { id: string; label: string }[] = [
    { id: today, label: 'Today' },
    { id: yesterday, label: 'Yesterday' },
    { id: '', label: 'All Dates' },
  ];
  return (
    <>
      {(activeSubTab === 'kds' ||
        activeSubTab === 'orders' ||
        activeSubTab === 'orders_current') && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {activeSubTab === 'kds' && posCapabilities.kdsEnabled
                  ? 'Kitchen Display System (KDS) — Live KOT Routing & Preparation'
                  : 'Current POS Orders, Preparation Status & Live Billing'}
              </h3>
              <p className="text-xs text-slate-500">
                {posCapabilities.kotEnabled
                  ? 'Workflow: Order Created → KOT Sent → Kitchen Accepted → Preparing → Ready → Served / Delivered → Paid / Closed'
                  : 'In-House Kitchen is OFF — Direct Order Fulfillment, Delivery & Settlement'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5" aria-label="Order date filter">
              {dayChips.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => setOrderDay(c.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    orderDay === c.id ? 'bg-amber-400 text-slate-900' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {c.label}
                </button>
              ))}
              <input
                type="date"
                aria-label="Show orders of date"
                value={orderDay}
                max={today}
                onChange={(e) => setOrderDay(e.target.value)}
                className="px-2 py-1 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
              />
            </div>
            {posCapabilities.kdsEnabled && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(['ALL', 'Main Kitchen', 'Tandoor', 'Beverage Bar', 'Bakery'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setKdsStationFilter(st)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      kdsStationFilter === st
                        ? 'bg-slate-900 text-amber-400'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st === 'ALL' ? 'All Kitchen Stations' : st}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {orders
              .filter((o) => {
                if (orderDay && orderDayOf(o) !== orderDay) return false;
                if (activeSubTab === 'orders_current') {
                  if (o.kotStatus === 'Cancelled') return false;
                  const isClosed =
                    o.kotStatus === 'Served' &&
                    (o.paymentStatus === 'Paid' || o.paymentStatus === 'Unpaid (Room Folio)');
                  if (isClosed && !o.isHeld) return false;
                } else if (o.isHeld) {
                  return false;
                }
                if (!posCapabilities.kdsEnabled || kdsStationFilter === 'ALL') return true;
                return o.items.some((i) => {
                  const found = menuItems.find((m) => m.id === i.itemId);
                  return (found?.kitchenStation || 'Main Kitchen') === kdsStationFilter;
                });
              })
              .map((order) => {
                const liveStage = getLiveOrderStageLabel(order);
                const isCancelled = order.kotStatus === 'Cancelled';
                return (
                  <div
                    key={order.id}
                    className={`bg-white p-4 rounded-2xl border shadow-sm flex flex-col justify-between space-y-3 ${
                      isCancelled ? 'border-rose-200 bg-rose-50/40 opacity-75' : 'border-slate-200/80'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-extrabold text-slate-900">{order.orderNumber}</span>
                            {order.kotNumber && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-900 text-amber-400 text-[10px] font-mono font-bold">
                                {order.kotNumber}
                              </span>
                            )}
                            {order.isSupplementaryKot && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[9.5px] font-bold">
                                SUPP. KOT
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-bold text-amber-700 mt-0.5">
                            {order.orderType} •{' '}
                            {order.roomNumber ? `Room ${order.roomNumber}` : `Table ${order.tableNumber || 'Counter'}`}
                            {order.customerName ? ` • ${order.customerName}` : ''}
                            {order.pax ? ` • ${order.pax} PAX` : ''}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {order.dateTime}
                            {order.waiterName ? ` • Waiter: ${order.waiterName}` : ''}
                            {order.reprintCount ? ` • Reprinted ${order.reprintCount}x` : ''}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                              isCancelled
                                ? 'bg-rose-100 text-rose-800'
                                : order.kotStatus === 'Ready'
                                ? 'bg-emerald-100 text-emerald-800'
                                : order.kotStatus === 'Preparing' || order.kotStatus === 'Kitchen Accepted'
                                ? 'bg-amber-100 text-amber-800'
                                : order.kotStatus === 'Served'
                                ? 'bg-slate-100 text-slate-600'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {order.kotStatus}
                          </span>
                          <span className={`px-2 py-0.5 rounded text-[9.5px] font-extrabold ${liveStage.color}`}>
                            {liveStage.label}
                          </span>
                        </div>
                      </div>

                      {/* Item List with Portion, Station, Add-ons, Chef Notes & Exact Portion Price */}
                      <div className="space-y-1.5 mt-3">
                        {order.items.map((it, idx) => {
                          const itemSt = it.itemStatus || 'KOT Sent';
                          const cleanName = cleanOrderItemBaseName(it.name, it.variant);
                          const stationName =
                            it.kitchenStation ||
                            menuItems.find((m) => m.id === it.itemId)?.kitchenStation ||
                            'Main Kitchen';
                          return (
                            <div
                              key={idx}
                              className="flex items-start justify-between gap-2 text-xs text-slate-700 bg-slate-50 p-2 rounded-xl border border-slate-100"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold flex flex-wrap items-center gap-1">
                                  <span>
                                    {it.qty}x {cleanName}
                                  </span>
                                  {it.variant ? (
                                    <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 text-[10px] font-extrabold border border-amber-200">
                                      {it.variant}
                                    </span>
                                  ) : null}
                                  <span className="text-[9.5px] font-bold text-slate-400">
                                    • {stationName}
                                  </span>
                                </div>
                                {it.addons && it.addons.length > 0 && (
                                  <div className="text-[10px] text-slate-600 font-medium">
                                    + Add-ons: {it.addons.join(', ')}
                                  </div>
                                )}
                                {it.itemNotes && (
                                  <div className="text-[10px] text-rose-700 font-semibold">
                                    Chef Note: {it.itemNotes}
                                  </div>
                                )}
                                <div className="text-[10px] text-slate-400">
                                  {formatCurrency(it.price)} × {it.qty}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {!isCancelled && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleSingleItemStatus(order, idx)}
                                    title="Click to advance item preparation status"
                                    className={`px-2 py-0.5 rounded text-[9.5px] font-bold cursor-pointer ${
                                      itemSt === 'Served'
                                        ? 'bg-slate-200 text-slate-700'
                                        : itemSt === 'Ready'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-amber-100 text-amber-900'
                                    }`}
                                  >
                                    {itemSt}
                                  </button>
                                )}
                                <span className="font-bold">{formatCurrency(r2(it.qty * it.price))}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Takeaway Pickup Status Controls */}
                      {order.orderType === 'Takeaway' && !isCancelled && (
                        <div className="mt-2.5 p-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-700">
                            Pickup: {order.pickupStatus || 'Preparing'}
                            {order.pickupTime ? ` (${order.pickupTime})` : ''}
                          </span>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdatePosOrder &&
                                onUpdatePosOrder({ ...order, pickupStatus: 'Ready for Pickup', kotStatus: 'Ready' })
                              }
                              className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px] cursor-pointer"
                            >
                              Ready for Pickup
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdatePosOrder &&
                                onUpdatePosOrder({
                                  ...order,
                                  pickupStatus: 'Picked Up / Delivered',
                                  kotStatus: 'Served',
                                })
                              }
                              className="px-2 py-0.5 rounded bg-slate-900 text-amber-400 font-bold text-[10px] cursor-pointer"
                            >
                              Picked Up
                            </button>
                          </div>
                        </div>
                      )}

                      {order.voidReason && (
                        <div className="mt-2 p-2 rounded-xl bg-rose-100/80 border border-rose-200 text-[10.5px] text-rose-900">
                          <strong>Void / Cancel Reason:</strong> {order.voidReason} ({order.voidedBy})
                          {order.refundAmount ? ` • Refunded: ${formatCurrency(order.refundAmount)}` : ''}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <div>
                          <span className="text-slate-500 font-medium">{order.paymentStatus}</span>
                          {(order.balanceDue ?? 0) > 0 && !isCancelled && (
                            <span className="ml-1.5 text-[10.5px] font-extrabold text-rose-600">
                              (Due: {formatCurrency(order.balanceDue || 0)})
                            </span>
                          )}
                        </div>
                        <span className="text-sm font-extrabold text-slate-900">
                          {formatCurrency(order.grandTotal)}
                        </span>
                      </div>

                      {/* KOT Stage Transitions (adapts when In-House Kitchen is OFF) */}
                      {!isCancelled && (
                        <div className="grid grid-cols-2 gap-1.5">
                          {posCapabilities.kotEnabled ? (
                            <>
                              {order.kotStatus === 'KOT Sent' && (
                                <button
                                  type="button"
                                  onClick={() => handleAdvanceKotStage(order, 'Kitchen Accepted')}
                                  className="col-span-2 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                                >
                                  Accept KOT in Kitchen
                                </button>
                              )}
                              {(order.kotStatus === 'KOT Sent' || order.kotStatus === 'Kitchen Accepted') && (
                                <button
                                  type="button"
                                  onClick={() => handleAdvanceKotStage(order, 'Preparing')}
                                  className="col-span-2 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold cursor-pointer"
                                >
                                  Start Preparing
                                </button>
                              )}
                              {order.kotStatus === 'Preparing' && (
                                <button
                                  type="button"
                                  onClick={() => handleAdvanceKotStage(order, 'Ready')}
                                  className="col-span-2 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                                >
                                  Mark Food Ready
                                </button>
                              )}
                              {order.kotStatus === 'Ready' && (
                                <button
                                  type="button"
                                  onClick={() => handleAdvanceKotStage(order, 'Served')}
                                  className="col-span-2 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 text-xs font-bold cursor-pointer"
                                >
                                  {order.orderType === 'Room Service'
                                    ? 'Mark Delivered to Room'
                                    : order.orderType === 'Takeaway'
                                    ? 'Mark Handed Over'
                                    : 'Mark Served at Table'}
                                </button>
                              )}
                            </>
                          ) : (
                            order.kotStatus !== 'Served' && (
                              <button
                                type="button"
                                onClick={() => handleAdvanceKotStage(order, 'Served')}
                                className="col-span-2 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 text-xs font-bold cursor-pointer"
                              >
                                {order.orderType === 'Room Service'
                                  ? 'Mark Delivered to Room'
                                  : 'Mark Served / Completed'}
                              </button>
                            )
                          )}
                        </div>
                      )}

                      {/* Edit Order, Print KOT (only when Kitchen=ON), Food Bill, Settle & Void */}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {!isCancelled && (
                          <button
                            type="button"
                            onClick={() => handleLoadOrderIntoTicket(order)}
                            className="flex-1 py-1.5 px-2.5 rounded-xl border border-amber-400 bg-amber-100 hover:bg-amber-200 text-amber-950 text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                            title="Load into POS Billing Terminal to edit items, quantities, guest or table"
                          >
                            <Pencil className="w-3.5 h-3.5" /> Edit
                          </button>
                        )}
                        {posCapabilities.kotPrintingEnabled && (
                          <>
                            <button
                              type="button"
                              onClick={() => setPrintingKotOrder({ order, isReprint: false })}
                              className="flex-1 py-1.5 px-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" /> KOT
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReprintKot(order)}
                              className="flex-1 py-1.5 px-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" /> Reprint
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setPrintingFoodOrder(order)}
                          className="flex-1 py-1.5 px-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" /> Bill
                        </button>
                        {!isCancelled && order.paymentStatus !== 'Unpaid (Room Folio)' && (
                          <button
                            type="button"
                            onClick={() => {
                              setOrderPaymentModal(order);
                              setOrderPayAmtInput(order.balanceDue ?? (order.grandTotal - (order.amountPaid || 0)));
                              setOrderPayCashTendered('');
                              setOrderPayUpiUtr('');
                              setOrderPayUpiVerified(false);
                            }}
                            className="flex-1 py-1.5 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Receipt className="w-3.5 h-3.5" /> {(order.balanceDue ?? 0) > 0 ? `Settle (₹${order.balanceDue})` : 'Payments'}
                          </button>
                        )}
                        {!isCancelled && (
                          <button
                            type="button"
                            onClick={() => {
                              setVoidModalOrder(order);
                              setVoidReasonInput('');
                              setRefundAmountInput(order.amountPaid || 0);
                              setReverseStockOnVoid(true);
                            }}
                            className="py-1.5 px-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer"
                          >
                            Void
                          </button>
                        )}
                        <PosDeleteOrderButton order={order} compact />
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}
    </>
  );
};
