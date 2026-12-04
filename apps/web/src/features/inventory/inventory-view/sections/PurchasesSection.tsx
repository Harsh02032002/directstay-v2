import React from 'react';
import { ArrowDownRight, ArrowUpRight, Plus, Search, Eye, Check, AlertTriangle } from 'lucide-react';
import { useInventoryView } from '../context';

export const PurchasesSection: React.FC = () => {
  const {
    products,
    purchases,
    activeTab,
    renderInvDateFilterBar,
    purSearch,
    setPurSearch,
    setViewingPurchase,
    handleOpenAddPurchase,
    filteredPurchases,
    handleOpenStockIn,
    allStockInCount,
    stockInMovements,
    handleOpenStockOut,
    allStockOutCount,
    stockOutMovements,
    totalStockValue,
    totalProductsCount,
    lowStockCount,
    outOfStockCount,
    inStockCount,
    categoryValuation,
  } = useInventoryView();
  return (
    <>
{activeTab === 'purchases' && (
        <div className="space-y-4 animate-fade-in">
          <div className="bg-white p-4 rounded-2xl border border-luxury-brown-100 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-luxury-brown-400" />
              <input
                type="text"
                placeholder="Search purchase number or supplier..."
                value={purSearch}
                onChange={(e) => setPurSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl text-xs focus:outline-none focus:border-luxury-gold-500"
              />
            </div>

            <button
              onClick={handleOpenAddPurchase}
              className="w-full sm:w-auto px-4 py-2.5 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-xl shadow cursor-pointer transition-all flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> New Purchase Order (+Increases Stock)
            </button>
          </div>

          {renderInvDateFilterBar(purchases.length)}

          <div className="bg-white rounded-2xl border border-luxury-brown-100 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-luxury-brown-900 text-luxury-gold-300 text-[11px] font-mono uppercase tracking-wider">
                    <th className="p-4">Purchase No</th>
                    <th className="p-4">Supplier</th>
                    <th className="p-4">Date</th>
                    <th className="p-4 text-center">Items Count</th>
                    <th className="p-4 text-right">Grand Total</th>
                    <th className="p-4 text-center">Stock Update</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-100 text-xs text-luxury-brown-900">
                  {filteredPurchases.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-luxury-brown-400 font-serif">
                        No purchase orders recorded yet. Click "New Purchase Order" to add stock.
                      </td>
                    </tr>
                  ) : (
                    filteredPurchases.map(pur => (
                      <tr key={pur.id} className="hover:bg-luxury-beige-50/60 transition-colors">
                        <td className="p-4 font-mono font-bold text-luxury-gold-800 bg-luxury-beige-100/50 rounded-lg">
                          {pur.purchaseNumber}
                        </td>
                        <td className="p-4 font-serif font-bold text-luxury-brown-950">
                          {pur.supplierName}
                        </td>
                        <td className="p-4 text-luxury-brown-600 font-mono">
                          {pur.date}
                        </td>
                        <td className="p-4 text-center font-mono font-bold text-luxury-brown-800">
                          {pur.items.length} items
                        </td>
                        <td className="p-4 text-right font-mono font-bold text-sm text-luxury-brown-950">
                          ₹{Number(pur.grandTotal || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="p-4 text-center">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300 text-[10px] font-mono font-bold">
                            <Check className="w-3 h-3 text-emerald-600" /> Stock Increased
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          <button
                            onClick={() => setViewingPurchase(pur)}
                            className="px-3 py-1.5 bg-white border border-luxury-brown-200 hover:bg-luxury-beige-100 text-luxury-brown-900 font-bold rounded-xl text-xs inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-luxury-gold-600" /> View Voucher
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
{/* ========================================================= */}
{/* 5. STOCK IN TAB */}
{/* ========================================================= */}
{activeTab === 'stockIn' && (
        <div className="space-y-4 animate-fade-in">
          <div className="bg-white p-4 rounded-2xl border border-luxury-brown-100 shadow-sm flex items-center justify-between gap-4">
            <div>
              <h3 className="font-serif font-bold text-base text-luxury-brown-950">Stock In Log (+Additions)</h3>
              <p className="text-xs text-luxury-brown-500">Record manual stock adjustments, returns from rooms, or opening balances.</p>
            </div>
            <button
              onClick={handleOpenStockIn}
              className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl shadow cursor-pointer transition-all flex items-center gap-1.5"
            >
              <ArrowDownRight className="w-4 h-4 text-emerald-300" /> Record Manual Stock In
            </button>
          </div>

          {renderInvDateFilterBar(allStockInCount)}

          <div className="bg-white rounded-2xl border border-luxury-brown-100 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-luxury-brown-900 text-luxury-gold-300 text-[11px] font-mono uppercase tracking-wider">
                    <th className="p-4">Date</th>
                    <th className="p-4">Product Code & Name</th>
                    <th className="p-4 text-center">Quantity Added</th>
                    <th className="p-4">Reason / Type</th>
                    <th className="p-4">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-100 text-xs text-luxury-brown-900">
                  {stockInMovements.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-luxury-brown-400 font-serif">
                        No Stock In entries recorded.
                      </td>
                    </tr>
                  ) : (
                    stockInMovements.map(m => (
                      <tr key={m.id} className="hover:bg-luxury-beige-50/60 transition-colors">
                        <td className="p-4 font-mono text-luxury-brown-600">{m.date}</td>
                        <td className="p-4 font-serif font-bold text-luxury-brown-950">
                          <span className="font-mono text-luxury-gold-800 mr-2">[{m.productCode}]</span>
                          {m.productName}
                        </td>
                        <td className="p-4 text-center font-mono font-bold text-emerald-800 text-sm">
                          +{m.quantity}
                        </td>
                        <td className="p-4">
                          <span className="px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg text-[11px] font-medium">
                            {m.reason}
                          </span>
                        </td>
                        <td className="p-4 text-luxury-brown-500 font-sans italic">{m.notes || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
{/* ========================================================= */}
{/* 6. STOCK OUT TAB */}
{/* ========================================================= */}
{activeTab === 'stockOut' && (
        <div className="space-y-4 animate-fade-in">
          <div className="bg-white p-4 rounded-2xl border border-luxury-brown-100 shadow-sm flex items-center justify-between gap-4">
            <div>
              <h3 className="font-serif font-bold text-base text-luxury-brown-950">Stock Out Log (-Issues & Usage)</h3>
              <p className="text-xs text-luxury-brown-500">Record stock issued for housekeeping, room amenities, kitchen, or damaged goods.</p>
            </div>
            <button
              onClick={handleOpenStockOut}
              className="px-4 py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs rounded-xl shadow cursor-pointer transition-all flex items-center gap-1.5"
            >
              <ArrowUpRight className="w-4 h-4 text-rose-300" /> Record Stock Out
            </button>
          </div>

          {renderInvDateFilterBar(allStockOutCount)}

          <div className="bg-white rounded-2xl border border-luxury-brown-100 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-luxury-brown-900 text-luxury-gold-300 text-[11px] font-mono uppercase tracking-wider">
                    <th className="p-4">Date</th>
                    <th className="p-4">Product Code & Name</th>
                    <th className="p-4 text-center">Quantity Issued</th>
                    <th className="p-4">Reason / Usage</th>
                    <th className="p-4">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-100 text-xs text-luxury-brown-900">
                  {stockOutMovements.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-luxury-brown-400 font-serif">
                        No Stock Out entries recorded yet. Click "Record Stock Out" to deduct stock.
                      </td>
                    </tr>
                  ) : (
                    stockOutMovements.map(m => (
                      <tr key={m.id} className="hover:bg-luxury-beige-50/60 transition-colors">
                        <td className="p-4 font-mono text-luxury-brown-600">{m.date}</td>
                        <td className="p-4 font-serif font-bold text-luxury-brown-950">
                          <span className="font-mono text-luxury-gold-800 mr-2">[{m.productCode}]</span>
                          {m.productName}
                        </td>
                        <td className="p-4 text-center font-mono font-bold text-rose-700 text-sm">
                          -{m.quantity}
                        </td>
                        <td className="p-4">
                          <span className="px-2.5 py-1 bg-rose-50 text-rose-800 border border-rose-200 rounded-lg text-[11px] font-medium">
                            {m.reason}
                          </span>
                        </td>
                        <td className="p-4 text-luxury-brown-500 font-sans italic">{m.notes || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
{/* ========================================================= */}
{/* 7. REPORTS TAB */}
{/* ========================================================= */}
{activeTab === 'reports' && (
        <div className="space-y-6 animate-fade-in">
          {/* Summary Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-luxury-brown-100 shadow-sm space-y-1">
              <span className="text-[10px] font-mono uppercase text-luxury-brown-400 tracking-wider font-bold">Total Stock Value</span>
              <div className="text-2xl font-serif font-bold text-luxury-brown-950">
                ₹{totalStockValue.toLocaleString('en-IN')}
              </div>
              <p className="text-[11px] text-luxury-brown-500 font-mono">Current Asset Valuation</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-luxury-brown-100 shadow-sm space-y-1">
              <span className="text-[10px] font-mono uppercase text-luxury-brown-400 tracking-wider font-bold">Total Products</span>
              <div className="text-2xl font-serif font-bold text-luxury-brown-950">
                {totalProductsCount}
              </div>
              <p className="text-[11px] text-emerald-700 font-mono">{inStockCount} In Stock</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-amber-200 bg-amber-50/30 shadow-sm space-y-1">
              <span className="text-[10px] font-mono uppercase text-amber-800 tracking-wider font-bold">Low Stock Alert</span>
              <div className="text-2xl font-serif font-bold text-amber-900">
                {lowStockCount}
              </div>
              <p className="text-[11px] text-amber-700 font-mono">Needs Restocking Soon</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-rose-200 bg-rose-50/30 shadow-sm space-y-1">
              <span className="text-[10px] font-mono uppercase text-rose-800 tracking-wider font-bold">Out of Stock</span>
              <div className="text-2xl font-serif font-bold text-rose-900">
                {outOfStockCount}
              </div>
              <p className="text-[11px] text-rose-700 font-mono">Zero Quantity Available</p>
            </div>
          </div>

          {/* Category Valuation Breakdown */}
          <div className="bg-white p-6 rounded-2xl border border-luxury-brown-100 shadow-sm space-y-4">
            <h3 className="font-serif font-bold text-lg text-luxury-brown-950">Category Stock Valuation Audit</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-luxury-brown-900 text-luxury-gold-300 text-[11px] font-mono uppercase tracking-wider">
                    <th className="p-3.5">Category Name</th>
                    <th className="p-3.5 text-center">Products Count</th>
                    <th className="p-3.5 text-right">Total Category Value</th>
                    <th className="p-3.5 text-right">% Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-100 text-xs">
                  {categoryValuation.map(cat => {
                    const percentage = totalStockValue > 0 ? ((cat.value / totalStockValue) * 100).toFixed(1) : '0';
                    return (
                      <tr key={cat.name} className="hover:bg-luxury-beige-50/60">
                        <td className="p-3.5 font-serif font-bold text-luxury-brown-950">{cat.name}</td>
                        <td className="p-3.5 text-center font-mono text-luxury-brown-700">{cat.count} items</td>
                        <td className="p-3.5 text-right font-mono font-bold text-luxury-brown-900">
                          ₹{Number(cat.value || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="p-3.5 text-right font-mono font-bold text-luxury-gold-800">
                          {percentage}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Low / Out of Stock Actionable List */}
          {(lowStockCount > 0 || outOfStockCount > 0) && (
            <div className="bg-white p-6 rounded-2xl border border-amber-200 shadow-sm space-y-4">
              <div className="flex items-center gap-2 text-amber-900">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <h3 className="font-serif font-bold text-base">Restock Required Alert List</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {products.filter(p => p.status === 'Low Stock' || p.status === 'Out of Stock').map(p => (
                  <div key={p.id} className="p-3.5 bg-luxury-beige-50 rounded-xl border border-luxury-brown-200 flex justify-between items-center">
                    <div>
                      <span className="font-serif font-bold text-xs text-luxury-brown-950 block">{p.name}</span>
                      <span className="font-mono text-[10px] text-luxury-brown-500">
                        Code: {p.code} | Min Stock: {p.minimumStock}
                      </span>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                      p.status === 'Out of Stock' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {p.currentStock} {p.unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
{/* ========================================================= */}
{/* MODAL 1: ADD / EDIT PRODUCT */}
{/* ========================================================= */}
    </>
  );
};
