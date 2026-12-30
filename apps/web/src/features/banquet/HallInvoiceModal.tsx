import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Printer, X } from 'lucide-react';
import { useAppShell } from '../../app/app-shell/context';
import { showToast } from '@directstay/shared/lib/toast';
import { buildHallInvoiceRecord, findHallInvoice } from '@directstay/shared/banquet/hallInvoice';
import { invoiceRecordToPrintHtml } from '@directstay/shared/print/pdfDownload';
import { openPrintWindow } from '@directstay/shared/print/printDocument';
import { requestAtomicInvoiceNumber } from '@directstay/shared/billing/stayBilling';
import { normalizeBillSettings } from '@directstay/shared/billing/billCalculator';

const printHtml = (record: any, hotel: any) => invoiceRecordToPrintHtml(record, hotel, null, null, 'all', []);

/**
 * Tax invoice of a hall booking. The first time it is opened the invoice gets the hotel's next invoice
 * number and is saved with the other invoices; after that the same invoice opens again.
 */
export default function HallInvoiceModal({ booking, onClose }: { booking: any; onClose: () => void }) {
  const shell = useAppShell();
  const hotel = useMemo(() => shell.activeHotelObj || {}, [shell.activeHotelObj]);
  const hotelId: string = shell.effectiveTenantHotelId || shell.selectedHotelId || hotel.id || '';
  const [record, setRecord] = useState<any | null>(() => findHallInvoice(shell.invoices, booking.id) || null);
  const started = useRef(false);
  // The number comes from the server, so read the newest invoices when it arrives.
  const latest = useRef(shell);
  latest.current = shell;

  useEffect(() => {
    if (record || started.current) return;
    started.current = true;
    const id = `INV-HALL-${booking.id}`;
    const settings = normalizeBillSettings(null, hotel);
    void requestAtomicInvoiceNumber({
      isFinalizing: true,
      series: Number(booking.gstRate) > 0 ? 'GST' : 'NON_GST',
      hotelId,
      invoiceId: id,
      bookingId: String(booking.id),
      exemptionReason: Number(booking.gstRate) > 0 ? undefined : 'Hall booking without GST',
      settings: settings.invoiceNumbering,
      existingInvoices: shell.invoices,
    })
      .then(({ invoiceNumber }) => {
        const made = buildHallInvoiceRecord({ booking, hotel, hotelId, id, invoiceNumber });
        latest.current.handleUpdateInvoices([made, ...(latest.current.invoices || [])]);
        latest.current.handleAddAuditLogDirectly?.('Banquet Hall Invoice', `${invoiceNumber} for ${booking.bookingNumber}`);
        setRecord(made);
      })
      .catch(() => {
        showToast('The invoice could not be made. Please try again.', 'error');
        onClose();
      });
  }, [record, booking, hotel, hotelId, shell, onClose]);

  const html = useMemo(() => (record ? printHtml(record, hotel) : ''), [record, hotel]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" role="dialog" aria-label="Hall invoice" data-testid="hall-invoice">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-slate-200">
          <h3 className="font-extrabold text-slate-900 text-sm">
            Hall invoice {record?.invoiceNumber ? `• ${record.invoiceNumber}` : ''}
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!record}
              onClick={() => openPrintWindow(html, true)}
              className="px-3 py-2 rounded-xl font-bold text-xs bg-slate-900 text-amber-400 disabled:opacity-50 cursor-pointer"
              data-testid="hall-invoice-print"
            >
              <Printer className="w-3.5 h-3.5 inline mr-1" /> Print / Save PDF
            </button>
            <button type="button" onClick={onClose} aria-label="Close" className="p-2 cursor-pointer">
              <X className="w-4 h-4 text-slate-500" />
            </button>
          </div>
        </div>
        {record ? (
          <iframe title="Hall invoice" srcDoc={html} className="flex-1 w-full bg-white" />
        ) : (
          <div className="flex-1 flex items-center justify-center text-xs text-slate-500">Making the invoice…</div>
        )}
      </div>
    </div>
  );
}
