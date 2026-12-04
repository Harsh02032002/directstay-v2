import React from 'react';
import { CheckCircle2, ShoppingBag, Plus, X, Trash2 } from 'lucide-react';
import { useHousekeepingView } from '../context';

export const RoomForChecklistSection: React.FC = () => {
  const {
    rooms,
    bookings,
    laundryItems,
    inventoryProducts,
    selectedRoomForChecklist,
    setSelectedRoomForChecklist,
    checklistItems,
    setChecklistItems,
    checklistNotes,
    setChecklistNotes,
    assignedStaffInput,
    setAssignedStaffInput,
    checklistSupplyProductId,
    setChecklistSupplyProductId,
    checklistSupplyQty,
    setChecklistSupplyQty,
    isNewLaundryModalOpen,
    setIsNewLaundryModalOpen,
    customClothName,
    setCustomClothName,
    customClothRate,
    setCustomClothRate,
    customClothQty,
    setCustomClothQty,
    saveCustomClothToMaster,
    setSaveCustomClothToMaster,
    laundrySupplyProductId,
    setLaundrySupplyProductId,
    laundrySupplyQty,
    setLaundrySupplyQty,
    newLaundryOrder,
    setNewLaundryOrder,
    availableStaffList,
    getActiveStayForRoom,
    handleSaveChecklist,
    handleAddLaundryOrderItem,
    handleAddCustomClothToOrder,
    handleUpdateOrderItemName,
    handleUpdateOrderItemRate,
    handleUpdateOrderItemQty,
    calculateNewOrderTotal,
    handleCreateLaundryOrder,
  } = useHousekeepingView();
  return (
    <>
{selectedRoomForChecklist && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-luxury-brown-200 space-y-5">
            <div className="flex justify-between items-center border-b border-luxury-brown-100 pb-3">
              <h3 className="font-serif font-bold text-xl text-luxury-brown-950 flex items-center gap-2">
                <CheckCircle2 className="w-6 h-6 text-luxury-gold-600" /> Room #{selectedRoomForChecklist.number} Cleaning Checklist
              </h3>
              <button onClick={() => setSelectedRoomForChecklist(null)} className="text-luxury-brown-400 hover:text-luxury-brown-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-bold text-luxury-brown-800">Assign / Executing Staff:</label>
              <select
                value={assignedStaffInput}
                onChange={e => setAssignedStaffInput(e.target.value)}
                className="w-full p-2.5 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl text-xs font-medium focus:outline-none"
              >
                {availableStaffList.map(s => (
                  <option key={s.id} value={s.name}>{s.name} ({s.designation})</option>
                ))}
              </select>

              <p className="text-xs font-bold text-luxury-brown-800 pt-2">Standard Operational Steps:</p>
              <div className="space-y-2 bg-luxury-beige-50/50 p-3 rounded-xl border border-luxury-brown-100">
                {Object.keys(checklistItems).map(item => (
                  <label key={item} className="flex items-center gap-3 p-1.5 cursor-pointer text-xs font-medium text-luxury-brown-900">
                    <input
                      type="checkbox"
                      checked={checklistItems[item]}
                      onChange={e => setChecklistItems({ ...checklistItems, [item]: e.target.checked })}
                      className="w-4 h-4 rounded accent-luxury-brown-950"
                    />
                    <span>{item}</span>
                  </label>
                ))}
              </div>

              {inventoryProducts.length > 0 && (
                <div className="bg-luxury-beige-50/70 border border-luxury-brown-100 rounded-xl p-3 space-y-2 text-xs">
                  <span className="font-bold text-luxury-brown-900 block">Optional Inventory Supply Consumption:</span>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <select
                        value={checklistSupplyProductId}
                        onChange={e => setChecklistSupplyProductId(e.target.value)}
                        className="w-full p-2 bg-white border border-luxury-brown-200 rounded-lg text-xs"
                      >
                        <option value="">-- No Supply Deducted --</option>
                        {inventoryProducts.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.currentStock} {p.unit} in stock)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <input
                        type="number"
                        min="1"
                        disabled={!checklistSupplyProductId}
                        value={checklistSupplyQty}
                        onChange={e => setChecklistSupplyQty(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full p-2 bg-white border border-luxury-brown-200 rounded-lg text-xs text-center font-mono disabled:opacity-50"
                        placeholder="Qty"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-luxury-brown-800 mb-1">Housekeeping Remarks / Observations:</label>
                <textarea
                  value={checklistNotes}
                  onChange={e => setChecklistNotes(e.target.value)}
                  placeholder="e.g. Broken towel rack reported, carpets vacuumed..."
                  className="w-full p-2.5 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl text-xs font-medium focus:outline-none"
                  rows={3}
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-luxury-brown-100">
              <button onClick={() => setSelectedRoomForChecklist(null)} className="px-4 py-2 bg-luxury-beige-100 text-luxury-brown-700 font-bold text-xs rounded-xl">
                Cancel
              </button>
              <button onClick={handleSaveChecklist} className="px-6 py-2 bg-luxury-brown-950 text-white font-bold text-xs rounded-xl shadow-sm hover:bg-luxury-brown-800">
                Complete Cleaning Checklist ✓
              </button>
            </div>
          </div>
        </div>
      )}
{/* 2. New Laundry Order Modal */}
{isNewLaundryModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-luxury-brown-200 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-luxury-brown-100 pb-3">
              <h3 className="font-serif font-bold text-xl text-luxury-brown-950 flex items-center gap-2">
                <ShoppingBag className="w-6 h-6 text-purple-600" /> New Laundry Service Order
              </h3>
              <button onClick={() => setIsNewLaundryModalOpen(false)} className="text-luxury-brown-400 hover:text-luxury-brown-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs font-medium text-luxury-brown-800">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-luxury-brown-950 mb-1">Order Type</label>
                  <select
                    value={newLaundryOrder.orderType}
                    onChange={e => setNewLaundryOrder({ ...newLaundryOrder, orderType: e.target.value as any })}
                    className="w-full p-2.5 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl focus:outline-none font-bold text-luxury-brown-950"
                  >
                    <option value="Guest Laundry">Guest Laundry</option>
                    <option value="Hotel Linen Laundry">Hotel Linen Laundry</option>
                  </select>
                </div>
                {newLaundryOrder.orderType === 'Guest Laundry' && (
                  <div>
                    <label className="block font-bold text-luxury-brown-950 mb-1">Select Occupied Room #</label>
                    <select
                      value={newLaundryOrder.roomNumber}
                      onChange={e => {
                        const roomNum = e.target.value;
                        const activeStay = getActiveStayForRoom(roomNum);
                        const activeBooking = bookings.find(b => b.roomNumber === roomNum && (b.status === 'Checked-In' || b.status === 'Confirmed'));
                        setNewLaundryOrder({
                          ...newLaundryOrder,
                          roomNumber: roomNum,
                          guestName: activeStay?.guestName || activeBooking?.guestName || `Guest Room #${roomNum}`
                        });
                      }}
                      className="w-full p-2.5 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl focus:outline-none"
                    >
                      <option value="">Select Room...</option>
                      {rooms.map(r => {
                        const stay = getActiveStayForRoom(r.number);
                        return (
                          <option key={r.id} value={r.number}>
                            Room #{r.number} — {stay ? `${stay.guestName} (Active Stay)` : r.status}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}
              </div>

              {/* Items Selection & Auto Price Calculation */}
              <div className="space-y-3">
                <label className="block font-bold text-luxury-brown-950">Add Garments / Linen Items (Auto Price × Qty Calculation):</label>
                <div className="flex flex-wrap gap-1.5 p-2 bg-luxury-beige-50/50 rounded-xl border border-luxury-brown-100 max-h-32 overflow-y-auto">
                  {laundryItems
                    .filter(i => newLaundryOrder.orderType === 'Guest Laundry' ? i.category !== 'Hotel Linen' : i.category === 'Hotel Linen')
                    .map(item => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleAddLaundryOrderItem(item.id)}
                        className="px-2.5 py-1.5 bg-white hover:bg-luxury-gold-100 border border-luxury-brown-200 rounded-lg text-xs font-bold text-luxury-brown-900 transition flex items-center gap-1 shadow-2xs cursor-pointer"
                      >
                        <Plus className="w-3 h-3 text-luxury-gold-600" /> {item.name} (₹{item.price})
                      </button>
                    ))}
                </div>

                {/* Admin Custom Cloth Type & Rate Input */}
                <div className="p-3 bg-luxury-beige-50/80 border border-luxury-brown-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-luxury-brown-950">
                      Or Enter Custom Cloth Type & Rate Manually:
                    </span>
                    <label className="flex items-center gap-1.5 text-[10px] font-semibold text-luxury-brown-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={saveCustomClothToMaster}
                        onChange={e => setSaveCustomClothToMaster(e.target.checked)}
                        className="rounded accent-luxury-brown-950"
                      />
                      Save to Rate Card for future
                    </label>
                  </div>
                  <div className="grid grid-cols-12 gap-2 items-end">
                    <div className="col-span-5">
                      <label className="block text-[10px] font-bold text-luxury-brown-700 uppercase mb-0.5">Type of Cloth *</label>
                      <input
                        type="text"
                        placeholder="e.g. Saree, Suit, Jeans, Kurta..."
                        value={customClothName}
                        onChange={e => setCustomClothName(e.target.value)}
                        className="w-full p-2 bg-white border border-luxury-brown-200 rounded-lg text-xs font-bold text-luxury-brown-950 focus:outline-none focus:border-luxury-gold-500"
                      />
                    </div>
                    <div className="col-span-3">
                      <label className="block text-[10px] font-bold text-luxury-brown-700 uppercase mb-0.5">Rate (₹) *</label>
                      <input
                        type="number"
                        min="0"
                        placeholder="₹ Rate"
                        value={customClothRate}
                        onChange={e => setCustomClothRate(e.target.value)}
                        className="w-full p-2 bg-white border border-luxury-brown-200 rounded-lg text-xs font-bold text-luxury-brown-950 focus:outline-none focus:border-luxury-gold-500"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[10px] font-bold text-luxury-brown-700 uppercase mb-0.5">Qty</label>
                      <input
                        type="number"
                        min="1"
                        value={customClothQty}
                        onChange={e => setCustomClothQty(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-full p-2 bg-white border border-luxury-brown-200 rounded-lg text-xs font-bold text-center text-luxury-brown-950 focus:outline-none"
                      />
                    </div>
                    <div className="col-span-2">
                      <button
                        type="button"
                        onClick={handleAddCustomClothToOrder}
                        className="w-full py-2 px-2 bg-luxury-brown-950 hover:bg-luxury-brown-800 text-luxury-gold-400 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Selected Items Table */}
              {newLaundryOrder.items.length > 0 && (
                <div className="border border-luxury-brown-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-luxury-beige-100 text-[10px] uppercase font-bold text-luxury-brown-800">
                        <th className="p-2">Item (Cloth Type)</th>
                        <th className="p-2">Rate (₹)</th>
                        <th className="p-2">Qty</th>
                        <th className="p-2">Total</th>
                        <th className="p-2"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-luxury-brown-100">
                      {newLaundryOrder.items.map((lineItem) => {
                        const master = laundryItems.find(i => i.id === lineItem.itemId);
                        const itemName = lineItem.name !== undefined ? lineItem.name : (master?.name || '');
                        const rate = lineItem.unitPrice !== undefined ? lineItem.unitPrice : (master?.price || 0);
                        const lineTotal = rate * lineItem.quantity;
                        return (
                          <tr key={lineItem.itemId} className="bg-white">
                            <td className="p-2">
                              <input
                                type="text"
                                value={itemName}
                                onChange={e => handleUpdateOrderItemName(lineItem.itemId, e.target.value)}
                                className="w-full p-1 border border-luxury-brown-200 rounded font-bold text-luxury-brown-950 text-xs focus:outline-none focus:border-luxury-gold-500"
                              />
                            </td>
                            <td className="p-2">
                              <div className="flex items-center gap-1">
                                <span className="text-luxury-brown-600 font-bold">₹</span>
                                <input
                                  type="number"
                                  min="0"
                                  value={rate}
                                  onChange={e => handleUpdateOrderItemRate(lineItem.itemId, parseFloat(e.target.value) || 0)}
                                  className="w-20 p-1 border border-luxury-brown-200 rounded font-bold text-luxury-brown-950 text-xs focus:outline-none focus:border-luxury-gold-500"
                                />
                              </div>
                            </td>
                            <td className="p-2">
                              <input
                                type="number"
                                min="1"
                                value={lineItem.quantity}
                                onChange={e => handleUpdateOrderItemQty(lineItem.itemId, parseInt(e.target.value) || 0)}
                                className="w-16 p-1 border border-luxury-brown-200 rounded text-center font-bold"
                              />
                            </td>
                            <td className="p-2 font-bold text-luxury-gold-800">₹{lineTotal}</td>
                            <td className="p-2 text-right">
                              <button
                                type="button"
                                onClick={() => handleUpdateOrderItemQty(lineItem.itemId, 0)}
                                className="text-red-500 hover:text-red-700 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <div className="bg-luxury-brown-950 text-white p-3 flex justify-between items-center font-serif font-bold">
                    <span>Total Laundry Bill Amount:</span>
                    <span className="text-lg text-luxury-gold-400">₹{calculateNewOrderTotal()}</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-luxury-brown-950 mb-1">Payment Status</label>
                  <select
                    value={newLaundryOrder.paymentStatus}
                    onChange={e => setNewLaundryOrder({ ...newLaundryOrder, paymentStatus: e.target.value as any })}
                    className="w-full p-2 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl"
                  >
                    <option value="Billed to Room">Billed to Room</option>
                    <option value="Paid">Paid Immediately</option>
                    <option value="Pending">Pending</option>
                    <option value="Complimentary">Complimentary (₹0)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-luxury-brown-950 mb-1">Initial Delivery Status</label>
                  <select
                    value={newLaundryOrder.deliveryStatus}
                    onChange={e => setNewLaundryOrder({ ...newLaundryOrder, deliveryStatus: e.target.value as any })}
                    className="w-full p-2 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl"
                  >
                    <option value="In Wash">In Wash</option>
                    <option value="Ironing">Ironing</option>
                    <option value="Ready for Delivery">Ready for Delivery</option>
                    <option value="Delivered">Delivered</option>
                  </select>
                </div>
              </div>

              {inventoryProducts.length > 0 && (
                <div className="bg-luxury-beige-50/70 border border-luxury-brown-100 rounded-xl p-3 space-y-2 text-xs">
                  <span className="font-bold text-luxury-brown-900 block">Optional Inventory Supply Consumption (Detergent / Packaging):</span>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <select
                        value={laundrySupplyProductId}
                        onChange={e => setLaundrySupplyProductId(e.target.value)}
                        className="w-full p-2 bg-white border border-luxury-brown-200 rounded-lg text-xs"
                      >
                        <option value="">-- No Supply Deducted --</option>
                        {inventoryProducts.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.currentStock} {p.unit} in stock)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <input
                        type="number"
                        min="1"
                        disabled={!laundrySupplyProductId}
                        value={laundrySupplyQty}
                        onChange={e => setLaundrySupplyQty(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full p-2 bg-white border border-luxury-brown-200 rounded-lg text-xs text-center font-mono disabled:opacity-50"
                        placeholder="Qty"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-luxury-brown-100">
              <button onClick={() => setIsNewLaundryModalOpen(false)} className="px-4 py-2 bg-luxury-beige-100 text-luxury-brown-700 font-bold text-xs rounded-xl">
                Cancel
              </button>
              <button onClick={handleCreateLaundryOrder} className="px-6 py-2 bg-purple-900 text-white font-bold text-xs rounded-xl shadow-sm hover:bg-purple-800">
                Create Order & Bill ₹{calculateNewOrderTotal()} ✓
              </button>
            </div>
          </div>
        </div>
      )}
{/* 3. Register Found Item Modal */}
    </>
  );
};
