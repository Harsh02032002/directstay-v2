import React from 'react';
import { Package, Layers, Users, ShoppingBag, ArrowDownRight, ArrowUpRight, BarChart2, Plus, Search, Edit, Trash2, X, Building, Phone, GlassWater } from 'lucide-react';
import { useInventoryView } from '../context';
import { isLinenTracked, linenStockOf } from '@directstay/shared/laundry/linenStock';

export const ProductsSection: React.FC = () => {
  const {
    products,
    categories,
    suppliers,
    purchases,
    activeTab,
    setActiveTab,
    toastMessage,
    setToastMessage,
    prodSearch,
    setProdSearch,
    prodCategoryFilter,
    setProdCategoryFilter,
    handleOpenAddProd,
    handleQuickAddWaterBottle,
    handleOpenEditProd,
    handleDeleteProduct,
    filteredProducts,
    catSearch,
    setCatSearch,
    handleOpenAddCat,
    handleOpenEditCat,
    handleDeleteCategory,
    filteredCategories,
    supSearch,
    setSupSearch,
    handleOpenAddSup,
    handleOpenEditSup,
    handleDeleteSupplier,
    filteredSuppliers,
    handleOpenAddPurchase,
    handleOpenStockOut,
  } = useInventoryView();
  return (
    <>
{/* Toast Notification */}
{toastMessage && (
        <div className="bg-emerald-900 text-emerald-100 px-4 py-3 rounded-xl shadow-lg border border-emerald-500/30 flex items-center justify-between text-xs font-semibold animate-fade-in my-2">
          <span>{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="text-emerald-300 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
{/* Header Banner */}
<div className="bg-gradient-to-r from-luxury-brown-950 via-luxury-brown-900 to-black text-white p-6 rounded-2xl border border-luxury-gold-500/20 shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-luxury-gold-500/20 text-luxury-gold-300 border border-luxury-gold-500/20 text-[10px] font-mono uppercase font-bold tracking-wider">
            <Package className="w-3.5 h-3.5 text-luxury-gold-400" /> Standalone Inventory & Stock Engine
          </div>
          <h1 className="text-2xl font-serif font-bold text-white">Inventory Store Management</h1>
          <p className="text-xs text-luxury-brown-200 max-w-2xl">
            Track hotel stock, manage suppliers, process automatic stock-increasing purchase vouchers, issue stock out, and view valuation audits.
          </p>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleOpenAddPurchase}
            className="px-3.5 py-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-xl shadow cursor-pointer transition-all flex items-center gap-1.5"
          >
            <ShoppingBag className="w-4 h-4" /> + Purchase Stock
          </button>
          <button
            onClick={handleOpenStockOut}
            className="px-3 py-2 bg-luxury-brown-800 hover:bg-luxury-brown-700 text-luxury-gold-300 font-bold text-xs rounded-xl border border-luxury-gold-500/30 cursor-pointer transition-all flex items-center gap-1.5"
          >
            <ArrowUpRight className="w-4 h-4 text-rose-400" /> Stock Out
          </button>
        </div>
      </div>
{/* NAVIGATION SUB-TABS */}
<div className="bg-white p-2 rounded-2xl border border-luxury-brown-100 shadow-sm flex flex-wrap gap-1">
        <button
          onClick={() => setActiveTab('products')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-serif font-bold transition-all cursor-pointer ${
            activeTab === 'products'
              ? 'bg-luxury-brown-900 text-luxury-gold-300 shadow-sm'
              : 'text-luxury-brown-600 hover:bg-luxury-beige-100'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>Products</span>
          <span className={`min-w-[22px] h-[22px] px-1.5 inline-flex items-center justify-center rounded-full text-xs font-sans font-extrabold ${
            activeTab === 'products'
              ? 'bg-white !text-[color:var(--ds-primary,#17120F)]'
              : 'bg-[#FBF4E0] !text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/40'
          }`}>
            {products.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('categories')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-serif font-bold transition-all cursor-pointer ${
            activeTab === 'categories'
              ? 'bg-luxury-brown-900 text-luxury-gold-300 shadow-sm'
              : 'text-luxury-brown-600 hover:bg-luxury-beige-100'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Categories</span>
          <span className={`min-w-[22px] h-[22px] px-1.5 inline-flex items-center justify-center rounded-full text-xs font-sans font-extrabold ${
            activeTab === 'categories'
              ? 'bg-white !text-[color:var(--ds-primary,#17120F)]'
              : 'bg-[#FBF4E0] !text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/40'
          }`}>
            {categories.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('suppliers')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-serif font-bold transition-all cursor-pointer ${
            activeTab === 'suppliers'
              ? 'bg-luxury-brown-900 text-luxury-gold-300 shadow-sm'
              : 'text-luxury-brown-600 hover:bg-luxury-beige-100'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Suppliers</span>
          <span className={`min-w-[22px] h-[22px] px-1.5 inline-flex items-center justify-center rounded-full text-xs font-sans font-extrabold ${
            activeTab === 'suppliers'
              ? 'bg-white !text-[color:var(--ds-primary,#17120F)]'
              : 'bg-[#FBF4E0] !text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/40'
          }`}>
            {suppliers.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('purchases')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-serif font-bold transition-all cursor-pointer ${
            activeTab === 'purchases'
              ? 'bg-luxury-brown-900 text-luxury-gold-300 shadow-sm'
              : 'text-luxury-brown-600 hover:bg-luxury-beige-100'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Purchases</span>
          <span className={`min-w-[22px] h-[22px] px-1.5 inline-flex items-center justify-center rounded-full text-xs font-sans font-extrabold ${
            activeTab === 'purchases'
              ? 'bg-white !text-[color:var(--ds-primary,#17120F)]'
              : 'bg-[#FBF4E0] !text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/40'
          }`}>
            {purchases.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('stockIn')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-serif font-bold transition-all cursor-pointer ${
            activeTab === 'stockIn'
              ? 'bg-luxury-brown-900 text-luxury-gold-300 shadow-sm'
              : 'text-luxury-brown-600 hover:bg-luxury-beige-100'
          }`}
        >
          <ArrowDownRight className="w-4 h-4 text-emerald-400" />
          <span>Stock In</span>
        </button>

        <button
          onClick={() => setActiveTab('stockOut')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-serif font-bold transition-all cursor-pointer ${
            activeTab === 'stockOut'
              ? 'bg-luxury-brown-900 text-luxury-gold-300 shadow-sm'
              : 'text-luxury-brown-600 hover:bg-luxury-beige-100'
          }`}
        >
          <ArrowUpRight className="w-4 h-4 text-rose-400" />
          <span>Stock Out</span>
        </button>

        <button
          onClick={() => setActiveTab('reports')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-serif font-bold transition-all cursor-pointer ${
            activeTab === 'reports'
              ? 'bg-luxury-brown-900 text-luxury-gold-300 shadow-sm'
              : 'text-luxury-brown-600 hover:bg-luxury-beige-100'
          }`}
        >
          <BarChart2 className="w-4 h-4 text-luxury-gold-400" />
          <span>Reports</span>
        </button>
      </div>
{/* ========================================================= */}
{/* 1. PRODUCTS TAB */}
{/* ========================================================= */}
{activeTab === 'products' && (
        <div className="space-y-4 animate-fade-in">
          {/* Controls Bar */}
          <div className="bg-white p-4 rounded-2xl border border-luxury-brown-100 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              {/* Search */}
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-luxury-brown-400" />
                <input
                  type="text"
                  placeholder="Search product name or code..."
                  value={prodSearch}
                  onChange={(e) => setProdSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl text-xs focus:outline-none focus:border-luxury-gold-500"
                />
              </div>

              {/* Category Filter */}
              <select
                value={prodCategoryFilter}
                onChange={(e) => setProdCategoryFilter(e.target.value)}
                className="px-3 py-2 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl text-xs font-medium focus:outline-none focus:border-luxury-gold-500"
              >
                <option value="ALL">All Categories ({products.length})</option>
                {categories.map(c => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleQuickAddWaterBottle}
                className="w-full sm:w-auto px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs rounded-xl shadow cursor-pointer transition-all flex items-center justify-center gap-1.5"
                title="Quick Add or Restock Packaged Drinking Water Bottles (Point 13)"
              >
                <GlassWater className="w-4 h-4" /> + Water Bottle Stock (1L)
              </button>
              <button
                onClick={handleOpenAddProd}
                className="w-full sm:w-auto px-4 py-2.5 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-xl shadow cursor-pointer transition-all flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Add Product
              </button>
            </div>
          </div>

          {/* Products Table */}
          <div className="bg-white rounded-2xl border border-luxury-brown-100 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-luxury-brown-900 text-luxury-gold-300 text-[11px] font-mono uppercase tracking-wider">
                    <th className="p-4">Code</th>
                    <th className="p-4">Product Name</th>
                    <th className="p-4">Category</th>
                    <th className="p-4">Unit</th>
                    <th className="p-4 text-right">Purchase Price</th>
                    <th className="p-4 text-center">Current Stock</th>
                    <th className="p-4 text-center">Min Stock</th>
                    <th className="p-4 text-center">Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-luxury-brown-100 text-xs text-luxury-brown-900">
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-luxury-brown-400 font-serif">
                        No products found. Click "Add Product" to create one.
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.map(p => (
                      <tr key={p.id} className="hover:bg-luxury-beige-50/60 transition-colors">
                        <td className="p-4 font-mono font-bold text-luxury-gold-800 bg-luxury-beige-100/50 rounded-lg">
                          {p.code}
                        </td>
                        <td className="p-4 font-serif font-bold text-luxury-brown-950">
                          {p.name}
                        </td>
                        <td className="p-4 text-luxury-brown-600">
                          <span className="px-2.5 py-1 bg-luxury-beige-100 rounded-md text-[11px] font-medium border border-luxury-brown-200">
                            {p.category}
                          </span>
                        </td>
                        <td className="p-4 text-luxury-brown-500 font-mono">
                          {p.unit}
                        </td>
                        <td className="p-4 text-right font-mono font-bold text-luxury-brown-900">
                          ₹{Number(p.purchasePrice || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="p-4 text-center font-mono font-bold text-sm">
                          <span className={p.currentStock <= p.minimumStock ? 'text-rose-600 font-black' : 'text-emerald-800'}>
                            {p.currentStock} {p.unit}
                          </span>
                          {isLinenTracked(p) && (
                            <div className="text-[10px] font-semibold text-luxury-brown-500 mt-0.5" data-linen-split>
                              Clean {linenStockOf(p).clean} · Rooms {linenStockOf(p).inRooms} · Dirty {linenStockOf(p).dirty} · Laundry{' '}
                              {linenStockOf(p).inHouseLaundry + linenStockOf(p).outsideLaundry}
                            </div>
                          )}
                        </td>
                        <td className="p-4 text-center font-mono text-luxury-brown-500">
                          {p.minimumStock}
                        </td>
                        <td className="p-4 text-center">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold border uppercase tracking-wider ${
                            p.status === 'In Stock'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : p.status === 'Low Stock'
                              ? 'bg-amber-50 text-amber-800 border-amber-300 animate-pulse'
                              : 'bg-rose-50 text-rose-800 border-rose-300'
                          }`}>
                            {p.status}
                          </span>
                        </td>
                        <td className="p-4 text-right space-x-1">
                          <button
                            onClick={() => handleOpenEditProd(p)}
                            className="p-1.5 bg-white border border-luxury-brown-200 hover:bg-luxury-beige-100 text-luxury-brown-800 rounded-lg cursor-pointer"
                            title="Edit Product"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(p.id, p.name)}
                            className="p-1.5 bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 rounded-lg cursor-pointer"
                            title="Delete Product"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
{/* 2. CATEGORIES TAB */}
{/* ========================================================= */}
{activeTab === 'categories' && (
        <div className="space-y-4 animate-fade-in">
          <div className="bg-white p-4 rounded-2xl border border-luxury-brown-100 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-luxury-brown-400" />
              <input
                type="text"
                placeholder="Search category name..."
                value={catSearch}
                onChange={(e) => setCatSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl text-xs focus:outline-none focus:border-luxury-gold-500"
              />
            </div>

            <button
              onClick={handleOpenAddCat}
              className="w-full sm:w-auto px-4 py-2.5 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-xl shadow cursor-pointer transition-all flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Add Category
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCategories.map(cat => {
              const productCount = products.filter(p => p.category === cat.name).length;
              return (
                <div key={cat.id} className="bg-white p-5 rounded-2xl border border-luxury-brown-100 shadow-sm flex flex-col justify-between space-y-3 hover:shadow-md transition-shadow">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="p-2 bg-luxury-beige-100 text-luxury-gold-700 rounded-xl">
                        <Layers className="w-5 h-5" />
                      </span>
                      <span className="px-2.5 py-1 bg-luxury-brown-900 text-luxury-gold-300 rounded-lg text-[10px] font-mono font-bold">
                        {productCount} Products
                      </span>
                    </div>
                    <h3 className="font-serif font-bold text-base text-luxury-brown-950">{cat.name}</h3>
                    <p className="text-xs text-luxury-brown-600 line-clamp-2 leading-relaxed">
                      {cat.description || 'No description available for this category.'}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-luxury-brown-100 flex justify-end gap-2">
                    <button
                      onClick={() => handleOpenEditCat(cat)}
                      className="px-3 py-1.5 bg-white border border-luxury-brown-200 hover:bg-luxury-beige-100 text-luxury-brown-800 rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1"
                    >
                      <Edit className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      onClick={() => handleDeleteCategory(cat.id, cat.name)}
                      className="px-3 py-1.5 bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
{/* ========================================================= */}
{/* 3. SUPPLIERS TAB */}
{/* ========================================================= */}
{activeTab === 'suppliers' && (
        <div className="space-y-4 animate-fade-in">
          <div className="bg-white p-4 rounded-2xl border border-luxury-brown-100 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-luxury-brown-400" />
              <input
                type="text"
                placeholder="Search supplier name, GST or mobile..."
                value={supSearch}
                onChange={(e) => setSupSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl text-xs focus:outline-none focus:border-luxury-gold-500"
              />
            </div>

            <button
              onClick={handleOpenAddSup}
              className="w-full sm:w-auto px-4 py-2.5 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-xl shadow cursor-pointer transition-all flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Add Supplier
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSuppliers.map(sup => {
              const supPurchases = purchases.filter(p => p.supplierId === sup.id);
              const totalPurchasedVal = supPurchases.reduce((acc, p) => acc + p.grandTotal, 0);

              return (
                <div key={sup.id} className="bg-white p-5 rounded-2xl border border-luxury-brown-100 shadow-sm space-y-4 hover:shadow-md transition-shadow flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <h3 className="font-serif font-bold text-base text-luxury-brown-950">{sup.name}</h3>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-luxury-gold-50 text-luxury-gold-900 border border-luxury-gold-300 text-[10px] font-mono font-bold">
                          GST: {sup.gst || 'N/A'}
                        </span>
                      </div>
                      <span className="p-2 bg-luxury-beige-100 text-luxury-brown-800 rounded-xl">
                        <Building className="w-5 h-5" />
                      </span>
                    </div>

                    <div className="space-y-1.5 text-xs text-luxury-brown-700">
                      <div className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-luxury-gold-600" />
                        <span className="font-mono">{sup.mobile || 'No Mobile Provided'}</span>
                      </div>
                      <div className="text-luxury-brown-500 text-[11px] leading-relaxed">
                        {sup.address || 'No Address Recorded'}
                      </div>
                    </div>

                    <div className="p-3 bg-luxury-beige-50 rounded-xl border border-luxury-brown-100 flex items-center justify-between text-xs font-mono">
                      <span className="text-luxury-brown-500">Total Purchases:</span>
                      <span className="font-bold text-luxury-brown-950">₹{totalPurchasedVal.toLocaleString('en-IN')} ({supPurchases.length} orders)</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-luxury-brown-100 flex justify-end gap-2">
                    <button
                      onClick={() => handleOpenEditSup(sup)}
                      className="px-3 py-1.5 bg-white border border-luxury-brown-200 hover:bg-luxury-beige-100 text-luxury-brown-800 rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1"
                    >
                      <Edit className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      onClick={() => handleDeleteSupplier(sup.id, sup.name)}
                      className="px-3 py-1.5 bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
{/* ========================================================= */}
{/* 4. PURCHASES TAB (AUTOMATICALLY INCREASES STOCK) */}
{/* ========================================================= */}
    </>
  );
};
