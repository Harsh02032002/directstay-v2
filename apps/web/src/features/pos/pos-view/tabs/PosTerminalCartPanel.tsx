import React from 'react';
import { ShoppingBag, Trash2, Calendar, Receipt, RotateCcw, ChefHat, CheckSquare, Pause } from 'lucide-react';
import { usePosView } from '../context';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export const PosTerminalCartPanel: React.FC = () => {
  const {
    orders,
    staff,
    tables,
    cart,
    orderType,
    setOrderType,
    tableNo,
    setTableNo,
    assignedWaiter,
    setAssignedWaiter,
    selectedRoomNumber,
    guestName,
    setGuestName,
    customerPhone,
    setCustomerPhone,
    deliveryAddress,
    setDeliveryAddress,
    appliedCoupon,
    setAppliedCoupon,
    couponCodeInput,
    setCouponCodeInput,
    activeOrderId,
    applyGstOnOrder,
    setApplyGstOnOrder,
    orderDateInput,
    setOrderDateInput,
    orderTimeInput,
    setOrderTimeInput,
    checkedInGuests,
    cartSubtotal,
    totalDiscountAmount,
    cartTax,
    cartGrandTotal,
    handleUpdateCartItemQuantity,
    handleRemoveFromCart,
    handleUpdateCartItemPrice,
    handleClearCart,
    handleRoomSelect,
    handleApplyCoupon,
    handleSaveOrder,
    handleSendKot,
    handleHoldOrder,
    handleOpenSettlementModal,
  } = usePosView();
  return (
    <>
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              {/* Order Header & Type Selector */}
              <div className="space-y-3 pb-3 border-b border-slate-200">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="font-extrabold text-slate-800 text-base">Current POS Ticket</h3>
                    <p className="text-[11px] text-slate-500">
                      {activeOrderId ? `Editing Active Order #${orders.find(o => o.id === activeOrderId)?.orderNumber}` : 'New Order'}
                    </p>
                  </div>

                  {activeOrderId && (
                    <button
                      onClick={handleClearCart}
                      className="text-xs text-rose-600 font-bold hover:underline flex items-center space-x-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>New Ticket</span>
                    </button>
                  )}
                </div>

                {/* Order Type Selector */}
                <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                  {(['Dine In', 'Room Service', 'Takeaway', 'Delivery', 'Room Charge', 'Walk In'] as const).map(type => (
                    <button
                      key={type}
                      onClick={() => setOrderType(type)}
                      className={`py-1.5 rounded-lg text-[11px] transition-all ${
                        orderType === type
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>

                {/* Guest / Customer Details (Visible across ALL Order Types) */}
                <div className="p-2.5 bg-amber-50/60 border border-amber-200/80 rounded-xl space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-800 uppercase tracking-wider text-[10px]">
                      Guest / Customer Identification
                    </span>
                    {selectedRoomNumber && (
                      <span className="px-2 py-0.5 bg-purple-100 text-purple-800 rounded-full text-[10px] font-bold">
                        Room {selectedRoomNumber} Linked
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="font-semibold text-slate-600 block mb-0.5">
                      {orderType === 'Room Charge' || orderType === 'Room Service'
                        ? 'Select Checked-In Guest Room *:'
                        : 'Link Checked-In Room Guest (Optional):'}
                    </label>
                    <select
                      value={selectedRoomNumber}
                      onChange={e => handleRoomSelect(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                    >
                      <option value="">
                        {checkedInGuests.length > 0
                          ? '-- Outside / Walk-in Customer (Or Select Checked-in Room) --'
                          : '-- No Active Checked-in Rooms (Enter Customer Name Below) --'}
                      </option>
                      {checkedInGuests.map(g => (
                        <option key={g.id} value={g.roomNumber}>
                          Room {g.roomNumber} — {g.guestName} ({g.mobile || 'No Phone'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="font-semibold text-slate-600 block mb-0.5">Guest / Customer Name:</label>
                      <input
                        type="text"
                        placeholder="e.g. Rahul Sharma"
                        value={guestName}
                        onChange={e => setGuestName(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-600 block mb-0.5">Mobile Number:</label>
                      <input
                        type="text"
                        placeholder="e.g. 9876543210"
                        value={customerPhone}
                        onChange={e => setCustomerPhone(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Back-Dated Food Bill Date & Time Section */}
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px] flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-amber-600" /> Bill / Order Date & Time (Back-Date Allowed)
                    </span>
                    {orderDateInput !== getTodayIst() && (
                      <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full text-[9px] font-bold border border-amber-300">
                        Back-Dated Entry
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">Order Date:</label>
                      <input
                        type="date"
                        value={orderDateInput}
                        onChange={e => setOrderDateInput(e.target.value)}
                        className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">Order Time:</label>
                      <input
                        type="time"
                        value={orderTimeInput}
                        onChange={e => setOrderTimeInput(e.target.value)}
                        className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Dynamic Inputs based on Order Type */}
                {orderType === 'Dine In' && (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="font-semibold text-slate-600 block mb-0.5">Select Table:</label>
                      <select
                        value={tableNo}
                        onChange={e => setTableNo(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                      >
                        {tables.map(t => (
                          <option key={t.id} value={t.tableNumber}>
                            {t.tableNumber} ({t.floor} - {t.status})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="font-semibold text-slate-600 block mb-0.5">Assigned Waiter:</label>
                      <select
                        value={assignedWaiter}
                        onChange={e => setAssignedWaiter(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                      >
                        {staff.filter(s => s.role === 'Waiter' || s.role === 'Staff' || s.role === 'Manager').length > 0
                          ? staff.map(s => <option key={s.id} value={s.name}>{s.name}</option>)
                          : [
                              <option key="w1" value="Ramesh Kumar">Ramesh Kumar</option>,
                              <option key="w2" value="Priya Sharma">Priya Sharma</option>,
                              <option key="w3" value="Vikram Singh">Vikram Singh</option>
                            ]}
                      </select>
                    </div>
                  </div>
                )}

                {orderType === 'Delivery' && (
                  <div className="space-y-2 text-xs">
                    <input
                      type="text"
                      placeholder="Delivery Address"
                      value={deliveryAddress}
                      onChange={e => setDeliveryAddress(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  </div>
                )}
              </div>

              {/* Cart Items List */}
              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {cart.length === 0 ? (
                  <div className="py-12 text-center text-slate-400 text-xs space-y-2">
                    <ShoppingBag className="w-8 h-8 mx-auto text-slate-300" />
                    <p>Ticket cart is empty.</p>
                    <p className="text-[11px] text-slate-600">Click items on the left to add to bill.</p>
                  </div>
                ) : (
                  cart.map(c => (
                    <div
                      key={c.cartId}
                      className="p-2.5 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-between text-xs space-x-2"
                    >
                      <div className="flex-1 space-y-0.5">
                        <div className="font-bold text-slate-800">{c.item.name}</div>
                        {c.selectedVariant && (
                          <div className="text-[10px] text-slate-500 font-semibold">Var: {c.selectedVariant}</div>
                        )}
                        {c.selectedAddons && c.selectedAddons.length > 0 && (
                          <div className="text-[10px] text-slate-500">Addons: {c.selectedAddons.join(', ')}</div>
                        )}
                        {c.selectedModifiers && c.selectedModifiers.length > 0 && (
                          <div className="text-[10px] text-rose-700 font-medium">Mods: {c.selectedModifiers.join(', ')}</div>
                        )}
                      </div>

                      <div className="flex items-center space-x-2">
                        {/* Editable Unit Price in Cart before/at KOT printing (Point 2) */}
                        <div className="flex flex-col items-end">
                          <div className="flex items-center space-x-0.5 bg-white border border-amber-300 rounded-lg px-1.5 py-0.5 shadow-2xs" title="Editable KOT food price (does not overwrite fixed menu price)">
                            <span className="text-[10px] font-bold text-amber-700">₹</span>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={c.unitPrice}
                              onChange={(e) => handleUpdateCartItemPrice(c.cartId, parseFloat(e.target.value) || 0)}
                              className="w-14 bg-transparent font-bold text-slate-900 text-xs text-right focus:outline-none"
                            />
                          </div>
                          {Math.abs(c.unitPrice - c.item.price) >= 0.5 && (
                            <span className="text-[9.5px] font-mono text-amber-700">
                              Menu: ₹{c.item.price}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center space-x-1 bg-white border border-slate-200 p-0.5 rounded-lg">
                          <button
                            onClick={() => handleUpdateCartItemQuantity(c.cartId, -1)}
                            className="w-5 h-5 flex items-center justify-center font-bold text-slate-700 hover:bg-slate-100 rounded"
                          >
                            -
                          </button>
                          <span className="w-5 text-center font-bold text-slate-900">{c.quantity}</span>
                          <button
                            onClick={() => handleUpdateCartItemQuantity(c.cartId, 1)}
                            className="w-5 h-5 flex items-center justify-center font-bold text-slate-700 hover:bg-slate-100 rounded"
                          >
                            +
                          </button>
                        </div>

                        <span className="font-black text-slate-900 w-16 text-right">₹{c.totalPrice.toFixed(2)}</span>

                        <button
                          onClick={() => handleRemoveFromCart(c.cartId)}
                          className="text-slate-400 hover:text-rose-600 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Coupon & Promo Code Section */}
              {cart.length > 0 && (
                <div className="pt-2 border-t border-slate-100 space-y-2 text-xs">
                  <div className="flex space-x-2">
                    <input
                      type="text"
                      placeholder="Promo Coupon Code (e.g. WELCOME10)"
                      value={couponCodeInput}
                      onChange={e => setCouponCodeInput(e.target.value)}
                      className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg uppercase text-xs focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                    <button
                      onClick={handleApplyCoupon}
                      className="px-3 py-1.5 bg-slate-900 text-white rounded-lg font-bold text-xs hover:bg-slate-800"
                    >
                      Apply
                    </button>
                  </div>

                  {appliedCoupon && (
                    <div className="p-2 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg flex justify-between items-center text-xs font-bold">
                      <span>Coupon {appliedCoupon.code} Applied</span>
                      <button onClick={() => setAppliedCoupon(null)} className="text-rose-600 hover:underline">
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Total Financial Summary & Workflow Action Controls */}
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <div className="space-y-1 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Guest / Customer:</span>
                  <span className="font-bold text-slate-900">
                    {guestName.trim() || (selectedRoomNumber ? `Room ${selectedRoomNumber} Guest` : 'Walk-in Guest')}
                    {selectedRoomNumber ? ` (Room ${selectedRoomNumber})` : ''}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span className="font-bold text-slate-800">₹{cartSubtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center py-1 gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-slate-700">Food GST Option:</span>
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[10px] font-bold">
                      <button
                        type="button"
                        onClick={() => setApplyGstOnOrder(true)}
                        className={`px-2 py-0.5 rounded-md transition cursor-pointer ${
                          applyGstOnOrder
                            ? 'bg-emerald-600 text-white shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        5% GST (2.5% CGST + 2.5% SGST)
                      </button>
                      <button
                        type="button"
                        onClick={() => setApplyGstOnOrder(false)}
                        className={`px-2 py-0.5 rounded-md transition cursor-pointer ${
                          !applyGstOnOrder
                            ? 'bg-amber-600 text-white shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Without GST (Exempt)
                      </button>
                    </div>
                  </div>
                  <span className="font-bold text-slate-800">
                    {applyGstOnOrder ? `₹${cartTax.toFixed(2)}` : '₹0.00'}
                  </span>
                </div>
                {applyGstOnOrder && cartTax > 0 && (
                  <div className="flex justify-between text-[10px] text-slate-500 font-medium pl-1">
                    <span>CGST (2.5%): ₹{(cartTax / 2).toFixed(2)}</span>
                    <span>SGST (2.5%): ₹{(cartTax / 2).toFixed(2)}</span>
                  </div>
                )}
                {totalDiscountAmount > 0 && (
                  <div className="flex justify-between text-rose-600 font-semibold">
                    <span>Discount:</span>
                    <span>-₹{totalDiscountAmount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between font-black text-slate-900 text-base pt-1.5 border-t border-slate-200">
                  <span>Grand Total:</span>
                  <span>₹{cartGrandTotal.toFixed(2)}</span>
                </div>
              </div>

              {/* POS Workflow Step Buttons */}
              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={handleSaveOrder}
                    disabled={cart.length === 0}
                    className="py-2.5 bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 rounded-xl text-xs font-bold shadow-xs flex items-center justify-center space-x-1"
                  >
                    <CheckSquare className="w-3.5 h-3.5 text-amber-400" />
                    <span>Save Order</span>
                  </button>

                  <button
                    onClick={handleSendKot}
                    disabled={cart.length === 0}
                    className="py-2.5 bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 rounded-xl text-xs font-bold shadow-xs flex items-center justify-center space-x-1"
                  >
                    <ChefHat className="w-3.5 h-3.5" />
                    <span>Send KOT</span>
                  </button>

                  <button
                    onClick={handleHoldOrder}
                    disabled={cart.length === 0}
                    className="py-2.5 bg-slate-100 text-slate-800 hover:bg-slate-200 disabled:opacity-50 rounded-xl text-xs font-bold flex items-center justify-center space-x-1 border border-slate-200"
                  >
                    <Pause className="w-3.5 h-3.5 text-slate-600" />
                    <span>Hold</span>
                  </button>
                </div>

                <button
                  onClick={() => handleOpenSettlementModal()}
                  disabled={cart.length === 0}
                  className="w-full py-3 bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 rounded-xl text-xs font-black shadow-md flex items-center justify-between px-4"
                >
                  <span className="flex items-center space-x-1.5">
                    <Receipt className="w-4 h-4" />
                    <span>Settle Bill & Generate Invoice</span>
                  </span>
                  <span>₹{cartGrandTotal.toFixed(2)}</span>
                </button>
              </div>
            </div>
          </div>
    </>
  );
};
