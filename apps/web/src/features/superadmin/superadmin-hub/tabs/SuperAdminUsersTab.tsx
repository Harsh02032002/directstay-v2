import React from 'react';
import { Users, ExternalLink, Building, Phone, Mail, CheckCircle, AlertCircle, Edit, UserCheck, UserX, UserCog, UserPlus, Search, Lock, Link } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import type { HotelAdminUser } from '../types';
import { SuperAdminUsersModals } from './SuperAdminUsersModals';
import { useSuperAdminHub } from '../context';

export const SuperAdminUsersTab: React.FC<any> = () => {
  const {
    hotels,
    onUpdateHotels,
    activeSubTab,
    ensurePasswordHash,
    userSearch,
    setUserSearch,
    userFilter,
    setUserFilter,
    assignModalUser,
    setAssignModalUser,
    selectedAssignHotelId,
    setSelectedAssignHotelId,
    setShowAddUserModal,
    editingUser,
    setEditingUser,
    editUserNewPassword,
    setEditUserNewPassword,
    standaloneUsers,
    updateStandaloneUsers,
    userActionToast,
    setUserActionToast,
    handleUpdateStatus,
    handleImpersonate,
  } = useSuperAdminHub();
  return (
    <>
      {activeSubTab === 'users' && (() => {
        const hotelAdminUsers: HotelAdminUser[] = hotels.map(h => ({
          id: `USR-${h.id}`,
          name: h.ownerName || `${h.name} Admin`,
          username: h.username || 'admin',
          password: h.password,
          email: h.emailAddress || 'admin@hotel.com',
          mobile: h.phoneNumber || 'N/A',
          hotelId: h.id,
          hotelName: h.name,
          status: (h.status as any) || 'Approved',
          role: 'Hotel Admin'
        }));

        const allUsers = [...hotelAdminUsers, ...standaloneUsers];

        const filteredUsers = allUsers.filter(u => {
          const searchLower = userSearch.toLowerCase();
          const matchesSearch = 
            u.name.toLowerCase().includes(searchLower) ||
            u.username.toLowerCase().includes(searchLower) ||
            u.email.toLowerCase().includes(searchLower) ||
            u.hotelName.toLowerCase().includes(searchLower);

          if (!matchesSearch) return false;

          if (userFilter === 'Assigned') return !!u.hotelId && u.hotelId !== 'unassigned';
          if (userFilter === 'Unassigned') return !u.hotelId || u.hotelId === 'unassigned';
          if (userFilter === 'Approved') return u.status === 'Approved' || u.status === 'Active';
          if (userFilter === 'Pending') return u.status === 'Pending';
          return true;
        });

        const assignedCount = allUsers.filter(u => u.hotelId && u.hotelId !== 'unassigned').length;
        const unassignedCount = allUsers.filter(u => !u.hotelId || u.hotelId === 'unassigned').length;
        const activeHotelsCovered = hotels.filter(h => h.username && h.status === 'Approved').length;

        const handleConfirmAssignHotel = () => {
          if (!assignModalUser) return;
          const targetHotelId = selectedAssignHotelId;
          const targetHotel = hotels.find(h => h.id === targetHotelId);

          const updatedHotels = hotels.map(h => {
            if (h.id === targetHotelId) {
              const assignedPass = assignModalUser.password
                ? ensurePasswordHash(assignModalUser.password, h.password)
                : h.password;
              return {
                ...h,
                username: assignModalUser.username,
                password: assignedPass,
                ownerPassword: assignModalUser.password ? assignedPass : h.ownerPassword,
                ownerName: assignModalUser.name,
                emailAddress: assignModalUser.email || h.emailAddress,
                phoneNumber: assignModalUser.mobile || h.phoneNumber
              };
            }
            if (h.username === assignModalUser.username && h.id !== targetHotelId) {
              return {
                ...h,
                username: `admin_${h.id.substring(0, 8)}`
              };
            }
            return h;
          });

          updateStandaloneUsers(prev => prev.map(u => {
            if (u.id === assignModalUser.id) {
              return {
                ...u,
                hotelId: targetHotelId || null,
                hotelName: targetHotel ? targetHotel.name : 'Unassigned'
              };
            }
            return u;
          }));

          if (onUpdateHotels) {
            onUpdateHotels(updatedHotels);
          }

          setUserActionToast(`✓ Successfully assigned user "${assignModalUser.name}" (@${assignModalUser.username}) to ${targetHotel ? targetHotel.name : 'Unassigned'}!`);
          setAssignModalUser(null);
          setSelectedAssignHotelId('');
        };

        const handleToggleUserStatus = (user: HotelAdminUser) => {
          const isCurrentlyActive = user.status === 'Approved' || user.status === 'Active';
          const nextStatus: 'Approved' | 'Suspended' = isCurrentlyActive ? 'Suspended' : 'Approved';
          if (user.hotelId && user.hotelId !== 'unassigned') {
            handleUpdateStatus(user.hotelId, nextStatus);
          } else {
            updateStandaloneUsers(prev =>
              prev.map(u => (u.id === user.id ? { ...u, status: nextStatus } : u))
            );
            setUserActionToast(`✓ User "${user.name}" (@${user.username}) status changed to ${nextStatus}.`);
            setTimeout(() => setUserActionToast(null), 4000);
          }
        };

        const handleSaveEditUser = (e: React.FormEvent) => {
          e.preventDefault();
          if (!editingUser) return;
          if (!editingUser.name.trim() || !editingUser.username.trim()) {
            showToast('Full name and username are required.', 'warning');
            return;
          }

          const newPassTrimmed = editUserNewPassword.trim();

          if (editingUser.hotelId) {
            const updatedHotels = hotels.map(h => {
              if (h.id === editingUser.hotelId) {
                const nextPass = newPassTrimmed ? ensurePasswordHash(newPassTrimmed, h.password) : h.password;
                const nextOwnerPass = newPassTrimmed ? ensurePasswordHash(newPassTrimmed, h.ownerPassword) : h.ownerPassword;
                return {
                  ...h,
                  ownerName: editingUser.name.trim(),
                  username: editingUser.username.trim(),
                  password: nextPass,
                  ownerPassword: nextOwnerPass,
                  emailAddress: editingUser.email.trim(),
                  phoneNumber: editingUser.mobile.trim()
                };
              }
              return h;
            });
            if (onUpdateHotels) {
              onUpdateHotels(updatedHotels);
            }
          } else {
            updateStandaloneUsers(prev =>
              prev.map(u =>
                u.id === editingUser.id
                  ? {
                      ...editingUser,
                      name: editingUser.name.trim(),
                      username: editingUser.username.trim(),
                      password: newPassTrimmed ? ensurePasswordHash(newPassTrimmed, u.password) : u.password
                    }
                  : u
              )
            );
          }

          setUserActionToast(`✓ Updated credentials for user "${editingUser.name}" (@${editingUser.username})`);
          setEditingUser(null);
          setEditUserNewPassword('');
        };

        return (
          <div className="space-y-6 animate-fade-in" id="saas-users-tab">
            {/* Top Notification Toast */}
            {userActionToast && (
              <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs p-3.5 rounded-2xl flex items-center justify-between shadow-xs animate-fade-in font-medium">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>{userActionToast}</span>
                </div>
                <button 
                  onClick={() => setUserActionToast(null)} 
                  className="text-emerald-700 hover:text-emerald-950 font-bold text-xs cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Header & Primary Action */}
            <div className="bg-white border border-luxury-brown-100 rounded-3xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-luxury-gold-600 mb-1">
                  <UserCog className="w-4 h-4" />
                  <span className="text-xs font-mono uppercase tracking-wider font-bold">User Authority & Hotel Assignment</span>
                </div>
                <h2 className="text-2xl font-serif font-bold text-luxury-brown-950">Hotel Admin Users Management</h2>
                <p className="text-luxury-brown-500 text-xs mt-1">
                  View, edit, activate/suspend, or assign any Hotel Admin user account to registered hotel properties.
                </p>
              </div>
              <button
                onClick={() => setShowAddUserModal(true)}
                className="px-5 py-3 rounded-2xl bg-luxury-brown-950 hover:bg-luxury-brown-900 text-luxury-gold-300 font-serif font-bold text-xs transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4 text-luxury-gold-400" />
                <span>Add New Hotel Admin User</span>
              </button>
            </div>

            {/* Stats Summary Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-2xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-luxury-brown-500">Total Admin Users</span>
                  <div className="p-2 bg-luxury-beige-100 text-luxury-brown-800 rounded-xl">
                    <Users className="w-4 h-4" />
                  </div>
                </div>
                <span className="text-2xl font-serif font-bold text-luxury-brown-950 block">{allUsers.length}</span>
                <span className="text-[10px] text-luxury-brown-400 font-sans mt-0.5 block">Registered user accounts</span>
              </div>

              <div className="bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-2xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-luxury-brown-500">Assigned To Hotel</span>
                  <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                    <UserCheck className="w-4 h-4" />
                  </div>
                </div>
                <span className="text-2xl font-serif font-bold text-emerald-700 block">{assignedCount}</span>
                <span className="text-[10px] text-emerald-600/80 font-sans mt-0.5 block">Active property assignments</span>
              </div>

              <div className="bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-2xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-luxury-brown-500">Unassigned Users</span>
                  <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
                    <UserX className="w-4 h-4" />
                  </div>
                </div>
                <span className="text-2xl font-serif font-bold text-amber-600 block">{unassignedCount}</span>
                <span className="text-[10px] text-amber-600/80 font-sans mt-0.5 block">Pending property assignment</span>
              </div>

              <div className="bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-2xs">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-luxury-brown-500">Active Hotels Covered</span>
                  <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                    <Building className="w-4 h-4" />
                  </div>
                </div>
                <span className="text-2xl font-serif font-bold text-blue-700 block">{activeHotelsCovered}</span>
                <span className="text-[10px] text-blue-600/80 font-sans mt-0.5 block">Approved hotels with admin</span>
              </div>
            </div>

            {/* Search & Filter bar */}
            <div className="bg-white border border-luxury-brown-100 rounded-2xl p-4 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 text-luxury-brown-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search name, username, email, hotel..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-luxury-beige-50/50 border border-luxury-brown-200 rounded-xl text-xs font-sans focus:outline-none focus:border-luxury-gold-500"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
                {(['All', 'Assigned', 'Unassigned', 'Approved', 'Pending'] as const).map(f => (
                  <button
                    key={f}
                    onClick={() => setUserFilter(f)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-mono font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      userFilter === f
                        ? 'bg-luxury-brown-950 text-luxury-gold-300 shadow-xs'
                        : 'bg-luxury-beige-100 text-luxury-brown-600 hover:bg-luxury-beige-200'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {/* Users Table */}
            <div className="bg-white border border-luxury-brown-100 rounded-3xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-sans">
                  <thead className="bg-luxury-beige-100/60 border-b border-luxury-brown-100 font-mono text-[10px] uppercase text-luxury-brown-600 font-bold">
                    <tr>
                      <th className="py-3.5 px-4">User Details</th>
                      <th className="py-3.5 px-4">Contact Info</th>
                      <th className="py-3.5 px-4">Assigned Hotel</th>
                      <th className="py-3.5 px-4">Security Status</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-luxury-brown-100/60 text-luxury-brown-900">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-luxury-brown-400 font-mono">
                          No hotel admin users found matching criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map(user => {
                        const isAssigned = !!user.hotelId && user.hotelId !== 'unassigned';
                        const isUserActive = user.status === 'Approved' || user.status === 'Active';

                        return (
                          <tr key={user.id} className="hover:bg-luxury-beige-50/40 transition-colors">
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-luxury-brown-950 text-luxury-gold-300 font-serif font-bold text-sm flex items-center justify-center border border-luxury-gold-500/20 shadow-xs">
                                  {user.name.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                  <div className="font-serif font-bold text-sm text-luxury-brown-950">{user.name}</div>
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    <span className="font-mono text-[10px] text-luxury-brown-500">@{user.username}</span>
                                    <span className="px-1.5 py-0.5 bg-luxury-gold-50 text-luxury-gold-800 border border-luxury-gold-200/60 text-[9px] rounded font-mono font-medium">
                                      {user.role}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-3.5 px-4 font-mono text-[11px] text-luxury-brown-700">
                              <div className="flex items-center gap-1.5">
                                <Mail className="w-3 h-3 text-luxury-brown-400" />
                                <span>{user.email}</span>
                              </div>
                              <div className="flex items-center gap-1.5 mt-1 text-luxury-brown-500">
                                <Phone className="w-3 h-3 text-luxury-brown-400" />
                                <span>{user.mobile}</span>
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              {isAssigned ? (
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <Building className="w-3.5 h-3.5 text-luxury-gold-600 shrink-0" />
                                    <button
                                      type="button"
                                      onClick={() => user.hotelId && handleImpersonate(user.hotelId)}
                                      className="font-serif font-bold text-xs text-luxury-brown-950 hover:text-luxury-gold-600 hover:underline transition-colors cursor-pointer text-left"
                                      title="Open Hotel PMS Core Operations"
                                    >
                                      {user.hotelName}
                                    </button>
                                    {user.hotelId && (
                                      <button
                                        type="button"
                                        onClick={() => handleImpersonate(user.hotelId!)}
                                        className="p-1 hover:bg-luxury-gold-100 rounded text-luxury-gold-700 transition-colors cursor-pointer"
                                        title="Open Hotel PMS Core Operations"
                                      >
                                        <ExternalLink className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                  <span className={`inline-block mt-1 px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase ${
                                    isUserActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                                  }`}>
                                    {user.status}
                                  </span>
                                </div>
                              ) : (
                                <div>
                                  <div className="flex items-center gap-1.5 text-amber-600 font-mono text-xs">
                                    <AlertCircle className="w-3.5 h-3.5" />
                                    <span>Unassigned</span>
                                  </div>
                                  <span className={`inline-block mt-1 px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase ${
                                    isUserActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'
                                  }`}>
                                    {user.status}
                                  </span>
                                </div>
                              )}
                            </td>

                            <td className="py-3.5 px-4 font-mono text-xs">
                              <div className="inline-flex items-center gap-1.5 bg-luxury-beige-100/80 px-2.5 py-1 rounded-lg text-luxury-brown-700 font-semibold border border-luxury-brown-200/70 text-[11px]">
                                <Lock className="w-3 h-3 text-luxury-gold-600" />
                                <span>•••••••• (SHA-256)</span>
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-right">
                              <div className="flex items-center justify-end gap-2">
                                {isAssigned && user.hotelId && (
                                  <button
                                    type="button"
                                    onClick={() => handleImpersonate(user.hotelId!)}
                                    className="px-2.5 py-1.5 rounded-xl border border-luxury-gold-500/60 bg-gradient-to-r from-luxury-gold-500 to-luxury-gold-400 hover:from-luxury-gold-400 hover:to-luxury-gold-300 text-luxury-brown-950 transition-all cursor-pointer flex items-center gap-1.5 font-bold text-xs shadow-xs"
                                    title="Open Hotel PMS in New Tab"
                                  >
                                    <Building className="w-3.5 h-3.5" />
                                    <span>Open PMS</span>
                                    <ExternalLink className="w-3 h-3 text-luxury-brown-950" />
                                  </button>
                                )}
                                <button
                                  onClick={() => handleToggleUserStatus(user)}
                                  className={`px-2.5 py-1.5 rounded-xl font-bold text-[11px] transition-all cursor-pointer border ${
                                    isUserActive
                                      ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                                      : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                                  }`}
                                  title={isUserActive ? 'Suspend Account' : 'Activate Account'}
                                >
                                  {isUserActive ? 'Suspend' : 'Activate'}
                                </button>
                                <button
                                  onClick={() => {
                                    setAssignModalUser(user);
                                    setSelectedAssignHotelId(user.hotelId || '');
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                                >
                                  <Link className="w-3 h-3" />
                                  <span>{isAssigned ? 'Reassign Hotel' : 'Assign Hotel'}</span>
                                </button>
                                <button
                                  onClick={() => {
                                    setEditingUser(user);
                                    setEditUserNewPassword('');
                                  }}
                                  className="p-1.5 rounded-lg border border-luxury-brown-200 text-luxury-brown-700 hover:bg-luxury-beige-100 transition-colors cursor-pointer"
                                  title="Edit User Credentials"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <SuperAdminUsersModals
              handleConfirmAssignHotel={handleConfirmAssignHotel}
              handleSaveEditUser={handleSaveEditUser}
            />
          </div>
        );
      })()}
    </>
  );
};
