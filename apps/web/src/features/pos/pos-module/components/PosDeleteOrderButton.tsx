import React, { useState } from 'react';
import { Trash2, AlertTriangle, X } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import type { PosOrderRecord } from '@directstay/shared/types/hub';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { usePosModule } from '../context';

/** Roles that may remove a POS order for good (test orders, orders made by mistake). */
const PERMANENT_DELETE_ROLES = ['Admin', 'Owner', 'HotelOwner', 'SuperAdmin'];

export function canDeletePosOrderPermanently(role: unknown): boolean {
  return PERMANENT_DELETE_ROLES.includes(String(role || ''));
}

/**
 * Admin-only "Delete Permanently" for a POS order. Unlike Void (which keeps the order as a cancelled record for
 * the audit trail), this removes the order itself, so it no longer appears in POS reports or Finance, and any
 * charge it posted to a room bill is taken off that bill. The action is written to the audit log.
 */
export const PosDeleteOrderButton: React.FC<{ order: PosOrderRecord; compact?: boolean }> = ({ order, compact }) => {
  const { currentRole, onDeletePosOrder, onAddAuditLog, loggedInUser } = usePosModule();
  const [open, setOpen] = useState(false);
  if (!onDeletePosOrder || !canDeletePosOrderPermanently(currentRole)) return null;

  const onRoomBill = order.paymentStatus === 'Unpaid (Room Folio)' || order.paymentMethod === 'Room Charge';
  const paid = Number(order.amountPaid) || 0;

  const confirmDelete = () => {
    onDeletePosOrder(order);
    onAddAuditLog?.(
      'POS Order Deleted Permanently',
      `Order ${order.orderNumber} (${order.orderType}${order.roomNumber ? `, Room ${order.roomNumber}` : order.tableNumber ? `, Table ${order.tableNumber}` : ''}) of ${formatCurrency(order.grandTotal)} deleted permanently by ${loggedInUser || currentRole}.${onRoomBill ? ' Room bill charge removed.' : ''}`
    );
    showToast(`Order ${order.orderNumber} deleted permanently.`, 'info');
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        data-testid="pos-delete-permanently"
        onClick={() => setOpen(true)}
        className={`${compact ? 'py-1.5 px-2 rounded-xl text-[11px]' : 'px-2.5 py-1 rounded-lg text-[11px]'} bg-slate-100 text-slate-600 hover:bg-rose-100 hover:text-rose-700 border border-slate-200 font-bold inline-flex items-center gap-1 cursor-pointer`}
        title="Delete this order permanently (Admin only)"
      >
        <Trash2 className="w-3 h-3" /> Delete Permanently
      </button>
      {open && (
        <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 whitespace-normal text-left font-normal" data-testid="pos-delete-modal">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-rose-200 overflow-hidden">
            <div className="flex items-start justify-between gap-3 p-5 border-b border-rose-100 bg-rose-50">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Delete order {order.orderNumber} permanently?</h3>
                  <p className="text-xs text-slate-600 mt-1">
                    {order.orderType}
                    {order.roomNumber ? ` • Room ${order.roomNumber}` : order.tableNumber ? ` • Table ${order.tableNumber}` : ''}
                    {order.customerName ? ` • ${order.customerName}` : ''} • {formatCurrency(order.grandTotal)}
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer" aria-label="Close">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-2 text-xs text-slate-700">
              <p>Use this only for test orders or orders made by mistake. The order will be removed from POS, POS reports and Finance. This cannot be undone.</p>
              {onRoomBill && <p className="font-semibold text-amber-800">This order is on a room bill. Its charge will be removed from that guest's bill.</p>}
              {paid > 0 && (
                <p className="font-semibold text-amber-800">
                  {formatCurrency(paid)} was received for this order. That money will no longer show in POS or Finance collections.
                </p>
              )}
              <p className="text-slate-500">To keep a record of a real cancelled order, use Void instead.</p>
            </div>
            <div className="flex justify-end gap-2 p-4 border-t border-slate-100 bg-slate-50">
              <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                data-testid="pos-delete-confirm"
                onClick={confirmDelete}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
