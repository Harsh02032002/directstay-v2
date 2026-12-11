import React from 'react';
import { Plus, Hotel, AlertCircle, X, Bed, Layers } from 'lucide-react';
import { useRoomManagementView } from '../context';

export const Part1Section: React.FC = () => {
  const {
    activeSubTab,
    setActiveSubTab,
    roomLimitAlert,
    setRoomLimitAlert,
    isRestrictedRole,
    handleAddRoomClick,
    handleBulkAddRoomsClick,
    totalRooms,
    roomSubTabs,
  } = useRoomManagementView();
  return (
    <>
{/* 🛏️ ROOMS MODULE TOP HEADER & NAVIGATION BAR */}
<div className="bg-white border border-slate-200 rounded-2xl p-4 md:p-5 shadow-xs space-y-4 no-print">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-gradient-to-br from-[color:var(--ds-accent,#C49A3A)] to-[#A67C20] rounded-xl flex items-center justify-center text-white font-bold shadow-sm shrink-0">
              <Hotel className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-serif font-bold text-slate-800 tracking-wide">Rooms Management Module</h2>
                <span className="px-2.5 py-0.5 bg-amber-50 text-[#9B7625] border border-amber-200 text-[10px] uppercase font-mono font-bold rounded-full">
                  Inventory & Tariff Control
                </span>
              </div>
              <p className="text-xs text-slate-500 font-sans mt-0.5">
                Configure room inventory, rate cards, live availability, amenities library & housekeeping statuses
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full lg:w-auto">
            <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl text-xs font-mono text-slate-600 flex items-center gap-2">
              <Bed className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" />
              <span>Total Units: <strong className="text-slate-900">{totalRooms}</strong></span>
            </div>
            {!isRestrictedRole && (
              <>
                <button
                  type="button"
                  onClick={handleBulkAddRoomsClick}
                  className="px-3.5 py-2 bg-[#FDF6E3] hover:bg-[#F5E7C1] text-[color:var(--ds-accent-dark,#8B691E)] border border-[#DFC07A] font-bold text-xs rounded-xl shadow-2xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                >
                  <Layers className="w-4 h-4 text-[#B5822D]" /> Bulk Add Rooms
                </button>
                <button
                  type="button"
                  onClick={handleAddRoomClick}
                  className="px-3.5 py-2 bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#b0882e] text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add Room Entity
                </button>
              </>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          {roomSubTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'addRoom') {
                    handleAddRoomClick();
                  } else {
                    setActiveSubTab(tab.id);
                  }
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-[color:var(--ds-accent-2,#DFB962)] via-[color:var(--ds-accent,#CEA346)] to-[color:var(--ds-accent,#BE9032)] text-[color:var(--ds-primary,#17120F)] font-bold shadow-xs'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[color:var(--ds-primary,#17120F)]' : 'text-slate-500'}`} />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                    isActive ? 'bg-black/10 text-black' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
{/* PACKAGE LIMIT ALERT */}
{roomLimitAlert && (
        <div className="bg-amber-950/90 border border-amber-500/30 text-amber-100 p-4 rounded-2xl flex items-center justify-between text-xs animate-fade-in shadow-lg">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-luxury-gold-400 shrink-0" />
            <span>{roomLimitAlert}</span>
          </div>
          <button onClick={() => setRoomLimitAlert(null)} className="text-amber-300 hover:text-white ml-2 cursor-pointer p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
{/* --- SUB-TAB 1: DASHBOARD --- */}
    </>
  );
};
