import React from 'react';
import { Plus, Search, Utensils, Calendar, Edit } from 'lucide-react';
import { usePosView } from '../context';

export const PosTerminalMenuPanel: React.FC = () => {
  const {
    setActiveTab,
    categories,
    selectedCategory,
    setSelectedCategory,
    selectedSubCategory,
    setSelectedSubCategory,
    searchQuery,
    setSearchQuery,
    setShowQuickCatModal,
    setQuickCatMode,
    setQuickCatName,
    setQuickCatSubInput,
    setQuickTargetCatId,
    effectiveItems,
    effectiveCategories,
    allCategoryNames,
    availableSubCategories,
    filteredItems,
    handleItemClick,
    handleOpenEditMenuItem,
  } = usePosView();
  return (
    <>
          <div className="lg:col-span-7 space-y-4">
            {/* Search & Category Selector Strip */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search dishes by name, code or sub-category (e.g. Paneer, Thali)..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>

                {/* Quick Advance Food Booking Button */}
                <button
                  type="button"
                  onClick={() => setActiveTab('advance_booking')}
                  className="px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 shadow-xs cursor-pointer transition"
                  title="Open Food Advance Booking"
                >
                  <Calendar className="w-4 h-4" />
                  <span className="hidden sm:inline">Advance Booking</span>
                </button>

                {/* Quick Add Category / Sub-Category Button */}
                <button
                  type="button"
                  onClick={() => {
                    setQuickCatMode('new_category');
                    setQuickCatName('');
                    setQuickCatSubInput('');
                    setShowQuickCatModal(true);
                  }}
                  className="px-3 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition"
                  title="Add Category or Sub-Category"
                >
                  <Plus className="w-4 h-4 text-amber-600" />
                  <span className="hidden sm:inline">+ Category / Sub</span>
                </button>
              </div>

              {/* Category Pills Strip */}
              <div className="flex items-center space-x-1.5 overflow-x-auto pb-1">
                {allCategoryNames.map(catName => {
                  const isSelected = selectedCategory === catName;
                  return (
                    <button
                      key={catName}
                      onClick={() => {
                        setSelectedCategory(catName);
                        setSelectedSubCategory('All');
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                        isSelected
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {catName}
                    </button>
                  );
                })}
              </div>

              {/* Sub-Category Pills Strip (Rendered when subcategories exist) */}
              {availableSubCategories.length > 0 && (
                <div className="flex items-center space-x-1.5 overflow-x-auto pt-1.5 border-t border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">
                    Sub-Category:
                  </span>
                  <button
                    onClick={() => setSelectedSubCategory('All')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
                      selectedSubCategory === 'All'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
                    }`}
                  >
                    All {selectedCategory !== 'All' ? selectedCategory : ''}
                  </button>
                  {availableSubCategories.map(sub => {
                    const isSelected = selectedSubCategory.toLowerCase() === sub.toLowerCase();
                    return (
                      <button
                        key={sub}
                        onClick={() => setSelectedSubCategory(sub)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
                          isSelected
                            ? 'bg-amber-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {sub}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setQuickCatMode('new_subcategory');
                      setQuickTargetCatId(
                        effectiveCategories.find(c => c.name.toLowerCase() === selectedCategory.toLowerCase())?.id ||
                        categories[0]?.id ||
                        ''
                      );
                      setQuickCatSubInput('');
                      setShowQuickCatModal(true);
                    }}
                    className="px-2 py-0.5 text-[10px] font-bold text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 border border-dashed border-amber-300 rounded-lg whitespace-nowrap cursor-pointer ml-1"
                  >
                    + Add Sub-category
                  </button>
                </div>
              )}
            </div>

            {/* Category Cards (When 'All' selected and search empty, show category-first entry cards) */}
            {selectedCategory === 'All' && !searchQuery && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {effectiveCategories.map(cat => {
                  const itemCount = effectiveItems.filter(i => i.category === cat.name).length;
                  if (itemCount === 0 && effectiveItems.length > 0 && !categories.some(c => c.id === cat.id)) return null;
                  return (
                    <div
                      key={cat.id}
                      onClick={() => {
                        setSelectedCategory(cat.name);
                        setSelectedSubCategory('All');
                      }}
                      className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs hover:border-amber-500 hover:shadow-md transition-all cursor-pointer space-y-2 group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold text-sm group-hover:bg-amber-600 group-hover:text-white transition-all">
                          <Utensils className="w-4 h-4" />
                        </div>
                        <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                          {itemCount} items
                        </span>
                      </div>
                      <div>
                        <h4 className="font-extrabold text-slate-800 text-sm group-hover:text-amber-700">{cat.name}</h4>
                        <p className="text-[11px] text-slate-500 line-clamp-1">{cat.description || 'Explore menu items'}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Menu Items Grid */}
            <div className="space-y-2">
              <div className="flex flex-wrap justify-between items-center gap-2 text-xs font-bold text-slate-700 px-1">
                <span>
                  Showing {filteredItems.length} items {selectedCategory !== 'All' ? `in ${selectedCategory}` : ''}
                </span>
                <div className="flex items-center gap-3">
                  {selectedCategory !== 'All' && (
                    <button
                      onClick={() => setSelectedCategory('All')}
                      className="text-amber-700 hover:underline text-xs cursor-pointer"
                    >
                      View All Categories
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab('catalog')}
                    className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                  >
                    <Edit className="w-3 h-3" /> Manage / Add Menu Items
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {filteredItems.map(item => {
                  const hasCustomizations =
                    (item.variants && item.variants.length > 0) ||
                    (item.addons && item.addons.length > 0) ||
                    (item.modifiers && item.modifiers.length > 0);

                  return (
                    <div
                      key={item.id}
                      onClick={() => handleItemClick(item)}
                      className={`p-3.5 bg-white border rounded-2xl shadow-xs transition-all flex flex-col justify-between relative space-y-2 ${
                        item.available
                          ? 'border-slate-200 hover:border-amber-500 hover:shadow-md cursor-pointer'
                          : 'border-slate-100 bg-slate-50/60 opacity-60 cursor-not-allowed'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                            {item.code}
                          </span>
                          {!item.available && (
                            <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded">
                              Sold Out
                            </span>
                          )}
                        </div>

                        <h4 className="font-bold text-slate-800 text-xs mt-1.5 line-clamp-2">{item.name}</h4>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                        <div>
                          <span className="font-black text-slate-900 text-sm">₹{item.price}</span>
                          <span className="text-[10px] text-slate-500 block">GST {item.taxRate}%</span>
                        </div>

                        <div className="flex items-center space-x-1.5">
                          <button
                            type="button"
                            title="Edit Menu Item details & price (Point 15)"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenEditMenuItem(item);
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-amber-700 hover:bg-amber-50 hover:border-amber-300 transition-colors"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            disabled={!item.available}
                            className={`p-1.5 rounded-xl font-bold transition-all ${
                              item.available
                                ? 'bg-amber-600 text-white hover:bg-amber-700 shadow-xs'
                                : 'bg-slate-200 text-slate-400'
                            }`}
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {hasCustomizations && (
                        <div className="absolute top-2 right-2 px-1.5 py-0.5 bg-amber-100 text-amber-900 text-[9px] font-black rounded uppercase">
                          Options
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
    </>
  );
};
