import React from 'react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { useInventoryModule } from '../context';

export const SuppliersSection: React.FC = () => {
  const {
    activeSubTab,
    localSuppliers,
    localPurchases,
    supName,
    setSupName,
    supMobile,
    setSupMobile,
    supCategory,
    setSupCategory,
    supGstin,
    setSupGstin,
    poSupplier,
    setPoSupplier,
    poItemsSummary,
    setPoItemsSummary,
    poAmount,
    setPoAmount,
    poPaymentStatus,
    setPoPaymentStatus,
    handleAddSupplierSubmit,
    handleAddPurchaseSubmit,
  } = useInventoryModule();
  return (
    <>
{/* SUPPLIERS & PURCHASE ORDERS */}
{(activeSubTab === 'suppliers' || activeSubTab === 'purchases') && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Verified Vendors Column */}
          <div className="space-y-4">
            <form
              onSubmit={handleAddSupplierSubmit}
              className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900">+ Add Verified Hotel Supplier</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <input
                  type="text"
                  required
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  placeholder="Supplier / Company Name *"
                  className="px-3 py-2 rounded-xl border border-slate-200 font-bold"
                />
                <input
                  type="text"
                  value={supMobile}
                  onChange={(e) => setSupMobile(e.target.value)}
                  placeholder="Mobile No."
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
                <input
                  type="text"
                  value={supCategory}
                  onChange={(e) => setSupCategory(e.target.value)}
                  placeholder="Supply Category"
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
                <input
                  type="text"
                  value={supGstin}
                  onChange={(e) => setSupGstin(e.target.value)}
                  placeholder="GSTIN (Optional)"
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-xs"
              >
                + Save Verified Vendor
              </button>
            </form>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 font-bold text-sm">
                Verified Hotel Vendors ({localSuppliers.length})
              </div>
              <div className="overflow-x-auto w-full">
                <table className="w-full min-w-[520px] text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                      <th className="py-3 px-4">Supplier Name</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">GSTIN</th>
                      <th className="py-3 px-4">Payable</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {localSuppliers.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-400">
                          No suppliers registered yet.
                        </td>
                      </tr>
                    ) : (
                      localSuppliers.map((sup) => (
                        <tr key={sup.id}>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-bold text-slate-900">{sup.name}</div>
                            <div className="text-[10px] text-slate-500">{sup.mobile}</div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">{sup.category}</td>
                          <td className="py-3 px-4 font-mono text-[11px] whitespace-nowrap">{sup.gstin}</td>
                          <td className="py-3 px-4 font-extrabold text-rose-600 whitespace-nowrap">
                            {formatCurrency(sup.balancePayable)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Purchase Orders Column */}
          <div className="space-y-4">
            <form
              onSubmit={handleAddPurchaseSubmit}
              className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900">+ Create Purchase Order (PO)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div>
                  <input
                    type="text"
                    required
                    list="inventory-po-vendors"
                    value={poSupplier}
                    onChange={(e) => setPoSupplier(e.target.value)}
                    placeholder="Select or type Vendor Name *"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                  />
                  <datalist id="inventory-po-vendors">
                    {localSuppliers.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.category} • {s.mobile}
                      </option>
                    ))}
                  </datalist>
                </div>
                <input
                  type="text"
                  required
                  value={poItemsSummary}
                  onChange={(e) => setPoItemsSummary(e.target.value)}
                  placeholder="Items Summary (e.g. 50x Soap, 10L Phenyl) *"
                  className="px-3 py-2 rounded-xl border border-slate-200"
                />
                <input
                  type="number"
                  min={1}
                  required
                  value={poAmount || ''}
                  onChange={(e) => setPoAmount(Number(e.target.value))}
                  placeholder="Total Bill Amount (₹) *"
                  className="px-3 py-2 rounded-xl border border-slate-200 font-bold"
                />
                <select
                  value={poPaymentStatus}
                  onChange={(e) => setPoPaymentStatus(e.target.value as any)}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                >
                  <option value="Paid">Paid</option>
                  <option value="Partial">Partial</option>
                  <option value="Unpaid">Unpaid (Credit)</option>
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs"
              >
                + Record Purchase Order
              </button>
            </form>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 font-bold text-sm">
                Purchase Orders ({localPurchases.length})
              </div>
              <div className="overflow-x-auto w-full">
                <table className="w-full min-w-[540px] text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                      <th className="py-3 px-4">PO #</th>
                      <th className="py-3 px-4">Vendor</th>
                      <th className="py-3 px-4">Items</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {localPurchases.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400">
                          No purchase orders recorded yet.
                        </td>
                      </tr>
                    ) : (
                      localPurchases.map((po) => (
                        <tr key={po.id}>
                          <td className="py-3 px-4 font-bold whitespace-nowrap">{po.poNumber}</td>
                          <td className="py-3 px-4 font-semibold whitespace-nowrap">{po.supplierName}</td>
                          <td className="py-3 px-4 text-slate-600">{po.itemsSummary}</td>
                          <td className="py-3 px-4 font-extrabold whitespace-nowrap">{formatCurrency(po.totalAmount)}</td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                              {po.status} ({po.paymentStatus})
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
