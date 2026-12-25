import { HousekeepingTask, PosOrderRecord } from '@directstay/shared/types/hub';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function hydrateOpsFinanceStaff(ctx: any) {
  const { mappedRooms, appCheckins = [], appBookings = [], appInvoices = [], currentRole, appExpenses, appStaff, appAuditLogs, appWaterBottles, appPosItems, appPosOrders, appInventoryProducts, appInventorySuppliers, appInventoryPurchases, appInventoryStockMovements, appPettyCash, appCashBankAccounts, appVouchers, appOwnerPayments, appReimbursements, appDailyClosings, appLaundryOrders, appLostAndFoundItems, appCleaningLogs, billSettings, setTasks, setLaundryOrders, setLostFound, setPosMenu, setPosOrders, setInventoryItems, setSuppliers, setPurchases, setStockMovements, setExpenses, setVouchers, setAccounts, setPettyCash, setOwnerPayments, setReimbursements, setDailyClosings, setStaff, setWaterLogs, setAuditLogs } = ctx;
    // Map housekeeping tasks from cleaningLogs
    const mappedTasks: HousekeepingTask[] = appCleaningLogs.map((cl) => {
      const matchedRm = mappedRooms.find((r) => r.number === cl.roomNumber);
      return {
        id: cl.id,
        roomId: `rm-${cl.roomNumber}`,
        roomName: `Room ${cl.roomNumber}`,
        roomNumber: cl.roomNumber,
        category: cl.category || matchedRm?.category || 'Standard',
        floor: cl.floor || matchedRm?.floor || '1st Floor',
        description: cl.notes || 'Room Cleaning & Sanitization',
        notes: cl.notes,
        priority: cl.priority || 'Normal',
        completedAt: cl.completedAt || cl.inspectedAt || cl.cleanedAt,
        inspectedBy: cl.inspectedBy,
        inspectedAt: cl.inspectedAt,
        taskType: cl.status === 'Inspection' ? 'Inspection' : 'Cleaning',
        assignedTo: cl.assignedStaff || 'Unassigned',
        timing: cl.assignedAt || (cl as any).date || '',
        status:
          cl.status === 'Cleaned' || cl.status === 'Inspected' || (cl.status as any) === 'Completed'
            ? 'Completed'
            : cl.status === 'Inspection'
            ? 'Inspection'
            : cl.status === 'In Progress'
            ? 'In Progress'
            : 'Pending',
        checklist: cl.checklistCompleted || ['Change bedsheets', 'Sanitize bathroom', 'Restock amenities'],
      };
    });
    setTasks(mappedTasks);

    // Map laundry
    setLaundryOrders(
      appLaundryOrders.map((lo) => ({
        id: lo.id,
        orderNumber: lo.orderNumber || lo.id,
        orderType: lo.orderType === 'Hotel Linen Laundry' ? 'Hotel Linen' : 'Guest Laundry',
        roomNumber: lo.roomNumber,
        guestName: lo.guestName,
        itemsSummary:
          (lo.items || [])
            .map((i) => `${i.quantity}x ${i.name || (i as any).itemName || 'Item'}`)
            .join(', ') ||
          lo.notes ||
          'Laundry',
        totalAmount: Number(lo.totalAmount) || 0,
        paymentStatus:
          lo.paymentStatus === 'Paid'
            ? 'Paid'
            : lo.paymentStatus === 'Billed to Room' || (lo as any).postToRoomBill
            ? 'Billed to Room'
            : 'Pending',
        deliveryStatus: (lo.deliveryStatus as any) || (lo as any).status || 'Pending',
        date: lo.date || (lo as any).createdAt || '',
        handledBy: lo.handledBy || (lo as any).assignedVendorOrStaff || 'Housekeeping',
      }))
    );

    // Map Lost & Found (preserving full Lost + Found + Matching + Audit schema)
    setLostFound(
      appLostAndFoundItems.map((lf) => ({
        id: lf.id,
        hotelId: lf.hotelId,
        recordType: lf.recordType || (String(lf.status || '').startsWith('Lost') ? 'lost' : 'found'),
        itemName: lf.itemName,
        category: lf.category || 'Others',
        description: lf.description,
        roomNumber: lf.roomNumber || lf.locationFound || 'Lobby',
        bookingId: lf.bookingId,
        checkInId: lf.checkInId,
        source: lf.source,
        locationFound: lf.locationFound,
        foundBy: lf.foundByStaff || (lf as any).foundBy || 'Staff',
        dateFound: lf.dateFound || (lf as any).foundDate || lf.dateReported || '',
        storageLocation: lf.storageLocation,
        guestName: lf.guestName,
        guestMobile: lf.guestMobile,
        guestEmail: lf.guestEmail,
        dateReported: lf.dateReported,
        lastSeenLocation: lf.lastSeenLocation,
        reportedByStaff: lf.reportedByStaff,
        matchedItemId: lf.matchedItemId,
        matchedItemName: lf.matchedItemName,
        matchedBy: lf.matchedBy,
        matchedAt: lf.matchedAt,
        matchNotes: lf.matchNotes,
        status:
          lf.status === 'Claimed' || (lf.status as any) === 'Returned'
            ? 'Returned to Guest'
            : lf.status === 'Disposed'
            ? 'Closed'
            : lf.status === 'Registered'
            ? (lf.recordType === 'lost' ? 'Lost – Reported' : 'Found – Registered')
            : (lf.status as any) || 'Found – Registered',
        claimedBy: lf.claimedByGuest || (lf as any).claimedBy || (lf as any).claimedByGuestName,
        claimGuestMobile: lf.claimGuestMobile,
        claimIdProof: lf.claimIdProof,
        claimDate: lf.claimDate,
        returnedBy: lf.returnedBy,
        returnNotes: lf.returnNotes,
        closedAt: lf.closedAt,
        closedBy: lf.closedBy,
        closedReason: lf.closedReason,
        createdAt: lf.createdAt,
        updatedAt: lf.updatedAt,
        auditHistory: lf.auditHistory,
      }))
    );

    // Map POS menu & orders
    setPosMenu(
      appPosItems.map((pi) => ({
        id: pi.id,
        code: pi.code || (pi as any).sku || pi.id.slice(-5).toUpperCase(),
        name: pi.name,
        category: (pi.category as any) || 'North Indian',
        subCategory: (pi as any).subCategory,
        price: Number(pi.price) || 0,
        costPrice: (pi as any).costPrice !== undefined ? Number((pi as any).costPrice) : undefined,
        taxRate: Number(pi.taxRate ?? (pi as any).gstRate) || 5,
        isVeg: (pi as any).isVeg !== false,
        available: pi.available !== false && (pi as any).isAvailable !== false,
        isActive: (pi as any).isActive !== false,
        image: pi.image,
        description: (pi as any).description,
        prepTime: (pi as any).prepTime !== undefined ? Number((pi as any).prepTime) : undefined,
        kitchenStation: (pi.kitchenStation as any) || 'Main Kitchen',
        variants: Array.isArray(pi.variants) ? pi.variants : undefined,
        addons: Array.isArray(pi.addons) ? pi.addons : undefined,
        modifiers: Array.isArray(pi.modifiers) ? pi.modifiers : undefined,
        mealWindows: Array.isArray((pi as any).mealWindows) ? (pi as any).mealWindows : undefined,
        stockTracking: Boolean((pi as any).stockTracking),
        currentStock: (pi as any).currentStock !== undefined ? Number((pi as any).currentStock) : undefined,
        recipeIngredients: Array.isArray((pi as any).recipeIngredients) ? (pi as any).recipeIngredients : undefined,
      }))
    );
    // A food order posted to the room is paid once that stay's bill is cleared (checked out with nothing due, or a
    // paid checkout invoice), so POS shows it as Paid instead of a room-folio balance.
    const settledStayIds = settledRoomStayIds(appCheckins, appBookings, appInvoices);
    setPosOrders(
      appPosOrders.map((po) => {
        const anyPo = po as any;
        const isRoomPosted = po.paymentMethod === 'Room Charge' || anyPo.postToRoomBill;
        const roomBillCleared = isRoomPosted && Boolean(anyPo.bookingId) && settledStayIds.has(String(anyPo.bookingId));
        const resolvedPaySt: PosOrderRecord['paymentStatus'] =
          (roomBillCleared ? 'Paid' : '') ||
          anyPo.paymentStatusDetail ||
          (isRoomPosted
            ? 'Unpaid (Room Folio)'
            : po.paymentStatus === 'Paid'
            ? 'Paid'
            : (Number(anyPo.amountPaid) || 0) > 0
            ? 'Partially Paid'
            : 'Unpaid');
        return {
          id: po.id,
          orderNumber: po.orderNumber || po.id,
          orderType:
            po.orderType === 'Room Service' || po.orderType === 'Room Charge'
              ? 'Room Service'
              : po.orderType === 'Takeaway'
              ? 'Takeaway'
              : 'Dine In',
          roomNumber: po.roomNumber,
          roomName: po.roomNumber ? `Room ${po.roomNumber}` : undefined,
          bookingId: anyPo.bookingId,
          tableNumber: po.tableNo || anyPo.tableNumber,
          pax: anyPo.pax,
          waiterName: po.waiterName || anyPo.waiterName,
          customerName: po.guestName || 'Guest',
          customerPhone: po.customerPhone || anyPo.guestMobile || '',
          items: (po.items || []).map((it: any) => ({
            itemId: it.itemId,
            name: it.itemName || it.name || 'Item',
            qty: Number(it.quantity ?? it.qty) || 1,
            price: Number(it.price) || 0,
            total: Number(it.total) || (Number(it.quantity ?? it.qty) || 1) * (Number(it.price) || 0),
            menuPrice: it.menuPrice,
            overrideReason: it.overrideReason,
            variant: it.selectedVariant || it.variant,
            addons: it.selectedAddons || it.addons,
            addonPriceTotal: it.addonPriceTotal,
            kitchenStation: it.kitchenStation,
            itemNotes: it.itemNotes,
            itemDiscount: it.itemDiscount,
            itemStatus: it.itemStatus,
          })),
          subtotal: Number(po.subtotal) || 0,
          discount: Number(po.discount) || 0,
          packagingCharge: anyPo.packagingCharge ? Number(anyPo.packagingCharge) : undefined,
          taxAmount: Number(po.taxAmount ?? anyPo.gstAmount) || 0,
          grandTotal: Number(po.grandTotal ?? anyPo.totalAmount) || 0,
          paymentMethod: (po.paymentMethod as any) || 'Cash',
          paymentStatus: resolvedPaySt,
          kotStatus:
            (po.kitchenStatus as any) ||
            anyPo.kotStatus ||
            (po.status === 'Cancelled'
              ? 'Cancelled'
              : po.status === 'KOT Sent'
              ? 'KOT Sent'
              : 'Served'),
          instructions: po.notes || anyPo.instructions,
          dateTime: anyPo.createdAt || po.date || '',
          payments: Array.isArray(anyPo.payments) ? anyPo.payments : undefined,
          // Paid with the room bill: nothing is left to collect on the POS order, so no Due amount and no Settle button.
          amountPaid: roomBillCleared
            ? Number(po.grandTotal ?? anyPo.totalAmount) || 0
            : anyPo.amountPaid !== undefined ? Number(anyPo.amountPaid) : undefined,
          balanceDue: roomBillCleared ? 0 : anyPo.balanceDue !== undefined ? Number(anyPo.balanceDue) : undefined,
          paymentSummary: anyPo.paymentSummary,
          isOpenCheck: Boolean(anyPo.isOpenCheck),
          isHeld: Boolean(po.isHeld || anyPo.isHeld),
          holdNote: po.holdNote || anyPo.holdNote,
          checkId: anyPo.checkId,
          kotNumber: anyPo.kotNumber,
          isSupplementaryKot: Boolean(anyPo.isSupplementaryKot),
          reprintCount: anyPo.reprintCount,
          pickupTime: anyPo.pickupTime,
          pickupStatus: anyPo.pickupStatus,
          advanceBookingId: anyPo.advanceBookingId,
          advanceDepositApplied: anyPo.advanceDepositApplied,
          isWithoutGst: Boolean(po.isWithoutGst),
          pricesIncludeGst: anyPo.pricesIncludeGst === true ? true : undefined,
          gstRate: anyPo.gstRate,
          customerGstin: anyPo.customerGstin,
          companyName: anyPo.companyName,
          customerAddress: anyPo.customerAddress || po.deliveryAddress,
          tourNo: anyPo.tourNo,
          nationality: anyPo.nationality,
          voidedAt: anyPo.voidedAt,
          voidReason: anyPo.voidReason,
          voidedBy: anyPo.voidedBy,
          refundAmount: anyPo.refundAmount,
          discountMeta: anyPo.discountMeta,
          settlement: anyPo.settlement,
          priceOverrides: anyPo.priceOverrides,
          bomDeducted: Boolean(anyPo.bomDeducted),
          bomReversed: Boolean(anyPo.bomReversed),
          bomDeductionSnapshot: Array.isArray(anyPo.bomDeductionSnapshot) ? anyPo.bomDeductionSnapshot : undefined,
        };
      })
    );

    // Map Inventory
    setInventoryItems(
      appInventoryProducts.map((ip) => ({
        id: ip.id,
        code: ip.code || (ip as any).sku || ip.id.slice(-6).toUpperCase(),
        name: ip.name,
        category: (ip.category || (ip as any).categoryName || 'Housekeeping & Cleaning') as any,
        unit: (ip.unit as any) || 'Pcs',
        purchasePrice: Number(ip.purchasePrice ?? (ip as any).costPrice) || 0,
        currentStock: Number(ip.currentStock) || 0,
        minStock:
          ip.minimumStock !== undefined
            ? Number(ip.minimumStock)
            : (ip as any).minStockLevel !== undefined
            ? Number((ip as any).minStockLevel)
            : 5,
        supplierName: (ip as any).supplierName || 'Vendor',
        lastUpdated: ip.lastUpdated || getTodayIst(),
        ...((ip as any).linenTracked && (ip as any).linenStock ? { linenStock: (ip as any).linenStock } : {}),
      }))
    );
    setSuppliers(
      appInventorySuppliers.map((s) => ({
        id: s.id,
        name: s.name,
        category: (s as any).suppliedCategories?.[0] || 'General',
        contactPerson: (s as any).contactPerson || s.name,
        mobile: s.mobile || (s as any).phone || '',
        gstin: s.gst || (s as any).gstNumber || '',
        city: s.address || '',
        balancePayable: 0,
      }))
    );
    setPurchases(
      appInventoryPurchases.map((p) => ({
        id: p.id,
        poNumber: p.purchaseNumber || (p as any).invoiceNumber || p.id,
        supplierName: p.supplierName,
        itemsSummary: (p.items || []).map((i) => `${i.quantity}x ${i.productName}`).join(', '),
        totalAmount: Number(p.grandTotal ?? (p as any).totalAmount) || 0,
        status: 'Received',
        paymentStatus: p.paymentStatus === 'Paid' ? 'Paid' : p.paymentStatus === 'Partial' ? 'Partial' : 'Unpaid',
        date: p.date || (p as any).purchaseDate || '',
      }))
    );
    setStockMovements(
      appInventoryStockMovements.map((m) => ({
        id: m.id,
        date: m.date,
        productName: m.productName,
        type: m.type === 'IN' ? 'IN' : (m.type as string) === 'MOVE' ? 'MOVE' : 'OUT',
        qty: Number(m.quantity) || 0,
        department: (m as any).department || 'Housekeeping',
        reason: m.reason || m.notes || '',
        handledBy: (m as any).performedBy || 'Staff',
      }))
    );

    // Map Finance
    setExpenses(
      appExpenses.map((e) => ({
        id: e.id,
        expenseNo: e.expenseNo || e.id,
        date: e.date,
        category: e.category,
        department: e.department || 'Operations',
        vendorName: e.vendorName || 'Vendor',
        description: e.description,
        amount: Number(e.amount) || 0,
        gstAmount: Number(e.gstAmount ?? e.taxAmount) || 0,
        paymentMethod: (e.paymentMethod as any) || 'Cash',
        paymentStatus:
          (e as any).paymentStatus === 'Unpaid' || (e as any).paymentStatus === 'Pending / Payable'
            ? 'Pending / Payable'
            : 'Paid',
        amountPaid:
          (e as any).amountPaid !== undefined
            ? Number((e as any).amountPaid) || 0
            : (e as any).paymentStatus === 'Unpaid' || (e as any).paymentStatus === 'Pending / Payable'
            ? 0
            : Number(e.amount) || 0,
        outstandingAmount:
          (e as any).outstandingAmount !== undefined
            ? Number((e as any).outstandingAmount) || 0
            : (e as any).paymentStatus === 'Unpaid' || (e as any).paymentStatus === 'Pending / Payable'
            ? Number(e.amount) || 0
            : 0,
        paidDate: (e as any).paidDate,
        approvalStatus: (e.approvalStatus as any) || 'Approved',
        recordedBy: e.createdBy || (e as any).recordedBy || 'Admin',
      }))
    );
    setVouchers(
      appVouchers.map((v) => ({
        id: v.id,
        voucherNo: v.voucherNumber || v.id,
        type:
          v.voucherType === 'Receipt Voucher' || (v.voucherType as any) === 'Receipt'
            ? 'Receipt Voucher'
            : 'Payment Voucher',
        date: v.date,
        partyName: v.partyName || 'Guest / Vendor',
        category: v.category || 'General',
        amount: Number(v.amount) || 0,
        paymentMethod: (v.paymentMethod || (v as any).paymentMode || 'Cash') as any,
        referenceNo: v.referenceNo || (v as any).referenceNumber || '',
        narration: v.narration || (v as any).description || '',
        preparedBy: v.preparedBy || (v as any).createdBy || 'Accounts',
        sourceType: (v as any).sourceType,
      }))
    );
    setAccounts(
      appCashBankAccounts.map((a) => ({
        id: a.id,
        accountName: a.accountName,
        accountType:
          a.accountType === 'Cash Drawer' || (a.accountType as any) === 'Cash'
            ? 'Cash Drawer'
            : a.accountType === 'UPI / Digital' || (a.accountType as any) === 'UPI'
            ? 'UPI Merchant'
            : a.accountType === 'POS Machine / Card'
            ? 'POS Card Terminal'
            : 'Bank Account',
        accountNumber: a.accountNumber || '',
        openingBalance: Number(a.openingBalance) || 0,
        inflowTotal: 0,
        outflowTotal: 0,
        currentBalance: Number(a.currentBalance) || 0,
        lastReconciled: a.lastReconciled || '',
      }))
    );
    setPettyCash(
      appPettyCash.map((pc) => ({
        id: pc.id,
        date: pc.date,
        type:
          pc.type === 'Inflow' || (pc.type as any) === 'Addition' || (pc.type as any) === 'Opening'
            ? 'Inflow'
            : 'Outflow',
        category: pc.category || 'Petty Cash',
        amount: Number(pc.amount) || 0,
        handler: pc.handler || (pc as any).handledBy || 'Front Desk',
        notes: pc.notes || (pc as any).description || '',
        ...((pc as any).sourceType ? { sourceType: (pc as any).sourceType } : {}),
        ...((pc as any).sourceId ? { sourceId: (pc as any).sourceId } : {}),
      }))
    );
    setOwnerPayments(
      appOwnerPayments.map((op) => ({
        id: op.id,
        date: op.date,
        directorName: op.directorName || (op as any).ownerName || 'Owner',
        type:
          op.type === 'Capital Injection' ||
          op.type === 'Capital Introduced' ||
          (op as any).paymentType === 'Capital Infusion'
            ? 'Capital Injection'
            : op.type === 'Director Remuneration'
            ? 'Director Remuneration'
            : op.type === 'Profit Distribution'
            ? 'Profit Distribution'
            : 'Owner Withdrawal / Drawing',
        amount: Number(op.amount) || 0,
        paymentMethod: (op.paymentMethod || (op as any).paymentMode || 'Bank Transfer') as any,
        referenceNo: op.referenceNo || '',
        notes: op.notes || '',
      }))
    );
    setReimbursements(
      appReimbursements.map((r) => ({
        id: r.id,
        date: r.date,
        staffName: r.staffName,
        department: r.staffRole || (r as any).department || 'Operations',
        title: r.expenseTitle || (r as any).description || r.category || 'Staff Expense',
        amount: Number(r.amount) || 0,
        status: r.status === 'Paid' ? 'Paid' : r.status === 'Approved' ? 'Approved' : 'Pending',
      }))
    );
    setDailyClosings(
      appDailyClosings.map((dc) => ({
        id: dc.id,
        date: dc.date,
        openingCash: Number(dc.openingCash) || 0,
        roomCashIn: Number(dc.roomCashCollected ?? (dc as any).cashSales) || 0,
        posCashIn: Number(dc.posCashCollected) || 0,
        cashExpensesOut:
          (Number(dc.expensesPaidInCash ?? (dc as any).cashExpenses) || 0) +
          (Number(dc.pettyCashOutflow) || 0),
        expectedClosing: Number(dc.expectedClosingCash ?? dc.closingCashSystem) || 0,
        physicalCounted: Number(dc.physicalCashCounted ?? dc.closingCashActual ?? (dc as any).actualClosingCash) || 0,
        discrepancy: Number(dc.discrepancy ?? dc.cashMismatch) || 0,
        closedBy: dc.closedBy || 'Reception',
        status: (dc.discrepancy ?? 0) === 0 ? 'Balanced' : 'Discrepancy Logged',
      }))
    );

    // Map Staff
    setStaff(
      appStaff.map((s) => {
        const anyS = s as any;
        return {
          id: s.id,
          name: s.name,
          role: (s.designation as any) || (s.role as any) || 'Receptionist',
          department: (s.department as any) || 'Front Office',
          mobile: s.mobile || anyS.phone || '',
          email: anyS.email || '',
          username: s.username || s.name.toLowerCase().replace(/\s+/g, '.'),
          password: s.plainPassword || s.password || `${s.name.split(' ')[0]}@123`,
          shift: (anyS.shift || s.shiftTiming || 'Morning (7AM–3PM)') as any,
          salary: Number(s.salary) || 0,
          joiningDate: s.joiningDate || anyS.joinDate || '',
          status: s.status === 'Active' ? 'Active' : 'On Leave',
          checkInsHandled: Number(s.checkInsCount) || 0,
          roomsCleaned: Number(s.roomsCleanedCount) || 0,
        };
      })
    );

    // Map Water Bottles (reads BOTH legacy & hub fields so 0-bottle bugs never happen!)
    setWaterLogs(
      appWaterBottles
        .filter((w) => w.recordType !== 'service_catalog' && w.recordType !== 'service_allocation')
        .map((w) => {
          const anyW = w as any;
          const chgCount =
            anyW.extraChargeableCount !== undefined
              ? Number(anyW.extraChargeableCount) || 0
              : w.isChargeable
              ? Number(w.quantity) || 0
              : 0;
          const compCount =
            anyW.complimentaryCount !== undefined
              ? Number(anyW.complimentaryCount) || 0
              : w.isChargeable
              ? 0
              : Number(w.quantity) || 0;
          const totalQty = Number(w.quantity) || compCount + chgCount;
          const amt = r2(w.chargeAmount ?? w.totalAmount ?? anyW.totalCharge ?? 0);
          const isChg = Boolean(w.isChargeable === true || chgCount > 0 || amt > 0);
          const rate =
            Number(w.unitPrice ?? anyW.ratePerBottle) ||
            (chgCount > 0 ? r2(amt / chgCount) : billSettings.waterBottleRate);
          return {
            id: w.id,
            date: w.date,
            dateTime: w.dateTime || w.date,
            roomNumber: w.roomNumber,
            bookingId: w.bookingId,
            checkInId: w.checkInId || w.checkinId,
            guestName: w.guestName || 'Guest',
            qty: totalQty,
            complimentaryCount: compCount,
            extraChargeableCount: chgCount,
            ratePerBottle: rate,
            isChargeable: isChg,
            amount: amt,
            deliveredBy: w.deliveredBy || anyW.suppliedBy || 'Front Desk',
          };
        })
    );

    // Map Audit Logs
    setAuditLogs(
      appAuditLogs.map((a) => ({
        id: a.id,
        timestamp: a.dateTime ? new Date(a.dateTime).toLocaleString('en-IN') : '',
        actorName: a.performedBy || a.actorUsername || 'User',
        actorRole: a.actorRole || currentRole,
        module: 'PMS',
        action: a.action,
        details: a.details,
        severity: a.outcome === 'failed' || (a.outcome as string) === 'failure' ? 'warning' : 'info',
      }))
    );
}

/**
 * Ids of stays (check-in / booking ids) whose room bill is fully cleared: the live checkout invoice is paid, or, with no
 * live invoice yet (guest still in house after Settle Now), the stay's booking shows nothing due.
 */
export function settledRoomStayIds(checkins: any[], bookings: any[], invoices: any[]): Set<string> {
  const out = new Set<string>();
  const withLiveInvoice = new Set<string>();
  const ids = (x: any) => [x?.bookingId, x?.checkInId, x?.checkinId, x?.stayId].filter(Boolean).map(String);
  for (const inv of Array.isArray(invoices) ? invoices : []) {
    if (!inv || /cancel|void|supersed|credit/i.test(`${inv.invoiceStatus || ''} ${inv.status || ''}`)) continue;
    const stay = ids(inv);
    // Only a final (checkout) invoice decides; the in-house draft stay invoice ("Generated") can lag behind payments.
    if (/final|paid|issued/i.test(String(inv.invoiceStatus || ''))) stay.forEach((id) => withLiveInvoice.add(id));
    const total = Number(inv.totalAmount ?? inv.grandTotal ?? 0);
    const paid = Number(inv.amountPaid ?? inv.paidAmount ?? 0);
    if (inv.isPaid === true || /^(fully )?paid$/i.test(String(inv.paymentStatus || '')) || (total > 0 && paid >= total - 0.5)) {
      stay.forEach((id) => out.add(id));
    }
  }
  const lists = [...(Array.isArray(bookings) ? bookings : []), ...(Array.isArray(checkins) ? checkins : [])];
  for (const b of lists) {
    if (!b) continue;
    const stay = [b.id, b.bookingId].filter(Boolean).map(String);
    if (stay.some((id) => withLiveInvoice.has(id))) continue; // the invoice decides once there is one
    const due = Number(b.dueAmount ?? b.balanceAmount ?? NaN);
    if (/^fully paid$/i.test(String(b.paymentStatus || '')) || (Number.isFinite(due) && due <= 0.5 && Number(b.amountPaid || 0) > 0)) {
      stay.forEach((id) => out.add(id));
    }
  }
  return out;
}
