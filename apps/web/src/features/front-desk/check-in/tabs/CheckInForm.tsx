import React from 'react';
import { Printer, Users, Sliders, Globe, Layers, ChevronDown, ChevronUp } from 'lucide-react';
import type { ScreenModel } from '../types';
import LegacyCheckInForm from '../forms/LegacyCheckInForm';
import UnifiedCheckInForm from '../forms/UnifiedCheckInForm';

export default function CheckInForm({ model }: { model: ScreenModel }) {
  const {
    activeSubTab, effectiveMode, checkins, editingCheckIn, isEditBannerExpanded, setIsEditBannerExpanded,
    setActiveSubTab, showAllCheckedInGuests, setShowAllCheckedInGuests, handlePrintOfficialGrc,
    handleEditCheckIn, isViewOnly, handleCancelEditCheckIn, setCheckInMode, setIsCFormRequired,
    checkInMode, isCFormRequired, groupRooms, handleAddGroupRoom, nationality, setNationality,
  } = model;

  return (
    <>
        {activeSubTab === 'form' && (
          <div className={`bg-white border border-luxury-brown-100 ${effectiveMode === 'walkin' ? 'rounded-b-xl' : 'rounded-2xl'} p-6 shadow-sm space-y-6`}>

            {/* 1-CLICK QUICK EDIT AFTER CHECK-IN BAR */}
            {(() => {
              const activeCheckedInGuests = checkins.filter(c => !c.checkedOutDateTime);
              if (editingCheckIn || activeCheckedInGuests.length === 0) return null;

              if (!isEditBannerExpanded) {
                return (
                  <div className="bg-[#FDF8ED] border border-[color:var(--ds-accent,#C49A3A)]/40 rounded-xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-2xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 bg-[color:var(--ds-primary,#17120F)] text-[color:var(--ds-accent,#C49A3A)] font-mono text-[10px] font-bold uppercase rounded">
                        In-House Guests ({activeCheckedInGuests.length})
                      </span>
                      <span className="text-xs text-slate-700 font-medium">
                        Need to edit stay, transfer room, or update tariff for an in-house guest?
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsEditBannerExpanded(true)}
                        className="px-3 py-1 bg-[color:var(--ds-primary,#17120F)] hover:bg-[#2A211B] text-[color:var(--ds-accent-light,#E0BD6B)] border border-[color:var(--ds-accent,#C49A3A)]/50 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        Show In-House Guests ({activeCheckedInGuests.length}) <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveSubTab('folios')}
                        className="px-3 py-1 bg-white border border-luxury-brown-200 hover:bg-luxury-beige-100 text-[#263449] rounded-lg text-xs font-bold shrink-0 cursor-pointer"
                      >
                        View All Folios & Services →
                      </button>
                    </div>
                  </div>
                );
              }

              const visibleCheckedInGuests = showAllCheckedInGuests
                ? activeCheckedInGuests
                : activeCheckedInGuests.slice(0, 4);
              const hiddenCount = Math.max(0, activeCheckedInGuests.length - 4);

              return (
                <div className="bg-[#FDF8ED] border border-[color:var(--ds-accent,#C49A3A)]/50 rounded-xl p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 bg-[color:var(--ds-primary,#17120F)] text-[color:var(--ds-accent,#C49A3A)] font-mono text-[10px] font-bold uppercase rounded">
                          After Check-In Edit
                        </span>
                        <h3 className="text-xs sm:text-sm font-serif font-bold text-[#263449]">
                          Currently Checked-In Guests ({activeCheckedInGuests.length}) — Click to Edit Stay, Transfer Room, or Update Tariff
                        </h3>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        Need to change room number, extend/shorten check-out date, add extra bed/mattress, update ID proof, or record partial payment after check-in? Click any guest below:
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {activeCheckedInGuests.length > 4 && (
                        <button
                          type="button"
                          onClick={() => setShowAllCheckedInGuests(prev => !prev)}
                          className="px-3 py-1.5 bg-[color:var(--ds-primary,#17120F)] hover:bg-[#2A211B] text-[color:var(--ds-accent-light,#E0BD6B)] border border-[color:var(--ds-accent,#C49A3A)]/50 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          {showAllCheckedInGuests ? (
                            <>
                              Show Less <ChevronUp className="w-3.5 h-3.5" />
                            </>
                          ) : (
                            <>
                              View More (+{hiddenCount}) <ChevronDown className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsEditBannerExpanded(false)}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold shrink-0 cursor-pointer inline-flex items-center gap-1"
                      >
                        Collapse List <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveSubTab('folios')}
                        className="px-3 py-1.5 bg-white border border-luxury-brown-200 hover:bg-luxury-beige-100 text-[#263449] rounded-lg text-xs font-bold shrink-0 cursor-pointer"
                      >
                        View All Folios & Services →
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {visibleCheckedInGuests.map(c => (
                      <div
                        key={c.id}
                        className="inline-flex items-center gap-2 bg-white border border-luxury-brown-200 rounded-xl px-3 py-2 shadow-2xs"
                      >
                        <span className="px-2 py-0.5 bg-[color:var(--ds-primary,#17120F)] text-[color:var(--ds-accent,#C49A3A)] font-mono font-bold text-[11px] rounded">
                          Room {c.roomNumber}
                        </span>
                        <div className="text-left">
                          <div className="text-xs font-bold text-[#263449] leading-tight flex items-center gap-1.5 flex-wrap">
                            <span>{c.guestName}</span>
                            {c.grcNumber && (
                              <span className="px-1.5 py-0.5 bg-amber-50 border border-amber-300 text-amber-900 font-mono text-[10px] font-bold rounded">
                                {c.grcNumber}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500">
                            Out: {c.checkOutDate} • ₹{(c.roomRate || 0).toLocaleString()}/night
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handlePrintOfficialGrc(c)}
                          className="ml-1 px-2.5 py-1 bg-[color:var(--ds-primary,#17120F)] hover:bg-[#2A211B] text-[color:var(--ds-accent,#C49A3A)] font-bold rounded-lg text-[11px] flex items-center gap-1 cursor-pointer"
                          title="Print Official Guest Registration Card (GRC)"
                        >
                          <Printer className="w-3 h-3" /> Print GRC
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditCheckIn(c)}
                          className="px-2.5 py-1 bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#a8822d] text-white font-bold rounded-lg text-[11px] flex items-center gap-1 cursor-pointer"
                        >
                          <Sliders className="w-3 h-3" /> Edit Stay
                        </button>
                      </div>
                    ))}

                    {activeCheckedInGuests.length > 4 && (
                      <button
                        type="button"
                        onClick={() => setShowAllCheckedInGuests(prev => !prev)}
                        className="inline-flex items-center gap-1.5 bg-[color:var(--ds-primary,#17120F)] hover:bg-[#2A211B] text-[color:var(--ds-accent-light,#E0BD6B)] border border-[color:var(--ds-accent,#C49A3A)] rounded-xl px-4 py-2.5 text-xs font-bold shadow-xs transition-all cursor-pointer"
                      >
                        {showAllCheckedInGuests ? (
                          <>
                            Show Less <ChevronUp className="w-4 h-4" />
                          </>
                        ) : (
                          <>
                            View More (+{hiddenCount} Guests) <ChevronDown className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}

            {editingCheckIn && !isViewOnly && (
              <div className="bg-amber-50 border-2 border-amber-400 p-4 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 animate-fade-in">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="bg-amber-700 text-white text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded">Edit Mode Active</span>
                    <h3 className="text-sm font-serif font-bold text-amber-950">
                      Editing Walk-In / Stay Record #{editingCheckIn.id} — {editingCheckIn.guestName} (Room {editingCheckIn.roomNumber})
                    </h3>
                  </div>
                  <p className="text-xs text-amber-900">
                    Modify guest details, room allocation, stay dates, tariff, or payment details below and click <strong>Update Walk-In / Stay Details</strong>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCancelEditCheckIn}
                  className="px-3.5 py-1.5 bg-white border border-amber-400 text-amber-900 hover:bg-amber-100 rounded-lg text-xs font-bold shrink-0 cursor-pointer"
                >
                  Cancel Edit
                </button>
              </div>
            )}

            {effectiveMode === 'walkin' ? (
              <>
            {/* WORKFLOW CONTEXT BANNER */}
            {/* Mode Switcher Banner: Single vs Group vs C-Form Check-In */}
            <div className="bg-white p-4 rounded-xl text-[#263449] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border border-slate-200 shadow-xs">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[color:var(--ds-accent,#C49A3A)]/15 border border-[color:var(--ds-accent,#C49A3A)]/30 flex items-center justify-center shrink-0">
                  <Layers className="w-5 h-5 text-[color:var(--ds-accent,#C49A3A)]" />
                </div>
                <div>
                  <h3 className="text-sm font-serif font-bold text-[#263449]">Select Check-In Category</h3>
                  <p className="text-[11px] text-slate-600">Choose Single Room, Group (Multi-Room), or Foreign Tourist C-Form Registration.</p>

                </div>
              </div>
              <div className="flex items-center bg-slate-50 p-1 rounded-lg border border-slate-200 flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setCheckInMode('single');
                    setIsCFormRequired(false);
                  }}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                    checkInMode === 'single' && !isCFormRequired
                      ? 'bg-[color:var(--ds-accent,#C49A3A)] text-white shadow-sm'
                      : 'text-[#263449] hover:bg-slate-100'
                  }`}
                >
                  Single Room Check-In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCheckInMode('group');
                    setIsCFormRequired(false);
                    if (groupRooms.length === 0) handleAddGroupRoom();
                  }}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    checkInMode === 'group'
                      ? 'bg-[color:var(--ds-accent,#C49A3A)] text-white shadow-sm'
                      : 'text-[#263449] hover:bg-slate-100'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" /> Group Check-In (Multi-Room)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCheckInMode('single');
                    setIsCFormRequired(true);
                    if (nationality === 'Indian') setNationality('Foreigner / Non-Indian');
                  }}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    isCFormRequired
                      ? 'bg-[#9E2A2B] text-white shadow-sm'
                      : 'text-[#9E2A2B] hover:bg-rose-50 border border-rose-200'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" /> C-Form (Foreign Tourist)
                </button>
              </div>
            </div>

        <LegacyCheckInForm model={model} />
              </>
            ) : (
              <>
            {/* REDESIGNED SINGLE-PAGE CHECK-IN & RESERVATION WORKSPACE (DirectStay Light Luxury Theme) */}
        <UnifiedCheckInForm model={model} />
              </>
            )}
        </div>
        )}
    </>
  );
}
