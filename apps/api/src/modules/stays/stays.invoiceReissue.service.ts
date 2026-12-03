import {
  InvoiceNumberSeries,
  normalizeInvoiceNumberingSettings,
} from '@directstay/shared/billing/invoiceNumbering';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import {
  resolveAuthoritativeBillSettings,
  resolveHotelRecord,
} from '../billing/billing.service';
import { commitAuthoritativeStateMutation } from '../../db/statePersistence';
import {
  AnyRec,
  OpHttpResult,
  ServerCallerCtx,
  StayOperationDeps,
  withIdempotency,
} from './stays.repository';
import { runScopedInvoiceReissue } from './stays.invoiceReissueScoped.service';
import { runEditInvoiceReissue } from './stays.invoiceReissueEdit.service';

export async function executeAuthoritativeInvoiceReissue(
  deps: StayOperationDeps,
  params: {
    hotelId: string;
    invoiceId?: string;
    stayId?: string;
    caller: ServerCallerCtx;
    payload: AnyRec;
    idempotencyKey?: string;
    expectedRevision?: number | null;
  }
): Promise<OpHttpResult> {
  const { hotelId, caller, payload } = params;
  const action = String(payload.action || 'edit_reissue').trim();
  const targetInvoiceId = String(params.invoiceId || payload.invoiceId || '').trim();
  const targetStayId = String(params.stayId || payload.bookingId || payload.checkinId || '').trim();

  if (action === 'edit_reissue' && !targetInvoiceId) {
    return { status: 400, body: { success: false, error: 'invoiceId is required to reissue invoice.' } };
  }
  if (action === 'scoped_reissue' && !targetStayId) {
    return { status: 400, body: { success: false, error: 'bookingId or stayId is required for scoped invoice issue.' } };
  }

  const effectiveIdemKey =
    params.idempotencyKey ||
    `reissue:${targetInvoiceId || targetStayId}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;

  const exec = await withIdempotency(
    deps,
    hotelId,
    'invoice_reissue',
    effectiveIdemKey,
    async () => {
      const committed = await commitAuthoritativeStateMutation<OpHttpResult>({
        db: deps.db,
        rawDb: deps.rawDb,
        mongoClient: deps.mongoClient,
        isSandbox: deps.isSandbox,
        withLock: deps.withLock,
        expectedRevision: params.expectedRevision,
        changedKeys: new Set(['invoices', 'bookings', 'checkins', 'vouchers', 'auditLogs']),
        syncMemState: deps.syncMemState,
        syncDomains: deps.syncDomains,
        mutate: async (stateData, ctx) => {
          const hotel = resolveHotelRecord(stateData, hotelId);
          const bookingsList: AnyRec[] = Array.isArray(stateData.bookings) ? stateData.bookings : [];
          const checkinsList: AnyRec[] = Array.isArray(stateData.checkins) ? stateData.checkins : [];
          const invoicesList: AnyRec[] = Array.isArray(stateData.invoices) ? stateData.invoices : [];
          const roomsList: AnyRec[] = Array.isArray(stateData.rooms) ? stateData.rooms : [];
          const posList: AnyRec[] = Array.isArray(stateData.posOrders) ? stateData.posOrders : [];
          const waterList: AnyRec[] = Array.isArray(stateData.waterBottles) ? stateData.waterBottles : [];
          const laundryList: AnyRec[] = Array.isArray(stateData.laundryOrders) ? stateData.laundryOrders : [];
          const vouchersList: AnyRec[] = Array.isArray(stateData.vouchers) ? stateData.vouchers : [];

          const hotelInvoices = invoicesList.filter((i) => i && (i.hotelId || 'hotel-1') === hotelId);
          const hotelRooms = roomsList.filter((r) => r && (r.hotelId || 'hotel-1') === hotelId);
          const hotelPos = posList.filter((o) => o && (o.hotelId || 'hotel-1') === hotelId);
          const hotelWater = waterList.filter((w) => w && (w.hotelId || 'hotel-1') === hotelId);
          const hotelLaundry = laundryList.filter((l) => l && (l.hotelId || 'hotel-1') === hotelId);
          const baseSettings = resolveAuthoritativeBillSettings(hotel, stateData, hotelId);
          const numberingSettings = normalizeInvoiceNumberingSettings(hotel);
          const todayIst = getTodayIst();

          const markSupersededInRegistry = async (oldInvs: AnyRec[], replacedBy: AnyRec) => {
            for (const oldInv of oldInvs) {
              if (oldInv?.invoiceNumber) {
                const oldNumRaw = String(oldInv.invoiceNumber).trim();
                const oldNumUpper = oldNumRaw.toUpperCase();
                const oldSeries: InvoiceNumberSeries =
                  oldInv.invoiceSeries === 'NON_GST' || oldInv.isWithoutGst ? 'NON_GST' : 'GST';
                await deps.db.collection('invoice_registry').updateOne(
                  { hotelId, invoiceNumberUpper: oldNumUpper },
                  {
                    $set: {
                      status: 'Superseded',
                      supersededByInvoiceId: replacedBy.id,
                      supersededByInvoiceNumber: replacedBy.invoiceNumber,
                      supersededAt: ctx.nowIso,
                      updatedAt: ctx.nowIso,
                    },
                    $setOnInsert: {
                      hotelId,
                      invoiceNumber: oldNumRaw,
                      invoiceNumberUpper: oldNumUpper,
                      series: oldSeries,
                      prefix: oldSeries === 'GST' ? numberingSettings.gstPrefix : numberingSettings.nonGstPrefix,
                      financialYear: oldInv.financialYear || replacedBy.financialYear || '',
                      invoiceId: oldInv.id || null,
                      bookingId: oldInv.bookingId || null,
                      allocatedBy: 'LegacyHistoricalLock',
                      createdAt: oldInv.dateCreated || ctx.nowIso,
                    },
                  },
                  { upsert: true }
                ).catch(() => {});
              }
            }
          };


          if (action === 'scoped_reissue') {
            return runScopedInvoiceReissue({
              deps,
              hotelId,
              targetStayId,
              caller,
              payload,
              stateData,
              ctx,
              hotel,
              bookingsList,
              checkinsList,
              invoicesList,
              vouchersList,
              hotelInvoices,
              hotelRooms,
              hotelPos,
              hotelWater,
              hotelLaundry,
              baseSettings,
              numberingSettings,
              todayIst,
              markSupersededInRegistry,
            });
          }

          return runEditInvoiceReissue({
            deps,
            hotelId,
            targetInvoiceId,
            caller,
            payload,
            stateData,
            ctx,
            hotel,
            bookingsList,
            checkinsList,
            invoicesList,
            hotelInvoices,
            baseSettings,
            numberingSettings,
            todayIst,
            markSupersededInRegistry,
          });
        },
      });
      return committed.result;
    }
  );

  return exec.payload;
}
