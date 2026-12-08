import React from 'react';
import { HelpCircle, X, Camera, UserCheck } from 'lucide-react';
import { useHousekeepingView } from '../context';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export const ItemForClaimSection: React.FC = () => {
  const {
    isEditingItemModal,
    setIsEditingItemModal,
    editingItem,
    setEditingItem,
    isNewLostItemModalOpen,
    setIsNewLostItemModalOpen,
    newLostItem,
    setNewLostItem,
    selectedItemForClaim,
    setSelectedItemForClaim,
    claimGuestName,
    setClaimGuestName,
    claimGuestMobile,
    setClaimGuestMobile,
    claimNotes,
    setClaimNotes,
    availableStaffList,
    handleSaveMasterItem,
    handleRegisterLostItem,
    handleSubmitClaim,
  } = useHousekeepingView();
  return (
    <>
{isNewLostItemModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-luxury-brown-200 space-y-5">
            <div className="flex justify-between items-center border-b border-luxury-brown-100 pb-3">
              <h3 className="font-serif font-bold text-xl text-luxury-brown-950 flex items-center gap-2">
                <HelpCircle className="w-6 h-6 text-luxury-gold-600" /> Register Lost & Found Property
              </h3>
              <button onClick={() => setIsNewLostItemModalOpen(false)} className="text-luxury-brown-400 hover:text-luxury-brown-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs font-medium text-luxury-brown-800">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-luxury-brown-950 mb-1">Item Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Gold Watch, Wallet"
                    value={newLostItem.itemName}
                    onChange={e => setNewLostItem({ ...newLostItem, itemName: e.target.value })}
                    className="w-full p-2.5 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-luxury-brown-950 mb-1">Category</label>
                  <CustomizableSelect
                    value={newLostItem.category}
                    onChange={e => setNewLostItem({ ...newLostItem, category: e.target.value as any })}
                    className="w-full p-2.5 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl"
                  >
                    <option value="Electronics">Electronics</option>
                    <option value="Clothing">Clothing</option>
                    <option value="Documents/Wallet">Documents/Wallet</option>
                    <option value="Jewelry">Jewelry</option>
                    <option value="Toiletries">Toiletries</option>
                    <option value="Others">Others</option>
                  </CustomizableSelect>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-luxury-brown-950 mb-1">Location / Room Found</label>
                  <input
                    type="text"
                    placeholder="e.g. Room #302 / Pool poolside"
                    value={newLostItem.locationFound}
                    onChange={e => setNewLostItem({ ...newLostItem, locationFound: e.target.value })}
                    className="w-full p-2.5 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-luxury-brown-950 mb-1">Found by Staff</label>
                  <select
                    value={newLostItem.foundByStaff}
                    onChange={e => setNewLostItem({ ...newLostItem, foundByStaff: e.target.value })}
                    className="w-full p-2.5 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl"
                  >
                    {availableStaffList.map(s => (
                      <option key={s.id} value={s.name}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-luxury-brown-950 mb-1">Item Description & Characteristics</label>
                <textarea
                  value={newLostItem.description}
                  onChange={e => setNewLostItem({ ...newLostItem, description: e.target.value })}
                  placeholder="e.g. Black leather wallet containing ID card..."
                  className="w-full p-2.5 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl"
                  rows={2}
                />
              </div>

              <div>
                <label className="block font-bold text-luxury-brown-950 mb-1">Image Attachment URL / Reference</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newLostItem.imagePath}
                    onChange={e => setNewLostItem({ ...newLostItem, imagePath: e.target.value })}
                    className="w-full p-2 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl font-mono text-[10px]"
                  />
                  <button type="button" className="px-3 bg-luxury-beige-100 hover:bg-luxury-beige-200 rounded-xl text-luxury-brown-900 font-bold flex items-center gap-1">
                    <Camera className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-luxury-brown-100">
              <button onClick={() => setIsNewLostItemModalOpen(false)} className="px-4 py-2 bg-luxury-beige-100 text-luxury-brown-700 font-bold text-xs rounded-xl">
                Cancel
              </button>
              <button onClick={handleRegisterLostItem} className="px-6 py-2 bg-luxury-brown-950 text-white font-bold text-xs rounded-xl shadow-sm hover:bg-luxury-brown-800">
                Register Found Property ✓
              </button>
            </div>
          </div>
        </div>
      )}
{/* 4. Guest Claim Sign-off Modal */}
{selectedItemForClaim && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-luxury-brown-200 space-y-4">
            <h3 className="font-serif font-bold text-xl text-luxury-brown-950 flex items-center gap-2 border-b border-luxury-brown-100 pb-3">
              <UserCheck className="w-6 h-6 text-emerald-600" /> Guest Return Sign-off
            </h3>

            <div className="space-y-3 text-xs font-medium text-luxury-brown-800">
              <div className="p-3 bg-luxury-beige-50 rounded-xl border border-luxury-brown-100">
                <p className="font-bold text-luxury-brown-950">{selectedItemForClaim.itemName}</p>
                <p className="text-[11px] text-luxury-brown-600">Found at: {selectedItemForClaim.locationFound}</p>
              </div>

              <div>
                <label className="block font-bold text-luxury-brown-950 mb-1">Claiming Guest Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Vikram Patel"
                  value={claimGuestName}
                  onChange={e => setClaimGuestName(e.target.value)}
                  className="w-full p-2.5 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-luxury-brown-950 mb-1">Guest Mobile Phone *</label>
                <input
                  type="text"
                  placeholder="e.g. +91 9876543210"
                  value={claimGuestMobile}
                  onChange={e => setClaimGuestMobile(e.target.value)}
                  className="w-full p-2.5 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-luxury-brown-950 mb-1">ID Proof & Return Verification Notes</label>
                <textarea
                  value={claimNotes}
                  onChange={e => setClaimNotes(e.target.value)}
                  placeholder="e.g. Verified Aadhaar card matching name. Signature taken."
                  className="w-full p-2.5 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl"
                  rows={2}
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-luxury-brown-100">
              <button onClick={() => setSelectedItemForClaim(null)} className="px-4 py-2 bg-luxury-beige-100 text-luxury-brown-700 font-bold text-xs rounded-xl">
                Cancel
              </button>
              <button onClick={handleSubmitClaim} className="px-6 py-2 bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm hover:bg-emerald-800">
                Confirm Return Sign-off ✓
              </button>
            </div>
          </div>
        </div>
      )}
{/* 5. Add/Edit Laundry Item Master Modal */}
{isEditingItemModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-luxury-brown-200 space-y-4">
            <h3 className="font-serif font-bold text-lg text-luxury-brown-950 border-b border-luxury-brown-100 pb-2">
              {editingItem.id ? 'Edit Laundry Item' : 'Add New Laundry Item'}
            </h3>

            <div className="space-y-3 text-xs font-medium text-luxury-brown-800">
              <div>
                <label className="block font-bold text-luxury-brown-950 mb-1">Item Name</label>
                <input
                  type="text"
                  placeholder="e.g. Bedsheet, Bath Towel"
                  value={editingItem.name}
                  onChange={e => setEditingItem({ ...editingItem, name: e.target.value })}
                  className="w-full p-2.5 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-luxury-brown-950 mb-1">Price (₹)</label>
                  <input
                    type="number"
                    min="1"
                    value={editingItem.price}
                    onChange={e => setEditingItem({ ...editingItem, price: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-luxury-brown-950 mb-1">Unit</label>
                  <input
                    type="text"
                    value={editingItem.unit}
                    onChange={e => setEditingItem({ ...editingItem, unit: e.target.value })}
                    placeholder="piece / kg"
                    className="w-full p-2 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-luxury-brown-950 mb-1">Category</label>
                <CustomizableSelect
                  value={editingItem.category}
                  onChange={e => setEditingItem({ ...editingItem, category: e.target.value as any })}
                  className="w-full p-2.5 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl"
                >
                  <option value="Guest Garment">Guest Garment</option>
                  <option value="Hotel Linen">Hotel Linen</option>
                  <option value="Uniform">Uniform</option>
                  <option value="Other">Other</option>
                </CustomizableSelect>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-luxury-brown-100">
              <button onClick={() => setIsEditingItemModal(false)} className="px-4 py-2 bg-luxury-beige-100 text-luxury-brown-700 font-bold text-xs rounded-xl">
                Cancel
              </button>
              <button onClick={handleSaveMasterItem} className="px-6 py-2 bg-luxury-brown-950 text-white font-bold text-xs rounded-xl shadow-sm hover:bg-luxury-brown-800">
                Save Item ✓
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
