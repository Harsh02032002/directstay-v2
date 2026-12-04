import React from 'react';
import { Utensils } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import { usePosModule } from '../context';

export const PosCatalogForm: React.FC = () => {
  const {
    inventoryItems,
    editingMenuItemId,
    newItemName,
    setNewItemName,
    newItemCode,
    setNewItemCode,
    newItemCategory,
    setNewItemCategory,
    newItemSubCategory,
    setNewItemSubCategory,
    newItemPrice,
    setNewItemPrice,
    newItemCostPrice,
    setNewItemCostPrice,
    newItemTaxRate,
    setNewItemTaxRate,
    newItemVeg,
    setNewItemVeg,
    newItemStation,
    setNewItemStation,
    newItemPrepTime,
    setNewItemPrepTime,
    newItemImage,
    setNewItemImage,
    newItemDesc,
    setNewItemDesc,
    newItemVariantsText,
    setNewItemVariantsText,
    newItemAddonsText,
    setNewItemAddonsText,
    newItemMeals,
    setNewItemMeals,
    newItemStockTrack,
    setNewItemStockTrack,
    newItemStockQty,
    setNewItemStockQty,
    newItemRecipeIngredients,
    setNewItemRecipeIngredients,
    recipeSelectItemId,
    setRecipeSelectItemId,
    recipeQtyInput,
    setRecipeQtyInput,
    resetCatalogForm,
    handleSaveMenuItem,
    mergedCategoryList,
    getSubCategoriesForCategory,
    formSubCategories,
  } = usePosModule();
  return (
    <>
          <form
            onSubmit={handleSaveMenuItem}
            className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-xs"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Dish Name *</label>
                <input
                  type="text"
                  required
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="e.g. Chicken Biryani"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">SKU / Code</label>
                <input
                  type="text"
                  value={newItemCode}
                  onChange={(e) => setNewItemCode(e.target.value)}
                  placeholder="FNB-101"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Category *</label>
                <select
                  required
                  value={newItemCategory}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    setNewItemCategory(nextCat);
                    const nextSubs = getSubCategoriesForCategory(nextCat);
                    if (
                      newItemSubCategory &&
                      !nextSubs.some((s) => s.toLowerCase() === newItemSubCategory.toLowerCase())
                    ) {
                      setNewItemSubCategory('');
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  {mergedCategoryList.length === 0 && (
                    <option value="">-- Add Category First --</option>
                  )}
                  {mergedCategoryList.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  {newItemCategory &&
                    !mergedCategoryList.some(
                      (c) => c.toLowerCase() === String(newItemCategory).trim().toLowerCase()
                    ) && <option value={newItemCategory}>{newItemCategory}</option>}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Subcategory</label>
                <select
                  value={newItemSubCategory}
                  onChange={(e) => setNewItemSubCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  <option value="">
                    {formSubCategories.length > 0
                      ? '-- Select Subcategory --'
                      : '-- No Subcategories --'}
                  </option>
                  {formSubCategories.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                  {newItemSubCategory &&
                    !formSubCategories.some(
                      (s) => s.toLowerCase() === String(newItemSubCategory).trim().toLowerCase()
                    ) && <option value={newItemSubCategory}>{newItemSubCategory}</option>}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Selling Price (₹) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={newItemPrice}
                  onChange={(e) => setNewItemPrice(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Cost Price (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={newItemCostPrice}
                  onChange={(e) => setNewItemCostPrice(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Veg / Non-Veg</label>
                <select
                  value={newItemVeg ? 'VEG' : 'NONVEG'}
                  onChange={(e) => setNewItemVeg(e.target.value === 'VEG')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                >
                  <option value="VEG">Pure Veg</option>
                  <option value="NONVEG">Non-Veg</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">GST Rate (%)</label>
                <input
                  type="number"
                  min={0}
                  max={28}
                  value={newItemTaxRate}
                  onChange={(e) => setNewItemTaxRate(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Kitchen Station</label>
                <select
                  value={newItemStation}
                  onChange={(e) => setNewItemStation(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  <option value="Main Kitchen">Main Kitchen</option>
                  <option value="Tandoor">Tandoor</option>
                  <option value="Beverage Bar">Beverage Bar</option>
                  <option value="Bakery">Bakery</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Prep Time (mins)</label>
                <input
                  type="number"
                  min={1}
                  value={newItemPrepTime}
                  onChange={(e) => setNewItemPrepTime(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Portions / Variants (Name:Price)
                </label>
                <input
                  type="text"
                  value={newItemVariantsText}
                  onChange={(e) => setNewItemVariantsText(e.target.value)}
                  placeholder="Half:160, Full:280"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Add-ons / Modifiers (Name:Price)
                </label>
                <input
                  type="text"
                  value={newItemAddonsText}
                  onChange={(e) => setNewItemAddonsText(e.target.value)}
                  placeholder="Extra Raita:30, Cheese:40"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>
            </div>

            {/* Section 2: Recipe & Raw Material BOM (Stock Deduction on Order) */}
            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div className="flex items-center gap-2">
                  <Utensils className="w-4 h-4 text-amber-700" />
                  <span className="text-xs font-bold text-slate-800">
                    Recipe &amp; Raw Material BOM (Kitchen Stock Deduction)
                  </span>
                </div>
                <span className="text-[10px] text-slate-500">
                  Auto-deducts warehouse raw materials on confirmed POS orders
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <select
                  value={recipeSelectItemId}
                  onChange={(e) => setRecipeSelectItemId(e.target.value)}
                  className="sm:col-span-6 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium"
                >
                  <option value="">-- Choose Raw Ingredient from Warehouse --</option>
                  {inventoryItems.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.name} ({inv.code}) • In Stock: {inv.currentStock} {inv.unit}
                    </option>
                  ))}
                </select>
                <div className="sm:col-span-4 flex items-center gap-1.5">
                  <input
                    type="number"
                    step="0.01"
                    min={0.001}
                    value={recipeQtyInput}
                    onChange={(e) =>
                      setRecipeQtyInput(e.target.value === '' ? '' : Number(e.target.value))
                    }
                    placeholder="Qty per portion"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                  />
                  <span className="text-xs font-bold text-slate-500 whitespace-nowrap min-w-[36px]">
                    {inventoryItems.find((i) => i.id === recipeSelectItemId)?.unit || 'Unit'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!recipeSelectItemId) {
                      showToast('Select an inventory ingredient from the list.', 'warning');
                      return;
                    }
                    const qty = Number(recipeQtyInput) || 0;
                    if (qty <= 0) {
                      showToast('Enter a valid quantity per portion greater than 0.', 'warning');
                      return;
                    }
                    const inv = inventoryItems.find((i) => i.id === recipeSelectItemId);
                    if (!inv) return;
                    if (newItemRecipeIngredients.some((ri) => ri.inventoryItemId === inv.id)) {
                      showToast('Ingredient already added to this recipe.', 'warning');
                      return;
                    }
                    setNewItemRecipeIngredients((prev) => [
                      ...prev,
                      {
                        inventoryItemId: inv.id,
                        ingredientName: inv.name,
                        quantity: qty,
                        unit: inv.unit,
                      },
                    ]);
                    setRecipeSelectItemId('');
                    setRecipeQtyInput('');
                  }}
                  className="sm:col-span-2 py-1.5 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs cursor-pointer shadow-xs"
                >
                  + Add BOM
                </button>
              </div>

              {newItemRecipeIngredients.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {newItemRecipeIngredients.map((ing, idx) => {
                    const invStock = inventoryItems.find((i) => i.id === ing.inventoryItemId)?.currentStock ?? 0;
                    return (
                      <span
                        key={ing.inventoryItemId}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                          invStock <= 0
                            ? 'bg-rose-50 text-rose-800 border-rose-300'
                            : 'bg-white text-slate-800 border-amber-300 shadow-2xs'
                        }`}
                      >
                        <span>
                          {ing.ingredientName}: <strong>{ing.quantity} {ing.unit}</strong>
                          <span className="text-[10px] text-slate-500 ml-1">({invStock} in stock)</span>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setNewItemRecipeIngredients((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-slate-400 hover:text-rose-600 font-bold ml-1 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[10px] text-slate-400 italic">
                  No warehouse ingredients linked yet. When linked, ordering this dish automatically reduces raw material stock.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Product Image URL</label>
                <input
                  type="text"
                  value={newItemImage}
                  onChange={(e) => setNewItemImage(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Description</label>
                <input
                  type="text"
                  value={newItemDesc}
                  onChange={(e) => setNewItemDesc(e.target.value)}
                  placeholder="Chef special aromatic preparation"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>
              <div className="lg:col-span-2">
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Meal Availability Windows
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(['All Day', 'Breakfast', 'Lunch', 'Dinner'] as const).map((mw) => {
                    const checked = newItemMeals.includes(mw);
                    return (
                      <button
                        key={mw}
                        type="button"
                        onClick={() => {
                          const next = checked
                            ? newItemMeals.filter((w) => w !== mw)
                            : [...newItemMeals, mw];
                          setNewItemMeals(next.length ? next : ['All Day']);
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-[10.5px] font-bold border cursor-pointer ${
                          checked
                            ? 'bg-slate-900 text-amber-400 border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {mw}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newItemStockTrack}
                    onChange={(e) => setNewItemStockTrack(e.target.checked)}
                  />
                  Track Stock
                </label>
                {newItemStockTrack && (
                  <input
                    type="number"
                    min={0}
                    value={newItemStockQty}
                    onChange={(e) => setNewItemStockQty(e.target.value === '' ? '' : Number(e.target.value))}
                    placeholder="Qty"
                    className="w-20 px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                  />
                )}
              </div>
              <div className="flex items-center justify-end gap-2">
                {editingMenuItemId && (
                  <button
                    type="button"
                    onClick={resetCatalogForm}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold cursor-pointer"
                >
                  {editingMenuItemId ? 'Update Product' : '+ Add Product'}
                </button>
              </div>
            </div>
          </form>
    </>
  );
};
