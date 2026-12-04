import React from 'react';
import { Plus, Search, Calendar } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { r4, findVariantMatchingBasePrice } from '@directstay/shared/billing/posBilling';
import { usePosModule } from '../context';

export const PosTerminalMenuColumn: React.FC = () => {
  const {
    onSubTabChange,
    inventoryItems,
    selectedCategory,
    setSelectedCategory,
    selectedSubCategory,
    setSelectedSubCategory,
    setShowQuickCatModal,
    setQuickCatName,
    setQuickSubName,
    setQuickTargetCat,
    setQuickMode,
    mealWindowFilter,
    setMealWindowFilter,
    vegFilter,
    setVegFilter,
    search,
    setSearch,
    addToCart,
    mergedCategoryList,
    availableSubCategories,
    filteredMenu,
  } = usePosModule();
  return (
    <>
          <div className="xl:col-span-5 min-w-0 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search dish name, SKU code or subcategory..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div className="flex items-center gap-1">
                {(['All', 'Veg', 'Non-Veg'] as const).map((vf) => (
                  <button
                    key={vf}
                    type="button"
                    onClick={() => setVegFilter(vf)}
                    className={`px-2 py-1 rounded-lg text-[10.5px] font-bold border cursor-pointer ${
                      vegFilter === vf ? 'bg-slate-900 text-amber-400 border-slate-900' : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {vf}
                  </button>
                ))}

                {/* Quick Advance Food Booking Button */}
                <button
                  type="button"
                  onClick={() => onSubTabChange('advance_booking')}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-bold flex items-center gap-1 cursor-pointer transition shadow-xs"
                  title="Open Food Advance Booking"
                >
                  <Calendar className="w-3 h-3" />
                  <span className="hidden sm:inline">Advance Booking</span>
                </button>

                {/* Quick Add Category / Sub Button */}
                <button
                  type="button"
                  onClick={() => {
                    setQuickMode('category');
                    setQuickCatName('');
                    setQuickSubName('');
                    setShowQuickCatModal(true);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
                  title="Add Food Category or Sub-Category"
                >
                  <Plus className="w-3 h-3 text-amber-600" />
                  <span>+ Cat / Sub</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSubTabChange('catalog')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] font-bold cursor-pointer"
                >
                  + Menu
                </button>
              </div>
            </div>

            {/* Meal Window Filter Row */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-mono font-bold uppercase text-slate-400 mr-0.5">Meal Time:</span>
              {(['All', 'Breakfast', 'Lunch', 'Dinner'] as const).map((mw) => (
                <button
                  key={mw}
                  type="button"
                  onClick={() => setMealWindowFilter(mw)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                    mealWindowFilter === mw ? 'bg-amber-500 text-slate-950 shadow-2xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {mw === 'All' ? 'All Meals' : mw}
                </button>
              ))}
            </div>

            {/* Dynamic Food Category Strip (Loaded from DB pos_categories + Menu Items) */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
              <span className="text-[10px] font-mono font-bold uppercase text-slate-400 mr-0.5">Category:</span>
              {['ALL', ...mergedCategoryList].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setSelectedSubCategory('ALL');
                  }}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-slate-900 text-amber-400 shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat === 'ALL' ? 'All Categories' : cat}
                </button>
              ))}
            </div>

            {/* Subcategory Pills Strip (Always visible when category selected or subcategories exist) */}
            {(availableSubCategories.length > 0 || selectedCategory !== 'ALL') && (
              <div className="flex items-center gap-1.5 overflow-x-auto pt-1.5 border-t border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase shrink-0">Sub-Category:</span>
                <button
                  type="button"
                  onClick={() => setSelectedSubCategory('ALL')}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                    selectedSubCategory === 'ALL'
                      ? 'bg-amber-500 text-slate-950 shadow-xs'
                      : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  All {selectedCategory !== 'ALL' ? selectedCategory : ''}
                </button>
                {availableSubCategories.map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setSelectedSubCategory(sub)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold whitespace-nowrap transition cursor-pointer ${
                      selectedSubCategory === sub
                        ? 'bg-amber-500 text-slate-950 shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {sub}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setQuickMode('subcategory');
                    setQuickTargetCat(selectedCategory !== 'ALL' ? selectedCategory : mergedCategoryList[0] || '');
                    setQuickSubName('');
                    setShowQuickCatModal(true);
                  }}
                  className="px-1.5 py-0.5 text-[9.5px] font-bold text-amber-700 hover:text-amber-800 bg-amber-50 border border-dashed border-amber-300 rounded whitespace-nowrap cursor-pointer"
                >
                  + Add Sub
                </button>
              </div>
            )}

            {/* Products Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[560px] overflow-y-auto pr-1">
              {filteredMenu.length === 0 ? (
                <div className="col-span-full py-10 text-center text-xs text-slate-500 space-y-2">
                  <div>No matching menu items found.</div>
                  <button
                    type="button"
                    onClick={() => onSubTabChange('catalog')}
                    className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    + Manage Menu in Recipe Master
                  </button>
                </div>
              ) : null}
              {filteredMenu.map((item) => {
                const rawOutOfStock = item.recipeIngredients?.some((ri) => {
                  const inv = inventoryItems.find((i) => i.id === ri.inventoryItemId);
                  return inv && r4(Number(inv.currentStock) || 0) < r4(ri.quantity);
                });
                const isOut =
                  item.available === false ||
                  (item.stockTracking && (Number(item.currentStock) || 0) <= 0) ||
                  Boolean(rawOutOfStock);
                const hasVariants = Boolean(item.variants && item.variants.length > 0);
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      if (!isOut) addToCart(item);
                    }}
                    className={`p-3 rounded-2xl border transition flex flex-col justify-between ${
                      isOut
                        ? 'border-slate-200 bg-slate-100/70 opacity-60 cursor-not-allowed'
                        : 'border-slate-200 hover:border-amber-500 bg-slate-50/50 hover:bg-amber-50/30 cursor-pointer'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-[10px] font-bold text-slate-400">
                        <span>
                          {item.code}
                          {item.subCategory ? ` • ${item.subCategory}` : ''}
                        </span>
                        <div className="flex items-center gap-1">
                          {rawOutOfStock && (
                            <span className="px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 font-extrabold text-[9px] border border-rose-200">
                              Shortage
                            </span>
                          )}
                          <span
                            className={`px-1.5 py-0.2 rounded ${
                              item.isVeg ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {item.isVeg ? 'VEG' : 'NON-VEG'}
                          </span>
                        </div>
                      </div>
                      <div className="text-xs font-extrabold text-slate-900 mt-1">{item.name}</div>
                      <div className="text-[10px] text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span>{item.kitchenStation}</span>
                        {item.prepTime ? <span>• {item.prepTime}m</span> : null}
                        {hasVariants ? (
                          <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 font-bold">
                            {item.variants!.map((v) => `${v.name}: ₹${v.price}`).join(' | ')}
                          </span>
                        ) : null}
                        {item.stockTracking ? (
                          <span className="px-1.5 py-0.2 rounded bg-slate-200 text-slate-800 font-bold">
                            Stock: {item.currentStock ?? 0}
                          </span>
                        ) : null}
                        {item.recipeIngredients && item.recipeIngredients.length > 0 && (
                          <span className="px-1.5 py-0.2 rounded bg-teal-50 text-teal-800 border border-teal-200 font-semibold text-[9.5px]">
                            {item.recipeIngredients.length} ingredients (BOM)
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-1.5 mt-2.5 pt-2 border-t border-slate-200/70">
                      {!hasVariants || isOut ? (
                        <>
                          <span className="text-sm font-extrabold text-slate-900">
                            {formatCurrency(item.price)}
                          </span>
                          <span
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 ${
                              isOut ? 'bg-rose-100 text-rose-800' : 'bg-slate-900 text-amber-400'
                            }`}
                          >
                            {rawOutOfStock ? (
                              'Ingredient OOS'
                            ) : isOut ? (
                              'Out of Stock'
                            ) : (
                              <>
                                <Plus className="w-3 h-3" /> Add
                              </>
                            )}
                          </span>
                        </>
                      ) : (
                        <div
                          className="flex flex-wrap items-center gap-1.5 w-full"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {Number(item.price) > 0 && !findVariantMatchingBasePrice(item) && (
                            <button
                              type="button"
                              onClick={() => addToCart(item, '')}
                              className="flex-1 min-w-[78px] py-1 px-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10.5px] font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-2.5 h-2.5" /> Full ₹{item.price}
                            </button>
                          )}
                          {item.variants!.map((v, vIdx) => (
                            <button
                              key={v.id || `${v.name}-${vIdx}`}
                              type="button"
                              onClick={() => addToCart(item, v.name)}
                              className="flex-1 min-w-[78px] py-1 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-400 text-[10.5px] font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-2.5 h-2.5" /> {v.name} ₹{v.price}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
    </>
  );
};
