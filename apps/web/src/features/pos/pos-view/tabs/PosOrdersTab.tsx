import React from 'react';
import { showConfirmToast } from '@directstay/shared/lib/toast';
import { Search, Printer } from 'lucide-react';
import { usePosView } from '../context';

export const PosOrdersTab: React.FC = () => {
  const {
    orders,
    onUpdateOrders,
    onAddAuditLog,
    activeTab,
    setSplitOrderModal,
    setViewingReceiptOrder,
    getTodayLocalIso,
    getOffsetLocalIso,
    orderSearchQuery,
    setOrderSearchQuery,
    orderDateFilterType,
    setOrderDateFilterType,
    orderFilterSingleDate,
    setOrderFilterSingleDate,
    orderFilterStartDate,
    setOrderFilterStartDate,
    orderFilterEndDate,
    setOrderFilterEndDate,
    showNotice,
    removePosOrderFromGuestFolio,
    handleOpenSettlementModal,
  } = usePosView();
  return (
    <>
      {activeTab === 'orders' && (() => {
        const todayIso = getTodayLocalIso();
        const yesterdayIso = getOffsetLocalIso(-1);
        const monthPrefix = todayIso.slice(0, 7);
        const filteredOrders = orders.filter(ord => {
          const q = orderSearchQuery.trim().toLowerCase();
          if (q) {
            const matchText = `${ord.orderNumber || ''} ${ord.guestName || ''} ${ord.roomNumber || ''} ${ord.tableNo || ''} ${ord.customerPhone || ''}`.toLowerCase();
            if (!matchText.includes(q)) return false;
          }
          const ordDate = String(ord.date || '').slice(0, 10);
          if (orderDateFilterType === 'Today') return ordDate === todayIso;
          if (orderDateFilterType === 'Yesterday') return ordDate === yesterdayIso;
          if (orderDateFilterType === 'Date') return ordDate === orderFilterSingleDate;
          if (orderDateFilterType === 'This Month') return ordDate.startsWith(monthPrefix);
          if (orderDateFilterType === 'Range') {
            return (!orderFilterStartDate || ordDate >= orderFilterStartDate) && (!orderFilterEndDate || ordDate <= orderFilterEndDate);
          }
          return true;
        });

        return (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 pb-3 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-bold text-slate-800">POS Order Register & History</h2>
              <p className="text-xs text-slate-500">
                View orders, guest details, track KOT status, split bills, settle payments, and print GST tax invoices.
              </p>
            </div>
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1 rounded-full self-start sm:self-auto">
              Showing {filteredOrders.length} of {orders.length} Orders
            </span>
          </div>

          {/* Search + Date-Wise Filter Bar (Row 5: All / Today / Yesterday / Specific Date / This Month / Range) */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5 text-xs">
            <div className="relative max-w-md">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search order #, guest name, room, table, phone..."
                value={orderSearchQuery}
                onChange={e => setOrderSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-amber-500"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono font-bold text-slate-600 uppercase mr-1">Date-Wise Filter:</span>
              {([
                ['All', `All (${orders.length})`],
                ['Today', 'Today'],
                ['Yesterday', 'Yesterday'],
                ['Date', 'Specific Date'],
                ['This Month', 'This Month'],
                ['Range', 'From → To Range']
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setOrderDateFilterType(key)}
                  className={`px-3 py-1.5 rounded-lg border font-bold transition-all cursor-pointer ${
                    orderDateFilterType === key
                      ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {label}
                </button>
              ))}
              {orderDateFilterType === 'Date' && (
                <input
                  type="date"
                  value={orderFilterSingleDate}
                  onChange={e => setOrderFilterSingleDate(e.target.value)}
                  className="px-2.5 py-1 border border-slate-300 rounded-lg bg-white font-mono text-xs font-bold"
                />
              )}
              {orderDateFilterType === 'Range' && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <input
                    type="date"
                    value={orderFilterStartDate}
                    onChange={e => setOrderFilterStartDate(e.target.value)}
                    className="px-2.5 py-1 border border-slate-300 rounded-lg bg-white font-mono text-xs"
                  />
                  <span className="text-slate-500 font-bold">→</span>
                  <input
                    type="date"
                    value={orderFilterEndDate}
                    onChange={e => setOrderFilterEndDate(e.target.value)}
                    className="px-2.5 py-1 border border-slate-300 rounded-lg bg-white font-mono text-xs"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600 uppercase">
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Guest / Customer</th>
                  <th className="py-3 px-4">Type / Location</th>
                  <th className="py-3 px-4">Time</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4">Grand Total</th>
                  <th className="py-3 px-4">KOT Status</th>
                  <th className="py-3 px-4">Settlement</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredOrders.map(order => (
                  <tr key={order.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">
                      {order.orderNumber}
                      {order.invoiceNumber && (
                        <div className="text-[10px] text-emerald-700 font-semibold">{order.invoiceNumber}</div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">
                        {order.guestName || 'Walk-in Guest'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {order.roomNumber ? `Room ${order.roomNumber}` : ''}
                        {order.roomNumber && order.customerPhone ? ' • ' : ''}
                        {order.customerPhone ? order.customerPhone : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800">
                      {order.orderType}
                      <span className="block text-[11px] text-slate-500 font-normal">
                        {order.tableNo
                          ? `Table: ${order.tableNo}`
                          : order.roomNumber
                          ? `Room ${order.roomNumber}`
                          : order.waiterName || '-'}
                      </span>
                    </td>
                    <td className="py-3 px-4">{order.time}</td>
                    <td className="py-3 px-4">{order.items.length} items</td>
                    <td className="py-3 px-4 font-bold text-slate-900">₹{order.grandTotal.toFixed(2)}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          order.kotSent ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {order.kotSent ? `KOT (${order.kitchenStatus || 'Pending'})` : 'KOT Pending'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          order.status === 'Cancelled'
                            ? 'bg-rose-100 text-rose-800'
                            : order.isSettled
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {order.status === 'Cancelled'
                          ? 'Cancelled'
                          : order.isSettled
                          ? `Settled (${order.paymentMethod})`
                          : 'Unsettled'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1">
                      {!order.isSettled && order.status !== 'Cancelled' && (
                        <>
                          <button
                            onClick={() => setSplitOrderModal(order)}
                            className="px-2 py-1 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded text-[11px] font-bold"
                          >
                            Split
                          </button>
                          <button
                            onClick={() => handleOpenSettlementModal(order)}
                            className="px-2.5 py-1 bg-emerald-600 text-white hover:bg-emerald-700 rounded text-[11px] font-bold shadow-xs"
                          >
                            Settle
                          </button>
                          <button
                            onClick={async () => {
                              const confirmed = await showConfirmToast({
                                message: `Cancel POS Order #${order.orderNumber}?`,
                                title: 'Cancel POS Order',
                                confirmLabel: 'Cancel Order',
                                severity: 'warning'
                              });
                              if (!confirmed) return;
                              removePosOrderFromGuestFolio(order);
                              const updated = orders.map(o =>
                                o.id === order.id ? { ...o, status: 'Cancelled' as const, isClosed: true } : o
                              );
                              onUpdateOrders(updated);
                              onAddAuditLog?.(
                                'POS Order Cancelled',
                                `Cancelled POS Order #${order.orderNumber} (${order.orderType}) for ${order.guestName || 'Walk-in Guest'} — Amount: ₹${order.grandTotal.toFixed(2)}.`
                              );
                              showNotice(`Order #${order.orderNumber} cancelled.`);
                            }}
                            className="px-2 py-1 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 rounded text-[11px] font-bold"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                      {order.isSettled && (
                        <div className="inline-flex items-center space-x-1.5">
                          <button
                            onClick={() => setViewingReceiptOrder(order)}
                            className="px-2.5 py-1 bg-slate-900 text-white hover:bg-slate-800 rounded text-[11px] font-bold flex items-center space-x-1 inline-flex"
                          >
                            <Printer className="w-3 h-3" />
                            <span>Invoice</span>
                          </button>
                          <button
                            onClick={async () => {
                              const confirmed = await showConfirmToast({
                                message: `Void settled Food Bill #${order.orderNumber} (₹${order.grandTotal.toFixed(2)})? This will reverse any room folio charges.`,
                                title: 'Void Food Bill',
                                confirmLabel: 'Void Bill',
                                severity: 'warning'
                              });
                              if (!confirmed) return;
                              removePosOrderFromGuestFolio(order);
                              const updated = orders.map(o =>
                                o.id === order.id ? { ...o, status: 'Cancelled' as const, isClosed: true, isSettled: false } : o
                              );
                              onUpdateOrders(updated);
                              onAddAuditLog?.(
                                'POS Order Voided',
                                `Voided Settled POS Order #${order.orderNumber} (${order.orderType}) for ${order.guestName || 'Guest'} — Amount: ₹${order.grandTotal.toFixed(2)}.`
                              );
                              showNotice(`Food Bill #${order.orderNumber} voided successfully.`);
                            }}
                            className="px-2 py-1 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 rounded text-[11px] font-bold"
                            title="Void / Cancel this food bill"
                          >
                            Void
                          </button>
                        </div>
                      )}
                      {order.status === 'Cancelled' && (
                        <button
                          onClick={async () => {
                            const confirmed = await showConfirmToast({
                              message: `Permanently delete cancelled Food Bill #${order.orderNumber}?`,
                              title: 'Delete Order Record',
                              confirmLabel: 'Delete Permanently',
                              severity: 'warning'
                            });
                            if (!confirmed) return;
                            const updated = orders.filter(o => o.id !== order.id);
                            onUpdateOrders(updated);
                            showNotice(`Food Bill #${order.orderNumber} deleted.`);
                          }}
                          className="px-2 py-1 bg-slate-100 text-slate-500 hover:bg-rose-100 hover:text-rose-700 rounded text-[10px] font-semibold"
                          title="Permanently remove record"
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        );
      })()}
    </>
  );
};
