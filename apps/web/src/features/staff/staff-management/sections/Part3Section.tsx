import React from 'react';
import { Edit2, Activity, Smartphone, MapPin, Key, Eye, EyeOff, Share2, Copy, X } from 'lucide-react';
import { PMS_MODULES_CATALOG, getDefaultModulesForRole } from '../shared';
import { useStaffManagement } from '../context';

export const Part3Section: React.FC = () => {
  const {
    revealedCardPasswords,
    setRevealedCardPasswords,
    credentialModalStaff,
    setCredentialModalStaff,
    handleOpenEditStaff,
    handleSendWhatsAppCredentials,
    handleCopyCredentials,
    handleToggleStatus,
    filteredStaff,
  } = useStaffManagement();
  return (
    <>
{credentialModalStaff && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 no-print">
              <div className="bg-white border-2 border-luxury-gold-500 rounded-2xl max-w-md w-full overflow-hidden shadow-2xl animate-fade-in">
                <div className="bg-luxury-brown-950 text-white px-5 py-4 flex items-center justify-between border-b border-luxury-gold-500/30">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-widest text-luxury-gold-400 font-bold block">
                      Staff Login Credentials Ready
                    </span>
                    <h3 className="font-serif font-bold text-base text-luxury-beige-50">
                      {credentialModalStaff.name} ({credentialModalStaff.role || credentialModalStaff.department})
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCredentialModalStaff(null)}
                    className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 space-y-4 text-xs">
                  <div className="bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl p-3.5 space-y-2 font-mono">
                    <div className="flex justify-between items-center border-b border-luxury-brown-200/60 pb-1.5">
                      <span className="text-luxury-brown-500 uppercase text-[10px] font-bold">Portal URL:</span>
                      <span className="font-bold text-luxury-brown-950">{typeof window !== 'undefined' ? `${window.location.origin}/admin` : '/admin'}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-luxury-brown-200/60 pb-1.5">
                      <span className="text-luxury-brown-500 uppercase text-[10px] font-bold">Login ID (Username):</span>
                      <span className="font-extrabold text-sm text-luxury-brown-950 bg-white px-2 py-0.5 rounded border">{credentialModalStaff.username}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-luxury-brown-200/60 pb-1.5">
                      <span className="text-luxury-brown-500 uppercase text-[10px] font-bold">Password:</span>
                      <span className="font-extrabold text-sm text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        {credentialModalStaff.plainPassword || 'password123'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-luxury-brown-500 uppercase text-[10px] font-bold">WhatsApp Mobile:</span>
                      <span className="font-bold text-luxury-brown-900">{credentialModalStaff.mobile}</span>
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] font-mono uppercase font-bold text-luxury-brown-500 block mb-1.5">
                      Assigned PMS Modules ({(credentialModalStaff.allowedModules || []).length}):
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {(credentialModalStaff.allowedModules && credentialModalStaff.allowedModules.length > 0
                        ? credentialModalStaff.allowedModules
                        : getDefaultModulesForRole(credentialModalStaff.role || 'Receptionist')
                      ).map(modId => {
                        const found = PMS_MODULES_CATALOG.find(m => m.id === modId);
                        return (
                          <span key={modId} className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-mono font-bold">
                            {found ? found.label : modId}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => handleCopyCredentials(credentialModalStaff)}
                      className="flex-1 py-2.5 px-3 rounded-xl border border-luxury-brown-200 bg-luxury-beige-50 hover:bg-luxury-beige-100 text-luxury-brown-900 font-mono font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy ID & Pass
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendWhatsAppCredentials(credentialModalStaff)}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-mono font-bold flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" /> 📲 Send on WhatsApp
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
{/* Staff Grid Cards */}
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredStaff.map(member => {
              const isInactive = member.status === 'Inactive';
              return (
                <div 
                  key={member.id} 
                  className={`bg-white border rounded-2xl p-5 shadow-3xs relative overflow-hidden flex flex-col justify-between ${
                    isInactive ? 'opacity-60 border-rose-300' : 'border-luxury-brown-200/50'
                  }`}
                >
                  {/* Status Indicator */}
                  <span className={`absolute top-4 right-4 text-[9px] px-2 py-0.5 rounded-full font-mono font-bold border ${
                    isInactive ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}>
                    {member.status}
                  </span>

                  <div>
                    {/* User profile card */}
                    <div className="flex items-start gap-3.5 mb-4">
                      <div className="w-12 h-12 rounded-full border-2 border-luxury-gold-400 bg-luxury-beige-100 flex items-center justify-center text-luxury-brown-900 font-serif font-bold text-lg uppercase shrink-0">
                        {member.name.substring(0, 2)}
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-serif font-bold text-luxury-brown-950 text-base leading-tight truncate">{member.name}</h2>
                        <span className="text-[10px] uppercase font-mono text-[color:var(--ds-accent-2,#C5A059)] block tracking-wider font-semibold mt-0.5">{member.designation}</span>
                        <div className="flex flex-wrap gap-1 mt-1">
                          <span className="px-2 py-0.5 bg-luxury-beige-100 text-luxury-brown-700 font-mono text-[9px] rounded font-extrabold">
                            {member.department}
                          </span>
                          <span className="px-2 py-0.5 bg-luxury-gold-500/10 text-luxury-brown-950 font-mono text-[9px] rounded font-extrabold flex items-center gap-0.5">
                            🔑 {member.role || 'Receptionist'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Operational details */}
                    <div className="space-y-1.5 text-xs pt-3 border-t border-dotted border-luxury-brown-150">
                      <div className="flex items-center gap-1.5 text-luxury-brown-600">
                        <Smartphone className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-mono">{member.mobile}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-luxury-brown-600">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{member.address || 'Berhampur, Odisha'}</span>
                      </div>
                    </div>

                    {/* Staff Login ID & Password Box */}
                    <div className="mt-3 p-2.5 rounded-xl bg-luxury-beige-50/80 border border-luxury-brown-200/70 space-y-1.5 font-mono text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] uppercase font-bold text-luxury-brown-500 flex items-center gap-1">
                          <Key className="w-3 h-3 text-luxury-gold-600" /> Staff Login Credentials
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCredentials(member)}
                          className="text-[9px] font-bold text-luxury-gold-700 hover:underline flex items-center gap-0.5 cursor-pointer"
                          title="Copy Login ID & Password"
                        >
                          <Copy className="w-2.5 h-2.5" /> Copy
                        </button>
                      </div>
                      <div className="flex items-center justify-between bg-white px-2.5 py-1 rounded-lg border border-luxury-brown-100">
                        <span className="text-[10px] text-luxury-brown-500">ID:</span>
                        <span className="font-bold text-luxury-brown-950">{member.username}</span>
                      </div>
                      <div className="flex items-center justify-between bg-white px-2.5 py-1 rounded-lg border border-luxury-brown-100">
                        <span className="text-[10px] text-luxury-brown-500">Pass:</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-emerald-700">
                            {revealedCardPasswords[member.id]
                              ? (member.plainPassword || 'password123')
                              : '••••••••'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedCardPasswords(prev => ({
                                ...prev,
                                [member.id]: !prev[member.id]
                              }))
                            }
                            className="text-luxury-brown-400 hover:text-luxury-brown-900 cursor-pointer"
                            title={revealedCardPasswords[member.id] ? 'Hide Password' : 'Show Password'}
                          >
                            {revealedCardPasswords[member.id] ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Allowed Modules Badges */}
                    <div className="mt-3 pt-2.5 border-t border-luxury-brown-100">
                      <span className="text-[9px] font-mono font-bold uppercase text-luxury-brown-400 block mb-1.5">
                        Module Access ({(member.allowedModules && member.allowedModules.length > 0 ? member.allowedModules : getDefaultModulesForRole(member.role || 'Receptionist')).length})
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {(member.allowedModules && member.allowedModules.length > 0
                          ? member.allowedModules
                          : getDefaultModulesForRole(member.role || 'Receptionist')
                        ).map((modId) => {
                          const found = PMS_MODULES_CATALOG.find((m) => m.id === modId);
                          return (
                            <span
                              key={modId}
                              className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200/80 text-[9px] font-mono font-bold"
                            >
                              {found ? found.label : modId}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {/* Active Metrics */}
                    {!isInactive && member.department !== 'Admin' && (
                      <div className="mt-4 p-3 bg-luxury-beige-50/50 rounded-xl border space-y-2">
                        <div className="flex items-center justify-between text-[10px] font-mono font-bold text-luxury-brown-500 border-b pb-1">
                          <span>DUTY SCORECARD</span>
                          <Activity className="w-3 h-3 text-luxury-gold-500" />
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[10px] font-mono text-luxury-brown-700">
                          {member.department === 'Housekeeping' ? (
                            <>
                              <div>Rooms Cleaned: <strong className="text-luxury-brown-950">{member.roomsCleanedCount || 12}</strong></div>
                              <div>Rating: <strong className="text-emerald-700">9.5/10</strong></div>
                            </>
                          ) : (
                            <>
                              <div>Check-ins: <strong className="text-luxury-brown-950">{member.checkInsCount || 0}</strong></div>
                              <div>Bookings: <strong className="text-luxury-brown-950">{member.bookingsCreatedCount || 0}</strong></div>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Actions buttons */}
                  <div className="mt-5 pt-3.5 border-t border-luxury-brown-100 space-y-2 no-print">
                    <button
                      type="button"
                      onClick={() => handleSendWhatsAppCredentials(member)}
                      className="w-full py-2 px-3 text-[11px] font-mono font-bold rounded-xl uppercase tracking-wider text-center cursor-pointer transition-all bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs flex items-center justify-center gap-1.5"
                    >
                      <Share2 className="w-3.5 h-3.5" /> 📲 Send ID & Pass on WhatsApp
                    </button>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenEditStaff(member)}
                        className="px-3 py-1.5 text-[10px] font-mono font-bold rounded-lg uppercase tracking-wider text-center cursor-pointer transition-colors border bg-luxury-beige-50 hover:bg-luxury-beige-100 text-luxury-brown-800 border-luxury-brown-200 flex items-center justify-center gap-1"
                      >
                        <Edit2 className="w-3 h-3" /> Edit / Modules
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(member.id)}
                        className={`flex-1 py-1.5 text-[10px] font-mono font-bold rounded-lg uppercase tracking-wider text-center cursor-pointer transition-colors border ${
                          isInactive
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-400'
                            : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                        }`}
                      >
                        {isInactive ? 'Reinstate Active Duty' : 'Cease Duty (Inactive)'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
    </>
  );
};
