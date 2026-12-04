import React from 'react';
import { HybridSplitPaymentBox, createInitialHybridRows, formatHybridLabel } from '../../../billing/HybridSplitPaymentBox';
import { Edit3 } from 'lucide-react';
import { PaymentMethod } from '@directstay/shared/types/hub';
import { formatCurrency } from '../../../../shared/lib/formatters';
import type { ScreenModel } from '../types';

export default function CancelBooking({ model }: { model: ScreenModel }) {
  const {
    cancelModalBooking, cancelMode, setCancelModalBooking, cancelRefundAmt, cancelRefundMethod,
    setCancelRefundAmt, isCancelHybrid, setIsCancelHybrid, setCancelHybridRows, setCancelRefundMethod,
    cancelHybridRows, cancelRefundRef, setCancelRefundRef, cancelReason, setCancelReason, setEditingId,
    setCustomerName, setMobile, setEmail, setAddress, setComingFrom, setGoingTo, setTourNo,
    setCheckInDate, setCheckOutDate, onSubTabChange, onCancelOrNoShowBooking, setLifecycleBanner,
  } = model;

  return (
    <>
      {cancelModalBooking && (
        <div className="fixed inset-0 z-50 bg-slate-900/25 flex items-end justify-center pb-5 px-4">
          <div className="bg-white rounded-2xl border-2 border-rose-200 shadow-2xl w-full max-w-2xl overflow-hidden animate-fade-in">
            <div className="px-5 py-3.5 bg-[#FAF6EE] border-b border-[#DFC078] text-slate-900 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="px-2.5 py-1 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-800 text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                  ✓ Booking #{cancelModalBooking.bookingNo.replace(/^#/, '')} Confirmed
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {cancelMode === 'No-Show'
                      ? 'Mark Reservation as No-Show'
                      : 'Booking Confirmation, Edit, Cancellation & Authorized Refund Desk'}
                  </h3>
                  <p className="text-[11px] text-slate-600 font-semibold">
                    Guest: {cancelModalBooking.customerName} (+91 {cancelModalBooking.mobile}) • Room {cancelModalBooking.roomNumbers.join(', ')} ({cancelModalBooking.roomCategorySummary})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCancelModalBooking(null)}
                className="text-slate-500 hover:text-slate-900 cursor-pointer text-sm font-bold px-2"
              >
                ✕
              </button>
            </div>
            <div className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Total Package (5% GST)</span>
                  <strong className="text-sm text-slate-900 font-mono">
                    {formatCurrency(cancelModalBooking.totalPayable)}
                  </strong>
                  <span className="text-[10px] text-emerald-700 font-semibold block">
                    Advance Paid: {formatCurrency(cancelModalBooking.amountPaid)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-purple-700 block">Authorized Refund to Guest</span>
                  <strong className="text-sm text-purple-800 font-mono">
                    {formatCurrency(cancelRefundAmt)}
                  </strong>
                  <span className="text-[10px] text-purple-600 font-semibold block">
                    Mode: {cancelRefundMethod} Refund
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Cancellation Fee / Retained</span>
                  <strong className="text-sm text-slate-900 font-mono">
                    {formatCurrency(Math.max(0, cancelModalBooking.amountPaid - cancelRefundAmt))}
                  </strong>
                  <span className="text-[10px] text-slate-500 block">
                    Auto-updates Folio & Room Rack
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Authorized Refund Amount (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={cancelModalBooking.amountPaid}
                    value={cancelRefundAmt}
                    onChange={(e) => setCancelRefundAmt(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Refund Payment Mode
                  </label>
                  <select
                    value={isCancelHybrid ? '__HYBRID__' : cancelRefundMethod}
                    onChange={(e) => {
                      if (e.target.value === '__HYBRID__') {
                        setIsCancelHybrid(true);
                        setCancelHybridRows(createInitialHybridRows(cancelRefundAmt));
                      } else {
                        setIsCancelHybrid(false);
                        setCancelRefundMethod(e.target.value as PaymentMethod);
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                  >
                    <option value="UPI">UPI Refund</option>
                    <option value="Cash">Cash Counter Refund</option>
                    <option value="Bank Transfer">Bank / NEFT Refund</option>
                    <option value="Card">Card Reversal</option>
                    <option value="__HYBRID__">⇄ Hybrid / Split Refund</option>
                  </select>
                  {isCancelHybrid && (
                    <HybridSplitPaymentBox
                      rows={cancelHybridRows}
                      onChange={(rows) => {
                        setCancelHybridRows(rows);
                        const sum = Math.round(rows.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0) * 100) / 100;
                        setCancelRefundAmt(Math.min(cancelModalBooking.amountPaid, sum));
                      }}
                      targetAmount={cancelRefundAmt}
                      compact
                    />
                  )}
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Refund UTR / Voucher Ref
                  </label>
                  <input
                    type="text"
                    value={cancelRefundRef}
                    onChange={(e) => setCancelRefundRef(e.target.value)}
                    placeholder="UTR-99887766"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Cancellation / Refund Authorization Reason
                </label>
                <input
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const bk = cancelModalBooking;
                    setCancelModalBooking(null);
                    setEditingId(bk.id);
                    setCustomerName(bk.customerName);
                    setMobile(bk.mobile);
                    setEmail(bk.email);
                    setAddress(bk.address);
                    setComingFrom(bk.comingFrom || '');
                    setGoingTo(bk.goingTo || '');
                    setTourNo(bk.tourNo || bk.voucherNumber || '');
                    setCheckInDate(bk.checkInDate);
                    setCheckOutDate(bk.checkOutDate);
                    onSubTabChange('reservations');
                    setTimeout(() => {
                      document.getElementById('frontdesk-booking-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 80);
                  }}
                  className="px-3.5 py-2 rounded-xl border border-blue-300 bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Reservation Instead</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCancelModalBooking(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 font-bold cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (onCancelOrNoShowBooking) {
                        const refundModeText = isCancelHybrid ? formatHybridLabel(cancelHybridRows) : cancelRefundMethod;
                        const detailedReason =
                          cancelRefundAmt > 0
                            ? `${cancelReason} [Refunded ₹${cancelRefundAmt} via ${refundModeText}${
                                cancelRefundRef ? ` • Ref: ${cancelRefundRef}` : ''
                              }]`
                            : cancelReason;
                        onCancelOrNoShowBooking(
                          cancelModalBooking.id,
                          cancelMode,
                          cancelRefundAmt,
                          detailedReason
                        );
                        setLifecycleBanner(
                          `Booking ${cancelModalBooking.bookingNo} marked ${cancelMode}. ${
                            cancelRefundAmt > 0
                              ? `Refund of ₹${cancelRefundAmt} (${refundModeText}) recorded in Folio, Reports & Finance Vouchers.`
                              : 'Room released to Available.'
                          }`
                        );
                      }
                      setIsCancelHybrid(false);
                      setCancelRefundRef('');
                      setCancelModalBooking(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold cursor-pointer shadow-sm"
                  >
                    Confirm {cancelMode} & Authorize Refund ({formatCurrency(cancelRefundAmt)})
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
