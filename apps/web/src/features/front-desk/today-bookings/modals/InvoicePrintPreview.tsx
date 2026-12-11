import React from 'react';
import { Printer, Receipt } from 'lucide-react';
import { invoiceRecordToPrintHtml } from '@directstay/shared/print/pdfDownload';
import { openPrintWindow } from '@directstay/shared/print/printDocument';
import type { ScreenModel } from '../types';

export default function InvoicePrintPreview({ model }: { model: ScreenModel }) {
  const {
    previewInvoice, setPreviewInvoice, handleChangePreviewInvoiceGst, configuredDefaultGst, hotelSettings,
    bookings, checkins,
  } = model;

  return (
    <>
      {previewInvoice && (
        <div className="invoice-print-modal-root fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 overflow-y-auto print:static print:block print:p-0 print:m-0 print:bg-white print:overflow-visible">
          <div className="bg-white rounded-2xl max-w-2xl w-full border border-luxury-gold-500/30 overflow-hidden shadow-2xl my-8 animate-in fade-in zoom-in-95 duration-200 print:shadow-none print:border-none print:my-0 print:mx-0 print:max-w-none print:w-full print:rounded-none">
            <div className="h-1.5 w-full bg-gradient-to-r from-[color:var(--ds-accent,#C49A3A)] via-[color:var(--ds-accent-light,#E0BD6B)] to-[color:var(--ds-accent,#C49A3A)]" />
            
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#FFFDF7] to-[#FBF4E0] p-5 text-[#263449] flex justify-between items-center border-b border-[color:var(--ds-accent,#C49A3A)]/30 no-print">
              <div className="flex items-center gap-2.5">
                <Receipt className="w-5 h-5 text-[color:var(--ds-accent,#C49A3A)]" />
                <div>
                  <h3 className="text-sm font-serif font-bold text-[#263449]">
                    Official Tax Invoice — {previewInvoice.invoiceNumber}
                  </h3>
                  <p className="text-[10px] font-mono text-[#5A6B82]">
                    Adjust GST slab below or print voucher directly
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setPreviewInvoice(null)}
                className="text-[#5A6B82] hover:text-[#263449] transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Live With GST vs Without GST Control Strip (No Print) */}
            <div className="px-6 py-3 bg-[#FAF6F0] border-b border-[#E6DCCF] flex flex-wrap items-center justify-between gap-2 no-print">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleChangePreviewInvoiceGst(configuredDefaultGst > 0 ? configuredDefaultGst : 5)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    (previewInvoice.gst || 0) > 0
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-emerald-50'
                  }`}
                >
                  With GST
                </button>
                <button
                  type="button"
                  onClick={() => handleChangePreviewInvoiceGst(0)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    (previewInvoice.gst || 0) <= 0
                      ? 'bg-amber-700 text-white border-amber-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-amber-50'
                  }`}
                >
                  Without GST
                </button>
              </div>
            </div>



            {/* Invoice Printable Body */}
            <div className="p-8 print:p-4 space-y-6 text-xs font-sans text-[#263449]" id="print-tax-invoice-voucher">
              
              {/* Header Grid */}
              <div className="flex justify-between items-start border-b-2 border-[color:var(--ds-accent,#C49A3A)]/40 pb-5">
                <div className="flex items-start gap-3.5">
                  {hotelSettings?.logoUrl ? (
                    <img
                      src={hotelSettings.logoUrl}
                      alt={hotelSettings?.name || 'Hotel Logo'}
                      className="w-16 h-16 object-contain rounded-xl border border-[color:var(--ds-accent,#C49A3A)]/40 bg-white p-1 shadow-2xs shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-[#FBF4E0] to-[#F3E2B3] border-2 border-[color:var(--ds-accent,#C49A3A)] flex flex-col items-center justify-center shrink-0 shadow-2xs">
                      <span className="text-base font-serif font-extrabold text-[color:var(--ds-accent-dark,#8B691E)] leading-none">
                        {(hotelSettings?.name || 'Hotel')
                          .split(/\s+/)
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((w: string) => w[0]?.toUpperCase())
                          .join('')}
                      </span>
                      <span className="text-[7px] font-mono uppercase tracking-widest text-[color:var(--ds-accent-dark,#8B691E)] font-bold mt-0.5">
                        HOTEL
                      </span>
                    </div>
                  )}
                  <div>
                    <h1 className="text-xl font-serif font-bold text-[#263449] uppercase tracking-tight">
                      {hotelSettings?.name || 'Hotel Property'}
                    </h1>
                    <p className="text-slate-500 leading-relaxed font-medium">
                      {hotelSettings?.address && String(hotelSettings.address).trim() !== '0' ? <>{hotelSettings.address}<br /></> : null}
                      Phone: {hotelSettings?.phoneNumber || 'N/A'} {hotelSettings?.emailAddress ? `| Email: ${hotelSettings.emailAddress}` : ''}<br />
                      {hotelSettings?.website && <span>Website: {hotelSettings.website} | </span>}
                      {!previewInvoice.isWithoutGst && (previewInvoice.gst || 0) > 0 && hotelSettings?.gstNumber && (
                        <span className="font-mono font-bold text-[color:var(--ds-accent-dark,#8B691E)]">GSTIN: {hotelSettings.gstNumber}</span>
                      )}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="inline-block px-3 py-1 bg-[#FBF4E0] !text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/40 font-serif font-bold text-xs uppercase rounded-md tracking-wider mb-2">
                    {(previewInvoice.gst || 0) > 0 ? 'TAX INVOICE' : 'ROOM BILL'}
                  </div>
                  <p className="font-mono text-[10px] text-slate-500">Invoice No.: <strong className="text-[#263449]">{previewInvoice.invoiceNumber}</strong></p>
                  <p className="font-mono text-[10px] text-slate-500">GRC / Ref.: <strong className="text-[#263449]">{previewInvoice.grcNumber || previewInvoice.bookingId}</strong></p>
                  <p className="font-mono text-[10px] text-slate-500">Date: <strong className="text-[#263449]">{previewInvoice.dateCreated}</strong></p>
                  <p className="font-mono text-[10px] text-slate-500">Status: <strong className={previewInvoice.isPaid ? 'text-[#15805D] uppercase font-bold' : 'text-[#D92D4B] uppercase font-bold'}>{previewInvoice.isPaid ? 'PAID IN FULL' : 'BALANCE DUE'}</strong></p>
                </div>
              </div>

              {/* Bill To Grid (Page 3 Room Bill Fields) */}
              {(() => {
                const linkedBkg = bookings.find(b => b.id === previewInvoice.bookingId);
                const linkedChk = checkins.find(c => c.id === previewInvoice.bookingId);
                const compName = previewInvoice.companyName || linkedChk?.companyName || linkedBkg?.companyName;
                const custGstin = previewInvoice.gstNumber || linkedChk?.gstNumber || linkedBkg?.gstNumber;
                const custAddr = previewInvoice.guestAddress || linkedChk?.address || linkedBkg?.address;
                const custNat = previewInvoice.nationality || linkedChk?.nationality || linkedBkg?.nationality || 'Indian';
                const vchNo = previewInvoice.voucherNumber || linkedChk?.voucherNumber || linkedBkg?.voucherNumber;
                const arrTime = previewInvoice.arrivalTime || linkedChk?.arrivalTime || linkedBkg?.checkInTime || '12:00 PM';
                const depTime = previewInvoice.departureTime || linkedChk?.departureTime || linkedBkg?.checkOutTime || '11:00 AM';
                return (
                  <div className="grid grid-cols-2 gap-6 bg-[#FAFBFD] p-4 rounded-xl border border-luxury-brown-100">
                    <div className="space-y-1">
                      <h3 className="font-serif font-bold text-[#263449] text-xs uppercase mb-1 tracking-wider border-b border-luxury-brown-100 pb-1">
                        Name of Receiver / Bill To:
                      </h3>
                      <p className="text-sm font-serif font-bold text-[#263449]">{compName || previewInvoice.guestName}</p>
                      <p className="text-xs text-[#263449]"><strong>Guest Name:</strong> {previewInvoice.guestName}</p>
                      {custAddr && <p className="text-[11px] text-slate-600"><strong>Address:</strong> {custAddr}</p>}
                      {previewInvoice.guestMobile && <p className="text-[11px] font-mono text-slate-500">Mobile: {previewInvoice.guestMobile} • Nationality: {custNat}</p>}
                      {compName && <p className="text-[11px] font-bold text-indigo-900">Company: {compName}</p>}
                      {(previewInvoice.gst || 0) > 0 && custGstin && (
                        <p className="text-[11px] font-mono text-indigo-700">Customer GSTIN: {custGstin}</p>
                      )}
                    </div>
                    <div>
                      <h3 className="font-serif font-bold text-[#263449] text-xs uppercase mb-1.5 tracking-wider border-b border-luxury-brown-100 pb-1">
                        Stay &amp; Room Bill Particulars:
                      </h3>
                      <div className="grid grid-cols-2 gap-1 font-medium text-slate-600">
                        <span>Room Assigned:</span>
                        <strong className="text-[#263449] font-mono">Room {previewInvoice.roomNumber}</strong>
                        <span>GRC No.:</span>
                        <span className="font-mono font-bold text-[#263449]">{previewInvoice.grcNumber || previewInvoice.bookingId}</span>
                        {vchNo && (
                          <>
                            <span>Voucher / Tour No.:</span>
                            <span className="font-mono font-bold text-[#263449]">{vchNo}</span>
                          </>
                        )}
                        <span>Arrival Date &amp; Time:</span>
                        <span className="font-mono">{previewInvoice.checkInDate} • {arrTime}</span>
                        <span>Departure Date &amp; Time:</span>
                        <span className="font-mono">{previewInvoice.checkOutDate || 'Open Stay'} • {depTime}</span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Line Items Table */}
              <table className="w-full text-left border border-luxury-brown-200 rounded-lg overflow-hidden">
                <thead>
                  <tr className="bg-[color:var(--ds-primary,#17120F)] text-white font-mono font-bold border-b border-[color:var(--ds-accent,#C49A3A)]">
                    <th className="p-3 pl-4">Service / Particular Log</th>
                    <th className="p-3 text-right pr-4">Gross Tariff / Charge Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-100 text-xs font-medium text-[#263449]">
                  <tr>
                    <td className="p-3 pl-4">Lodging Accommodations Tariff Charges (Room {previewInvoice.roomNumber})</td>
                    <td className="p-3 text-right font-mono font-bold pr-4">₹{Number(previewInvoice.roomCharges || 0).toLocaleString()}</td>
                  </tr>
                  {previewInvoice.extraBedCharges && previewInvoice.extraBedCharges > 0 ? (
                    <tr>
                      <td className="p-3 pl-4">Extra Bed Charges</td>
                      <td className="p-3 text-right font-mono font-bold pr-4">₹{Number(previewInvoice.extraBedCharges || 0).toLocaleString()}</td>
                    </tr>
                  ) : null}
                  {Number(previewInvoice.extraPersonCharges || 0) > 0 ? (
                    <tr>
                      <td className="p-3 pl-4">Extra Person / Extra Guest Charges</td>
                      <td className="p-3 text-right font-mono font-bold pr-4">₹{Number(previewInvoice.extraPersonCharges || 0).toLocaleString()}</td>
                    </tr>
                  ) : null}
                  {Number(previewInvoice.foodCharges || 0) > 0 && (
                    <tr>
                      <td className="p-3 pl-4">Dining & Food Room Service Charges</td>
                      <td className="p-3 text-right font-mono font-bold pr-4">₹{Number(previewInvoice.foodCharges || 0).toLocaleString()}</td>
                    </tr>
                  )}
                  {Number(previewInvoice.waterCharges || 0) > 0 && (
                    <tr>
                      <td className="p-3 pl-4">Water Bottles / Beverage Charges</td>
                      <td className="p-3 text-right font-mono font-bold pr-4">₹{Number(previewInvoice.waterCharges || 0).toLocaleString()}</td>
                    </tr>
                  )}
                  {Number(previewInvoice.laundryCharges || 0) > 0 && (
                    <tr>
                      <td className="p-3 pl-4">Laundry & Linen Services Charges</td>
                      <td className="p-3 text-right font-mono font-bold pr-4">₹{Number(previewInvoice.laundryCharges || 0).toLocaleString()}</td>
                    </tr>
                  )}
                  {Number(previewInvoice.serviceCharges || 0) > 0 && (
                    <tr>
                      <td className="p-3 pl-4">Guest Service Charges</td>
                      <td className="p-3 text-right font-mono font-bold pr-4">₹{Number(previewInvoice.serviceCharges || 0).toLocaleString()}</td>
                    </tr>
                  )}
                  {Number(previewInvoice.earlyCheckInCharges || 0) > 0 && (
                    <tr>
                      <td className="p-3 pl-4">Early Check-In Surcharge</td>
                      <td className="p-3 text-right font-mono font-bold pr-4">₹{Number(previewInvoice.earlyCheckInCharges || 0).toLocaleString()}</td>
                    </tr>
                  )}
                  {Number(previewInvoice.fineCharges || 0) > 0 && (
                    <tr>
                      <td className="p-3 pl-4">Room Damage / Penalty / Fine Charges</td>
                      <td className="p-3 text-right font-mono font-bold pr-4">₹{Number(previewInvoice.fineCharges || 0).toLocaleString()}</td>
                    </tr>
                  )}
                  {Number(previewInvoice.otherCharges || 0) > 0 && (
                    <tr>
                      <td className="p-3 pl-4">Miscellaneous Ancillary Charges</td>
                      <td className="p-3 text-right font-mono font-bold pr-4">₹{Number(previewInvoice.otherCharges || 0).toLocaleString()}</td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-[#FAFBFD] font-bold border-t border-luxury-brown-100">
                    <td className="p-2.5 pl-4 text-right text-slate-500 uppercase text-[10px] font-mono tracking-wider">Subtotal:</td>
                    <td className="p-2.5 text-right font-mono text-[#263449] pr-4">₹{Number(previewInvoice.subtotal || 0).toLocaleString()}</td>
                  </tr>
                  {(previewInvoice.gst || 0) > 0 && (
                    <>
                      <tr className="bg-[#FAFBFD] font-semibold border-t border-luxury-brown-100/50">
                        <td className="p-2 pl-4 text-right text-slate-500 uppercase text-[10px] font-mono tracking-wider">
                          Add: CGST ({(previewInvoice.gstRate || 0) / 2}%):
                        </td>
                        <td className="p-2 text-right font-mono text-slate-600 pr-4">
                          ₹{parseFloat(((previewInvoice.gst || 0) / 2).toFixed(2)).toLocaleString('en-IN')}
                        </td>
                      </tr>
                      <tr className="bg-[#FAFBFD] font-semibold border-t border-luxury-brown-100/50">
                        <td className="p-2 pl-4 text-right text-slate-500 uppercase text-[10px] font-mono tracking-wider">
                          Add: SGST ({(previewInvoice.gstRate || 0) / 2}%):
                        </td>
                        <td className="p-2 text-right font-mono text-slate-600 pr-4">
                          ₹{parseFloat(((previewInvoice.gst || 0) / 2).toFixed(2)).toLocaleString('en-IN')}
                        </td>
                      </tr>
                      <tr className="bg-[#FAFBFD] font-bold border-t border-luxury-brown-100/50">
                        <td className="p-2 pl-4 text-right text-[color:var(--ds-accent-dark,#8B691E)] uppercase text-[10px] font-mono tracking-wider">
                          Total GST ({previewInvoice.gstRate || 0}% = CGST + SGST):
                        </td>
                        <td className="p-2 text-right font-mono text-[color:var(--ds-accent-dark,#8B691E)] pr-4">
                          ₹{Number(previewInvoice.gst || 0).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    </>
                  )}
                  <tr className="bg-[#FBF4E0] text-[#263449] font-serif font-bold text-sm border-t-2 border-[color:var(--ds-accent,#C49A3A)]">
                    <td className="p-3 pl-4 text-right uppercase tracking-wider !text-[#263449]">
                      {(previewInvoice.gst || 0) > 0 ? 'Grand Total Invoice Amount:' : 'Grand Total Room Bill:'}
                    </td>
                    <td className="p-3 text-right font-mono !text-[color:var(--ds-accent-dark,#8B691E)] pr-4">₹{Number(previewInvoice.finalAmount || 0).toLocaleString()}</td>
                  </tr>
                  {previewInvoice.advancePaid !== undefined && (
                    <tr className="bg-emerald-50/70 font-bold border-t border-emerald-100">
                      <td className="p-2.5 pl-4 text-right text-[#15805D] uppercase text-[10px] font-mono tracking-wider">Less: Advance / Amount Paid:</td>
                      <td className="p-2.5 text-right font-mono text-[#15805D] pr-4">-₹{Number(previewInvoice.advancePaid || 0).toLocaleString()}</td>
                    </tr>
                  )}
                  {Number(previewInvoice.refundDue ?? previewInvoice.refundAmount ?? 0) > 0 && (
                    <tr className="bg-amber-50 font-bold border-t border-amber-200">
                      <td className="p-2.5 pl-4 text-right text-amber-900 uppercase text-[10px] font-mono tracking-wider">Refund Due / Payable to Guest:</td>
                      <td className="p-2.5 text-right font-mono text-amber-900 pr-4">₹{Number(previewInvoice.refundDue ?? previewInvoice.refundAmount ?? 0).toLocaleString()}</td>
                    </tr>
                  )}
                  <tr className="bg-[#FAFBFD] font-bold border-t border-luxury-brown-200 text-xs">
                    <td className="p-2.5 pl-4 text-right text-[#263449] uppercase font-mono tracking-wider">Net Balance Due:</td>
                    <td className={`p-2.5 text-right font-mono pr-4 ${previewInvoice.isPaid ? 'text-[#15805D]' : 'text-[#D92D4B]'}`}>
                      {previewInvoice.isPaid
                        ? '₹0 (PAID IN FULL)'
                        : `₹${Number(previewInvoice.pendingAmount ?? Math.max(0, Number(previewInvoice.finalAmount || 0) - Number(previewInvoice.advancePaid || 0))).toLocaleString()} DUE`}
                    </td>
                  </tr>
                </tfoot>
              </table>

              {/* Declarations */}
              <div className="border-t border-luxury-brown-100 pt-4 flex justify-between items-end leading-relaxed text-slate-500 font-medium">
                <div className="max-w-md">
                  <p className="font-serif font-bold text-[#263449] mb-1">Terms & Conditions:</p>
                  <p>1. All disputes are subject to local hotel jurisdiction only.</p>
                  <p>2. This is a computer-generated tax invoice and requires no physical signature.</p>
                </div>
                <div className="text-right pr-3 border-t border-dashed border-luxury-brown-200 pt-8 w-48">
                  <p className="font-serif font-bold text-[#263449]">Authorized Desk Signatory</p>
                  <p className="text-[10px] uppercase font-mono tracking-widest text-slate-500">{hotelSettings?.name || 'Hotel Front Desk'}</p>
                </div>
              </div>

            </div>

            {/* Modal Footer Controls */}
            <div className="bg-luxury-beige-50/50 p-4 border-t flex justify-end gap-2 text-xs no-print">
              <button
                type="button"
                onClick={() => {
                  const linkedBkg = bookings.find(b => b.id === previewInvoice.bookingId) || null;
                  const linkedChk = checkins.find(c => c.id === previewInvoice.bookingId) || null;
                  openPrintWindow(
                    invoiceRecordToPrintHtml(previewInvoice, hotelSettings, linkedChk, linkedBkg),
                    true
                  );
                }}
                className="px-5 py-2.5 bg-luxury-brown-950 hover:bg-luxury-brown-850 text-white font-serif font-bold rounded-lg transition shadow-md cursor-pointer flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" /> Print Invoice Voucher
              </button>
              <button
                type="button"
                onClick={() => setPreviewInvoice(null)}
                className="px-5 py-2.5 border border-luxury-brown-200 bg-white text-luxury-brown-850 hover:bg-luxury-beige-100 rounded-lg transition cursor-pointer"
              >
                Close Receipt
              </button>
            </div>

          </div>
        </div>
      )}
    </>
  );
}
