import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { useInventoryModule } from '../context';

export const Part1Section: React.FC = () => {
  const {
    lowStockCount,
    totalValuation,
  } = useInventoryModule();
  return (
    <>
{/* Header & Sub-Tabs */}
<div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3.5 sm:space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
              Central Inventory & Procurement Store
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Housekeeping Amenities, Kitchen Raw Materials, Linen Par Stock & Vendor Purchase Orders
            </p>
          </div>
          <div className="grid grid-cols-2 sm:flex items-center gap-2 sm:gap-3 text-[11px] sm:text-xs w-full md:w-auto">
            <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 font-bold text-center truncate">
              Store Value: {formatCurrency(totalValuation)}
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-rose-100 text-rose-800 font-bold flex items-center justify-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Low Stock: {lowStockCount}</span>
            </span>
          </div>
        </div>
      </div>
{/* ITEMS & STOCK MOVEMENTS */}
    </>
  );
};
