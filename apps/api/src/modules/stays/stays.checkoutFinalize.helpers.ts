import { BillResult } from '@directstay/shared/billing/billCalculator';
import { buildInvoiceRecord } from '@directstay/shared/billing/stayBilling';
import {
  InvoiceNumberSeries,
  InvoiceNumberingSettings,
  resolveLegalInvoiceSeries,
} from '@directstay/shared/billing/invoiceNumbering';
import { stampEntityVersion } from '../../db/statePersistence';
import {
  AnyRec,
  ServerCallerCtx,
  StayOperationDeps,
  deriveMethodSummary,
  n,
} from './stays.repository';

export function createCheckoutInvoiceAllocator(opts: {
  deps: StayOperationDeps;
  hotelId: string;
  hotel: AnyRec | null;
  preview: AnyRec;
  payload: AnyRec;
  caller: ServerCallerCtx;
  numberingSettings: InvoiceNumberingSettings;
  hotelInvoices: AnyRec[];
  allocatedSoFar: AnyRec[];
  supersededPairs: Array<{ oldInv: AnyRec; newInv: AnyRec }>;
  dbCheckin: AnyRec | null;
  dbBooking: AnyRec | null;
  checkinId: string;
  guestName: string;
  guestMobile: string;
  roomNums: string[];
  checkOutDate: string;
  todayIst: string;
  coTimeLabel: string;
  nowIso: string;
}) {
  const {
    deps,
    hotelId,
    hotel,
    preview,
    payload,
    caller,
    numberingSettings,
    hotelInvoices,
    allocatedSoFar,
    supersededPairs,
    dbCheckin,
    dbBooking,
    checkinId,
    guestName,
    guestMobile,
    roomNums,
    checkOutDate,
    todayIst,
    coTimeLabel,
    nowIso,
  } = opts;
  const ctx = { nowIso };

  const buildAndAllocate = async (
    targetBill: BillResult,
    invOpts: {
      id: string;
      existingInv?: AnyRec | null;
      isSeparateInvoice: boolean;
      parentInvoiceId?: string;
      invoiceScope: any;
      suffix?: string;
      extra?: AnyRec;
    }
  ) => {
            const existing = invOpts.existingInv || null;
            let invNumber = existing?.invoiceNumber || '';
            const legalCheck = resolveLegalInvoiceSeries({
              gstEnabled: targetBill.isGstInvoice,
              isWithoutGst: !targetBill.isGstInvoice,
              taxableAmount: targetBill.taxableAmount,
              totalTax: targetBill.totalTax,
              hotelGstNumber: hotel?.gstNumber,
              hotelIsGstEnabled: hotel?.isGstEnabled !== false && preview.resolvedSettings.roomGstRate > 0,
              exemptionReason: payload.exemptionReason,
              isExemptTransaction: targetBill.subtotal <= 0 || preview.isNc,
            });
            const existingIsFinalized = Boolean(
              existing &&
                invNumber &&
                !String(invNumber).startsWith('FOLIO/') &&
                (existing.isFinalInvoice === true || existing.invoiceStatus === 'Finalized')
            );
            const existingSeries: InvoiceNumberSeries | null = existing
              ? existing.invoiceSeries === 'NON_GST' || existing.isWithoutGst
                ? 'NON_GST'
                : 'GST'
              : null;
            const seriesChanged = Boolean(existingSeries && existingSeries !== legalCheck.series);
            const totalsChanged = Boolean(
              existing &&
                (Math.abs(n(existing.totalAmount ?? existing.finalAmount) - targetBill.grandTotal) > 0.01 ||
                  Math.abs(n(existing.taxAmount ?? existing.gst) - targetBill.totalTax) > 0.01)
            );
            const mustIssueFreshRevision =
              !invNumber ||
              !existingIsFinalized ||
              seriesChanged ||
              String(invNumber).startsWith('FOLIO/') ||
              invOpts.isSeparateInvoice ||
              (existingIsFinalized && totalsChanged);

            const finalInvId =
              existingIsFinalized && mustIssueFreshRevision && !invOpts.isSeparateInvoice
                ? `INV-CO-${dbCheckin?.id || dbBooking?.id}-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`
                : invOpts.id;

            let allocMeta: { financialYear?: string; series?: InvoiceNumberSeries } = {};
            if (mustIssueFreshRevision) {
              const alloc = await deps.allocateInvoiceNumber(deps.db, {
                hotelId,
                series: legalCheck.series,
                settings: numberingSettings,
                existingInvoices: [...allocatedSoFar, ...hotelInvoices] as any,
                invoiceId: finalInvId,
                bookingId: dbBooking?.id || dbCheckin?.id || null,
                suffix: invOpts.suffix,
                exemptionReason: payload.exemptionReason,
                allocatedBy: caller.username || caller.role || 'Front Desk',
              });
              invNumber = alloc.invoiceNumber;
              allocMeta = { financialYear: alloc.financialYear, series: alloc.series };
            }

            const rec = buildInvoiceRecord({
              id: finalInvId,
              invoiceNumber: invNumber,
              hotelId,
              bookingId: dbBooking?.id || dbCheckin?.id || checkinId,
              checkInId: dbCheckin?.id || checkinId,
              guestName,
              guestMobile,
              guestAddress: String(dbCheckin?.address || dbBooking?.address || ''),
              companyName: String(dbCheckin?.companyName || dbBooking?.companyName || ''),
              guestGstNumber: String(dbCheckin?.gstNumber || dbBooking?.gstNumber || ''),
              roomNumbers: roomNums,
              checkInDate: String(preview.folio?.checkInDate || dbCheckin?.checkInDate || dbBooking?.checkInDate || todayIst).slice(0, 10),
              checkOutDate,
              nights: preview.folio?.nights || 1,
              bill: targetBill,
              paymentMethod: deriveMethodSummary(targetBill.paymentItems),
              isSeparateInvoice: invOpts.isSeparateInvoice,
              parentInvoiceId: invOpts.parentInvoiceId,
              invoiceScope: invOpts.invoiceScope,
              dateCreated:
                String(payload.invoiceDate || '').slice(0, 10) ||
                (existingIsFinalized ? existing?.dateCreated : '') ||
                (checkOutDate && checkOutDate < todayIst
                  ? checkOutDate
                  : existing?.dateCreated || todayIst),
              invoiceStatus: 'Finalized',
              extra: {
                isFinalInvoice: true,
                checkedOutDateTime: ctx.nowIso,
                ...(allocMeta.financialYear ? { financialYear: allocMeta.financialYear } : {}),
                ...(allocMeta.series ? { invoiceSeries: allocMeta.series } : {}),
                ...(existingIsFinalized && mustIssueFreshRevision && existing?.invoiceNumber
                  ? {
                      revisedFromInvoiceNumber: existing.invoiceNumber,
                      revisedFromInvoiceId: existing.id,
                      revisedAt: ctx.nowIso,
                    }
                  : {}),
                ...(coTimeLabel ? { departureTime: coTimeLabel, checkOutTime: coTimeLabel } : {}),
                ...(invOpts.extra || {}),
              },
            });
            const stamped = stampEntityVersion(rec, existing && !mustIssueFreshRevision ? existing : null, ctx.nowIso, caller.username || 'Front Desk');
            allocatedSoFar.unshift(stamped);
            if (existingIsFinalized && mustIssueFreshRevision && existing && finalInvId !== existing.id) {
              supersededPairs.push({ oldInv: existing, newInv: stamped });
            }
            return stamped;
          };

  return buildAndAllocate;
}
