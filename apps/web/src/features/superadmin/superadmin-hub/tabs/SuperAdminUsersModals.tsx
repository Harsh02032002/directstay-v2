import React from 'react';
import { X, Edit, UserPlus, Link } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import { useSuperAdminHub } from '../context';

export const SuperAdminUsersModals: React.FC<any> = ({ handleConfirmAssignHotel, handleSaveEditUser }: any) => {
  const {
    hotels,
    onUpdateHotels,
    ensurePasswordHash,
    assignModalUser,
    setAssignModalUser,
    selectedAssignHotelId,
    setSelectedAssignHotelId,
    showAddUserModal,
    setShowAddUserModal,
    newUserForm,
    setNewUserForm,
    editingUser,
    setEditingUser,
    editUserNewPassword,
    setEditUserNewPassword,
    updateStandaloneUsers,
    setUserActionToast,
  } = useSuperAdminHub();
  return (
    <>
            {/* Assign Hotel Modal */}
            {assignModalUser && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
                <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in">
                  <div className="bg-gradient-to-r from-luxury-brown-900 to-luxury-brown-950 text-white p-6 flex justify-between items-center border-b border-luxury-gold-500/10">
                    <div className="flex items-center gap-2">
                      <Link className="w-5 h-5 text-luxury-gold-400" />
                      <h3 className="font-serif font-bold text-lg">Assign User to Hotel</h3>
                    </div>
                    <button 
                      onClick={() => setAssignModalUser(null)}
                      className="p-1.5 hover:bg-luxury-brown-800 rounded-lg text-luxury-brown-300 cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="p-6 space-y-4">
                    <div className="bg-luxury-beige-50 border border-luxury-brown-100 p-4 rounded-2xl space-y-1">
                      <div className="font-serif font-bold text-luxury-brown-950 text-base">{assignModalUser.name}</div>
                      <div className="font-mono text-xs text-luxury-brown-500">Username: @{assignModalUser.username} | Email: {assignModalUser.email}</div>
                    </div>

                    <div className="space-y-2">
                      <label className="font-mono text-xs uppercase font-bold text-luxury-brown-700 block">Select Target Hotel Property *</label>
                      <select
                        value={selectedAssignHotelId}
                        onChange={(e) => setSelectedAssignHotelId(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-luxury-brown-200 rounded-xl text-xs font-sans bg-white focus:outline-none focus:border-luxury-gold-500"
                      >
                        <option value="">-- Unassigned (No Hotel Property) --</option>
                        {hotels.map(h => (
                          <option key={h.id} value={h.id}>
                            {h.name} ({h.status}) - Current Admin: @{h.username || 'none'}
                          </option>
                        ))}
                      </select>
                    </div>

                    <p className="text-[11px] text-luxury-brown-500 italic leading-relaxed">
                      Assigning this user will set their credentials (@{assignModalUser.username}) as the primary admin login for the selected hotel property.
                    </p>

                    <div className="pt-3 flex justify-end gap-3 border-t border-luxury-brown-100">
                      <button
                        type="button"
                        onClick={() => setAssignModalUser(null)}
                        className="px-4 py-2 border border-luxury-brown-200 text-luxury-brown-700 rounded-xl text-xs hover:bg-luxury-beige-50 cursor-pointer font-medium"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmAssignHotel}
                        className="px-5 py-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-serif font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer"
                      >
                        Confirm & Link Hotel
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Add New Hotel Admin User Modal */}
            {showAddUserModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
                <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in">
                  <div className="bg-gradient-to-r from-luxury-brown-900 to-luxury-brown-950 text-white p-6 flex justify-between items-center border-b border-luxury-gold-500/10">
                    <div className="flex items-center gap-2">
                      <UserPlus className="w-5 h-5 text-luxury-gold-400" />
                      <h3 className="font-serif font-bold text-lg">Add New Hotel Admin User</h3>
                    </div>
                    <button 
                      onClick={() => setShowAddUserModal(false)}
                      className="p-1.5 hover:bg-luxury-brown-800 rounded-lg text-luxury-brown-300 cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={(e) => {
                    e.preventDefault();
                    if (!newUserForm.username.trim() || !newUserForm.name.trim()) {
                      showToast('Full name and username are required.', 'warning');
                      return;
                    }

                    const targetHotel = hotels.find(h => h.id === newUserForm.hotelId);
                    const hashedPass = ensurePasswordHash(newUserForm.password || 'password123');

                    if (newUserForm.hotelId && targetHotel) {
                      const updatedHotels = hotels.map(h => {
                        if (h.id === newUserForm.hotelId) {
                          return {
                            ...h,
                            ownerName: newUserForm.name.trim(),
                            username: newUserForm.username.trim(),
                            password: hashedPass,
                            emailAddress: newUserForm.email.trim() || h.emailAddress,
                            phoneNumber: newUserForm.mobile.trim() || h.phoneNumber
                          };
                        }
                        return h;
                      });
                      if (onUpdateHotels) {
                        onUpdateHotels(updatedHotels);
                      }
                    } else {
                      updateStandaloneUsers(prev => [
                        ...prev,
                        {
                          id: `USR-${Date.now()}`,
                          name: newUserForm.name.trim(),
                          username: newUserForm.username.trim(),
                          password: hashedPass,
                          email: newUserForm.email.trim() || 'admin@hotel.com',
                          mobile: newUserForm.mobile.trim() || 'N/A',
                          hotelId: null,
                          hotelName: 'Unassigned',
                          status: 'Approved',
                          role: 'Hotel Admin'
                        }
                      ]);
                    }

                    setUserActionToast(`✓ New Hotel Admin "${newUserForm.name}" created and assigned to ${targetHotel ? targetHotel.name : 'Unassigned'}!`);
                    setShowAddUserModal(false);
                    setNewUserForm({ name: '', username: '', password: '', email: '', mobile: '', hotelId: '' });
                  }} className="p-6 space-y-4">

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="font-mono text-xs uppercase font-bold text-luxury-brown-700">Full Name *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Ramesh Chandra"
                          value={newUserForm.name}
                          onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                          className="w-full px-3 py-2 border rounded-xl text-xs bg-white focus:outline-none focus:border-luxury-gold-500"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="font-mono text-xs uppercase font-bold text-luxury-brown-700">Username *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. ramesh_admin"
                          value={newUserForm.username}
                          onChange={(e) => setNewUserForm({ ...newUserForm, username: e.target.value })}
                          className="w-full px-3 py-2 border rounded-xl text-xs bg-white font-mono focus:outline-none focus:border-luxury-gold-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="font-mono text-xs uppercase font-bold text-luxury-brown-700">Initial Password *</label>
                        <input
                          type="password"
                          required
                          placeholder="Enter initial password"
                          value={newUserForm.password}
                          onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                          className="w-full px-3 py-2 border rounded-xl text-xs bg-white font-mono focus:outline-none focus:border-luxury-gold-500"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="font-mono text-xs uppercase font-bold text-luxury-brown-700">Email Address</label>
                        <input
                          type="email"
                          placeholder="ramesh@hotel.com"
                          value={newUserForm.email}
                          onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                          className="w-full px-3 py-2 border rounded-xl text-xs bg-white focus:outline-none focus:border-luxury-gold-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="font-mono text-xs uppercase font-bold text-luxury-brown-700">Mobile Phone</label>
                        <input
                          type="text"
                          placeholder="+91 98765 43210"
                          value={newUserForm.mobile}
                          onChange={(e) => setNewUserForm({ ...newUserForm, mobile: e.target.value })}
                          className="w-full px-3 py-2 border rounded-xl text-xs bg-white font-mono focus:outline-none focus:border-luxury-gold-500"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="font-mono text-xs uppercase font-bold text-luxury-brown-700">Assign To Hotel</label>
                        <select
                          value={newUserForm.hotelId}
                          onChange={(e) => setNewUserForm({ ...newUserForm, hotelId: e.target.value })}
                          className="w-full px-3 py-2 border rounded-xl text-xs bg-white focus:outline-none focus:border-luxury-gold-500"
                        >
                          <option value="">-- Unassigned (Leave Standalone) --</option>
                          {hotels.map(h => (
                            <option key={h.id} value={h.id}>
                              {h.name} ({h.status})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="pt-3 flex justify-end gap-3 border-t border-luxury-brown-100">
                      <button
                        type="button"
                        onClick={() => setShowAddUserModal(false)}
                        className="px-4 py-2 border border-luxury-brown-200 text-luxury-brown-700 rounded-xl text-xs hover:bg-luxury-beige-50 cursor-pointer font-medium"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 bg-luxury-brown-950 hover:bg-luxury-brown-900 text-luxury-gold-300 font-serif font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer"
                      >
                        Create & Assign User
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Edit User Credentials Modal */}
            {editingUser && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
                <div className="bg-white rounded-3xl border border-luxury-brown-100 shadow-2xl w-full max-w-md overflow-hidden animate-fade-in">
                  <div className="bg-gradient-to-r from-luxury-brown-900 to-luxury-brown-950 text-white p-6 flex justify-between items-center border-b border-luxury-gold-500/10">
                    <div className="flex items-center gap-2">
                      <Edit className="w-5 h-5 text-luxury-gold-400" />
                      <h3 className="font-serif font-bold text-lg">Edit User Credentials</h3>
                    </div>
                    <button 
                      onClick={() => {
                        setEditingUser(null);
                        setEditUserNewPassword('');
                      }}
                      className="p-1.5 hover:bg-luxury-brown-800 rounded-lg text-luxury-brown-300 cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={handleSaveEditUser} className="p-6 space-y-4">
                    <div className="space-y-1">
                      <label className="font-mono text-xs uppercase font-bold text-luxury-brown-700">Full Name</label>
                      <input
                        type="text"
                        required
                        value={editingUser.name}
                        onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })}
                        className="w-full px-3 py-2 border rounded-xl text-xs bg-white focus:outline-none focus:border-luxury-gold-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-mono text-xs uppercase font-bold text-luxury-brown-700">Username</label>
                      <input
                        type="text"
                        required
                        value={editingUser.username}
                        onChange={(e) => setEditingUser({ ...editingUser, username: e.target.value })}
                        className="w-full px-3 py-2 border rounded-xl text-xs bg-white font-mono focus:outline-none focus:border-luxury-gold-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-mono text-xs uppercase font-bold text-luxury-brown-700">New Password (Optional)</label>
                      <input
                        type="password"
                        placeholder="Leave blank to keep existing password"
                        value={editUserNewPassword}
                        onChange={(e) => setEditUserNewPassword(e.target.value)}
                        className="w-full px-3 py-2 border rounded-xl text-xs bg-white font-mono focus:outline-none focus:border-luxury-gold-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-mono text-xs uppercase font-bold text-luxury-brown-700">Email Address</label>
                      <input
                        type="email"
                        value={editingUser.email}
                        onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                        className="w-full px-3 py-2 border rounded-xl text-xs bg-white focus:outline-none focus:border-luxury-gold-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-mono text-xs uppercase font-bold text-luxury-brown-700">Mobile Phone</label>
                      <input
                        type="text"
                        value={editingUser.mobile}
                        onChange={(e) => setEditingUser({ ...editingUser, mobile: e.target.value })}
                        className="w-full px-3 py-2 border rounded-xl text-xs bg-white font-mono focus:outline-none focus:border-luxury-gold-500"
                      />
                    </div>

                    <div className="pt-3 flex justify-end gap-3 border-t border-luxury-brown-100">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingUser(null);
                          setEditUserNewPassword('');
                        }}
                        className="px-4 py-2 border border-luxury-brown-200 text-luxury-brown-700 rounded-xl text-xs hover:bg-luxury-beige-50 cursor-pointer font-medium"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-serif font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer"
                      >
                        Save Credentials
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
    </>
  );
};
