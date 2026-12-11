import React from 'react';
import { Printer, QrCode } from 'lucide-react';
import FoodAdvanceBookingPanel from '../../FoodAdvanceBookingPanel';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { usePosModule } from '../context';

export const PosReportsQrAdvanceTabs: React.FC = () => {
  const {
    activeSubTab,
    onSubTabChange,
    hotelName,
    loggedInUser,
    posAdvanceBookings,
    onUpdatePosAdvanceBookings,
    posCapabilities,
    pendingEditAdvanceId,
    setPendingEditAdvanceId,
    tableConfigs,
    configuredFnbGst,
    openChecks,
    heldOrdersList,
    handleConvertAdvanceToLive,
    reportData,
  } = usePosModule();
  return (
    <>
      {activeSubTab === 'reports' && (
        <div className="space-y-5">
          {/* Top KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
              <div className="text-[10px] font-bold uppercase text-slate-400">Net POS Revenue</div>
              <div className="text-lg font-extrabold text-slate-900 mt-1">
                {formatCurrency(reportData.totalSales)}
              </div>
              <div className="text-[10px] text-slate-500">{reportData.activeOrders.length} active orders</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
              <div className="text-[10px] font-bold uppercase text-slate-400">Today POS Sales</div>
              <div className="text-lg font-extrabold text-emerald-700 mt-1">
                {formatCurrency(reportData.todaySales)}
              </div>
              <div className="text-[10px] text-slate-500">{reportData.todayOrders.length} orders today</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
              <div className="text-[10px] font-bold uppercase text-slate-400">Total F&amp;B GST</div>
              <div className="text-lg font-extrabold text-slate-900 mt-1">
                {formatCurrency(reportData.totalTax)}
              </div>
              <div className="text-[10px] text-slate-500">
                CGST {formatCurrency(reportData.totalTax / 2)} + SGST {formatCurrency(reportData.totalTax / 2)}
              </div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
              <div className="text-[10px] font-bold uppercase text-slate-400">Discounts Given</div>
              <div className="text-lg font-extrabold text-amber-700 mt-1">
                {formatCurrency(reportData.totalDiscount)}
              </div>
              <div className="text-[10px] text-slate-500">
                {reportData.overrideRows.length} price overrides
              </div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
              <div className="text-[10px] font-bold uppercase text-slate-400">Outstanding / Open Checks</div>
              <div className="text-lg font-extrabold text-rose-600 mt-1">
                {formatCurrency(
                  reportData.unpaidOrders.reduce((s, o) => s + (o.balanceDue ?? o.grandTotal), 0)
                )}
              </div>
              <div className="text-[10px] text-slate-500">
                {openChecks.length} open tables • {heldOrdersList.length} held
              </div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
              <div className="text-[10px] font-bold uppercase text-slate-400">Voided / Refunded</div>
              <div className="text-lg font-extrabold text-rose-700 mt-1">
                {reportData.voidedOrders.length} Orders
              </div>
              <div className="text-[10px] text-slate-500">
                Refunds: {formatCurrency(reportData.totalRefunded)}
              </div>
            </div>
          </div>

          {/* Order Mode Breakdown + Payment Method Breakdown + KOT Status */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-2.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Sales by Order Mode (Dine-In / Takeaway / Room Service)
              </h4>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between p-2.5 rounded-xl bg-slate-50">
                  <span className="font-bold text-slate-700">Dine-In Revenue</span>
                  <span className="font-extrabold text-slate-900">{formatCurrency(reportData.dineInSales)}</span>
                </div>
                <div className="flex justify-between p-2.5 rounded-xl bg-slate-50">
                  <span className="font-bold text-slate-700">Takeaway Revenue</span>
                  <span className="font-extrabold text-slate-900">{formatCurrency(reportData.takeawaySales)}</span>
                </div>
                <div className="flex justify-between p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                  <span className="font-bold text-amber-900">Room Service Revenue (PMS Linked)</span>
                  <span className="font-extrabold text-amber-900">{formatCurrency(reportData.roomServiceSales)}</span>
                </div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-2.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Payment Method &amp; Cashier Closing Breakdown
              </h4>
              <div className="space-y-1.5 text-xs">
                {Object.entries(reportData.byMethod).map(([method, amt]) => (
                  <div key={method} className="flex justify-between py-1.5 px-2.5 rounded-lg bg-slate-50">
                    <span className="font-semibold text-slate-700">{method}</span>
                    <span className="font-extrabold text-slate-900">{formatCurrency(Number(amt) || 0)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-2.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                KOT Kitchen Status &amp; Advance Bookings Summary
              </h4>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between py-1.5 px-2.5 rounded-lg bg-amber-50">
                  <span className="font-bold text-amber-900">Pending / Preparing Kitchen KOTs</span>
                  <span className="font-extrabold text-amber-900">{reportData.pendingKotCount}</span>
                </div>
                <div className="flex justify-between py-1.5 px-2.5 rounded-lg bg-emerald-50">
                  <span className="font-bold text-emerald-900">Ready to Serve KOTs</span>
                  <span className="font-extrabold text-emerald-900">{reportData.readyKotCount}</span>
                </div>
                <div className="flex justify-between py-1.5 px-2.5 rounded-lg bg-slate-50">
                  <span className="font-bold text-slate-700">Served / Delivered KOTs</span>
                  <span className="font-extrabold text-slate-900">{reportData.servedKotCount}</span>
                </div>
                <div className="flex justify-between py-1.5 px-2.5 rounded-lg bg-blue-50">
                  <span className="font-bold text-blue-900">Advance Restaurant Bookings</span>
                  <span className="font-extrabold text-blue-900">
                    {posAdvanceBookings.length} (Deposits:{' '}
                    {formatCurrency(posAdvanceBookings.reduce((s, b) => s + (Number(b.advanceAmount) || 0), 0))})
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Sales by Product & Sales by Category */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-2.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Sales by Product
              </h4>
              <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 text-xs">
                {Object.values(reportData.byProduct)
                  .sort((a: any, b: any) => (Number(b?.revenue) || 0) - (Number(a?.revenue) || 0))
                  .map((p: any) => (
                    <div key={p.name} className="py-2 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-slate-800">{p.name}</span>
                        <span className="ml-2 text-[10px] text-slate-400">({p.category})</span>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-slate-600 mr-3">{p.qty} sold</span>
                        <span className="font-extrabold text-slate-900">{formatCurrency(p.revenue)}</span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-2.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Sales by Category
              </h4>
              <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 text-xs">
                {Object.entries(reportData.byCategory)
                  .sort((a: any, b: any) => (Number(b?.[1]?.revenue) || 0) - (Number(a?.[1]?.revenue) || 0))
                  .map(([cat, stats]: [string, any]) => (
                    <div key={cat} className="py-2 flex items-center justify-between">
                      <span className="font-bold text-slate-800">{cat}</span>
                      <div>
                        <span className="font-bold text-slate-600 mr-3">{stats.qty} items</span>
                        <span className="font-extrabold text-slate-900">{formatCurrency(stats.revenue)}</span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>

          {/* Audit Table: Item-Level Price Overrides & Voided Orders */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-2.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Item-Level Price Overrides Audit Trail
              </h4>
              {reportData.overrideRows.length === 0 ? (
                <div className="text-xs text-slate-400 py-4">No item-level price overrides recorded yet.</div>
              ) : (
                <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 text-xs">
                  {reportData.overrideRows.map((ov, i) => (
                    <div key={i} className="py-2 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-800">
                          {ov.itemName} ({ov.orderNo})
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Reason: {ov.reason} • Approved by: {ov.approvedBy}
                        </div>
                      </div>
                      <div className="text-right font-mono">
                        <div className="text-[10px] line-through text-slate-400">
                          {formatCurrency(ov.originalPrice)}
                        </div>
                        <div className="font-extrabold text-amber-700">{formatCurrency(ov.newPrice)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-2.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Cancelled / Voided Orders &amp; Refunds Audit
              </h4>
              {reportData.voidedOrders.length === 0 ? (
                <div className="text-xs text-slate-400 py-4">No cancelled or voided orders recorded.</div>
              ) : (
                <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 text-xs">
                  {reportData.voidedOrders.map((vo) => (
                    <div key={vo.id} className="py-2 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-rose-800">{vo.orderNumber}</div>
                        <div className="text-[10px] text-slate-500">
                          Reason: {vo.voidReason || 'Cancelled'} • By: {vo.voidedBy || 'Manager'}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-slate-700">Bill: {formatCurrency(vo.grandTotal)}</div>
                        <div className="text-[10px] font-bold text-rose-600">
                          Refund: {formatCurrency(vo.refundAmount || 0)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 6. DIGITAL QR MENU STANDEE                                            */}
      {/* ===================================================================== */}
      {activeSubTab === 'qr_menu' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm max-w-2xl mx-auto text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-600 flex items-center justify-center mx-auto">
            <QrCode className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-extrabold text-slate-900">
            In-Room &amp; Table Digital Menu QR Ordering
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Place this QR code standee on restaurant tables and inside guest rooms. Guests scan to browse live availability, place room-service orders and track KOT preparation.
          </p>
          <div className="p-6 rounded-2xl bg-slate-900 text-white max-w-xs mx-auto space-y-2">
            <div className="w-36 h-36 mx-auto bg-white rounded-xl p-3 flex items-center justify-center">
              <QrCode className="w-28 h-28 text-slate-900" />
            </div>
            <div className="text-xs font-bold text-amber-400">SCAN FOR LIVE MENU</div>
            <div className="text-[10px] text-slate-400">{hotelName} • Room Service &amp; Table Ordering</div>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl bg-slate-900 text-amber-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Print Table QR Standee Card
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 7. ADVANCE RESTAURANT BOOKING TAB (GUARDED WHEN RESTAURANT IS OFF)    */}
      {/* ===================================================================== */}
      {activeSubTab === 'advance_booking' &&
        (posCapabilities.tableReservationsEnabled ? (
          <FoodAdvanceBookingPanel
            bookings={posAdvanceBookings}
            hotelName={hotelName}
            loggedInUser={loggedInUser}
            foodGstRate={configuredFnbGst}
            availableTables={tableConfigs.map((t) => t.tableNumber)}
            initialEditBookingId={pendingEditAdvanceId}
            onClearInitialEdit={() => setPendingEditAdvanceId(null)}
            onUpdateBookings={(updated) =>
              onUpdatePosAdvanceBookings && onUpdatePosAdvanceBookings(updated)
            }
            onCreatePosOrderFromAdvance={(booking) => {
              handleConvertAdvanceToLive(booking);
              onSubTabChange('terminal');
            }}
          />
        ) : (
          <div className="bg-white p-8 rounded-2xl border border-[#E8DEC8] text-center space-y-3 max-w-xl mx-auto">
            <div className="text-base font-serif font-extrabold text-[color:var(--ds-primary,#17120F)]">
              Table Reservations Disabled (Room Service Only Mode)
            </div>
            <p className="text-xs text-slate-500">
              In-House Café / Restaurant is currently set to <strong>NO</strong> for {hotelName}. All{' '}
              {posAdvanceBookings.length} existing reservation record(s) are safely preserved. Enable In-House Café / Restaurant in POS Settings to manage table reservations.
            </p>
            <button
              type="button"
              onClick={() => onSubTabChange('settings')}
              className="px-4 py-2 rounded-xl bg-[color:var(--ds-primary,#17120F)] text-[#F5D88A] font-bold text-xs cursor-pointer"
            >
              Open POS Settings →
            </button>
          </div>
        ))}

    </>
  );
};
