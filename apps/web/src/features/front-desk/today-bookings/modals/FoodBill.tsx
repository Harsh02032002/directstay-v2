import React from 'react';
import { Calendar, X, Check, Utensils } from 'lucide-react';
import type { ScreenModel } from '../types';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export default function FoodBill({ model }: { model: ScreenModel }) {
  const {
    foodBillModalData, setFoodBillModalData, foodBillItemDesc, setFoodBillItemDesc, foodBillBaseAmount,
    setFoodBillBaseAmount, foodBillDate, setFoodBillDate, foodBillTime, setFoodBillTime,
    setFoodBillApplyGst, foodBillApplyGst, foodBillGstRate, handleSubmitFoodBill,
  } = model;

  return (
    <>
      {foodBillModalData && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-luxury-brown-100 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-luxury-brown-950 via-luxury-brown-900 to-luxury-brown-950 text-white p-5 border-b border-luxury-gold-500/30 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 text-amber-400 flex items-center justify-center">
                  <Utensils className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif font-black text-base text-luxury-gold-300">
                    Post Food Bill &amp; Room Service
                  </h3>
                  <p className="text-xs text-luxury-brown-200 font-mono">
                    Room #{foodBillModalData.room.number} • {foodBillModalData.room.category} • {foodBillModalData.booking?.guestName || foodBillModalData.checkin?.guestName || 'Occupied Guest'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFoodBillModalData(null)}
                className="text-white/60 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 text-xs">
              {/* Item Description */}
              <div className="space-y-1">
                <label className="font-bold text-luxury-brown-900 block">
                  Food Item Description / KOT Summary *
                </label>
                <input
                  type="text"
                  placeholder="e.g. 2x Paneer Butter Masala, 4x Tandoori Roti, 1x Jeera Rice"
                  value={foodBillItemDesc}
                  onChange={(e) => setFoodBillItemDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl text-xs text-luxury-brown-950 focus:outline-none focus:ring-1 focus:ring-luxury-gold-500"
                />
              </div>

              {/* Base Food Amount */}
              <div className="space-y-1">
                <label className="font-bold text-luxury-brown-900 block">
                  Food Base Amount (₹) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="e.g. 450"
                  value={foodBillBaseAmount || ''}
                  onChange={(e) => setFoodBillBaseAmount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl text-xs font-mono font-bold text-luxury-brown-950 focus:outline-none focus:ring-1 focus:ring-luxury-gold-500"
                />
              </div>

              {/* Back-Dated Entry: Date & Time Picker */}
              <div className="p-3 bg-amber-50/60 border border-amber-200/80 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 text-[11px] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-amber-600" />
                    Bill Date &amp; Time (Back-Date Allowed)
                  </span>
                  {foodBillDate !== getTodayIst() && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                      Back-Dated
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">Order Date:</label>
                    <input
                      type="date"
                      value={foodBillDate}
                      onChange={(e) => setFoodBillDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">Order Time:</label>
                    <input
                      type="time"
                      value={foodBillTime}
                      onChange={(e) => setFoodBillTime(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  </div>
                </div>
              </div>

              {/* GST Option (5% GST vs Without GST) */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 text-[11px]">
                    GST Billing Option
                  </span>
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setFoodBillApplyGst(true)}
                      className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                        foodBillApplyGst
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      5% GST (CGST + SGST)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFoodBillApplyGst(false)}
                      className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                        !foodBillApplyGst
                          ? 'bg-amber-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Without GST (0%)
                    </button>
                  </div>
                </div>

                {/* Calculation Breakdown */}
                {(() => {
                  const base = Number(foodBillBaseAmount) || 0;
                  const gst = foodBillApplyGst ? Math.round(base * (foodBillGstRate / 100) * 100) / 100 : 0;
                  const total = Math.round((base + gst) * 100) / 100;
                  return (
                    <div className="pt-2 border-t border-slate-200 space-y-1 text-slate-600 font-mono text-[11px]">
                      <div className="flex justify-between">
                        <span>Food Base Amount:</span>
                        <strong className="text-slate-800">₹{base.toLocaleString()}</strong>
                      </div>
                      {foodBillApplyGst && (
                        <div className="flex justify-between text-emerald-700">
                          <span>5% GST (2.5% CGST + 2.5% SGST):</span>
                          <strong>₹{gst.toLocaleString()}</strong>
                        </div>
                      )}
                      <div className="flex justify-between text-xs font-black text-slate-900 pt-1 border-t border-slate-200">
                        <span>Total Payable Food Bill:</span>
                        <span className="text-emerald-700 font-sans font-extrabold text-sm">₹{total.toLocaleString()}</span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-luxury-beige-50 p-4 border-t border-luxury-brown-100 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setFoodBillModalData(null)}
                className="px-4 py-2 border border-luxury-brown-250 bg-white text-luxury-brown-850 hover:bg-luxury-beige-100 rounded-xl transition-colors font-medium text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmitFoodBill}
                disabled={!foodBillBaseAmount || foodBillBaseAmount <= 0}
                className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 disabled:opacity-50 text-white font-bold rounded-xl transition-all text-xs flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Check className="w-4 h-4" /> Post Food Bill to Room #{foodBillModalData.room.number}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
