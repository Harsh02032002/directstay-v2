import {
  BillCharge,
  BillPayment,
  calculateBill,
  r2,
} from '@directstay/shared/billing/billCalculator';
import {
  buildInvoiceRecord,
  isActiveInvoice,
} from '@directstay/shared/billing/stayBilling';
import { stayNights } from '@directstay/shared/billing/folioCollector';
import { deduplicateInvoicesByBooking } from '@directstay/shared/billing/invoiceConditions';
import {
  InvoiceNumberingSettings,
  resolveLegalInvoiceSeries,
} from '@directstay/shared/billing/invoiceNumbering';
import { stampEntityVersion } from '../../db/statePersistence';
import { resolveAuthoritativeBillSettings } from '../billing/billing.service';
import {
  AnyRec,
  OpHttpResult,
  ServerCallerCtx,
  StayOperationDeps,
  deriveMethodSummary,
  diffChangedHotelItems,
  isValidIsoYmd,
  n,
  normalizePayMode,
} from './stays.repository';

export async function runEditInvoiceReissue(args: {
  deps: StayOperationDeps;
  hotelId: string;
  targetInvoiceId: string;
  caller: ServerCallerCtx;
  payload: AnyRec;
  stateData: AnyRec;
  ctx: { revision: number; nowIso: string };
  hotel: AnyRec | null;
  bookingsList: AnyRec[];
  checkinsList: AnyRec[];
  invoicesList: AnyRec[];
  hotelInvoices: AnyRec[];
  baseSettings: ReturnType<typeof resolveAuthoritativeBillSettings>;
  numberingSettings: InvoiceNumberingSettings;
  todayIst: string;
  markSupersededInRegistry: (oldInvs: AnyRec[], replacedBy: AnyRec) => Promise<void>;
}): Promise<{ nextState?: AnyRec; result: OpHttpResult; abortPersist?: boolean }> {
  const {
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
  } = args;

          // -----------------------------------------------------------------
          // MODE 2: EditInvoiceModal Re-Issue ('edit_reissue': Room / Food / Split / Combined)
          // -----------------------------------------------------------------
          const clickedInv = hotelInvoices.find((i) => i && String(i.id) === targetInvoiceId) || null;
          if (!clickedInv) {
            return {
              abortPersist: true,
              result: { status: 404, body: { success: false, error: 'Target invoice not found.' } },
            };
          }

          const guestName = String(payload.guestName ?? clickedInv.guestName ?? '').trim();
          const guestMobile = String(payload.guestMobile ?? clickedInv.guestMobile ?? clickedInv.mobile ?? '').trim();
          const checkInDate = String(payload.checkInDate ?? clickedInv.checkInDate ?? todayIst).slice(0, 10);
          const checkOutDate = String(payload.checkOutDate ?? clickedInv.checkOutDate ?? todayIst).slice(0, 10);
          if (!guestName) {
            return { abortPersist: true, result: { status: 400, body: { success: false, error: 'Guest name is required.' } } };
          }
          if (!isValidIsoYmd(checkInDate) || !isValidIsoYmd(checkOutDate)) {
            return { abortPersist: true, result: { status: 400, body: { success: false, error: 'Valid Check-In and Check-Out dates are required.' } } };
          }
          if (checkOutDate < checkInDate) {
            return { abortPersist: true, result: { status: 400, body: { success: false, error: 'Check-Out date cannot be before Check-In date.' } } };
          }

          const scopeOfInv = (i: AnyRec | null | undefined): string => {
            const raw = String(i?.invoiceScope || '').toLowerCase().trim();
            if (raw === 'room_only' || raw === 'food_only') return raw;
            if (raw === 'only other services' && n(i?.foodCharges) > 0 && n(i?.roomCharges) <= 0) return 'food_only';
            if (raw === 'only booking' && i?.isFoodRoomSplitSettled === true) return 'room_only';
            return raw;
          };

          const clickedScope = scopeOfInv(clickedInv);
          const alreadySplit = clickedScope === 'room_only' || clickedScope === 'food_only';
          const wantSplit = Boolean(payload.wantSplit);
          const splitActive = payload.splitActive !== undefined ? Boolean(payload.splitActive) : alreadySplit || wantSplit;
          const tab = String(
            payload.tab || (alreadySplit ? (clickedScope === 'food_only' ? 'food' : 'room') : 'combined')
          ) as 'room' | 'food' | 'combined';
          const converting = !alreadySplit && wantSplit;
          const issueRoom = splitActive ? tab !== 'food' || converting : true;
          const issueFood = splitActive ? tab !== 'room' || converting : false;

          const roomNoList: string[] = Array.isArray(payload.roomNumbers)
            ? payload.roomNumbers.map((x: any) => String(x).trim()).filter(Boolean)
            : String(payload.roomNumbers || clickedInv.roomNumber || '101')
                .split(',')
                .map((x) => x.trim())
                .filter(Boolean);
          const primaryRoom = roomNoList[0] || 'N/A';

          const origInDate = String(clickedInv.checkInDate || '').slice(0, 10);
          const origOutDate = String(clickedInv.checkOutDate || '').slice(0, 10);
          const nights =
            checkInDate === origInDate && checkOutDate === origOutDate && Number(clickedInv.nights) > 0
              ? Number(clickedInv.nights)
              : stayNights(checkInDate, checkOutDate, undefined, String(clickedInv.arrivalTime || clickedInv.checkInTime || ''));

          const roomChargesAmt = Math.max(0, r2(payload.roomCharges ?? 0));
          const extraBedAmt = Math.max(0, r2(payload.extraBedCharges ?? 0));
          const extraPersonAmt = Math.max(0, r2(payload.extraPersonCharges ?? 0));
          const earlyLateAmt = Math.max(0, r2(payload.earlyCheckInCharges ?? payload.earlyLateCharges ?? 0));
          const lateOnlyAmt = Math.max(0, r2(payload.lateCheckOutCharges ?? 0));
          const servicesAmt = Math.max(0, r2(payload.serviceCharges ?? 0));
          const fineAmt = Math.max(0, r2(payload.fineCharges ?? 0));
          const discountAmt = Math.max(0, r2(payload.discount ?? 0));

          const roomCh: BillCharge[] = [];
          const pushRm = (id: string, kind: BillCharge['kind'], description: string, amt: number, extra: Partial<BillCharge> = {}) => {
            if (amt > 0) roomCh.push({ id, kind, description, amount: r2(amt), roomNumber: primaryRoom, ...extra });
          };
          pushRm('edit-room', 'room', 'Room Charges', roomChargesAmt, { nights, rate: r2(roomChargesAmt / Math.max(1, nights)) });
          pushRm('edit-xbed', 'extra_bed', 'Extra Bed Charges', extraBedAmt);
          pushRm('edit-xpax', 'extra_person', 'Extra Person Charges', extraPersonAmt);
          pushRm('edit-early', 'early_checkin', 'Early Check-In / Late Check-Out Charges', earlyLateAmt);
          pushRm('edit-late', 'late_checkout', 'Late Check-Out Charges', lateOnlyAmt);
          pushRm('edit-svc', 'service', 'Water / Laundry / Other Services', servicesAmt);
          pushRm('edit-fine', 'fine', 'Room Damage / Fine', fineAmt);

          const rawFoodLines: AnyRec[] = Array.isArray(payload.foodLines) ? payload.foodLines : [];
          const gstOn = payload.gstOn !== undefined ? Boolean(payload.gstOn) : !clickedInv.isWithoutGst;
          const foodGstOn = payload.foodGstOn !== undefined ? Boolean(payload.foodGstOn) : gstOn;
          const effectiveRoomRate = gstOn
            ? baseSettings.roomGstRate > 0
              ? baseSettings.roomGstRate
              : n(clickedInv.gstRate) > 0
              ? n(clickedInv.gstRate)
              : 5
            : 0;
          const effectiveFoodRate = foodGstOn
            ? baseSettings.foodGstRate > 0
              ? baseSettings.foodGstRate
              : 5
            : 0;

          const foodCh: BillCharge[] = rawFoodLines
            .filter((l) => l && n(l.amount) > 0)
            .map((l, i) => ({
              id: `edit-food-${i}`,
              kind: 'food' as const,
              description: String(l.description || 'Restaurant & Food Charges').trim() || 'Restaurant & Food Charges',
              amount: r2(l.amount),
              date: String(l.date || checkOutDate || todayIst).slice(0, 10),
              roomNumber: primaryRoom,
              gstExempt: !foodGstOn,
              explicitGstRate: foodGstOn ? effectiveFoodRate : 0,
            }));

          if (issueRoom && roomCh.length === 0 && !(!splitActive && foodCh.length > 0)) {
            return {
              abortPersist: true,
              result: { status: 400, body: { success: false, error: 'Room Bill needs at least one charge greater than ₹0.' } },
            };
          }
          if (issueFood && foodCh.length === 0) {
            return {
              abortPersist: true,
              result: { status: 400, body: { success: false, error: 'Add at least one food line (amount above ₹0) to issue a Food Bill.' } },
            };
          }

          const toPays = (rows: AnyRec[], tag: string): BillPayment[] =>
            (Array.isArray(rows) ? rows : [])
              .filter((r) => r && n(r.amount) > 0)
              .map((r, i) => ({
                id: String(r.id || `${tag}-${Date.now()}-${i}`),
                amount: r2(r.amount),
                method: normalizePayMode(r.method || r.paymentMethod),
                date: String(r.date || todayIst).slice(0, 10),
                reference: r.reference || r.referenceNo || undefined,
                note:
                  tag === 'food'
                    ? 'Food Bill Settlement'
                    : tag === 'room'
                    ? 'Room Bill Settlement'
                    : undefined,
              }));

          const roomPays = toPays(payload.roomPayments, splitActive ? 'room' : 'pay');
          const foodPays = toPays(payload.foodPayments, 'food');
          const settingsForBill = {
            ...baseSettings,
            roomGstRate: effectiveRoomRate,
            foodGstRate: effectiveFoodRate,
            roomRateIncludesGst: false,
          };

          const roomBill = calculateBill({ charges: roomCh, payments: roomPays, discount: discountAmt, gstEnabled: gstOn && effectiveRoomRate > 0, settings: settingsForBill });
          const foodBill = calculateBill({ charges: foodCh, payments: foodPays, discount: 0, gstEnabled: foodGstOn && effectiveFoodRate > 0, settings: settingsForBill });
          const taggedRoomForCombined = roomCh.map((c) => ({
            ...c,
            gstExempt: c.kind === 'fine' ? true : !gstOn,
            explicitGstRate: c.kind === 'fine' ? 0 : gstOn ? effectiveRoomRate : 0,
          }));
          const combinedUnsplitBill = calculateBill({
            charges: [...taggedRoomForCombined, ...foodCh],
            payments: roomPays,
            discount: discountAmt,
            gstEnabled: (gstOn && effectiveRoomRate > 0) || (foodGstOn && effectiveFoodRate > 0),
            settings: settingsForBill,
          });

          const sameStayActive = hotelInvoices.filter(
            (i) =>
              i &&
              isActiveInvoice(i) &&
              !String(i.id || '').startsWith('FOLIO-') &&
              String(i.bookingId || '') === String(clickedInv.bookingId || '')
          );
          const matchedRoomInv = alreadySplit
            ? clickedScope === 'room_only'
              ? clickedInv
              : sameStayActive.find((i) => scopeOfInv(i) === 'room_only') || null
            : null;
          const matchedFoodInv = alreadySplit
            ? clickedScope === 'food_only'
              ? clickedInv
              : sameStayActive.find((i) => scopeOfInv(i) === 'food_only') || null
            : null;

          const supersedeIds = new Set<string>();
          if (!splitActive || converting) supersedeIds.add(String(clickedInv.id));
          else {
            if (issueRoom && matchedRoomInv) supersedeIds.add(String(matchedRoomInv.id));
            if (issueFood && matchedFoodInv) supersedeIds.add(String(matchedFoodInv.id));
          }
          const supersededInvList = hotelInvoices.filter((i) => supersedeIds.has(String(i.id)));
          const oldNumbers = supersededInvList.map((i) => i.invoiceNumber).filter(Boolean);
          const keepDate = String(clickedInv.dateCreated || todayIst).slice(0, 10);
          const allocDate = isValidIsoYmd(keepDate) ? new Date(`${keepDate}T12:00:00+05:30`) : new Date();
          const preserveInSnap = checkInDate === origInDate;
          const preserveOutSnap = checkOutDate === origOutDate;
          const commonExtra = {
            isFinalInvoice: true,
            bookingNo: clickedInv.bookingNo,
            notes: String(payload.notes ?? clickedInv.notes ?? '').trim(),
            revisedFromInvoiceNumber: oldNumbers.join(', ') || undefined,
            revisedFromInvoiceId: clickedInv.id,
            revisedAt: ctx.nowIso,
            ...(preserveInSnap && clickedInv.arrivalTime ? { arrivalTime: clickedInv.arrivalTime } : {}),
            ...(preserveOutSnap && (clickedInv.departureTime || clickedInv.checkOutTime)
              ? {
                  departureTime: clickedInv.departureTime || clickedInv.checkOutTime,
                  checkOutTime: clickedInv.checkOutTime || clickedInv.departureTime,
                }
              : {}),
            ...(preserveOutSnap && clickedInv.checkedOutDateTime
              ? { checkedOutDateTime: clickedInv.checkedOutDateTime }
              : {}),
            ...(preserveOutSnap && clickedInv.plannedCheckOutDate
              ? {
                  plannedCheckOutDate: clickedInv.plannedCheckOutDate,
                  isEarlyCheckOut: Boolean(clickedInv.isEarlyCheckOut ?? true),
                }
              : {}),
          };

          const created: AnyRec[] = [];
          const runningExistingInvoices: AnyRec[] = [...hotelInvoices];
          let roomId = '';

          if (issueRoom) {
            roomId = `INV-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
            const roomBillRef = splitActive ? roomBill : combinedUnsplitBill;
            const roomLegal = resolveLegalInvoiceSeries({
              gstEnabled: roomBillRef.isGstInvoice,
              isWithoutGst: !roomBillRef.isGstInvoice,
              taxableAmount: roomBillRef.taxableAmount,
              totalTax: roomBillRef.totalTax,
              hotelGstNumber: hotel?.gstNumber,
              hotelIsGstEnabled: hotel?.isGstEnabled !== false && effectiveRoomRate > 0,
              isExemptTransaction: roomBillRef.subtotal <= 0,
            });
            const roomAlloc = await deps.allocateInvoiceNumber(deps.db, {
              hotelId,
              series: roomLegal.series,
              settings: numberingSettings,
              existingInvoices: runningExistingInvoices as any,
              invoiceId: roomId,
              bookingId: clickedInv.bookingId || null,
              allocatedBy: caller.username || caller.role || 'Admin',
              date: allocDate,
            });
            const roomRecRaw = buildInvoiceRecord({
              id: roomId,
              invoiceNumber: roomAlloc.invoiceNumber,
              hotelId,
              bookingId: clickedInv.bookingId,
              checkInId: clickedInv.checkInId,
              guestName,
              guestMobile,
              guestAddress: clickedInv.guestAddress,
              companyName: clickedInv.companyName,
              guestGstNumber: clickedInv.guestGstNumber || clickedInv.gstNumber,
              roomNumbers: roomNoList.length > 0 ? roomNoList : [primaryRoom],
              checkInDate,
              checkOutDate,
              nights,
              bill: roomBillRef,
              paymentMethod: deriveMethodSummary(roomPays.length > 0 ? roomPays : [{ id: 'f', amount: 0, method: String(clickedInv.paymentMethod || 'Cash'), date: todayIst }]) || String(clickedInv.paymentMethod || 'Cash'),
              isSeparateInvoice: splitActive ? false : Boolean(clickedInv.isSeparateInvoice),
              parentInvoiceId: splitActive ? undefined : clickedInv.parentInvoiceId,
              invoiceScope: ['Only Booking', 'Only Other Services', 'Booking + Other Services'].includes(String(clickedInv.invoiceScope))
                ? (clickedInv.invoiceScope as any)
                : 'Booking + Other Services',
              dateCreated: keepDate,
              invoiceStatus: 'Finalized',
              extra: {
                ...commonExtra,
                financialYear: roomAlloc.financialYear,
                invoiceSeries: roomAlloc.series,
                ...(splitActive ? { isFoodRoomSplitSettled: true, invoiceScope: 'room_only' } : {}),
              },
            });
            if (splitActive) (roomRecRaw as AnyRec).foodCharges = 0;
            const roomRec = stampEntityVersion(roomRecRaw, null, ctx.nowIso, caller.username || 'Admin');
            created.push(roomRec);
            runningExistingInvoices.unshift(roomRec);
          }

          if (issueFood) {
            const foodId = `INV-FOOD-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
            const foodLegal = resolveLegalInvoiceSeries({
              gstEnabled: foodBill.isGstInvoice,
              isWithoutGst: !foodBill.isGstInvoice,
              taxableAmount: foodBill.taxableAmount,
              totalTax: foodBill.totalTax,
              hotelGstNumber: hotel?.gstNumber,
              hotelIsGstEnabled: hotel?.isGstEnabled !== false && effectiveFoodRate > 0,
              isExemptTransaction: foodBill.subtotal <= 0,
            });
            const foodAlloc = await deps.allocateInvoiceNumber(deps.db, {
              hotelId,
              series: foodLegal.series,
              settings: numberingSettings,
              existingInvoices: runningExistingInvoices as any,
              invoiceId: foodId,
              bookingId: clickedInv.bookingId || null,
              suffix: '-F',
              allocatedBy: caller.username || caller.role || 'Admin',
              date: allocDate,
            });
            const foodRecRaw = buildInvoiceRecord({
              id: foodId,
              invoiceNumber: foodAlloc.invoiceNumber,
              hotelId,
              bookingId: clickedInv.bookingId,
              checkInId: clickedInv.checkInId,
              guestName,
              guestMobile,
              guestAddress: clickedInv.guestAddress,
              companyName: clickedInv.companyName,
              guestGstNumber: clickedInv.guestGstNumber || clickedInv.gstNumber,
              roomNumbers: roomNoList.length > 0 ? roomNoList : [primaryRoom],
              checkInDate,
              checkOutDate,
              nights,
              bill: foodBill,
              paymentMethod: deriveMethodSummary(foodPays) || String(clickedInv.paymentMethod || 'Cash'),
              isSeparateInvoice: true,
              parentInvoiceId: roomId || matchedRoomInv?.id,
              invoiceScope: 'Only Other Services',
              dateCreated: keepDate,
              invoiceStatus: 'Finalized',
              extra: {
                ...commonExtra,
                financialYear: foodAlloc.financialYear,
                invoiceSeries: foodAlloc.series,
                isFoodRoomSplitSettled: true,
                isSeparateInvoice: true,
                invoiceScope: 'food_only',
              },
            });
            (foodRecRaw as AnyRec).roomCharges = 0;
            const foodRec = stampEntityVersion(foodRecRaw, null, ctx.nowIso, caller.username || 'Admin');
            created.push(foodRec);
          }

          const newPrimaryRef = created[0];
          await markSupersededInRegistry(supersededInvList, newPrimaryRef);

          stateData.invoices = deduplicateInvoicesByBooking([
            ...(created as any),
            ...invoicesList.map((inv) =>
              supersedeIds.has(String(inv?.id))
                ? {
                    ...inv,
                    isSuperseded: true,
                    invoiceStatus: 'Superseded',
                    supersededByInvoiceId: newPrimaryRef.id,
                    supersededByInvoiceNumber: newPrimaryRef.invoiceNumber,
                    supersededAt: ctx.nowIso,
                  }
                : inv
            ),
          ]);

          // Keep matching Booking & Check-In synchronized with the reissued invoice totals & guest details
          const stayKeySet = new Set(
            [clickedInv.bookingId, clickedInv.checkInId].filter(Boolean).map(String)
          );
          const allActiveStayInvs = (stateData.invoices as AnyRec[]).filter(
            (i) =>
              i &&
              (i.hotelId || 'hotel-1') === hotelId &&
              isActiveInvoice(i) &&
              !String(i.id || '').startsWith('FOLIO-') &&
              (stayKeySet.has(String(i.bookingId || '')) || stayKeySet.has(String(i.checkInId || '')))
          );
          const aggGrand = r2(
            allActiveStayInvs.reduce(
              (s, inv) => s + r2(inv.totalAmount ?? inv.finalAmount ?? inv.grandTotal ?? 0),
              0
            )
          );
          const aggPaid = r2(
            allActiveStayInvs.reduce((s, inv) => s + r2(inv.paidAmount ?? inv.amountPaid ?? 0), 0)
          );
          const aggDue = Math.max(0, r2(aggGrand - aggPaid));
          const aggTax = r2(allActiveStayInvs.reduce((s, inv) => s + r2(inv.taxAmount ?? inv.gst ?? 0), 0));

          const syncedInvPayments: AnyRec[] = [];
          const seenSyncPayIds = new Set<string>();
          for (const inv of allActiveStayInvs) {
            const phList = Array.isArray(inv.paymentHistory) ? inv.paymentHistory : [];
            for (const ph of phList) {
              if (!ph) continue;
              const amt = r2(ph.amount);
              if (Math.abs(amt) <= 0.005) continue;
              const pid = String(ph.id || `pay-rei-${inv.id}-${syncedInvPayments.length}`);
              if (seenSyncPayIds.has(pid)) continue;
              seenSyncPayIds.add(pid);
              const mode = String(ph.paymentMethod || ph.method || inv.paymentMethod || 'Cash');
              syncedInvPayments.push({
                id: pid,
                amount: amt,
                paymentMethod: mode,
                paymentType: amt < 0 ? 'Refund' : String(ph.paymentType || ph.notes || '').toLowerCase().includes('advance') ? 'Advance Deposit' : 'Settle Balance',
                dateTime: String(ph.dateTime || ph.date || checkOutDate || keepDate),
                date: String(ph.date || ph.dateTime || checkOutDate || keepDate).slice(0, 10),
                referenceNo: ph.referenceNo || ph.reference,
                notes: ph.notes || ph.note || `Invoice ${inv.invoiceNumber} payment`,
              });
            }
          }
          const syncedCashSum = r2(
            syncedInvPayments
              .filter((p) => String(p.paymentMethod || '').toLowerCase() === 'cash')
              .reduce((s, p) => s + r2(p.amount), 0)
          );
          const syncedOnlineSum = r2(
            syncedInvPayments
              .filter((p) => String(p.paymentMethod || '').toLowerCase() !== 'cash')
              .reduce((s, p) => s + r2(p.amount), 0)
          );
          const shouldSyncStayGst = tab !== 'food';

          const dbBooking = bookingsList.find((b) => b && (b.hotelId || 'hotel-1') === hotelId && stayKeySet.has(String(b.id))) || null;
          if (dbBooking) {
            const updBkg = stampEntityVersion(
              {
                ...dbBooking,
                guestName,
                mobile: guestMobile,
                checkInDate,
                checkOutDate,
                nights,
                discount: discountAmt,
                discountAmount: discountAmt,
                ...(shouldSyncStayGst
                  ? {
                      isWithoutGst: !created[0].isWithoutGst ? false : true,
                      gstInvoice: !created[0].isWithoutGst,
                      gstRate: created[0].gstRate,
                    }
                  : {}),
                taxAmount: aggTax,
                gstAmount: aggTax,
                totalPayable: aggGrand,
                totalAmount: aggGrand,
                amountPaid: aggPaid,
                dueAmount: aggDue,
                ...(syncedInvPayments.length > 0 ? { payments: syncedInvPayments } : {}),
                paymentStatus: aggDue <= 0 ? 'Paid' : aggPaid > 0 ? 'Partially Paid' : 'Unpaid',
              },
              dbBooking,
              ctx.nowIso,
              caller.username || 'Admin'
            );
            stateData.bookings = bookingsList.map((b) => (b && b.id === dbBooking.id ? updBkg : b));
          }

          const dbCheckin =
            checkinsList.find(
              (c) =>
                c &&
                (c.hotelId || 'hotel-1') === hotelId &&
                (stayKeySet.has(String(c.id)) || stayKeySet.has(String(c.bookingId || '')))
            ) || null;
          if (dbCheckin) {
            const updCi = stampEntityVersion(
              {
                ...dbCheckin,
                guestName,
                mobile: guestMobile,
                checkInDate,
                checkOutDate,
                nights,
                discount: discountAmt,
                discountAmount: discountAmt,
                ...(shouldSyncStayGst
                  ? {
                      isWithoutGst: created[0].isWithoutGst,
                      gstRate: created[0].gstRate,
                    }
                  : {}),
                gstAmount: aggTax,
                totalAmount: aggGrand,
                pendingAmount: aggDue,
                ...(syncedInvPayments.length > 0
                  ? {
                      payments: syncedInvPayments,
                      cashAmountPaid: Math.max(0, syncedCashSum),
                      onlineAmountPaid: Math.max(0, syncedOnlineSum),
                    }
                  : {}),
              },
              dbCheckin,
              ctx.nowIso,
              caller.username || 'Admin'
            );
            stateData.checkins = checkinsList.map((c) => (c && c.id === dbCheckin.id ? updCi : c));
          }

          const grandAll = splitActive ? r2(roomBill.grandTotal + foodBill.grandTotal) : combinedUnsplitBill.grandTotal;
          const paidAll = splitActive ? r2(roomBill.receipts + foodBill.receipts) : combinedUnsplitBill.receipts;
          const dueAll = splitActive ? r2(roomBill.balance + foodBill.balance) : combinedUnsplitBill.balance;
          const label = !splitActive
            ? 'Combined Bill'
            : converting
            ? 'Split into Room Bill + Food Bill'
            : tab === 'room'
            ? 'Room Bill'
            : tab === 'food'
            ? 'Food Bill'
            : 'Room + Food Bills';
          const summary = `${label} edited for ${guestName} — ${oldNumbers.join(', ')} → ${created
            .map((c) => c.invoiceNumber)
            .join(' & ')} (Total ₹${grandAll.toFixed(2)}, Paid ₹${paidAll.toFixed(2)}, Due ₹${dueAll.toFixed(2)}).`;

          const auditEntry = {
            id: deps.generateAuditId('AUD-REI'),
            hotelId,
            timestamp: ctx.nowIso,
            dateTime: ctx.nowIso,
            action: 'Invoice Edited & Re-Issued (Authoritative)',
            performedBy: `${caller.username || caller.role || 'Admin'} (${caller.role || 'Admin'})`,
            details: summary,
          };
          stateData.auditLogs = [auditEntry, ...(Array.isArray(stateData.auditLogs) ? stateData.auditLogs : [])];

          return {
            result: {
              status: 200,
              body: {
                success: true,
                mergeMode: 'upsert',
                stateRevision: ctx.revision,
                created,
                supersededIds: Array.from(supersedeIds),
                summary,
                invoices: diffChangedHotelItems(invoicesList, stateData.invoices as AnyRec[], hotelId),
                bookings: diffChangedHotelItems(bookingsList, stateData.bookings as AnyRec[], hotelId),
                checkins: diffChangedHotelItems(checkinsList, stateData.checkins as AnyRec[], hotelId),
                auditLogs: [auditEntry],
              },
            },
          };
}
