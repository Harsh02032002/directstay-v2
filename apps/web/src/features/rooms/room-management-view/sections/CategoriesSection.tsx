import React from 'react';
import CalendarBookingView from '../../../front-desk/CalendarBookingView';
import { Plus, Trash2, Search, Tag, AlertCircle, Calendar, Sparkles } from 'lucide-react';
import { useRoomManagementView } from '../context';

export const CategoriesSection: React.FC = () => {
  const {
    rooms,
    onUpdateRooms,
    bookings,
    onUpdateBookings,
    onAddAuditLog,
    activeSubTab,
    search,
    setSearch,
    amenities,
    newAmenityName,
    setNewAmenityName,
    newAmenityCategory,
    setNewAmenityCategory,
    newAmenityDesc,
    setNewAmenityDesc,
    categories,
    newCatName,
    setNewCatName,
    newCatRate,
    setNewCatRate,
    newCatBaseOcc,
    setNewCatBaseOcc,
    newCatMaxOcc,
    setNewCatMaxOcc,
    newCatExtra,
    setNewCatExtra,
    newCatBed,
    setNewCatBed,
    catError,
    isRestrictedRole,
    handleCreateCategory,
    handleUpdateCategoryPricing,
    handleDeleteCategory,
    handleApplyCategoryToRooms,
    handleAddAmenity,
    handleDeleteAmenity,
  } = useRoomManagementView();
  return (
    <>
{(activeSubTab === 'categories' || activeSubTab === 'priceHistory') && (
        <div className="space-y-6">
          <div className="bg-white border border-luxury-brown-200/60 rounded-2xl p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-luxury-brown-100 pb-4">
              <div>
                <h3 className="text-lg font-serif font-bold text-luxury-brown-950 flex items-center gap-2">
                  <Tag className="w-5 h-5 text-luxury-gold-600" /> Room Categories & Type Definitions
                </h3>
                <p className="text-xs text-luxury-brown-500">Create, edit, and delete category tiers with default capacity, bed configuration, amenities & tariff rates.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Form to Create Custom Category */}
              {!isRestrictedRole ? (
                <form onSubmit={handleCreateCategory} className="bg-luxury-beige-100/30 border border-luxury-gold-500/20 rounded-2xl p-5 space-y-4 h-fit">
                  <h4 className="font-serif font-bold text-xs text-luxury-brown-950 flex items-center gap-1.5 border-b border-luxury-brown-100 pb-2">
                    <Plus className="w-3.5 h-3.5 text-luxury-gold-600" /> Add New Room Category
                  </h4>
                  
                  {catError && (
                    <p className="text-[10px] text-rose-600 bg-rose-50 p-2 rounded-lg font-medium flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {catError}
                    </p>
                  )}

                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-wider font-mono text-luxury-brown-600 block font-bold">Category Name *</label>
                    <input 
                      type="text" 
                      required
                      placeholder="e.g. Sea View Villa"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      className="w-full text-xs bg-white border border-luxury-brown-200 rounded-lg px-3 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase tracking-wider font-mono text-luxury-brown-600 block font-bold">Base Tariff (₹) *</label>
                      <input 
                        type="number" 
                        step="any"
                        required min={100} placeholder="e.g. 2500"
                        value={newCatRate === 0 ? '' : newCatRate}
                        onChange={(e) => setNewCatRate(parseInt(e.target.value) || 0)}
                        className="w-full text-xs bg-white border border-luxury-brown-200 rounded-lg px-3 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase tracking-wider font-mono text-luxury-brown-600 block font-bold">Extra Pax Fee (₹)</label>
                      <input 
                        type="number" 
                        step="any"
                        min={0} placeholder="0"
                        value={newCatExtra === 0 ? '' : newCatExtra}
                        onChange={(e) => setNewCatExtra(parseInt(e.target.value) || 0)}
                        className="w-full text-xs bg-white border border-luxury-brown-200 rounded-lg px-3 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none text-luxury-brown-950"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase tracking-wider font-mono text-luxury-brown-600 block font-bold">Base Occ</label>
                      <input 
                        type="text" inputMode="numeric" required placeholder="2"
                        value={newCatBaseOcc === 0 ? '' : String(newCatBaseOcc)}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => {
                          const d = e.target.value.replace(/[^0-9]/g, '');
                          setNewCatBaseOcc(d === '' ? 0 : parseInt(d, 10));
                        }}
                        className="w-full text-xs bg-white border border-luxury-brown-200 rounded-lg px-3 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase tracking-wider font-mono text-luxury-brown-600 block font-bold">Max Occ</label>
                      <input 
                        type="text" inputMode="numeric" required placeholder="3"
                        value={newCatMaxOcc === 0 ? '' : String(newCatMaxOcc)}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => {
                          const d = e.target.value.replace(/[^0-9]/g, '');
                          setNewCatMaxOcc(d === '' ? 0 : parseInt(d, 10));
                        }}
                        className="w-full text-xs bg-white border border-luxury-brown-200 rounded-lg px-3 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-wider font-mono text-luxury-brown-600 block font-bold">Bed Type</label>
                    <select
                      value={newCatBed}
                      onChange={e => setNewCatBed(e.target.value)}
                      className="w-full text-xs bg-white border border-luxury-brown-200 rounded-lg px-3 py-2 focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                    >
                      <option value="King Size Bed">King Size Bed</option>
                      <option value="Queen Size Bed">Queen Size Bed</option>
                      <option value="Double Bed">Double Bed</option>
                      <option value="Twin Beds">Twin Beds</option>
                      <option value="Single Bed">Single Bed</option>
                      <option value="Suite Bedding">Suite Bedding</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-xl shadow-xs transition-colors"
                  >
                    Save Category Definition
                  </button>
                </form>
              ) : (
                <div className="bg-luxury-beige-100/30 border border-luxury-brown-100 rounded-2xl p-5 text-center text-xs text-luxury-brown-500 flex flex-col justify-center items-center gap-2">
                  <span>🔒 Operational Read-Only</span>
                  <p className="text-[10px] leading-normal">Staff profiles are restricted from altering standard hotel categories and dynamic pricing rules.</p>
                </div>
              )}

              {/* Active Category Listings Table */}
              <div className="lg:col-span-2 overflow-x-auto border border-luxury-brown-100 rounded-2xl bg-white">
                <table className="w-full text-left text-xs border-collapse min-w-[550px]">
                  <thead>
                    <tr className="bg-luxury-beige-50 text-luxury-brown-800 font-serif font-bold border-b border-luxury-brown-100">
                      <th className="p-3">Category Name</th>
                      <th className="p-3">Bed Type</th>
                      <th className="p-3">Nightly Rate (₹)</th>
                      <th className="p-3">Base / Max</th>
                      <th className="p-3">Extra Pax Fee</th>
                      <th className="p-3">Rooms Mapped</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-luxury-brown-100">
                    {categories.map((cat) => {
                      const catTarget = String(cat.name || '').trim().toLowerCase();
                      const roomsInCat = rooms.filter(r => String(r.category || '').trim().toLowerCase() === catTarget).length;
                      return (
                        <tr key={cat.name} className="hover:bg-luxury-beige-50/30 font-mono text-luxury-brown-900">
                          <td className="p-3 font-serif font-bold text-luxury-brown-950 text-sm">{cat.name}</td>
                          <td className="p-3 text-luxury-brown-600">{cat.bedType || 'King / Queen'}</td>
                          <td className="p-3 font-bold text-luxury-gold-700">
                            {!isRestrictedRole ? (
                              <input 
                                type="number"
                                step="any"
                                value={cat.rate}
                                onChange={(e) => handleUpdateCategoryPricing(cat.name, { rate: parseInt(e.target.value) || 0 })}
                                className="w-20 px-2 py-1 border border-luxury-brown-200 rounded text-center text-xs text-luxury-brown-950 focus:border-luxury-gold-500 focus:outline-none"
                              />
                            ) : (
                              <span>₹{cat.rate}</span>
                            )}
                          </td>
                          <td className="p-3">
                            <span>{cat.baseOcc} / {cat.maxOcc} Pax</span>
                          </td>
                          <td className="p-3 font-bold text-emerald-700">₹{cat.extra}</td>
                          <td className="p-3">
                            <span className="font-bold text-luxury-brown-900 bg-luxury-beige-100 px-2.5 py-1 rounded-full text-[10px]">
                              {roomsInCat} Units
                            </span>
                          </td>
                          <td className="p-3 text-right space-x-1">
                            {!isRestrictedRole && roomsInCat > 0 && (
                              <button
                                type="button"
                                onClick={() => handleApplyCategoryToRooms(cat.name)}
                                className="text-[10px] bg-luxury-brown-900 hover:bg-black text-white font-serif font-bold px-2.5 py-1 rounded-lg transition-colors inline-flex items-center gap-1 shadow-xs"
                                title="Update tariff inside all registered rooms"
                              >
                                <span>Sync Tariff</span>
                              </button>
                            )}
                            {!isRestrictedRole && (
                              <button
                                type="button"
                                onClick={() => handleDeleteCategory(cat.name)}
                                className="text-[10px] p-1 text-rose-600 hover:bg-rose-50 rounded transition-colors inline-block"
                                title="Delete Category"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
{/* --- SUB-TAB 3: ROOM AVAILABILITY & CALENDAR MATRIX --- */}
{activeSubTab === 'availability' && (
        <div className="space-y-6">
          <div className="bg-white border border-luxury-brown-200/60 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-luxury-brown-100 pb-4">
              <div>
                <h3 className="text-lg font-serif font-bold text-luxury-brown-950 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-luxury-gold-600" /> Live Room Availability & Booking Matrix
                </h3>
                <p className="text-xs text-luxury-brown-500">Real-time availability status, calendar booking timeline, and manual room blocking controls.</p>
              </div>

              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-luxury-brown-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search room number/category..."
                    className="pl-9 pr-3 py-1.5 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl text-xs text-luxury-brown-900 focus:outline-none focus:border-luxury-gold-500"
                  />
                </div>
              </div>
            </div>

            {/* Matrix Calendar Component Embedded */}
            <CalendarBookingView
              rooms={rooms}
              bookings={bookings}
              setActiveTab={() => {}}
              onUpdateBookings={onUpdateBookings || (() => {})}
              onUpdateRooms={onUpdateRooms}
              onAddAuditLog={onAddAuditLog}
            />
          </div>
        </div>
      )}
{/* --- SUB-TAB 4: AMENITIES --- */}
{activeSubTab === 'amenities' && (
        <div className="space-y-6">
          <div className="bg-white border border-luxury-brown-200/60 rounded-2xl p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-luxury-brown-100 pb-4">
              <div>
                <h3 className="text-lg font-serif font-bold text-luxury-brown-950 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-luxury-gold-600" /> Master Room Amenities Library
                </h3>
                <p className="text-xs text-luxury-brown-500">Define in-room amenities, features & appliances to attach to room types or specific room entities.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {!isRestrictedRole && (
                <form onSubmit={handleAddAmenity} className="bg-luxury-beige-100/30 border border-luxury-gold-500/20 rounded-2xl p-5 space-y-4 h-fit">
                  <h4 className="font-serif font-bold text-xs text-luxury-brown-950 flex items-center gap-1.5 border-b border-luxury-brown-100 pb-2">
                    <Plus className="w-3.5 h-3.5 text-luxury-gold-600" /> Create New Amenity
                  </h4>

                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-wider font-mono text-luxury-brown-600 block font-bold">Amenity Name *</label>
                    <input
                      type="text" required
                      placeholder="e.g. Ocean View Balcony"
                      value={newAmenityName}
                      onChange={e => setNewAmenityName(e.target.value)}
                      className="w-full text-xs bg-white border border-luxury-brown-200 rounded-lg px-3 py-2 text-luxury-brown-950 focus:border-luxury-gold-500 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-wider font-mono text-luxury-brown-600 block font-bold">Category Group</label>
                    <select
                      value={newAmenityCategory}
                      onChange={e => setNewAmenityCategory(e.target.value)}
                      className="w-full text-xs bg-white border border-luxury-brown-200 rounded-lg px-3 py-2 text-luxury-brown-950 focus:border-luxury-gold-500 focus:outline-none"
                    >
                      <option value="Connectivity">Connectivity</option>
                      <option value="Climate">Climate Control</option>
                      <option value="Entertainment">Entertainment</option>
                      <option value="Bathroom">Bathroom Luxury</option>
                      <option value="Appliance">Appliance / Refreshment</option>
                      <option value="Security">Security & Safety</option>
                      <option value="Comfort">General Comfort</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-wider font-mono text-luxury-brown-600 block font-bold">Description</label>
                    <textarea
                      rows={2}
                      placeholder="Brief amenity feature note..."
                      value={newAmenityDesc}
                      onChange={e => setNewAmenityDesc(e.target.value)}
                      className="w-full text-xs bg-white border border-luxury-brown-200 rounded-lg px-3 py-2 text-luxury-brown-950 focus:border-luxury-gold-500 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-xl shadow-xs transition-colors"
                  >
                    Add Amenity to Library
                  </button>
                </form>
              )}

              <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {amenities.map(item => (
                  <div key={item.id} className="bg-luxury-beige-50/60 border border-luxury-brown-200 rounded-xl p-4 space-y-2 relative group">
                    {!isRestrictedRole && (
                      <button
                        onClick={() => handleDeleteAmenity(item.id)}
                        className="absolute top-3 right-3 text-rose-500 hover:text-rose-700 opacity-0 group-hover:opacity-100 transition-opacity p-1"
                        title="Delete Amenity"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-luxury-gold-500/10 text-luxury-gold-700 rounded-lg">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div>
                        <h5 className="font-serif font-bold text-sm text-luxury-brown-950">{item.name}</h5>
                        <span className="text-[9px] uppercase font-mono font-bold text-luxury-gold-700 bg-luxury-gold-500/10 px-2 py-0.5 rounded">
                          {item.category}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-luxury-brown-500">{item.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
{/* --- SUB-TAB 6A: BLOCKED & OCCUPIED ROOMS (STRICT FILTER) --- */}
    </>
  );
};
