import React from 'react';
import { Settings as SettingsIcon, Clock, Utensils } from 'lucide-react';
import TimePicker12h from '../../../../shared/ui/TimePicker12h';
import { useRoomManagementView } from '../context';

export const SettingsSection: React.FC = () => {
  const {
    activeSubTab,
    defaultCheckInTime,
    setDefaultCheckInTime,
    defaultCheckOutTime,
    setDefaultCheckOutTime,
    earlyCheckInEnabled,
    setEarlyCheckInEnabled,
    earlyCheckInType,
    setEarlyCheckInType,
    earlyCheckInHourlyRate,
    setEarlyCheckInHourlyRate,
    earlyCheckInFixedRate,
    setEarlyCheckInFixedRate,
    autoMarkDirtyOnCheckout,
    setAutoMarkDirtyOnCheckout,
    requireInspectionToClean,
    setRequireInspectionToClean,
    overbookingLimitPercent,
    setOverbookingLimitPercent,
    allowBackDatedCheckIn,
    setAllowBackDatedCheckIn,
    allowBackDatedFoodBill,
    setAllowBackDatedFoodBill,
    handleSaveRoomSettings,
  } = useRoomManagementView();
  return (
    <>
{activeSubTab === 'settings' && (
        <div className="space-y-6">
          <div className="bg-white border border-luxury-brown-200/60 rounded-2xl p-6 shadow-sm space-y-6 max-w-3xl">
            <div className="border-b border-luxury-brown-100 pb-4">
              <h3 className="text-lg font-serif font-bold text-luxury-brown-950 flex items-center gap-2">
                <SettingsIcon className="w-5 h-5 text-luxury-gold-600" /> Room Module Specific Settings
              </h3>
              <p className="text-xs text-luxury-brown-500">Configure default check-in/out times, room cleaning automation schedules & status workflow parameters.</p>
            </div>

            <form onSubmit={handleSaveRoomSettings} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-luxury-brown-700 font-bold block">
                    Standard Check-In Time (12-Hour AM / PM)
                  </label>
                  <TimePicker12h
                    value={defaultCheckInTime}
                    onChange={(display12h) => setDefaultCheckInTime(display12h)}
                    title="Standard Hotel Check-In Time"
                    className="w-full py-1 px-2.5 !border-luxury-brown-200 bg-white"
                  />
                  <span className="text-[10px] text-slate-500 block">
                    Arrivals before <strong>{defaultCheckInTime}</strong> will trigger Early Check-In detection.
                  </span>
                </div>

                <div className="space-y-1">
                  <label className="text-luxury-brown-700 font-bold block">
                    Standard Check-Out Time (12-Hour AM / PM)
                  </label>
                  <TimePicker12h
                    value={defaultCheckOutTime}
                    onChange={(display12h) => setDefaultCheckOutTime(display12h)}
                    title="Standard Hotel Check-Out Time"
                    className="w-full py-1 px-2.5 !border-luxury-brown-200 bg-white"
                  />
                  <span className="text-[10px] text-slate-500 block">
                    Default departure time pre-filled on new reservations &amp; check-ins.
                  </span>
                </div>
              </div>

              {/* ⚡ EARLY CHECK-IN PRICING RULES */}
              <div className="bg-gradient-to-br from-[#FFFDF7] via-[#FDF8EC] to-[#FAF1DC] p-4 rounded-2xl border border-[#DFC07A] space-y-3.5 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div>
                    <span className="font-serif font-bold text-[#263449] text-sm flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-[color:var(--ds-accent,#C49A3A)]" /> Early Check-In Time &amp; Pricing Rules
                    </span>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Set per-hour or fixed surcharge when a guest arrives before Standard Check-In Time ({defaultCheckInTime}).
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-[#E5D2A6] cursor-pointer shadow-2xs">
                    <input
                      type="checkbox"
                      checked={earlyCheckInEnabled}
                      onChange={e => setEarlyCheckInEnabled(e.target.checked)}
                      className="w-4 h-4 accent-[color:var(--ds-accent,#C49A3A)] cursor-pointer"
                    />
                    <span className="text-xs font-bold text-[#263449]">
                      {earlyCheckInEnabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </label>
                </div>

                {earlyCheckInEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-mono uppercase font-bold text-[#7A5915] block">
                        Charge Calculation Mode
                      </label>
                      <div className="grid grid-cols-2 gap-1.5 bg-white p-1 rounded-xl border border-[#E5D2A6]">
                        <button
                          type="button"
                          onClick={() => setEarlyCheckInType('hourly')}
                          className={`py-1.5 px-2.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                            earlyCheckInType === 'hourly'
                              ? 'bg-[#FDF6E3] text-[#7A5915] border border-[color:var(--ds-accent,#C49A3A)]'
                              : 'text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          Per Hour (₹/hr)
                        </button>
                        <button
                          type="button"
                          onClick={() => setEarlyCheckInType('fixed')}
                          className={`py-1.5 px-2.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                            earlyCheckInType === 'fixed'
                              ? 'bg-[#FDF6E3] text-[#7A5915] border border-[color:var(--ds-accent,#C49A3A)]'
                              : 'text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          Fixed Flat (₹)
                        </button>
                      </div>
                    </div>

                    {earlyCheckInType === 'hourly' ? (
                      <div className="space-y-1">
                        <label className="text-[10.5px] font-mono uppercase font-bold text-[#7A5915] block">
                          Early Check-In Rate (₹ / Hour) *
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={earlyCheckInHourlyRate === 0 ? '' : String(earlyCheckInHourlyRate)}
                          placeholder="0"
                          onFocus={e => e.currentTarget.select()}
                          onChange={e => {
                            const d = e.target.value.replace(/[^0-9]/g, '');
                            setEarlyCheckInHourlyRate(d === '' ? 0 : parseInt(d, 10));
                          }}
                          className="w-full px-3 py-2 bg-white border border-[#DFC07A] rounded-xl text-xs font-mono font-extrabold text-[#1F2937] focus:outline-none focus:border-[color:var(--ds-accent,#C49A3A)]"
                        />
                        <span className="text-[10px] text-slate-500 block">
                          Default ₹0 • Current rate: ₹{earlyCheckInHourlyRate.toLocaleString('en-IN')}/hr (editable at check-in)
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <label className="text-[10.5px] font-mono uppercase font-bold text-[#7A5915] block">
                          Fixed Early Check-In Charge (₹) *
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={earlyCheckInFixedRate === 0 ? '' : String(earlyCheckInFixedRate)}
                          placeholder="0"
                          onFocus={e => e.currentTarget.select()}
                          onChange={e => {
                            const d = e.target.value.replace(/[^0-9]/g, '');
                            setEarlyCheckInFixedRate(d === '' ? 0 : parseInt(d, 10));
                          }}
                          className="w-full px-3 py-2 bg-white border border-[#DFC07A] rounded-xl text-xs font-mono font-extrabold text-[#1F2937] focus:outline-none focus:border-[color:var(--ds-accent,#C49A3A)]"
                        />
                        <span className="text-[10px] text-slate-500 block">
                          Default ₹0 • Flat ₹{earlyCheckInFixedRate.toLocaleString('en-IN')} surcharge for early arrival (editable at check-in)
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="bg-luxury-beige-50 p-4 rounded-xl space-y-3 border border-luxury-brown-200">
                <span className="font-serif font-bold text-luxury-brown-950 text-sm block">Automated Status Workflow Rules</span>

                <div className="flex items-center gap-3">
                  <input
                    type="checkbox" id="chkDirty"
                    checked={autoMarkDirtyOnCheckout}
                    onChange={e => setAutoMarkDirtyOnCheckout(e.target.checked)}
                    className="rounded text-luxury-gold-500 focus:ring-0"
                  />
                  <label htmlFor="chkDirty" className="text-luxury-brown-800 font-medium cursor-pointer">
                    Automatically change room status to <strong className="text-amber-800 font-mono">Dirty</strong> upon guest check-out
                  </label>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="checkbox" id="chkInspect"
                    checked={requireInspectionToClean}
                    onChange={e => setRequireInspectionToClean(e.target.checked)}
                    className="rounded text-luxury-gold-500 focus:ring-0"
                  />
                  <label htmlFor="chkInspect" className="text-luxury-brown-800 font-medium cursor-pointer">
                    Require Housekeeping Supervisor inspection before marking room <strong className="text-emerald-800 font-mono">Available</strong>
                  </label>
                </div>
              </div>

              {/* 🕒 BACK-DATED CHECK-IN & PAST-TIME ENTRY POLICY */}
              <div className="bg-gradient-to-r from-amber-50/70 via-stone-50 to-amber-50/40 p-4 rounded-xl space-y-3 border border-luxury-gold-200/80 shadow-xs">
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="font-serif font-bold text-luxury-brown-950 text-sm flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-luxury-gold-600" /> Back-Dated & Past-Time Check-In Policy
                    </span>
                    <p className="text-[11px] text-luxury-brown-600">
                      Enable front desk receptionists to select past arrival dates and retrospective arrival times on check-in & booking forms.
                    </p>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase shrink-0 ${
                    allowBackDatedCheckIn
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      : 'bg-slate-100 text-slate-600 border border-slate-300'
                  }`}>
                    {allowBackDatedCheckIn ? '● Active' : '○ Disabled'}
                  </span>
                </div>

                <div className="flex items-start gap-3 pt-1">
                  <input
                    type="checkbox"
                    id="chkAllowBackDated"
                    checked={allowBackDatedCheckIn}
                    onChange={e => setAllowBackDatedCheckIn(e.target.checked)}
                    className="mt-0.5 rounded text-luxury-gold-600 focus:ring-0 w-4 h-4 cursor-pointer"
                  />
                  <label htmlFor="chkAllowBackDated" className="text-luxury-brown-900 font-medium cursor-pointer text-xs">
                    <strong>Allow Back-Date & Back-Time Check-In Entries</strong>
                    <span className="block text-[11px] text-luxury-brown-500 mt-0.5 font-normal">
                      When checked, the arrival date picker unlocks past dates (before today) and the arrival time picker allows past timestamps for retrospective guest arrival logging.
                    </span>
                  </label>
                </div>
              </div>

              {/* 🍽️ BACK-DATED FOOD BILLING & RESTAURANT ENTRY POLICY */}
              <div className="bg-gradient-to-r from-amber-50/70 via-stone-50 to-amber-50/40 p-4 rounded-xl space-y-3 border border-luxury-gold-200/80 shadow-xs">
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="font-serif font-bold text-luxury-brown-950 text-sm flex items-center gap-1.5">
                      <Utensils className="w-4 h-4 text-luxury-gold-600" /> Back-Dated & Past-Time Food Bill Policy
                    </span>
                    <p className="text-[11px] text-luxury-brown-600">
                      Enable restaurant, room service, and POS billing staff to enter past order dates & times for retroactive food billing.
                    </p>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase shrink-0 ${
                    allowBackDatedFoodBill
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      : 'bg-slate-100 text-slate-600 border border-slate-300'
                  }`}>
                    {allowBackDatedFoodBill ? '● Active' : '○ Disabled'}
                  </span>
                </div>

                <div className="flex items-start gap-3 pt-1">
                  <input
                    type="checkbox"
                    id="chkAllowBackDatedFood"
                    checked={allowBackDatedFoodBill}
                    onChange={e => setAllowBackDatedFoodBill(e.target.checked)}
                    className="mt-0.5 rounded text-luxury-gold-600 focus:ring-0 w-4 h-4 cursor-pointer"
                  />
                  <label htmlFor="chkAllowBackDatedFood" className="text-luxury-brown-900 font-medium cursor-pointer text-xs">
                    <strong>Allow Back-Date & Back-Time Food Bill Entries</strong>
                    <span className="block text-[11px] text-luxury-brown-500 mt-0.5 font-normal">
                      When checked, POS and food billing forms unlock past dates and times so staff can log previous room service and restaurant orders.
                    </span>
                  </label>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-luxury-brown-700 font-bold block">Overbooking Protection Margin (%)</label>
                <input
                  type="number" min="0" max="20"
                  value={overbookingLimitPercent}
                  onChange={e => setOverbookingLimitPercent(Number(e.target.value))}
                  className="w-full bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl p-2.5 text-luxury-brown-950 font-mono"
                />
                <span className="text-[10px] text-luxury-brown-400 block">Set to 0% for strict zero-overbooking safety in PMS.</span>
              </div>

              <div className="pt-2 border-t border-luxury-brown-100 flex justify-end">
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-gradient-to-r from-[#D4A745] to-[#BE8F2E] hover:from-[#C49837] hover:to-[#A87D24] text-white font-extrabold text-xs rounded-xl shadow-sm transition-all cursor-pointer"
                >
                  Save Module Settings
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
{/* --- ADD/EDIT ROOM MODAL FORM (Single + Range + Bulk Multi-Floor) --- */}
    </>
  );
};
