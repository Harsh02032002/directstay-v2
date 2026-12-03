import React from 'react';
import { XCircle, Utensils, Edit } from 'lucide-react';
import { usePosView } from '../context';

export const PosCatalogModals: React.FC = () => {
  const {
    setActiveTab,
    categories,
    showQuickCatModal,
    setShowQuickCatModal,
    quickCatMode,
    setQuickCatMode,
    quickCatName,
    setQuickCatName,
    quickCatSubInput,
    setQuickCatSubInput,
    quickTargetCatId,
    setQuickTargetCatId,
    editingMenuItem,
    setEditingMenuItem,
    editItemName,
    setEditItemName,
    editItemPrice,
    setEditItemPrice,
    editItemCategory,
    setEditItemCategory,
    editItemSubCategory,
    setEditItemSubCategory,
    editItemTaxRate,
    setEditItemTaxRate,
    editItemAvailable,
    setEditItemAvailable,
    handleSaveEditedMenuItem,
    handleSaveQuickCategoryOrSub,
  } = usePosView();
  return (
    <>
      {editingMenuItem && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center space-x-2">
                <Edit className="w-5 h-5 text-amber-600" />
                <h3 className="font-extrabold text-slate-900 text-base">Edit Menu Item</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingMenuItem(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedMenuItem} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Item Name *</label>
                <input
                  type="text"
                  required
                  value={editItemName}
                  onChange={(e) => setEditItemName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-1 focus:ring-amber-500 font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Item Code / SKU</label>
                  <input
                    type="text"
                    disabled
                    value={editingMenuItem.code}
                    className="w-full px-3 py-2 border border-slate-200 bg-slate-50 text-slate-500 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Price (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={editItemPrice}
                    onChange={(e) => setEditItemPrice(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:ring-1 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Category</label>
                  <input
                    type="text"
                    value={editItemCategory}
                    onChange={(e) => setEditItemCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-1 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Sub-Category</label>
                  <input
                    type="text"
                    placeholder="e.g. Paneer Special"
                    value={editItemSubCategory}
                    onChange={(e) => setEditItemSubCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-1 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Tax Rate (GST %)</label>
                  <input
                    type="number"
                    min="0"
                    max="28"
                    value={editItemTaxRate}
                    onChange={(e) => setEditItemTaxRate(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono focus:ring-1 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div className="pt-2">
                <label className="flex items-center space-x-2 font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editItemAvailable}
                    onChange={(e) => setEditItemAvailable(e.target.checked)}
                    className="rounded text-amber-600 focus:ring-amber-500 w-4 h-4"
                  />
                  <span>Item Available for Ordering</span>
                </label>
              </div>

              <div className="flex space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingMenuItem(null)}
                  className="flex-1 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl text-xs hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-amber-600 text-white font-bold rounded-xl text-xs hover:bg-amber-700 shadow-xs"
                >
                  Save Item Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QUICK ADD CATEGORY / SUB-CATEGORY MODAL */}
      {showQuickCatModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center space-x-2">
                <Utensils className="w-5 h-5 text-amber-600" />
                <h3 className="font-extrabold text-slate-900 text-base">
                  {quickCatMode === 'new_category' ? 'Add Food Category' : 'Add Sub-Category'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowQuickCatModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {/* Mode Toggle */}
            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setQuickCatMode('new_category')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  quickCatMode === 'new_category'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                + New Category
              </button>
              <button
                type="button"
                onClick={() => setQuickCatMode('new_subcategory')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  quickCatMode === 'new_subcategory'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                + Add Sub-Category
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {quickCatMode === 'new_category' ? (
                <>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Category Name *</label>
                    <input
                      type="text"
                      placeholder="e.g. Main Course, Chinese, Snacks, Beverages, Thali"
                      value={quickCatName}
                      onChange={e => setQuickCatName(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-1 focus:ring-amber-500 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Sub-Categories (Optional, comma-separated)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Paneer Special, Dal, Breads, Rice, Noodles"
                      value={quickCatSubInput}
                      onChange={e => setQuickCatSubInput(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-1 focus:ring-amber-500"
                    />
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      Multiple sub-categories can be entered separated by commas.
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Select Parent Category *</label>
                    <select
                      value={quickTargetCatId || categories[0]?.id || ''}
                      onChange={e => setQuickTargetCatId(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-1 focus:ring-amber-500 font-semibold bg-white"
                    >
                      {categories.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Sub-Category Name *</label>
                    <input
                      type="text"
                      placeholder="e.g. Paneer Special, Dal, Tandoori Breads"
                      value={quickCatSubInput}
                      onChange={e => setQuickCatSubInput(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-1 focus:ring-amber-500 font-semibold"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex space-x-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowQuickCatModal(false)}
                className="flex-1 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl text-xs hover:bg-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveQuickCategoryOrSub}
                className="flex-1 py-2.5 bg-amber-600 text-white font-bold rounded-xl text-xs hover:bg-amber-700 shadow-xs cursor-pointer"
              >
                Save
              </button>
            </div>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowQuickCatModal(false);
                  setActiveTab('catalog');
                }}
                className="text-amber-700 hover:underline text-xs font-semibold cursor-pointer"
              >
                Open Full Menu & Category Manager →
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
