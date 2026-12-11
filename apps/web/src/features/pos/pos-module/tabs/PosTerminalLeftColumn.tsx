import React from 'react';
import { BedDouble, Pencil } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { usePosModule } from '../context';

export const PosTerminalLeftColumn: React.FC = () => {
  const {
    onSubTabChange,
    orders,
    posAdvanceBookings,
    posCapabilities,
    leftColTab,
    setLeftColTab,
    leftOrderSearch,
    setLeftOrderSearch,
    orderType,
    setOrderType,
    selectedBookingId,
    setSelectedBookingId,
    tableNumber,
    setTableNumber,
    setDineInPax,
    setCustomerNameInput,
    setCustomerPhoneInput,
    setCart,
    editingOrder,
    setPendingEditAdvanceId,
    setPrintingFoodOrder,
    tableConfigs,
    setOrderPaymentModal,
    setOrderPayAmtInput,
    setOrderPayCashTendered,
    setOrderPayUpiUtr,
    setOrderPayUpiVerified,
    setVoidModalOrder,
    setVoidReasonInput,
    inHouseBookings,
    setRoomServiceRoomNumber,
    setSettleTable,
    setSettleMode,
    setSettleAmount,
    openChecks,
    heldOrdersList,
    getTableLiveStatus,
    resetBillingState,
    handleLoadOrderIntoTicket,
    handleResumeHeldOrder,
    handleConvertAdvanceToLive,
    getLiveOrderStageLabel,
  } = usePosModule();
  return (
    <>
          <div className="xl:col-span-3 min-w-0 bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
            {posCapabilities.inHouseRestaurantAvailable ? (
              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setLeftColTab('tables')}
                  className={`py-1.5 rounded-lg cursor-pointer transition ${
                    leftColTab === 'tables'
                      ? 'bg-slate-900 text-amber-400 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  Tables ({tableConfigs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setLeftColTab('orders')}
                  className={`py-1.5 rounded-lg cursor-pointer transition ${
                    leftColTab === 'orders'
                      ? 'bg-slate-900 text-amber-400 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  Orders ({openChecks.length + heldOrdersList.length})
                </button>
                <button
                  type="button"
                  onClick={() => setLeftColTab('bookings')}
                  className={`py-1.5 rounded-lg cursor-pointer transition ${
                    leftColTab === 'bookings'
                      ? 'bg-slate-900 text-amber-400 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  Bookings (
                  {
                    posAdvanceBookings.filter(
                      (b) => b.status !== 'Cancelled' && b.status !== 'Completed'
                    ).length
                  }
                  )
                </button>
              </div>
            ) : (
              /* ROOM SERVICE ONLY MODE: In-House Occupied Rooms Quick Picker */
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                    <BedDouble className="w-3.5 h-3.5 text-amber-600" />
                    In-House Rooms ({inHouseBookings.length})
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">Room Service Only</span>
                </div>
                {inHouseBookings.length === 0 ? (
                  <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] text-amber-900">
                    No checked-in guests currently in-house. Check in a guest in PMS Front Office to post Room Service orders.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-1.5 max-h-56 overflow-y-auto pr-0.5">
                    {inHouseBookings.map((bk) => {
                      const active = selectedBookingId === bk.id;
                      return (
                        <button
                          key={bk.id}
                          type="button"
                          onClick={() => {
                            setOrderType('Room Service');
                            setSelectedBookingId(bk.id);
                            setRoomServiceRoomNumber('');
                          }}
                          className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                            active
                              ? 'border-2 border-[color:var(--ds-primary,#17120F)] bg-amber-50/70 shadow-2xs'
                              : 'border-slate-200 hover:border-amber-400 bg-slate-50/50'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs font-extrabold text-slate-900">
                            <span>Room {bk.roomNumbers.join(', ')}</span>
                            <span className="text-[10px] font-mono text-amber-800">
                              #{bk.bookingNo}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 truncate mt-0.5">
                            {bk.customerName}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* LEFT TAB A: TABLES */}
            {posCapabilities.inHouseRestaurantAvailable && leftColTab === 'tables' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 px-0.5">
                  <span>Click table to load/edit order or bill</span>
                  <button
                    type="button"
                    onClick={() => onSubTabChange('tables')}
                    className="text-amber-700 hover:underline cursor-pointer"
                  >
                    Manage Tables →
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 max-h-[540px] overflow-y-auto pr-0.5">
                  {tableConfigs.map((tbl) => {
                    const live = getTableLiveStatus(tbl.tableNumber);
                    const isSelected = orderType === 'Dine In' && tableNumber === tbl.tableNumber;
                    const badgeCls =
                      live.status === 'Occupied'
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : live.status === 'Billing'
                        ? 'bg-blue-100 text-blue-900 border-blue-300'
                        : live.status === 'Reserved'
                        ? 'bg-purple-100 text-purple-900 border-purple-300'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200';
                    return (
                      <div
                        key={tbl.tableNumber}
                        onClick={() => {
                          if (live.openCheck && live.openCheck.orders.length > 0) {
                            handleLoadOrderIntoTicket(
                              live.openCheck.orders[live.openCheck.orders.length - 1]
                            );
                            return;
                          }
                          if (editingOrder) {
                            setCart([]);
                            resetBillingState();
                          }
                          setOrderType('Dine In');
                          setTableNumber(tbl.tableNumber);
                          if (live.reservation) {
                            setCustomerNameInput(live.reservation.guestOrGroupName);
                            setCustomerPhoneInput(live.reservation.mobile || '');
                            setDineInPax(live.reservation.pax || tbl.capacity);
                          }
                        }}
                        className={`p-2.5 rounded-xl border text-left cursor-pointer transition space-y-1 ${
                          isSelected
                            ? 'border-2 border-slate-900 bg-amber-50/50 shadow-xs'
                            : 'border-slate-200 hover:border-amber-400 bg-slate-50/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-extrabold text-xs text-slate-900">{tbl.tableNumber}</span>
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${badgeCls}`}>
                            {live.status}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {tbl.floor} • {tbl.capacity} Seats
                        </div>
                        {live.openCheck && (
                          <div className="pt-1 border-t border-slate-200/70 space-y-1 text-[10px]">
                            <div className="font-extrabold text-rose-700">
                              Due {formatCurrency(live.openCheck.due)}
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleLoadOrderIntoTicket(
                                    live.openCheck!.orders[live.openCheck!.orders.length - 1]
                                  );
                                }}
                                className="flex-1 py-0.5 px-1.5 rounded border border-amber-300 bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-[9px] inline-flex items-center justify-center gap-0.5 cursor-pointer"
                              >
                                <Pencil className="w-2.5 h-2.5" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSettleTable(tbl.tableNumber);
                                  setSettleMode('Cash');
                                  setSettleAmount('');
                                }}
                                className="flex-1 py-0.5 px-1.5 rounded bg-slate-900 text-amber-400 font-bold text-[9px] cursor-pointer"
                              >
                                Settle
                              </button>
                            </div>
                          </div>
                        )}
                        {live.reservation && !live.openCheck && (
                          <div className="text-[9.5px] font-semibold text-purple-800 truncate">
                            Res: {live.reservation.guestOrGroupName} ({live.reservation.pax}p)
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* LEFT TAB B: RUNNING ORDERS & HELD CHECKS */}
            {leftColTab === 'orders' && (
              <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-0.5 text-xs">
                <input
                  type="text"
                  value={leftOrderSearch}
                  onChange={(e) => setLeftOrderSearch(e.target.value)}
                  placeholder="Search table, room, guest or KOT..."
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                />

                {/* Held Bills */}
                {heldOrdersList.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-extrabold uppercase text-purple-800">
                      Held Checks ({heldOrdersList.length})
                    </div>
                    {heldOrdersList.map((h) => (
                      <div key={h.id} className="p-2.5 rounded-xl border border-purple-200 bg-purple-50/50 space-y-1">
                        <div className="flex justify-between font-bold text-slate-900">
                          <span>{h.orderNumber} • {h.tableNumber || h.orderType}</span>
                          <span>{formatCurrency(h.grandTotal)}</span>
                        </div>
                        <div className="text-[10px] text-slate-600 truncate">
                          {h.customerName} — {h.items.map((i) => `${i.name} x${i.qty}`).join(', ')}
                        </div>
                        <div className="flex gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => handleResumeHeldOrder(h)}
                            className="flex-1 py-1 rounded-lg bg-purple-700 text-white font-bold text-[10px] cursor-pointer"
                          >
                            Resume / Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setVoidModalOrder(h);
                              setVoidReasonInput('Discarded held check');
                            }}
                            className="px-2 py-1 rounded-lg border border-rose-200 text-rose-700 font-bold text-[10px] cursor-pointer"
                          >
                            Discard
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Open Table Checks (shown when In-House Café / Restaurant is ON) */}
                {posCapabilities.inHouseRestaurantAvailable && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-extrabold uppercase text-amber-800">
                      Running Table Checks ({openChecks.length})
                    </div>
                    {openChecks
                      .filter(
                        (g) =>
                          !leftOrderSearch.trim() ||
                          g.table.toLowerCase().includes(leftOrderSearch.toLowerCase()) ||
                          g.orders.some((o) =>
                            o.customerName.toLowerCase().includes(leftOrderSearch.toLowerCase())
                          )
                      )
                      .map((g) => (
                        <div key={g.table} className="p-2.5 rounded-xl border border-amber-200 bg-amber-50/40 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-slate-900">
                              Table {g.table} ({g.orders.length} KOT{g.orders.length > 1 ? 's' : ''})
                            </span>
                            <span className="font-extrabold text-rose-700">Due {formatCurrency(g.due)}</span>
                          </div>
                          <div className="text-[10px] text-slate-600">
                            {g.orders.flatMap((o) => o.items).map((i) => `${i.name} x${i.qty}`).join(', ')}
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            <button
                              type="button"
                              onClick={() => handleLoadOrderIntoTicket(g.orders[g.orders.length - 1])}
                              className="py-1 rounded-lg border border-amber-300 bg-amber-100 hover:bg-amber-200 font-bold text-[10px] text-amber-950 inline-flex items-center justify-center gap-0.5 cursor-pointer"
                            >
                              <Pencil className="w-2.5 h-2.5" /> Edit
                            </button>
                            {posCapabilities.kotEnabled && (
                              <button
                                type="button"
                                onClick={() => {
                                  setCart([]);
                                  resetBillingState();
                                  setOrderType('Dine In');
                                  setTableNumber(g.table);
                                }}
                                className="py-1 rounded-lg border border-slate-300 bg-white font-bold text-[10px] text-slate-800 cursor-pointer"
                              >
                                + Supp. KOT
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setSettleTable(g.table);
                                setSettleMode('Cash');
                                setSettleAmount('');
                              }}
                              className="py-1 rounded-lg bg-slate-900 text-amber-400 font-bold text-[10px] cursor-pointer"
                            >
                              Settle
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}

                {/* Recent Active Kitchen / Takeaway / Room Service Orders */}
                <div className="space-y-1.5 pt-1">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">
                    {posCapabilities.inHouseRestaurantAvailable
                      ? 'Live Order Progress'
                      : 'Room Service Orders'}
                  </div>
                  {orders
                    .filter(
                      (o) =>
                        !o.isHeld &&
                        (posCapabilities.inHouseRestaurantAvailable ||
                          o.orderType === 'Room Service') &&
                        (!leftOrderSearch.trim() ||
                          o.orderNumber.toLowerCase().includes(leftOrderSearch.toLowerCase()) ||
                          o.customerName.toLowerCase().includes(leftOrderSearch.toLowerCase()) ||
                          String(o.tableNumber || o.roomNumber || '')
                            .toLowerCase()
                            .includes(leftOrderSearch.toLowerCase()))
                    )
                    .slice(0, 8)
                    .map((ord) => {
                      const st = getLiveOrderStageLabel(ord);
                      return (
                        <div key={ord.id} className="p-2 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-slate-900 text-[11px]">
                              {ord.kotNumber || ord.orderNumber} • {ord.roomName || (ord.tableNumber ? `Table ${ord.tableNumber}` : ord.orderType)}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${st.color}`}>{st.label}</span>
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-slate-500">
                            <span>{ord.customerName}</span>
                            <span className="font-bold text-slate-800">{formatCurrency(ord.grandTotal)}</span>
                          </div>
                          <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-200/60 text-[10px]">
                            <button
                              type="button"
                              onClick={() => setPrintingFoodOrder(ord)}
                              className="font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              Print Bill
                            </button>
                            <div className="flex items-center gap-1">
                              {ord.kotStatus !== 'Cancelled' && (
                                <button
                                  type="button"
                                  onClick={() => handleLoadOrderIntoTicket(ord)}
                                  className="px-2 py-0.5 rounded border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold inline-flex items-center gap-0.5 cursor-pointer"
                                >
                                  <Pencil className="w-2.5 h-2.5" /> Edit
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setOrderPaymentModal(ord);
                                  setOrderPayAmtInput(ord.balanceDue ?? (ord.grandTotal - (ord.amountPaid || 0)));
                                  setOrderPayCashTendered('');
                                  setOrderPayUpiUtr('');
                                  setOrderPayUpiVerified(false);
                                }}
                                className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                              >
                                {(ord.balanceDue ?? 0) > 0 ? `Settle (₹${ord.balanceDue})` : 'Payments'}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* LEFT TAB C: ADVANCE RESTAURANT BOOKINGS */}
            {posCapabilities.inHouseRestaurantAvailable && leftColTab === 'bookings' && (
              <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-0.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Upcoming Table Bookings</span>
                  <button
                    type="button"
                    onClick={() => onSubTabChange('advance_booking')}
                    className="px-2 py-1 rounded-lg bg-amber-500 text-slate-950 font-bold text-[10px] cursor-pointer"
                  >
                    + New / Manage
                  </button>
                </div>
                {posAdvanceBookings.filter((b) => b.status !== 'Cancelled').length === 0 ? (
                  <div className="py-6 text-center text-slate-400 text-[11px]">
                    No advance restaurant bookings yet. Click + New / Manage to schedule a table or banquet reservation.
                  </div>
                ) : (
                  posAdvanceBookings
                    .filter((b) => b.status !== 'Cancelled')
                    .map((adv) => (
                      <div key={adv.id} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-slate-900">{adv.guestOrGroupName}</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setPendingEditAdvanceId(adv.id);
                                onSubTabChange('advance_booking');
                              }}
                              className="px-1.5 py-0.5 rounded border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[9.5px] font-bold inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <Pencil className="w-2.5 h-2.5" /> Edit
                            </button>
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[9.5px] font-bold">
                              {adv.status}
                            </span>
                          </div>
                        </div>
                        <div className="text-[10px] text-slate-600">
                          {adv.eventDate} {adv.eventTime ? `at ${adv.eventTime}` : ''} • {adv.pax} Pax
                          {(adv as any).tableNumber ? ` • Table ${(adv as any).tableNumber}` : ''}
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono">
                          <span className="text-emerald-700 font-bold">Deposit: ₹{adv.advanceAmount || 0}</span>
                          <span className="text-slate-700">Est: ₹{adv.totalAmount || 0}</span>
                        </div>
                        {adv.status !== 'Completed' && (
                          <button
                            type="button"
                            onClick={() => handleConvertAdvanceToLive(adv)}
                            className="w-full py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-[10.5px] cursor-pointer"
                          >
                            Seat Guest &amp; Load Live Order →
                          </button>
                        )}
                      </div>
                    ))
                )}
              </div>
            )}
          </div>
    </>
  );
};
