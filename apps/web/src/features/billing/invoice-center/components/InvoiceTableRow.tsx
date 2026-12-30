import React from 'react';
import { CheckCircle2, Clock, Building2, Lock } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import type { InvoiceRecord } from '@directstay/shared/types/hub';
import type { InvoiceCenterModel } from '../hooks/useInvoiceCenter';
import { getInvoiceRowData } from '../utils/invoiceRowData';
import InvoiceRowActions from './InvoiceRowActions';

export default function InvoiceTableRow({ inv, model }: { inv: InvoiceRecord; model: InvoiceCenterModel }) {
  const data = getInvoiceRowData(inv, model);
  const {
    isRowCreditNote, isRowSuperseded, isFolioRow, linkedBooking, isRowFoodBill, isRowRoomBill,
    displayScope, effectiveRoomCharges, effectiveServicesCharges, savedFoodChargeLines, serviceList,
    hasGst, rowGstRate, effectiveCgst, effectiveSgst, effectiveGrandTotal, effectiveBalanceDue,
  } = data;

  return (
    <tr
      key={inv.id}
      className={
        isRowCreditNote
          ? 'bg-rose-50/40 hover:bg-rose-50/70'
          : isRowSuperseded
          ? 'bg-slate-50/70 opacity-65'
          : 'hover:bg-slate-50'
      }
    >
      <td className="py-3.5 px-4 font-extrabold text-slate-900">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className={
              isRowCreditNote
                ? 'text-rose-800'
                : isRowSuperseded
                ? 'line-through text-slate-500'
                : ''
            }
          >
            {inv.invoiceNumber}
          </span>
          {isRowCreditNote && (
            <span
              className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-200 text-[9px] font-bold"
              title="Checkout Reversal Credit Note (Non-Revenue Audit Document)"
            >
              CREDIT NOTE
            </span>
          )}
          {isRowSuperseded && (
            <span
              className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[9px] font-bold"
              title={
                inv.supersededByInvoiceNumber
                  ? `Superseded by ${inv.supersededByInvoiceNumber}`
                  : 'Superseded / Cancelled'
              }
            >
              SUPERSEDED{inv.supersededByInvoiceNumber ? ` → ${inv.supersededByInvoiceNumber}` : ''}
            </span>
          )}
          {!isRowSuperseded && !isRowCreditNote && inv.isSeparateInvoice && (
            <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[9px] font-bold">
              SPLIT SCOPE
            </span>
          )}
          {isFolioRow && (
            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold">
              LIVE FOLIO
            </span>
          )}
        </div>
        <div className="text-[10px] font-normal text-slate-400">
          {inv.createdAt}
        </div>
      </td>
      <td className="py-3.5 px-4">
        <div className="font-bold text-slate-800">
          #{String(inv.bookingNo || inv.bookingId).replace(/^#/, '')}
        </div>
        <div className="text-[11px] font-semibold text-amber-700">
          {inv.banquetBookingId ? 'Hall:' : 'Room'} {(inv.roomNumbers || []).join(', ')}
        </div>
        {linkedBooking && (
          <span
            className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold ${
              linkedBooking.isCheckedOut
                ? 'bg-slate-100 text-slate-600'
                : linkedBooking.isCheckedIn
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-blue-50 text-blue-700'
            }`}
          >
            {linkedBooking.status}
          </span>
        )}
      </td>
      <td className="py-3.5 px-4">
        <div className="font-bold text-slate-900">{inv.customerName}</div>
        {inv.companyName ? (
          <div className="text-[10px] text-indigo-700 font-semibold flex items-center gap-1">
            <Building2 className="w-3 h-3" />
            {inv.companyName} {inv.gstNumber ? `(${inv.gstNumber})` : ''}
          </div>
        ) : (
          <div className="text-[11px] text-slate-500">
            {inv.mobile ? `+91 ${inv.mobile}` : ''}
          </div>
        )}
      </td>
      <td className="py-3.5 px-4">
        <span
          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${
            isRowFoodBill
              ? 'bg-amber-100 text-amber-950 border border-amber-300'
              : isRowRoomBill
              ? 'bg-slate-100 text-slate-800 border border-slate-300'
              : displayScope === 'Booking + Other Services'
              ? 'bg-amber-100 text-amber-900'
              : displayScope === 'Only Other Services'
              ? 'bg-purple-100 text-purple-900'
              : 'bg-slate-100 text-slate-700'
          }`}
        >
          {inv.banquetBookingId
            ? 'Hall Bill'
            : isRowFoodBill
            ? 'Food Bill'
            : isRowRoomBill
            ? 'Room Bill'
            : displayScope === 'Only Booking'
            ? 'Room Only'
            : displayScope === 'Only Other Services'
            ? 'Services Only'
            : 'Full Bill'}
        </span>
      </td>
      <td className="py-3.5 px-4">
        {isRowFoodBill && effectiveRoomCharges <= 0 ? (
          <div className="font-bold text-amber-900">
            Food Bill: {formatCurrency(effectiveServicesCharges || Number(inv.foodCharges || 0))}
          </div>
        ) : inv.banquetBookingId ? (
          <div className="font-semibold text-slate-800">Hall: {formatCurrency(effectiveServicesCharges)}</div>
        ) : (
          <>
            <div className="font-semibold text-slate-800">
              Room: {formatCurrency(effectiveRoomCharges)}
            </div>
            {effectiveServicesCharges > 0 && (
              <div className="text-[11px] text-amber-700 font-bold mt-0.5">
                + Add-Ons: {formatCurrency(effectiveServicesCharges)}
              </div>
            )}
          </>
        )}
        {isRowFoodBill && savedFoodChargeLines.length > 0 && (
          <div className="mt-1 space-y-0.5 max-w-xs">
            {savedFoodChargeLines.slice(0, 3).map((fl: any, idx: number) => (
              <div
                key={idx}
                className="text-[10px] bg-amber-50/90 border border-amber-200/80 text-amber-950 px-1.5 py-0.5 rounded flex items-center justify-between gap-2"
              >
                <span className="truncate" title={String(fl.description || '')}>
                  {String(fl.description || 'Food Item')}
                </span>
                <span className="font-mono font-bold shrink-0">
                  {formatCurrency(Number(fl.charges || 0))}
                </span>
              </div>
            ))}
            {savedFoodChargeLines.length > 3 && (
              <div className="text-[9.5px] font-bold text-amber-800 pl-1">
                +{savedFoodChargeLines.length - 3} more food item(s)
              </div>
            )}
          </div>
        )}
        {serviceList.length > 0 && (
          <div className="mt-1 space-y-0.5 max-w-xs">
            {serviceList.map((srv) => (
              <div
                key={srv.id}
                className="text-[10px] bg-amber-50/80 border border-amber-200/70 text-amber-900 px-1.5 py-0.5 rounded flex items-center justify-between gap-2"
              >
                <span className="truncate" title={srv.description}>
                  {srv.itemsSummary || srv.description}
                </span>
                <span className="font-mono font-bold shrink-0">
                  {formatCurrency(srv.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </td>
      <td className="py-3.5 px-4 text-slate-600">
        {hasGst ? (
          <div className="space-y-0.5">
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
              {!isFolioRow && <Lock className="w-2.5 h-2.5" />} GST ({rowGstRate}%)
            </span>
            <div>CGST: {formatCurrency(effectiveCgst)}</div>
            <div>SGST: {formatCurrency(effectiveSgst)}</div>
          </div>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
            {!isFolioRow && <Lock className="w-2.5 h-2.5" />} No GST (0%)
          </span>
        )}
      </td>
      <td className="py-3.5 px-4 font-extrabold text-slate-900 font-mono">
        {formatCurrency(effectiveGrandTotal)}
      </td>
      <td className="py-3.5 px-4">
        {isRowSuperseded ? (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 bg-slate-200 text-slate-600">
            Superseded
          </span>
        ) : (
          <>
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                inv.paymentStatus === 'Paid'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {inv.paymentStatus === 'Paid' ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : (
                <Clock className="w-3 h-3" />
              )}
              {inv.paymentStatus}
            </span>
            {Number(inv.refundDue || 0) > 0 && (
              <div className="text-[10px] font-bold text-indigo-700 mt-0.5">
                Refund Due: {formatCurrency(Number(inv.refundDue || 0))}
              </div>
            )}
            {effectiveBalanceDue > 0 && (
              <div className="text-[10px] font-bold text-rose-600 mt-0.5">
                Due: {formatCurrency(effectiveBalanceDue)}
              </div>
            )}
          </>
        )}
      </td>
      <InvoiceRowActions data={data} model={model} />
    </tr>
  );
}
