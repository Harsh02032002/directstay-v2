import React from 'react';
import { Utensils, X } from 'lucide-react';
import { type PosCategory } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { usePosModule } from '../context';

export const PosQuickCategoryModal: React.FC = () => {
  const {
    menuItems,
    hotelId,
    posCategories,
    onUpdatePosCategories,
    onAddAuditLog,
    selectedCategory,
    setSelectedCategory,
    setSelectedSubCategory,
    showQuickCatModal,
    setShowQuickCatModal,
    quickCatName,
    setQuickCatName,
    quickSubName,
    setQuickSubName,
    quickTargetCat,
    setQuickTargetCat,
    quickMode,
    setQuickMode,
    setNewItemCategory,
    setNewItemSubCategory,
    mergedCategoryList,
  } = usePosModule();
  return (
    <>
      {showQuickCatModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center space-x-2">
                <Utensils className="w-5 h-5 text-amber-600" />
                <h3 className="font-extrabold text-slate-900 text-base">
                  {quickMode === 'category' ? 'Manage Food Categories' : 'Add Sub-Category'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowQuickCatModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mode Toggle */}
            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setQuickMode('category')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  quickMode === 'category'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                + New Category
              </button>
              <button
                type="button"
                onClick={() => setQuickMode('subcategory')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  quickMode === 'subcategory'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                + Add Sub-Category
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {quickMode === 'category' ? (
                <>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Category Name *</label>
                    <input
                      type="text"
                      placeholder="e.g. Breakfast, Main Course, Chinese, Beverages, Thali"
                      value={quickCatName}
                      onChange={(e) => setQuickCatName(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-1 focus:ring-amber-500 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Initial Sub-Category (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Prantha, Beverages, Light, Heavy"
                      value={quickSubName}
                      onChange={(e) => setQuickSubName(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-1 focus:ring-amber-500"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Select Parent Category *</label>
                    <select
                      value={quickTargetCat || mergedCategoryList[0] || ''}
                      onChange={(e) => setQuickTargetCat(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-1 focus:ring-amber-500 font-semibold bg-white"
                    >
                      {mergedCategoryList.length === 0 && <option value="">Create a category first</option>}
                      {mergedCategoryList.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Sub-Category Name *</label>
                    <input
                      type="text"
                      placeholder="e.g. Prantha, Beverages, Light, Heavy"
                      value={quickSubName}
                      onChange={(e) => setQuickSubName(e.target.value)}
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
                onClick={() => {
                  const currentCats: PosCategory[] = Array.isArray(posCategories) ? [...posCategories] : [];
                  if (quickMode === 'category') {
                    const cat = quickCatName.trim();
                    if (!cat) {
                      showToast('Please enter a category name.', 'warning');
                      return;
                    }
                    const sub = quickSubName.trim();
                    const existingIdx = currentCats.findIndex(
                      (c) => String(c.name || '').trim().toLowerCase() === cat.toLowerCase()
                    );
                    if (existingIdx >= 0) {
                      const prevSubs = Array.isArray(currentCats[existingIdx].subcategories)
                        ? currentCats[existingIdx].subcategories!
                        : [];
                      const nextSubs =
                        sub && !prevSubs.some((s) => s.toLowerCase() === sub.toLowerCase())
                          ? [...prevSubs, sub]
                          : prevSubs;
                      currentCats[existingIdx] = {
                        ...currentCats[existingIdx],
                        isActive: true,
                        subcategories: nextSubs,
                      };
                    } else {
                      currentCats.push({
                        id: `POSCAT-${Date.now()}`,
                        hotelId,
                        name: cat,
                        subcategories: sub ? [sub] : [],
                        isActive: true,
                      });
                    }
                    onUpdatePosCategories?.(currentCats);
                    setSelectedCategory(cat);
                    setSelectedSubCategory(sub || 'ALL');
                    setNewItemCategory(cat);
                    setNewItemSubCategory(sub || '');
                    onAddAuditLog?.('POS Category Saved', `Saved POS food category "${cat}"${sub ? ` with sub-category "${sub}"` : ''}.`);
                    showToast(`Category "${cat}" saved to database!`, 'success');
                    setShowQuickCatModal(false);
                    setQuickCatName('');
                    setQuickSubName('');
                  } else {
                    const target = (quickTargetCat || mergedCategoryList[0] || '').trim();
                    const sub = quickSubName.trim();
                    if (!target) {
                      showToast('Please create or select a parent category first.', 'warning');
                      return;
                    }
                    if (!sub) {
                      showToast('Please enter a sub-category name.', 'warning');
                      return;
                    }
                    const existingIdx = currentCats.findIndex(
                      (c) => String(c.name || '').trim().toLowerCase() === target.toLowerCase()
                    );
                    if (existingIdx >= 0) {
                      const prevSubs = Array.isArray(currentCats[existingIdx].subcategories)
                        ? currentCats[existingIdx].subcategories!
                        : [];
                      if (prevSubs.some((s) => s.toLowerCase() === sub.toLowerCase())) {
                        showToast(`Sub-category "${sub}" already exists under "${target}".`, 'warning');
                        return;
                      }
                      currentCats[existingIdx] = {
                        ...currentCats[existingIdx],
                        subcategories: [...prevSubs, sub],
                      };
                    } else {
                      currentCats.push({
                        id: `POSCAT-${Date.now()}`,
                        hotelId,
                        name: target,
                        subcategories: [sub],
                        isActive: true,
                      });
                    }
                    onUpdatePosCategories?.(currentCats);
                    setSelectedCategory(target);
                    setSelectedSubCategory(sub);
                    setNewItemCategory(target);
                    setNewItemSubCategory(sub);
                    onAddAuditLog?.('POS Sub-Category Saved', `Added sub-category "${sub}" under "${target}".`);
                    showToast(`Sub-category "${sub}" saved under "${target}"!`, 'success');
                    setShowQuickCatModal(false);
                    setQuickSubName('');
                  }
                }}
                className="flex-1 py-2.5 bg-amber-600 text-white font-bold rounded-xl text-xs hover:bg-amber-700 shadow-xs cursor-pointer"
              >
                Save to Database
              </button>
            </div>

            {/* Saved Categories & Subcategories Directory with Safe Delete */}
            {mergedCategoryList.length > 0 && (
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <div className="text-[10.5px] font-mono font-bold uppercase text-slate-500">
                  Configured Categories &amp; Sub-Categories ({mergedCategoryList.length})
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {mergedCategoryList.map((catName) => {
                    const dbCat = (posCategories || []).find(
                      (c) => String(c.name || '').trim().toLowerCase() === catName.toLowerCase()
                    );
                    const subs = Array.from(
                      new Set([
                        ...(Array.isArray(dbCat?.subcategories) ? dbCat!.subcategories! : []),
                        ...menuItems
                          .filter((m) => String(m.category || '').trim().toLowerCase() === catName.toLowerCase() && m.subCategory)
                          .map((m) => String(m.subCategory || '').trim()),
                      ])
                    );
                    const itemCount = menuItems.filter(
                      (m) => String(m.category || '').trim().toLowerCase() === catName.toLowerCase()
                    ).length;
                    return (
                      <div key={catName} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900 text-xs">
                            {catName} <span className="text-[10px] font-mono text-slate-400">({itemCount} items)</span>
                          </span>
                          {dbCat && itemCount === 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                onUpdatePosCategories?.((posCategories || []).filter((c) => c.id !== dbCat.id));
                                if (selectedCategory.toLowerCase() === catName.toLowerCase()) {
                                  setSelectedCategory('ALL');
                                  setSelectedSubCategory('ALL');
                                }
                                showToast(`Deleted empty category "${catName}".`, 'info');
                              }}
                              className="text-rose-600 hover:text-rose-800 text-[10px] font-bold cursor-pointer"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                        {subs.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {subs.map((sub) => (
                              <span
                                key={sub}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-700"
                              >
                                {sub}
                                {dbCat && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const hasSubItems = menuItems.some(
                                        (m) =>
                                          String(m.category || '').trim().toLowerCase() === catName.toLowerCase() &&
                                          String(m.subCategory || '').trim().toLowerCase() === sub.toLowerCase()
                                      );
                                      if (hasSubItems) {
                                        showToast(`Cannot remove "${sub}": menu items still belong to it.`, 'warning');
                                        return;
                                      }
                                      onUpdatePosCategories?.(
                                        (posCategories || []).map((c) =>
                                          c.id === dbCat.id
                                            ? { ...c, subcategories: (c.subcategories || []).filter((s) => s !== sub) }
                                            : c
                                        )
                                      );
                                      showToast(`Removed sub-category "${sub}".`, 'info');
                                    }}
                                    className="text-rose-500 hover:text-rose-700 cursor-pointer"
                                    title={`Remove ${sub}`}
                                  >
                                    ×
                                  </button>
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
