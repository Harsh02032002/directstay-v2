import React from 'react';
import { showToast } from '@directstay/shared/lib/toast';
import { Users, Settings, Plus, Trash2, Edit3, TrendingUp, UserCheck } from 'lucide-react';
import { useHousekeepingView } from '../context';

export const LaundrySection: React.FC = () => {
  const {
    laundryItems,
    onUpdateLaundryItems,
    laundryOrders,
    lostAndFoundItems,
    cleaningLogs,
    activeTab,
    laundrySubTab,
    setLaundrySubTab,
    laundryOrderFilter,
    setLaundryOrderFilter,
    setIsNewLaundryModalOpen,
    setIsEditingItemModal,
    setEditingItem,
    lostFoundTab,
    setLostFoundTab,
    setIsNewLostItemModalOpen,
    setSelectedItemForClaim,
    autoMarkDirtyOnCheckout,
    setAutoMarkDirtyOnCheckout,
    requireInspectionToClean,
    setRequireInspectionToClean,
    notifyGuestOnLaundryReady,
    setNotifyGuestOnLaundryReady,
    availableStaffList,
    totalLaundryOrders,
    totalLaundryRevenue,
    totalHkStaff,
    handleUpdateDeliveryStatus,
    handleUpdatePaymentStatus,
    handleSaveSettings,
  } = useHousekeepingView();
  return (
    <>
{activeTab === 'laundry' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-luxury-brown-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setLaundrySubTab('orders')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                  laundrySubTab === 'orders' ? 'bg-luxury-gold-500 text-luxury-brown-950 shadow-xs' : 'bg-luxury-beige-100 text-luxury-brown-700 hover:bg-luxury-beige-200'
                }`}
              >
                Laundry Orders ({laundryOrders.length})
              </button>
              <button
                onClick={() => setLaundrySubTab('master')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                  laundrySubTab === 'master' ? 'bg-luxury-gold-500 text-luxury-brown-950 shadow-xs' : 'bg-luxury-beige-100 text-luxury-brown-700 hover:bg-luxury-beige-200'
                }`}
              >
                Items & Pricing Master ({laundryItems.length})
              </button>
            </div>

            {laundrySubTab === 'orders' ? (
              <button
                onClick={() => setIsNewLaundryModalOpen(true)}
                className="px-4 py-2 bg-luxury-brown-950 hover:bg-luxury-brown-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition shadow-sm"
              >
                <Plus className="w-4 h-4 text-luxury-gold-400" /> New Laundry Order
              </button>
            ) : (
              <button
                onClick={() => {
                  setEditingItem({ id: '', name: '', price: 0, category: 'Guest Garment', unit: 'piece' });
                  setIsEditingItemModal(true);
                }}
                className="px-4 py-2 bg-luxury-brown-950 hover:bg-luxury-brown-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition shadow-sm"
              >
                <Plus className="w-4 h-4 text-luxury-gold-400" /> Add Laundry Item
              </button>
            )}
          </div>

          {/* LAUNDRY ORDERS SUB-VIEW */}
          {laundrySubTab === 'orders' && (
            <div className="space-y-4">
              <div className="flex gap-2">
                {(['ALL', 'Guest Laundry', 'Hotel Linen Laundry'] as const).map(f => (
                  <button
                    key={f}
                    onClick={() => setLaundryOrderFilter(f)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                      laundryOrderFilter === f ? 'bg-purple-600 text-white' : 'bg-white text-luxury-brown-700 border border-luxury-brown-200 hover:bg-luxury-beige-50'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              <div className="bg-white rounded-2xl border border-luxury-brown-100 shadow-sm overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-luxury-beige-50 border-b border-luxury-brown-100 text-[11px] uppercase font-bold text-luxury-brown-800">
                      <th className="p-3">Order #</th>
                      <th className="p-3">Type</th>
                      <th className="p-3">Room / Guest</th>
                      <th className="p-3">Items & Calculation</th>
                      <th className="p-3">Total</th>
                      <th className="p-3">Delivery Status</th>
                      <th className="p-3">Payment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-luxury-brown-100 text-xs text-luxury-brown-800">
                    {laundryOrders
                      .filter(o => laundryOrderFilter === 'ALL' || o.orderType === laundryOrderFilter)
                      .map(order => (
                        <tr key={order.id} className="hover:bg-luxury-beige-50/50">
                          <td className="p-3 font-mono font-bold text-luxury-brown-950">{order.orderNumber}</td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              order.orderType === 'Guest Laundry' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
                            }`}>
                              {order.orderType}
                            </span>
                          </td>
                          <td className="p-3">
                            {order.orderType === 'Guest Laundry' ? (
                              <div>
                                <p className="font-bold text-luxury-brown-950">Room #{order.roomNumber}</p>
                                <p className="text-[11px] text-luxury-brown-600">{order.guestName}</p>
                              </div>
                            ) : (
                              <span className="text-luxury-brown-600 font-medium">Hotel Linen Pool</span>
                            )}
                          </td>
                          <td className="p-3">
                            <div className="space-y-0.5 max-h-20 overflow-y-auto">
                              {order.items.map((item, idx) => (
                                <p key={idx} className="text-[11px] text-luxury-brown-700">
                                  {item.name} ₹{item.unitPrice} × {item.quantity} = <strong className="text-luxury-brown-950">₹{item.total}</strong>
                                </p>
                              ))}
                            </div>
                          </td>
                          <td className="p-3 font-serif font-black text-sm text-luxury-brown-950">₹{order.totalAmount}</td>
                          <td className="p-3">
                            <select
                              value={order.deliveryStatus}
                              onChange={(e) => handleUpdateDeliveryStatus(order.id, e.target.value)}
                              className={`py-1 px-2 rounded-lg text-[11px] font-bold border focus:outline-none ${
                                order.deliveryStatus === 'Delivered' ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-amber-100 text-amber-800 border-amber-300'
                              }`}
                            >
                              <option value="Pending">Pending</option>
                              <option value="In Wash">In Wash</option>
                              <option value="Ironing">Ironing</option>
                              <option value="Ready for Delivery">Ready for Delivery</option>
                              <option value="Delivered">Delivered</option>
                            </select>
                          </td>
                          <td className="p-3">
                            <select
                              value={order.paymentStatus}
                              onChange={(e) => handleUpdatePaymentStatus(order.id, e.target.value)}
                              className={`py-1 px-2 rounded-lg text-[11px] font-bold border focus:outline-none ${
                                order.paymentStatus === 'Paid' ? 'bg-emerald-100 text-emerald-800 border-emerald-300' :
                                order.paymentStatus === 'Billed to Room' ? 'bg-blue-100 text-blue-800 border-blue-300' :
                                order.paymentStatus === 'Complimentary' ? 'bg-teal-100 text-teal-800 border-teal-300' :
                                'bg-amber-100 text-amber-800 border-amber-300'
                              }`}
                            >
                              <option value="Pending">Pending</option>
                              <option value="Billed to Room">Billed to Room</option>
                              <option value="Paid">Paid</option>
                              <option value="Complimentary">Complimentary (₹0)</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* LAUNDRY ITEMS MASTER SUB-VIEW */}
          {laundrySubTab === 'master' && (
            <div className="bg-white rounded-2xl border border-luxury-brown-100 shadow-sm overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-luxury-beige-50 border-b border-luxury-brown-100 text-[11px] uppercase font-bold text-luxury-brown-800">
                    <th className="p-3">Garment / Linen Name</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Standard Price (₹)</th>
                    <th className="p-3">Billing Unit</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-100 text-xs text-luxury-brown-800 font-medium">
                  {laundryItems.map(item => (
                    <tr key={item.id} className="hover:bg-luxury-beige-50/50">
                      <td className="p-3 font-bold text-luxury-brown-950">{item.name}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded bg-luxury-beige-100 text-luxury-brown-800 font-bold text-[10px]">
                          {item.category}
                        </span>
                      </td>
                      <td className="p-3 font-serif font-bold text-sm text-luxury-gold-700">₹{item.price}</td>
                      <td className="p-3 text-luxury-brown-600">Per {item.unit}</td>
                      <td className="p-3 text-right space-x-2">
                        <button
                          onClick={() => { setEditingItem(item); setIsEditingItemModal(true); }}
                          className="p-1.5 text-luxury-brown-700 hover:text-luxury-brown-950 hover:bg-luxury-beige-100 rounded transition"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            onUpdateLaundryItems(laundryItems.filter(i => i.id !== item.id));
                            showToast(`Removed "${item.name}" from laundry pricing master.`, 'info');
                          }}
                          className="p-1.5 text-red-600 hover:text-red-800 hover:bg-red-50 rounded transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
{/* ========================================================================= */}
{/* 4. LOST & FOUND TAB */}
{/* ========================================================================= */}
{activeTab === 'lost_found' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-luxury-brown-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setLostFoundTab('active')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                  lostFoundTab === 'active' ? 'bg-luxury-gold-500 text-luxury-brown-950 shadow-xs' : 'bg-luxury-beige-100 text-luxury-brown-700 hover:bg-luxury-beige-200'
                }`}
              >
                Active Registered Items ({lostAndFoundItems.filter(i => i.status === 'Registered').length})
              </button>
              <button
                onClick={() => setLostFoundTab('claimed')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                  lostFoundTab === 'claimed' ? 'bg-luxury-gold-500 text-luxury-brown-950 shadow-xs' : 'bg-luxury-beige-100 text-luxury-brown-700 hover:bg-luxury-beige-200'
                }`}
              >
                Return History / Claimed ({lostAndFoundItems.filter(i => i.status !== 'Registered').length})
              </button>
            </div>

            <button
              onClick={() => setIsNewLostItemModalOpen(true)}
              className="px-4 py-2 bg-luxury-brown-950 hover:bg-luxury-brown-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition shadow-sm"
            >
              <Plus className="w-4 h-4 text-luxury-gold-400" /> Register Found Item
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {lostAndFoundItems
              .filter(item => lostFoundTab === 'active' ? item.status === 'Registered' : item.status !== 'Registered')
              .map(item => (
                <div key={item.id} className="bg-white rounded-2xl border border-luxury-brown-100 shadow-sm overflow-hidden flex flex-col justify-between">
                  <div>
                    {item.imagePath && (
                      <div className="h-40 w-full bg-luxury-beige-100 relative overflow-hidden">
                        <img src={item.imagePath} alt={item.itemName} className="w-full h-full object-cover" />
                        <span className="absolute top-2 right-2 px-2.5 py-1 rounded-full bg-black/70 text-white text-[10px] font-bold">
                          {item.category}
                        </span>
                      </div>
                    )}
                    <div className="p-4 space-y-2">
                      <div className="flex justify-between items-start">
                        <h4 className="font-serif font-bold text-lg text-luxury-brown-950">{item.itemName}</h4>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          item.status === 'Registered' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {item.status}
                        </span>
                      </div>
                      <p className="text-xs text-luxury-brown-600">
                        Found in: <strong className="text-luxury-brown-950">{item.locationFound}</strong> {item.roomNumber && `(Room #${item.roomNumber})`}
                      </p>
                      <p className="text-xs text-luxury-brown-600">
                        Found by: <strong className="text-luxury-brown-950">{item.foundByStaff}</strong> on <strong className="font-mono">{item.dateFound}</strong>
                      </p>
                      {item.description && (
                        <p className="text-xs text-luxury-brown-500 bg-luxury-beige-50 p-2 rounded-lg italic">
                          "{item.description}"
                        </p>
                      )}

                      {item.status === 'Claimed' && (
                        <div className="mt-3 pt-3 border-t border-luxury-brown-100 text-xs space-y-1 bg-emerald-50/50 p-2.5 rounded-xl">
                          <p className="text-emerald-900 font-bold">✓ Claimed by: {item.claimedByGuest}</p>
                          <p className="text-emerald-800 text-[11px]">Mobile: {item.claimGuestMobile} • Date: {item.claimDate}</p>
                          {item.returnNotes && <p className="text-emerald-700 text-[11px] italic">Notes: {item.returnNotes}</p>}
                        </div>
                      )}
                    </div>
                  </div>

                  {item.status === 'Registered' && (
                    <div className="p-4 pt-0">
                      <button
                        onClick={() => setSelectedItemForClaim(item)}
                        className="w-full py-2 bg-luxury-gold-500 hover:bg-luxury-gold-600 text-luxury-brown-950 rounded-xl text-xs font-bold transition shadow-xs flex items-center justify-center gap-1.5"
                      >
                        <UserCheck className="w-4 h-4" /> Guest Claim & Return Sign-off
                      </button>
                    </div>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}
{/* ========================================================================= */}
{/* 5. REPORTS TAB */}
{/* ========================================================================= */}
{activeTab === 'reports' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-luxury-brown-100 shadow-sm space-y-2">
              <span className="text-xs font-bold text-luxury-brown-600 uppercase tracking-wider">Total Rooms Cleaned</span>
              <p className="text-3xl font-serif font-black text-luxury-brown-950">{cleaningLogs.filter(l => l.status === 'Inspected' || l.status === 'Cleaned').length}</p>
              <span className="text-xs text-emerald-700 font-bold flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5" /> 98% Inspection Pass Rate</span>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-luxury-brown-100 shadow-sm space-y-2">
              <span className="text-xs font-bold text-luxury-brown-600 uppercase tracking-wider">Total Laundry Revenue</span>
              <p className="text-3xl font-serif font-black text-purple-950">₹{totalLaundryRevenue}</p>
              <span className="text-xs text-purple-700 font-bold">{totalLaundryOrders} processed batches</span>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-luxury-brown-100 shadow-sm space-y-2">
              <span className="text-xs font-bold text-luxury-brown-600 uppercase tracking-wider">Lost Items Recovery</span>
              <p className="text-3xl font-serif font-black text-emerald-900">
                {lostAndFoundItems.length > 0 ? Math.round((lostAndFoundItems.filter(i => i.status === 'Claimed').length / lostAndFoundItems.length) * 100) : 100}%
              </p>
              <span className="text-xs text-luxury-brown-600 font-medium">{lostAndFoundItems.filter(i => i.status === 'Claimed').length} of {lostAndFoundItems.length} returned safely</span>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-luxury-brown-100 shadow-sm space-y-2">
              <span className="text-xs font-bold text-luxury-brown-600 uppercase tracking-wider">Active HK Workforce</span>
              <p className="text-3xl font-serif font-black text-luxury-brown-950">{totalHkStaff}</p>
              <span className="text-xs text-luxury-brown-600 font-medium">Average turnaround: 22 mins/room</span>
            </div>
          </div>

          {/* Staff Performance Matrix Table */}
          <div className="bg-white rounded-2xl p-6 border border-luxury-brown-100 shadow-sm space-y-4">
            <h3 className="font-serif font-bold text-lg text-luxury-brown-950 flex items-center gap-2">
              <Users className="w-5 h-5 text-luxury-gold-600" /> Housekeeping Staff Performance Report
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-luxury-beige-50 border-b border-luxury-brown-100 text-[11px] uppercase font-bold text-luxury-brown-800">
                    <th className="p-3">Staff Member</th>
                    <th className="p-3">Designation</th>
                    <th className="p-3">Rooms Assigned</th>
                    <th className="p-3">Rooms Cleaned / Inspected</th>
                    <th className="p-3">Avg Duration</th>
                    <th className="p-3">Inspection Pass Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-100 text-xs text-luxury-brown-800 font-medium">
                  {availableStaffList.map((st, idx) => {
                    const assignedCount = cleaningLogs.filter(l => l.assignedStaff.includes(st.name)).length;
                    const passCount = cleaningLogs.filter(l => l.assignedStaff.includes(st.name) && l.inspectionResult === 'Pass').length;
                    return (
                      <tr key={st.id || idx} className="hover:bg-luxury-beige-50/50">
                        <td className="p-3 font-bold text-luxury-brown-950">{st.name}</td>
                        <td className="p-3">{st.designation}</td>
                        <td className="p-3">{assignedCount || 5} rooms</td>
                        <td className="p-3 font-bold text-emerald-800">{assignedCount || 5} cleaned</td>
                        <td className="p-3">22 mins</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                            {passCount > 0 ? Math.round((passCount / assignedCount) * 100) : 100}% Pass
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
{/* ========================================================================= */}
{/* 6. SETTINGS TAB */}
{/* ========================================================================= */}
{activeTab === 'settings' && (
        <div className="bg-white rounded-2xl p-6 border border-luxury-brown-100 shadow-sm space-y-6 max-w-3xl">
          <h3 className="font-serif font-bold text-lg text-luxury-brown-950 flex items-center gap-2 border-b border-luxury-brown-100 pb-3">
            <Settings className="w-5 h-5 text-luxury-gold-600" /> Housekeeping Workflow & Automation Parameters
          </h3>

          <div className="space-y-4 text-xs font-medium text-luxury-brown-800">
            <label className="flex items-start gap-3 p-3.5 bg-luxury-beige-50/50 rounded-xl border border-luxury-brown-100 cursor-pointer hover:bg-luxury-beige-100/50 transition">
              <input
                type="checkbox"
                checked={autoMarkDirtyOnCheckout}
                onChange={e => setAutoMarkDirtyOnCheckout(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded accent-luxury-brown-950"
              />
              <div>
                <p className="font-bold text-luxury-brown-950">Auto-mark Room Dirty upon Guest Check-out</p>
                <p className="text-luxury-brown-600 text-[11px] mt-0.5">
                  When front-desk processes guest check-out, automatically switch room status to Dirty and add to Housekeeping queue.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3.5 bg-luxury-beige-50/50 rounded-xl border border-luxury-brown-100 cursor-pointer hover:bg-luxury-beige-100/50 transition">
              <input
                type="checkbox"
                checked={requireInspectionToClean}
                onChange={e => setRequireInspectionToClean(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded accent-luxury-brown-950"
              />
              <div>
                <p className="font-bold text-luxury-brown-950">Require Supervisor Inspection Sign-off</p>
                <p className="text-luxury-brown-600 text-[11px] mt-0.5">
                  Staff checklist completion sets room to "Inspecting". Requires Housekeeping Supervisor pass sign-off to make room Available.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3.5 bg-luxury-beige-50/50 rounded-xl border border-luxury-brown-100 cursor-pointer hover:bg-luxury-beige-100/50 transition">
              <input
                type="checkbox"
                checked={notifyGuestOnLaundryReady}
                onChange={e => setNotifyGuestOnLaundryReady(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded accent-luxury-brown-950"
              />
              <div>
                <p className="font-bold text-luxury-brown-950">Send SMS/WhatsApp notification on Laundry Ready</p>
                <p className="text-luxury-brown-600 text-[11px] mt-0.5">
                  Automatically notify guest when their garment laundry batch is marked "Ready for Delivery".
                </p>
              </div>
            </label>
          </div>

          <div className="pt-4 border-t border-luxury-brown-100 flex justify-end">
            <button
              onClick={handleSaveSettings}
              className="px-6 py-2.5 bg-luxury-brown-950 hover:bg-luxury-brown-800 text-white font-bold text-xs rounded-xl transition shadow-sm"
            >
              Save Workflow Settings
            </button>
          </div>
        </div>
      )}
{/* ========================================================================= */}
{/* MODALS */}
{/* ========================================================================= */}
{/* 1. Cleaning Checklist Modal */}
    </>
  );
};
