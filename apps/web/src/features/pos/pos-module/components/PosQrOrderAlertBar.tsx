import React from 'react';
import { BellRing, Check, X } from 'lucide-react';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { showToast } from '@directstay/shared/lib/toast';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { isQrOrderAwaitingResponse } from '@directstay/shared/pos/qrOrderAlerts';
import { usePosModule } from '../context';

/**
 * Guest QR-menu orders the staff has not answered yet, with Accept / Reject on every POS screen. The POS keeps
 * beeping until each one is answered (usePosQrOrderBeep). Accept sends the order to the kitchen stage
 * "Kitchen Accepted"; Reject opens the usual cancel / void form (reason, stock reversal, manager permission).
 */
export const PosQrOrderAlertBar: React.FC = () => {
  const {
    orders,
    hotelId,
    handleAdvanceKotStage,
    setVoidModalOrder,
    setVoidReasonInput,
    setRefundAmountInput,
    setReverseStockOnVoid,
    onAddAuditLog,
    loggedInUser,
  } = usePosModule();

  const today = getTodayIst();
  const waiting = (Array.isArray(orders) ? orders : []).filter((o: any) => isQrOrderAwaitingResponse(o, hotelId, today));
  if (waiting.length === 0) return null;

  const placeOf = (o: any): string =>
    o.orderType === 'Room Service' && o.roomNumber
      ? `Room ${o.roomNumber}`
      : o.tableNumber
      ? `Table ${o.tableNumber}`
      : o.orderType || 'QR order';

  return (
    <div
      role="alert"
      data-testid="qr-order-alert"
      className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-3 shadow-sm space-y-2"
    >
      <div className="flex items-center gap-2 text-rose-800">
        <BellRing className="w-5 h-5 animate-pulse shrink-0" />
        <div className="min-w-0">
          <div className="text-sm font-extrabold">
            {waiting.length === 1 ? 'New QR menu order — please accept or reject' : `${waiting.length} new QR menu orders — please accept or reject`}
          </div>
          <div className="text-[11px] text-rose-700">The beep stops once every order is accepted or rejected.</div>
        </div>
      </div>
      <div className="space-y-1.5">
        {waiting.map((o: any) => {
          const items = (Array.isArray(o.items) ? o.items : [])
            .map((it: any) => `${it.name || it.itemName || 'Item'} x${it.qty ?? it.quantity ?? 1}`)
            .join(', ');
          return (
            <div
              key={o.id}
              data-testid="qr-order-alert-row"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-rose-200 px-3 py-2"
            >
              <div className="min-w-0 text-xs text-slate-800">
                <div className="font-bold">
                  #{o.orderNumber} • {placeOf(o)}
                  {o.customerName ? ` • ${o.customerName}` : ''} • {formatCurrency(o.grandTotal || 0)}
                </div>
                {items && <div className="text-[11px] text-slate-600 truncate max-w-[60ch]">{items}</div>}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    handleAdvanceKotStage(o, 'Kitchen Accepted');
                    onAddAuditLog?.('QR Order Accepted', `QR order ${o.orderNumber} (${placeOf(o)}) accepted by ${loggedInUser}.`);
                    showToast(`Order ${o.orderNumber} accepted and sent to the kitchen.`, 'success');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" /> Accept
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVoidModalOrder(o);
                    setVoidReasonInput('QR order rejected');
                    setRefundAmountInput(o.amountPaid || 0);
                    setReverseStockOnVoid(true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-rose-100 text-rose-700 border border-rose-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Reject
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
