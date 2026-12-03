import React from 'react';
import { Utensils, Plus, Search } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { PosCatalogForm } from './PosCatalogForm';
import { usePosModule } from '../context';

export const PosCatalogTab: React.FC = () => {
  const {
    activeSubTab,
    onUpdateMenuItem,
    onDeleteMenuItem,
    inventoryItems,
    setShowQuickCatModal,
    setQuickCatName,
    setQuickSubName,
    setQuickMode,
    catalogSearch,
    setCatalogSearch,
    catalogCatFilter,
    setCatalogCatFilter,
    bulkPctInput,
    setBulkPctInput,
    configuredFnbGst,
    handleStartEditMenuItem,
    handleBulkPriceUpdate,
    finalMenuItems,
    mergedCategoryList,
    getSubCategoriesForCategory,
  } = usePosModule();
  return (
    <>
      {activeSubTab === 'catalog' && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Complete Product &amp; Menu Management (Recipe Master)
              </h3>
              <p className="text-xs text-slate-500">
                Manage dishes, SKU codes, categories, subcategories, variants/portions, add-ons, meal windows, stock tracking and GST rates. Updating a price here never alters historical orders.
              </p>
            </div>
            {/* Bulk Price Update */}
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-50 p-2 rounded-xl border border-slate-200 text-xs">
              <span className="font-bold text-slate-600 text-[11px]">
                Bulk Price Update ({catalogCatFilter === 'ALL' ? 'All Categories' : catalogCatFilter}):
              </span>
              <input
                type="number"
                value={bulkPctInput}
                onChange={(e) => setBulkPctInput(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="+% or -%"
                className="w-24 px-2 py-1 rounded-lg border border-slate-200 bg-white font-bold text-[11px]"
              />
              <button
                type="button"
                onClick={handleBulkPriceUpdate}
                className="px-2.5 py-1 rounded-lg bg-slate-900 text-amber-400 font-bold text-[11px] cursor-pointer"
              >
                Apply %
              </button>
            </div>
          </div>

          {/* Quick Categories & Subcategories View & Add Strip */}
          <div className="p-3.5 bg-amber-50/70 rounded-xl border border-amber-200 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold text-amber-950 text-xs flex items-center gap-1.5">
                <Utensils className="w-3.5 h-3.5 text-amber-700" />
                Food Categories &amp; Sub-Categories
              </span>
              <button
                type="button"
                onClick={() => {
                  setQuickMode('category');
                  setQuickCatName('');
                  setQuickSubName('');
                  setShowQuickCatModal(true);
                }}
                className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold text-[11px] flex items-center gap-1 shadow-xs cursor-pointer"
              >
                <Plus className="w-3 h-3" /> + Add Category / Sub-Category
              </button>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {mergedCategoryList.map((cat) => {
                const subs = getSubCategoriesForCategory(cat);
                const realCount = finalMenuItems.filter(
                  (m) => String(m.category || '').trim().toLowerCase() === cat.toLowerCase()
                ).length;
                return (
                  <div key={cat} className="p-2.5 bg-white rounded-xl border border-amber-200 shadow-2xs space-y-1.5 min-w-[140px]">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-extrabold text-slate-900 text-xs">{cat}</span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {realCount} {realCount === 1 ? 'item' : 'items'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 text-[10px]">
                      {subs.map((s) => (
                        <span key={s} className="px-1.5 py-0.5 bg-amber-50 text-amber-900 border border-amber-200 rounded font-semibold">
                          {s}
                        </span>
                      ))}
                      {subs.length === 0 && <span className="text-slate-400 italic text-[10px]">No sub-categories</span>}
                    </div>
                  </div>
                );
              })}
              {mergedCategoryList.length === 0 && (
                <span className="text-slate-500 italic text-xs">
                  No categories yet. Click "+ Add Category / Sub-Category" to create one.
                </span>
              )}
            </div>
          </div>

          {/* Product Form */}
        <PosCatalogForm />

          {/* Catalog Filter Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Search products by name, SKU code or category..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['ALL', ...mergedCategoryList].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatalogCatFilter(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    catalogCatFilter === cat ? 'bg-slate-900 text-amber-400' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Catalog Table (Final Products Only — excludes legacy auto-created placeholders) */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400">
                  <th className="py-2.5 px-3">SKU</th>
                  <th className="py-2.5 px-3">Dish &amp; Details</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Station &amp; Meals</th>
                  <th className="py-2.5 px-3">Portions / Add-ons</th>
                  <th className="py-2.5 px-3">Price / GST</th>
                  <th className="py-2.5 px-3">Availability</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(() => {
                  const visibleProducts = finalMenuItems.filter((item) => {
                    if (
                      catalogCatFilter !== 'ALL' &&
                      String(item.category || '').trim().toLowerCase() !==
                        String(catalogCatFilter).trim().toLowerCase()
                    ) {
                      return false;
                    }
                    if (!catalogSearch.trim()) return true;
                    const q = catalogSearch.toLowerCase();
                    return (
                      item.name.toLowerCase().includes(q) ||
                      item.code.toLowerCase().includes(q) ||
                      item.category.toLowerCase().includes(q) ||
                      String(item.subCategory || '').toLowerCase().includes(q)
                    );
                  });
                  if (visibleProducts.length === 0) {
                    return (
                      <tr>
                        <td colSpan={9} className="py-8 text-center text-slate-400 font-semibold">
                          No final products added yet. Select Category &amp; Subcategory above and click "+ Add Product".
                        </td>
                      </tr>
                    );
                  }
                  return visibleProducts.map((item) => (
                    <tr
                      key={item.id}
                      className={`hover:bg-slate-50/80 ${item.isActive === false ? 'opacity-50' : ''}`}
                    >
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-600">{item.code}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{item.name}</div>
                        {item.description && <div className="text-[10px] text-slate-500">{item.description}</div>}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        <div>{item.category}</div>
                        {item.subCategory && <div className="text-[10px] text-slate-400">{item.subCategory}</div>}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            item.isVeg ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {item.isVeg ? 'VEG' : 'NON-VEG'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        <div>{item.kitchenStation}</div>
                        <div className="text-[10px] text-slate-400">
                          {(item.mealWindows || ['All Day']).join(', ')}
                          {item.prepTime ? ` • ${item.prepTime}m` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[10.5px] text-slate-600">
                        {item.variants && item.variants.length > 0 ? (
                          <div>Portions: {item.variants.map((v) => `${v.name} ₹${v.price}`).join(', ')}</div>
                        ) : (
                          <span className="text-slate-400">Standard</span>
                        )}
                        {item.addons && item.addons.length > 0 && (
                          <div className="text-[10px] text-amber-700">
                            Add-ons: {item.addons.map((a) => `${a.name} +₹${a.price}`).join(', ')}
                          </div>
                        )}
                        {item.recipeIngredients && item.recipeIngredients.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {item.recipeIngredients.map((ri) => {
                              const inv = inventoryItems.find((i) => i.id === ri.inventoryItemId);
                              const stock = inv ? inv.currentStock : undefined;
                              const isOut = stock !== undefined && stock <= 0;
                              const isLow = stock !== undefined && inv && stock <= inv.minStock;
                              return (
                                <span
                                  key={ri.inventoryItemId}
                                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9.5px] ${
                                    isOut
                                      ? 'bg-rose-100 text-rose-800 font-extrabold border border-rose-300'
                                      : isLow
                                      ? 'bg-amber-100 text-amber-900 font-bold border border-amber-300'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}
                                  title={isOut ? 'Raw ingredient out of stock in warehouse!' : isLow ? 'Low stock in warehouse!' : ''}
                                >
                                  {isOut ? '🚨 ' : isLow ? '⚠️ ' : '🥬 '}
                                  {ri.ingredientName}: {ri.quantity} {ri.unit}
                                  {stock !== undefined ? ` (${stock} left)` : ''}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-extrabold text-slate-900">{formatCurrency(item.price)}</div>
                        <div className="text-[10px] text-slate-400">
                          GST {item.taxRate ?? configuredFnbGst}%
                          {item.costPrice ? ` • Cost ₹${item.costPrice}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex flex-col gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateMenuItem && onUpdateMenuItem({ ...item, available: !item.available })
                            }
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer w-fit ${
                              item.available
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {item.available ? 'Available' : 'Out of Stock'}
                          </button>
                          {item.stockTracking && (
                            <span className="text-[10px] font-bold text-slate-500">
                              Stock: {item.currentStock ?? 0}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateMenuItem &&
                              onUpdateMenuItem({ ...item, isActive: item.isActive === false ? true : false })
                            }
                            className="px-2 py-1 rounded-lg border border-slate-200 text-slate-600 font-bold text-[10.5px] cursor-pointer"
                          >
                            {item.isActive === false ? 'Activate' : 'Archive'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEditMenuItem(item)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteMenuItem && onDeleteMenuItem(item.id)}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
};
