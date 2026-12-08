import React from 'react';
import { Package, Layers, Users, ShoppingBag, Plus, Check, X, GlassWater } from 'lucide-react';
import { useInventoryView } from '../context';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export const ProdModal: React.FC = () => {
  const {
    products,
    categories,
    suppliers,
    showProdModal,
    setShowProdModal,
    editingProdId,
    prodName,
    setProdName,
    prodCode,
    setProdCode,
    prodCategory,
    setProdCategory,
    prodUnit,
    setProdUnit,
    prodPrice,
    setProdPrice,
    prodStock,
    setProdStock,
    prodMinStock,
    setProdMinStock,
    handleSaveProduct,
    showCatModal,
    setShowCatModal,
    editingCatId,
    catName,
    setCatName,
    catDesc,
    setCatDesc,
    handleSaveCategory,
    showSupModal,
    setShowSupModal,
    editingSupId,
    supName,
    setSupName,
    supMobile,
    setSupMobile,
    supGst,
    setSupGst,
    supAddress,
    setSupAddress,
    handleSaveSupplier,
    showPurModal,
    setShowPurModal,
    purSupplierId,
    setPurSupplierId,
    purDate,
    setPurDate,
    purNotes,
    setPurNotes,
    purItems,
    handleAddPurItemRow,
    handleRemovePurItemRow,
    handlePurItemProductChange,
    handlePurItemQtyChange,
    handlePurItemPriceChange,
    calculatePurGrandTotal,
    handleSavePurchase,
  } = useInventoryView();
  return (
    <>
{showProdModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in">
            <div className="bg-gradient-to-r from-luxury-brown-900 to-luxury-brown-950 text-white p-5 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-luxury-gold-400" />
                <h3 className="font-serif font-bold text-base">
                  {editingProdId ? 'Edit Product Details' : 'Add New Product'}
                </h3>
              </div>
              <button onClick={() => setShowProdModal(false)} className="p-1 hover:bg-luxury-brown-800 rounded text-luxury-brown-300">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-4 text-xs">
              <div className="flex items-center justify-between p-2 rounded-lg bg-sky-50 border border-sky-200">
                <span className="text-[11px] font-bold text-sky-900 flex items-center gap-1.5">
                  <GlassWater className="w-3.5 h-3.5 text-sky-600" />
                  Quick Preset (Point 13):
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setProdName('Packaged Drinking Water (1L)');
                    setProdCategory('Beverages & Mini-Bar');
                    setProdUnit('Bottles');
                    setProdPrice(15);
                    setProdStock(48);
                    setProdMinStock(24);
                  }}
                  className="px-2.5 py-1 bg-sky-600 hover:bg-sky-500 text-white rounded-md text-[10px] font-bold cursor-pointer transition-colors"
                >
                  💧 Fill Water Bottle (1L) Stock
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Product Code (Auto)</label>
                  <input
                    type="text"
                    required
                    value={prodCode}
                    onChange={(e) => setProdCode(e.target.value)}
                    className="w-full px-3 py-2 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl font-mono focus:outline-none focus:border-luxury-gold-500 font-bold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Category *</label>
                  <select
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl focus:outline-none focus:border-luxury-gold-500"
                  >
                    {categories.map(c => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Product Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Luxury Bath Towel 600 GSM"
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl focus:outline-none focus:border-luxury-gold-500 font-serif font-bold"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Unit *</label>
                  <CustomizableSelect
                    value={prodUnit}
                    onChange={(e) => setProdUnit(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl focus:outline-none focus:border-luxury-gold-500"
                  >
                    <option value="Pcs">Pcs</option>
                    <option value="Packet">Packet</option>
                    <option value="Kg">Kg</option>
                    <option value="Ltr">Ltr</option>
                    <option value="Can">Can</option>
                    <option value="Box">Box</option>
                    <option value="Set">Set</option>
                    <option value="Bottles">Bottles</option>
                    <option value="Rolls">Rolls</option>
                  </CustomizableSelect>
                </div>

                <div className="space-y-1">
                  <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Purchase Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={prodPrice}
                    onChange={(e) => setProdPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl font-mono focus:outline-none focus:border-luxury-gold-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Min Stock Alert</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={prodMinStock}
                    onChange={(e) => setProdMinStock(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl font-mono focus:outline-none focus:border-luxury-gold-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Initial Current Stock Quantity</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={prodStock}
                  onChange={(e) => setProdStock(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl font-mono focus:outline-none focus:border-luxury-gold-500 font-bold text-sm"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-luxury-brown-100">
                <button
                  type="button"
                  onClick={() => setShowProdModal(false)}
                  className="px-4 py-2 border border-luxury-brown-200 text-luxury-brown-700 rounded-xl font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold rounded-xl shadow"
                >
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
{/* ========================================================= */}
{/* MODAL 2: ADD / EDIT CATEGORY */}
{/* ========================================================= */}
{showCatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-md overflow-hidden animate-fade-in">
            <div className="bg-gradient-to-r from-luxury-brown-900 to-luxury-brown-950 text-white p-5 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-luxury-gold-400" />
                <h3 className="font-serif font-bold text-base">
                  {editingCatId ? 'Edit Category' : 'Add New Category'}
                </h3>
              </div>
              <button onClick={() => setShowCatModal(false)} className="p-1 hover:bg-luxury-brown-800 rounded text-luxury-brown-300">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="p-6 space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Category Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Linen & Bedding"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl focus:outline-none focus:border-luxury-gold-500 font-serif font-bold"
                />
              </div>

              <div className="space-y-1">
                <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Description</label>
                <textarea
                  rows={3}
                  placeholder="Brief summary of items in this category..."
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl focus:outline-none focus:border-luxury-gold-500"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-luxury-brown-100">
                <button
                  type="button"
                  onClick={() => setShowCatModal(false)}
                  className="px-4 py-2 border border-luxury-brown-200 text-luxury-brown-700 rounded-xl font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold rounded-xl shadow"
                >
                  Save Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
{/* ========================================================= */}
{/* MODAL 3: ADD / EDIT SUPPLIER */}
{/* ========================================================= */}
{showSupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-md overflow-hidden animate-fade-in">
            <div className="bg-gradient-to-r from-luxury-brown-900 to-luxury-brown-950 text-white p-5 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-luxury-gold-400" />
                <h3 className="font-serif font-bold text-base">
                  {editingSupId ? 'Edit Supplier' : 'Add New Supplier'}
                </h3>
              </div>
              <button onClick={() => setShowSupModal(false)} className="p-1 hover:bg-luxury-brown-800 rounded text-luxury-brown-300">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSupplier} className="p-6 space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Supplier / Company Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Supreme Hospitality Supplies"
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl focus:outline-none focus:border-luxury-gold-500 font-serif font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Mobile Number</label>
                  <input
                    type="text"
                    placeholder="e.g. 9876543210"
                    value={supMobile}
                    onChange={(e) => setSupMobile(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl font-mono focus:outline-none focus:border-luxury-gold-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">GST Number</label>
                  <input
                    type="text"
                    placeholder="e.g. 27AABCS1429B1Z2"
                    value={supGst}
                    onChange={(e) => setSupGst(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl font-mono focus:outline-none focus:border-luxury-gold-500 uppercase"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Office / Factory Address</label>
                <textarea
                  rows={2}
                  placeholder="Full physical address..."
                  value={supAddress}
                  onChange={(e) => setSupAddress(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl focus:outline-none focus:border-luxury-gold-500"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-luxury-brown-100">
                <button
                  type="button"
                  onClick={() => setShowSupModal(false)}
                  className="px-4 py-2 border border-luxury-brown-200 text-luxury-brown-700 rounded-xl font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold rounded-xl shadow"
                >
                  Save Supplier
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
{/* ========================================================= */}
{/* MODAL 4: NEW PURCHASE ORDER (+AUTOMATICALLY INCREASES STOCK) */}
{/* ========================================================= */}
{showPurModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-2xl overflow-hidden animate-fade-in max-h-[90vh] flex flex-col">
            <div className="bg-gradient-to-r from-luxury-brown-900 via-luxury-brown-950 to-black text-white p-5 flex justify-between items-center shrink-0 border-b border-luxury-gold-500/20">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-luxury-gold-400" />
                <h3 className="font-serif font-bold text-base">New Purchase Order</h3>
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-mono">
                  +Auto Increase Stock
                </span>
              </div>
              <button onClick={() => setShowPurModal(false)} className="p-1 hover:bg-luxury-brown-800 rounded text-luxury-brown-300">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePurchase} className="p-6 space-y-4 text-xs overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Select Supplier *</label>
                  <select
                    required
                    value={purSupplierId}
                    onChange={(e) => setPurSupplierId(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl focus:outline-none focus:border-luxury-gold-500 font-medium"
                  >
                    {suppliers.length === 0 ? (
                      <option value="">No suppliers available</option>
                    ) : (
                      suppliers.map(s => (
                        <option key={s.id} value={s.id}>{s.name} ({s.gst || 'No GST'})</option>
                      ))
                    )}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Purchase Date *</label>
                  <input
                    type="date"
                    required
                    value={purDate}
                    onChange={(e) => setPurDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl font-mono focus:outline-none focus:border-luxury-gold-500"
                  />
                </div>
              </div>

              {/* Items Table */}
              <div className="space-y-2 border-t border-luxury-brown-100 pt-3">
                <div className="flex justify-between items-center">
                  <span className="font-mono font-bold uppercase text-xs text-luxury-brown-900">Purchase Line Items</span>
                  <button
                    type="button"
                    onClick={handleAddPurItemRow}
                    className="px-2.5 py-1 bg-luxury-beige-100 hover:bg-luxury-beige-200 text-luxury-brown-950 font-bold rounded-lg text-[11px] cursor-pointer flex items-center gap-1 border border-luxury-brown-300"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Item
                  </button>
                </div>

                <div className="space-y-2">
                  {purItems.map((item, idx) => {
                    const selP = products.find(p => p.id === item.productId);
                    return (
                      <div key={idx} className="p-3 bg-luxury-beige-50 rounded-xl border border-luxury-brown-200 grid grid-cols-12 gap-2 items-center">
                        <div className="col-span-5">
                          <label className="text-[9px] font-mono uppercase text-luxury-brown-400 block mb-0.5">Product</label>
                          <select
                            value={item.productId}
                            onChange={(e) => handlePurItemProductChange(idx, e.target.value)}
                            className="w-full px-2 py-1.5 bg-white border border-luxury-brown-200 rounded-lg text-xs font-serif font-bold"
                          >
                            {products.map(p => (
                              <option key={p.id} value={p.id}>[{p.code}] {p.name}</option>
                            ))}
                          </select>
                        </div>

                        <div className="col-span-2">
                          <label className="text-[9px] font-mono uppercase text-luxury-brown-400 block mb-0.5">Qty ({selP?.unit || 'Pcs'})</label>
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => handlePurItemQtyChange(idx, Number(e.target.value))}
                            className="w-full px-2 py-1.5 bg-white border border-luxury-brown-200 rounded-lg text-xs font-mono font-bold text-center"
                          />
                        </div>

                        <div className="col-span-2">
                          <label className="text-[9px] font-mono uppercase text-luxury-brown-400 block mb-0.5">Unit Price</label>
                          <input
                            type="number"
                            min="0"
                            value={item.unitPrice}
                            onChange={(e) => handlePurItemPriceChange(idx, Number(e.target.value))}
                            className="w-full px-2 py-1.5 bg-white border border-luxury-brown-200 rounded-lg text-xs font-mono text-center"
                          />
                        </div>

                        <div className="col-span-2 text-right">
                          <label className="text-[9px] font-mono uppercase text-luxury-brown-400 block mb-0.5">Subtotal</label>
                          <span className="font-mono font-bold text-luxury-brown-950 block text-xs">
                            ₹{(item.quantity * item.unitPrice).toLocaleString('en-IN')}
                          </span>
                        </div>

                        <div className="col-span-1 text-right">
                          {purItems.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemovePurItemRow(idx)}
                              className="p-1 text-rose-600 hover:bg-rose-100 rounded cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Total & Notes */}
              <div className="p-3 bg-luxury-brown-900 text-luxury-gold-300 rounded-xl flex justify-between items-center font-mono font-bold">
                <span>Grand Total:</span>
                <span className="text-base text-white">₹{calculatePurGrandTotal().toLocaleString('en-IN')}</span>
              </div>

              <div className="space-y-1">
                <label className="font-mono font-bold uppercase text-[10px] text-luxury-brown-700 block">Bill Ref / Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Invoice #INV-882, Cash or Bank paid..."
                  value={purNotes}
                  onChange={(e) => setPurNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-xl focus:outline-none focus:border-luxury-gold-500"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-luxury-brown-100">
                <button
                  type="button"
                  onClick={() => setShowPurModal(false)}
                  className="px-4 py-2 border border-luxury-brown-200 text-luxury-brown-700 rounded-xl font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold rounded-xl shadow flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" /> Save Order & Auto-Increase Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
