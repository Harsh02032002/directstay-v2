import React from 'react';
import type { EditCheckoutModel } from '../hooks/useEditCheckout';

export default function BillSummary({ model }: { model: EditCheckoutModel }) {
  const {
    liveCalc,
  } = model;

  return (
    <>
          {/* Bottom Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs bg-[color:var(--ds-primary,#17120F)] text-white p-4 rounded-xl">
            <div>
              <span className="text-[10px] uppercase text-[#D6C7B2] block">Taxable + GST ({liveCalc.gstRate}%)</span>
              <strong className="text-sm text-white block mt-0.5">
                ₹{liveCalc.bill.taxableAmount.toLocaleString('en-IN')} + ₹{liveCalc.bill.totalTax.toLocaleString('en-IN')}
              </strong>
            </div>
            <div>
              <span className="text-[10px] uppercase text-[#E8BD6F] block">Final Payable Bill</span>
              <strong className="text-lg text-[#F6DE98] block mt-0.5">
                ₹{liveCalc.grandTotal.toLocaleString('en-IN')}
              </strong>
            </div>
            <div>
              <span className="text-[10px] uppercase text-emerald-300 block">Total Collected</span>
              <strong className="text-lg text-emerald-400 block mt-0.5">
                ₹{liveCalc.totalPaid.toLocaleString('en-IN')}
              </strong>
            </div>
            <div>
              <span className="text-[10px] uppercase text-rose-300 block">Pending Balance Due</span>
              <strong className={`text-lg block mt-0.5 ${liveCalc.balanceDue > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                {liveCalc.balanceDue > 0 ? `₹${liveCalc.balanceDue.toLocaleString('en-IN')}` : '₹0 (PAID)'}
              </strong>
            </div>
          </div>
    </>
  );
}
