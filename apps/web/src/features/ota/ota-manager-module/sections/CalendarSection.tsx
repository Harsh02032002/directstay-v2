import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Layers, ListChecks, Plus, RefreshCw, Send, Trash2, X } from 'lucide-react';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import {
  DEFAULT_RATE_PLANS,
  RATE_FIELDS,
  addDaysYmd,
  isRatePlansRow,
  isYmd,
  normalisePlanCode,
  weekdayOf,
  type RateField,
  type RatePlanDef,
} from '@directstay/shared/ota/rateCalendar';
import { useOtaManagerModule } from '../context';

const FIELD_LABEL: Record<RateField, string> = { base: 'Base Rate', extraAdult: 'Extra Adult', extraChild: 'Extra Child' };
const WEEKDAYS = [
  { n: 1, l: 'Mon' },
  { n: 2, l: 'Tue' },
  { n: 3, l: 'Wed' },
  { n: 4, l: 'Thu' },
  { n: 5, l: 'Fri' },
  { n: 6, l: 'Sat' },
  { n: 0, l: 'Sun' },
];
const weekdayShort = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' });
const dayNum = (ymd: string) => Number(ymd.slice(8, 10));
const monthShort = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' });
const dayMonth = (ymd: string) => `${dayNum(ymd)} ${monthShort(ymd)}`;
const inr = (v: number) => `₹${Math.round(v).toLocaleString('en-IN')}`;
const sameCat = (a: unknown, b: unknown) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
const isWeekend = (ymd: string) => weekdayOf(ymd) === 0 || weekdayOf(ymd) === 6;

interface DayCell {
  date: string;
  availableRooms: number;
  bookedRooms: number;
  stopSell: boolean;
}
interface CatRow {
  categoryName: string;
  totalRooms: number;
  basePrice?: number;
  daily: DayCell[];
}
interface EditCell {
  cat: string;
  plan: string;
  field: RateField;
  date: string;
}

/** Standard OTA rate of a category on a date when the calendar has none: date override, weekday/weekend rate, room rate. */
function standardRate(rules: any[], cat: string, fallback: number, date: string): number {
  const rule = rules.find((r) => sameCat(r?.pmsCategoryName, cat));
  if (!rule) return fallback;
  const ov = (Array.isArray(rule.seasonalOverrides) ? rule.seasonalOverrides : []).find(
    (o: any) => o && o.startDate <= date && o.endDate >= date && Number(o.price) > 0
  );
  if (ov) return Number(ov.price);
  const r = Number(isWeekend(date) ? rule.weekendRate || rule.otaBasePrice : rule.weekdayRate || rule.otaBasePrice);
  return r > 0 ? r : fallback;
}

/**
 * Channel Manager rate calendar (like a "Set Pricing" grid): dates across, and for every room category the rooms
 * left, Stop Sell, and the Base / Extra Adult / Extra Child rate of each meal plan. Click a box to change one date;
 * Bulk Update changes a date range on chosen weekdays. Rates go to the OTAs with "Push to OTAs".
 */
export const CalendarSection: React.FC = () => {
  const {
    activeSubTab,
    selectedHotelId,
    getAuthHeaders,
    assetGroups,
    rooms,
    setBanner,
    handleExecutePush,
    isPushing,
    fetchOtaState,
  } = useOtaManagerModule();

  const today = getTodayIst();
  const [startDate, setStartDate] = useState(today);
  const [days, setDays] = useState(30);
  const [catFilter, setCatFilter] = useState('all');
  const [matrix, setMatrix] = useState<{ dates: string[]; dateWiseByCategory: CatRow[] } | null>(null);
  const [allocs, setAllocs] = useState<any[]>([]);
  const [rules, setRules] = useState<any[]>([]);
  const [plans, setPlans] = useState<RatePlanDef[]>(DEFAULT_RATE_PLANS);
  const [shownPlans, setShownPlans] = useState<string[]>(['EP', 'CP']);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [edit, setEdit] = useState<EditCell | null>(null);
  const [editText, setEditText] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false);

  const load = useCallback(async () => {
    if (!selectedHotelId) return;
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch(
        `/api/ota/state?hotelId=${encodeURIComponent(selectedHotelId)}&startDate=${startDate}&days=${days}`,
        { headers: getAuthHeaders() }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Could not load the rate calendar.');
      setMatrix(json.inventoryMatrix || null);
      setAllocs(Array.isArray(json.inventoryAllocations) ? json.inventoryAllocations : []);
      setRules(Array.isArray(json.rateRules) ? json.rateRules : []);
      if (Array.isArray(json.ratePlans) && json.ratePlans.length) setPlans(json.ratePlans);
    } catch (err: any) {
      setLoadError(err?.message || 'Could not load the rate calendar. Check your connection.');
    } finally {
      setLoading(false);
    }
  }, [selectedHotelId, startDate, days, getAuthHeaders]);

  useEffect(() => {
    if (activeSubTab === 'calendar') load();
  }, [activeSubTab, load]);

  const dates = useMemo(
    () => (matrix?.dates?.length ? matrix.dates : Array.from({ length: days }, (_, i) => addDaysYmd(startDate, i))),
    [matrix, days, startDate]
  );
  const allRows: CatRow[] = matrix?.dateWiseByCategory || [];
  const shownRows = catFilter === 'all' ? allRows : allRows.filter((c) => c.categoryName === catFilter);

  // Calendar rows of this hotel by "category|date" (channel ALL only).
  const cellRows = useMemo(() => {
    const m = new Map<string, any>();
    for (const a of allocs) {
      if (!a || isRatePlansRow(a) || (a.channelId || 'ALL') !== 'ALL') continue;
      m.set(`${String(a.pmsCategoryName || '').trim().toLowerCase()}|${a.date}`, a);
    }
    return m;
  }, [allocs]);
  const rowOf = (cat: string, date: string) => cellRows.get(`${cat.trim().toLowerCase()}|${date}`);

  const roomRateOf = useCallback(
    (cat: CatRow) =>
      Number(assetGroups.find((g: any) => sameCat(g.name, cat.categoryName))?.basePrice) ||
      Number(rooms.find((r: any) => sameCat(r.category, cat.categoryName))?.rate) ||
      Number(cat.basePrice) ||
      0,
    [assetGroups, rooms]
  );

  const post = async (body: Record<string, unknown>) => {
    const res = await fetch('/api/ota/rate-calendar', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ hotelId: selectedHotelId, ...body }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) throw new Error(data?.error || 'Could not save.');
    return data;
  };

  const startEdit = (cell: EditCell, current: number | undefined) => {
    setEdit(cell);
    setEditText(current && current > 0 ? String(current) : '');
  };

  const saveEdit = async () => {
    if (!edit) return;
    const cell = edit;
    const text = editText.trim();
    setEdit(null);
    if (!text) return;
    const n = Number(text);
    if (!Number.isFinite(n) || n < 0 || (cell.field === 'base' && n <= 0)) {
      setBanner({ type: 'error', message: cell.field === 'base' ? 'Base rate must be above ₹0.' : 'Enter ₹0 or more.' });
      return;
    }
    const key = `${cell.cat}|${cell.plan}|${cell.field}|${cell.date}`;
    setBusyKey(key);
    try {
      await post({
        categories: [cell.cat],
        planCode: cell.plan,
        startDate: cell.date,
        endDate: cell.date,
        values: { [cell.field]: n },
      });
      setBanner({
        type: 'success',
        message: `${cell.cat} ${cell.plan} ${FIELD_LABEL[cell.field]} on ${dayMonth(cell.date)} set to ${inr(n)}. Press "Push to OTAs" to send it.`,
      });
      await load();
    } catch (err: any) {
      setBanner({ type: 'error', message: err?.message || 'Could not save the rate.' });
    } finally {
      setBusyKey('');
    }
  };

  const toggleStop = async (cat: string, date: string, stop: boolean) => {
    const key = `${cat}|stop|${date}`;
    setBusyKey(key);
    try {
      await post({ categories: [cat], startDate: date, endDate: date, stopSell: stop });
      setBanner({ type: stop ? 'info' : 'success', message: `${cat}: ${stop ? 'Stop Sell on' : 'open for sale'} for ${dayMonth(date)}.` });
      await Promise.all([load(), fetchOtaState()]);
    } catch (err: any) {
      setBanner({ type: 'error', message: err?.message || 'Could not change Stop Sell.' });
    } finally {
      setBusyKey('');
    }
  };

  const move = (n: number) => {
    setEdit(null);
    setStartDate((s) => addDaysYmd(isYmd(s) ? s : today, n));
  };

  if (activeSubTab !== 'calendar') return null;

  const planList = plans.filter((p) => shownPlans.includes(p.code));
  const rangeLabel = dates.length ? `${dayMonth(dates[0])} – ${dayMonth(dates[dates.length - 1])} ${dates[dates.length - 1].slice(0, 4)}` : '';

  const dateCellCls = (d: string) => (d === today ? 'bg-amber-50' : isWeekend(d) ? 'bg-slate-50' : '');

  return (
    <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4" data-testid="ota-calendar">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-amber-600" /> Rate Calendar
          </h3>
          <p className="text-xs text-slate-500">
            OTA rates by date, room category and meal plan. Click a box to change one date, or use Bulk Update for a date range. Rooms left come from your bookings, blocks and maintenance.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setPlansOpen(true)} data-testid="ota-calendar-plans" className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-black text-xs flex items-center gap-1.5">
            <ListChecks className="w-3.5 h-3.5" /> Plans
          </button>
          <button type="button" onClick={() => setBulkOpen(true)} data-testid="ota-calendar-bulk" className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-xs flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" /> Bulk Update
          </button>
          <button type="button" onClick={handleExecutePush} disabled={isPushing} data-testid="ota-calendar-push" className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs flex items-center gap-1.5 disabled:opacity-60">
            <Send className={`w-3.5 h-3.5 ${isPushing ? 'animate-bounce' : ''}`} /> {isPushing ? 'Pushing…' : 'Push to OTAs'}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-2.5 text-xs">
        <label className="flex flex-col gap-1 font-bold text-slate-600">
          From date
          <input
            type="date"
            value={startDate}
            onChange={(e) => isYmd(e.target.value) && (setEdit(null), setStartDate(e.target.value))}
            data-testid="ota-calendar-start"
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-slate-900"
          />
        </label>
        <label className="flex flex-col gap-1 font-bold text-slate-600">
          Show
          <select value={days} onChange={(e) => (setEdit(null), setDays(Number(e.target.value)))} data-testid="ota-calendar-days" className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-slate-900">
            <option value={7}>7 days</option>
            <option value={14}>14 days</option>
            <option value={30}>30 days</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 font-bold text-slate-600">
          Room category
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} data-testid="ota-calendar-category" className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-slate-900">
            <option value="all">All categories</option>
            {allRows.map((c) => (
              <option key={c.categoryName} value={c.categoryName}>
                {c.categoryName}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => move(-days)} className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50" aria-label="Previous dates" data-testid="ota-calendar-prev">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => (setEdit(null), setStartDate(today))} className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-bold">
            Today
          </button>
          <button type="button" onClick={() => move(days)} className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50" aria-label="Next dates" data-testid="ota-calendar-next">
            <ChevronRight className="w-4 h-4" />
          </button>
          <button type="button" onClick={load} disabled={loading} className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50" aria-label="Reload">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-bold text-slate-600 mr-0.5">Plans shown:</span>
          {plans.map((p) => {
            const on = shownPlans.includes(p.code);
            return (
              <button
                key={p.code}
                type="button"
                title={p.name}
                data-testid={`ota-calendar-show-${p.code}`}
                onClick={() => setShownPlans((s) => (on ? s.filter((x) => x !== p.code) : [...s, p.code]))}
                className={`px-2.5 py-1 rounded-lg border font-black ${on ? 'bg-slate-900 text-amber-300 border-slate-900' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'}`}
              >
                {p.code}
              </button>
            );
          })}
        </div>
      </div>

      {loadError && <p className="text-xs font-bold text-rose-700">{loadError}</p>}

      {/* Grid */}
      <div className="overflow-x-auto border border-slate-200 rounded-xl">
        <table className="text-[11px] border-collapse min-w-full">
          <thead>
            <tr className="border-b border-slate-200">
              <th className="p-2 text-left sticky left-0 bg-white z-20 min-w-[150px] border-r border-slate-200 font-bold text-slate-500">{rangeLabel}</th>
              {dates.map((d) => (
                <th key={d} className={`px-1 py-1.5 text-center min-w-[64px] ${d === today ? 'bg-amber-500 text-slate-950' : isWeekend(d) ? 'bg-slate-200 text-slate-700' : 'text-slate-700'}`}>
                  <div className="text-[10px] font-bold uppercase">{weekdayShort(d)}</div>
                  <div className="text-sm font-black leading-none">{dayNum(d)}</div>
                  <div className="text-[9.5px] font-bold uppercase">{monthShort(d)}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shownRows.length === 0 ? (
              <tr>
                <td colSpan={dates.length + 1} className="p-6 text-center text-slate-400">
                  {loading ? 'Loading…' : 'No room categories yet. Add rooms in Property Setup → Rooms & Category.'}
                </td>
              </tr>
            ) : (
              shownRows.map((cat) => {
                const roomRate = roomRateOf(cat);
                return (
                  <React.Fragment key={cat.categoryName}>
                    <tr className="bg-slate-100 border-t-2 border-slate-300">
                      <td className="p-2 sticky left-0 bg-slate-100 z-10 border-r border-slate-200">
                        <div className="font-black text-[13px] text-slate-900">{cat.categoryName}</div>
                        <div className="text-[10px] text-slate-500">{cat.totalRooms} rooms · room rate {roomRate ? inr(roomRate) : '—'}</div>
                      </td>
                      {dates.map((d) => (
                        <td key={d} className="bg-slate-100" />
                      ))}
                    </tr>
                    <tr className="border-t border-slate-100">
                      <td className="px-2 py-1.5 sticky left-0 bg-white z-10 border-r border-slate-200 font-bold text-slate-600">Rooms left</td>
                      {dates.map((d) => {
                        const x = cat.daily.find((y) => y.date === d);
                        const left = Math.max(0, Number(x?.availableRooms ?? 0));
                        return (
                          <td key={d} className={`text-center font-black ${dateCellCls(d)} ${x?.stopSell ? 'text-slate-400' : left === 0 ? 'text-rose-700' : left <= 2 ? 'text-amber-700' : 'text-emerald-700'}`} title={`${x?.bookedRooms ?? 0} booked`}>
                            {left}
                          </td>
                        );
                      })}
                    </tr>
                    <tr className="border-t border-slate-100">
                      <td className="px-2 py-1.5 sticky left-0 bg-white z-10 border-r border-slate-200 font-bold text-slate-600">Stop Sell</td>
                      {dates.map((d) => {
                        const x = cat.daily.find((y) => y.date === d);
                        const stop = Boolean(x?.stopSell);
                        const busy = busyKey === `${cat.categoryName}|stop|${d}`;
                        return (
                          <td key={d} className={`p-0.5 text-center ${dateCellCls(d)}`}>
                            <button
                              type="button"
                              disabled={Boolean(busyKey)}
                              onClick={() => toggleStop(cat.categoryName, d, !stop)}
                              data-testid={`ota-cal-stop-${cat.categoryName}-${d}`}
                              title={stop ? 'Stop Sell is on. Click to open for sale.' : 'Click to stop selling this date on OTAs.'}
                              className={`w-full rounded px-1 py-1 font-black text-[10px] ${stop ? 'bg-rose-600 text-white hover:bg-rose-700' : 'text-slate-300 hover:bg-rose-50 hover:text-rose-600'}`}
                            >
                              {busy ? '…' : stop ? 'STOP' : 'Open'}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                    {planList.map((plan) => (
                      <React.Fragment key={plan.code}>
                        <tr className="border-t border-slate-200 bg-sky-50/60">
                          <td className="px-2 py-1 sticky left-0 bg-sky-50 z-10 border-r border-slate-200 font-black text-sky-900" title={plan.name}>
                            {plan.code} <span className="font-semibold text-sky-700 text-[10px]">{plan.name}</span>
                          </td>
                          {dates.map((d) => (
                            <td key={d} className="bg-sky-50/60" />
                          ))}
                        </tr>
                        {RATE_FIELDS.map((field) => (
                          <tr key={field} className="border-t border-slate-100">
                            <td className="px-2 py-1 pl-4 sticky left-0 bg-white z-10 border-r border-slate-200 text-slate-600">{FIELD_LABEL[field]}</td>
                            {dates.map((d) => {
                              const saved = Number(rowOf(cat.categoryName, d)?.rates?.[plan.code]?.[field]);
                              const has = Number.isFinite(saved) && saved > 0;
                              const std = field === 'base' ? standardRate(rules, cat.categoryName, roomRate, d) : 0;
                              const shown = has ? saved : std;
                              const isEditing = edit && edit.cat === cat.categoryName && edit.plan === plan.code && edit.field === field && edit.date === d;
                              const busy = busyKey === `${cat.categoryName}|${plan.code}|${field}|${d}`;
                              return (
                                <td key={d} className={`p-0.5 text-center ${dateCellCls(d)}`}>
                                  {isEditing ? (
                                    <input
                                      autoFocus
                                      type="number"
                                      min={0}
                                      value={editText}
                                      onChange={(e) => setEditText(e.target.value)}
                                      onBlur={saveEdit}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                                        if (e.key === 'Escape') setEdit(null);
                                      }}
                                      data-testid="ota-cal-input"
                                      className="w-[60px] px-1 py-0.5 rounded border border-amber-500 text-[11px] font-bold text-center"
                                    />
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={Boolean(busyKey)}
                                      onClick={() => startEdit({ cat: cat.categoryName, plan: plan.code, field, date: d }, shown)}
                                      data-testid={`ota-cal-${cat.categoryName}-${plan.code}-${field}-${d}`}
                                      title={has ? `Set on the calendar: ${inr(saved)}` : shown ? `Not set for ${plan.code}: OTAs get the standard rate ${inr(shown)}` : 'Not set'}
                                      className={`w-full rounded px-0.5 py-1 hover:ring-1 hover:ring-amber-400 ${has ? 'font-black text-slate-900' : 'text-slate-400'}`}
                                    >
                                      {busy ? '…' : shown > 0 ? inr(shown) : '—'}
                                    </button>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </React.Fragment>
                    ))}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <p className="text-[10.5px] text-slate-500">
        Bold rates are set on this calendar. Grey rates are not set for that plan: the OTAs get the standard rate (Rate &amp; Restrictions tab, else the room rate). Front desk bills do not change.
      </p>

      {bulkOpen && (
        <BulkUpdateModal
          categories={allRows.map((c) => c.categoryName)}
          plans={plans}
          defaultFrom={dates[0] || today}
          defaultTo={dates[dates.length - 1] || today}
          onClose={() => setBulkOpen(false)}
          onApply={async (body, summary) => {
            await post(body);
            setBanner({ type: 'success', message: `${summary} Press "Push to OTAs" to send it.` });
            setBulkOpen(false);
            await Promise.all([load(), fetchOtaState()]);
          }}
        />
      )}
      {plansOpen && (
        <PlansModal
          plans={plans}
          onClose={() => setPlansOpen(false)}
          onSave={async (custom) => {
            const res = await fetch('/api/ota/rate-plans', {
              method: 'POST',
              headers: getAuthHeaders(),
              body: JSON.stringify({ hotelId: selectedHotelId, plans: custom }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data?.success) throw new Error(data?.error || 'Could not save the plans.');
            if (Array.isArray(data.ratePlans)) setPlans(data.ratePlans);
            setBanner({ type: 'success', message: 'Plans saved.' });
            setPlansOpen(false);
          }}
        />
      )}
    </div>
  );
};

const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; testId: string }> = ({ title, onClose, children, testId }) => (
  <div className="fixed inset-0 z-[80] bg-slate-900/50 flex items-center justify-center p-3" onClick={onClose}>
    <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()} data-testid={testId}>
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
        <h4 className="font-black text-slate-900">{title}</h4>
        <button type="button" onClick={onClose} className="p-1 rounded hover:bg-slate-100" aria-label="Close">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-5 space-y-4 text-xs">{children}</div>
    </div>
  </div>
);

const chip = (on: boolean) =>
  `px-3 py-1.5 rounded-lg border font-bold ${on ? 'bg-slate-900 text-amber-300 border-slate-900' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'}`;

const BulkUpdateModal: React.FC<{
  categories: string[];
  plans: RatePlanDef[];
  defaultFrom: string;
  defaultTo: string;
  onClose: () => void;
  onApply: (body: Record<string, unknown>, summary: string) => Promise<void>;
}> = ({ categories, plans, defaultFrom, defaultTo, onClose, onApply }) => {
  const [cats, setCats] = useState<string[]>(categories.slice(0, 1));
  const [plan, setPlan] = useState(plans[0]?.code || 'EP');
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [weekdays, setWeekdays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [use, setUse] = useState<Record<RateField, boolean>>({ base: true, extraAdult: false, extraChild: false });
  const [vals, setVals] = useState<Record<RateField, string>>({ base: '', extraAdult: '', extraChild: '' });
  const [useStop, setUseStop] = useState(false);
  const [stop, setStop] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const apply = async () => {
    setError('');
    if (!cats.length) return setError('Choose at least one room category.');
    if (!isYmd(from) || !isYmd(to) || to < from) return setError('Enter a valid From and To date.');
    if (!weekdays.length) return setError('Choose at least one day of the week.');
    const values: Record<string, number> = {};
    for (const f of RATE_FIELDS) {
      if (!use[f]) continue;
      const n = Number(vals[f]);
      if (vals[f].trim() === '' || !Number.isFinite(n) || n < 0 || (f === 'base' && n <= 0)) {
        return setError(`${FIELD_LABEL[f]}: enter an amount${f === 'base' ? ' above ₹0' : ''}.`);
      }
      values[f] = n;
    }
    if (!Object.keys(values).length && !useStop) return setError('Tick at least one thing to change.');
    setSaving(true);
    try {
      const allDays = weekdays.length === 7;
      const parts = [
        `${cats.join(', ')}: ${dayMonth(from)} – ${dayMonth(to)}${allDays ? '' : ` (${WEEKDAYS.filter((w) => weekdays.includes(w.n)).map((w) => w.l).join('/')})`}`,
      ];
      if (Object.keys(values).length) parts.push(`${plan} ${Object.entries(values).map(([k, v]) => `${FIELD_LABEL[k as RateField]} ${inr(v)}`).join(', ')}`);
      if (useStop) parts.push(stop ? 'Stop Sell on' : 'open for sale');
      await onApply(
        {
          categories: cats,
          planCode: Object.keys(values).length ? plan : undefined,
          startDate: from,
          endDate: to,
          weekdays: allDays ? [] : weekdays,
          values,
          ...(useStop ? { stopSell: stop } : {}),
        },
        `${parts.join('. ')}.`
      );
    } catch (err: any) {
      setError(err?.message || 'Could not apply the update.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Bulk Update" onClose={onClose} testId="ota-bulk-modal">
      <div className="space-y-1.5">
        <p className="font-black text-slate-700">Room category</p>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button key={c} type="button" data-testid={`ota-bulk-cat-${c}`} onClick={() => setCats((s) => (s.includes(c) ? s.filter((x) => x !== c) : [...s, c]))} className={chip(cats.includes(c))}>
              {c}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-1.5">
        <p className="font-black text-slate-700">Meal plan</p>
        <div className="flex flex-wrap gap-1.5">
          {plans.map((p) => (
            <button key={p.code} type="button" title={p.name} data-testid={`ota-bulk-plan-${p.code}`} onClick={() => setPlan(p.code)} className={chip(plan === p.code)}>
              {p.code}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 font-black text-slate-700">
          From
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} data-testid="ota-bulk-from" className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold" />
        </label>
        <label className="flex flex-col gap-1 font-black text-slate-700">
          To
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} data-testid="ota-bulk-to" className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold" />
        </label>
      </div>
      <div className="space-y-1.5">
        <p className="font-black text-slate-700">Days of the week</p>
        <div className="flex flex-wrap gap-1.5">
          {WEEKDAYS.map((w) => (
            <button key={w.n} type="button" data-testid={`ota-bulk-day-${w.l}`} onClick={() => setWeekdays((s) => (s.includes(w.n) ? s.filter((x) => x !== w.n) : [...s, w.n]))} className={chip(weekdays.includes(w.n))}>
              {w.l}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-2 p-3 rounded-xl border border-slate-200 bg-slate-50">
        {RATE_FIELDS.map((f) => (
          <div key={f} className="flex items-center gap-2">
            <label className="flex items-center gap-2 w-32 font-black text-slate-700">
              <input type="checkbox" checked={use[f]} onChange={(e) => setUse((s) => ({ ...s, [f]: e.target.checked }))} data-testid={`ota-bulk-use-${f}`} />
              {FIELD_LABEL[f]}
            </label>
            <input
              type="number"
              min={0}
              disabled={!use[f]}
              value={vals[f]}
              onChange={(e) => setVals((s) => ({ ...s, [f]: e.target.value }))}
              placeholder="₹"
              data-testid={`ota-bulk-${f}`}
              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold disabled:bg-slate-100"
            />
          </div>
        ))}
        <div className="flex items-center gap-2 pt-1 border-t border-slate-200">
          <label className="flex items-center gap-2 w-32 font-black text-slate-700">
            <input type="checkbox" checked={useStop} onChange={(e) => setUseStop(e.target.checked)} data-testid="ota-bulk-use-stop" />
            Stop Sell
          </label>
          <div className="flex gap-1.5">
            <button type="button" disabled={!useStop} onClick={() => setStop(true)} data-testid="ota-bulk-stop-on" className={`${chip(useStop && stop)} disabled:opacity-50`}>
              Stop selling
            </button>
            <button type="button" disabled={!useStop} onClick={() => setStop(false)} data-testid="ota-bulk-stop-off" className={`${chip(useStop && !stop)} disabled:opacity-50`}>
              Open for sale
            </button>
          </div>
        </div>
      </div>
      {error && <p className="font-bold text-rose-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-300 font-bold">
          Cancel
        </button>
        <button type="button" onClick={apply} disabled={saving} data-testid="ota-bulk-apply" className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 font-black text-slate-950 disabled:opacity-60">
          {saving ? 'Applying…' : 'Apply'}
        </button>
      </div>
    </Modal>
  );
};

const PlansModal: React.FC<{
  plans: RatePlanDef[];
  onClose: () => void;
  onSave: (custom: Array<{ code: string; name: string }>) => Promise<void>;
}> = ({ plans, onClose, onSave }) => {
  const builtInCodes = new Set(DEFAULT_RATE_PLANS.map((p) => p.code));
  const [custom, setCustom] = useState(plans.filter((p) => !builtInCodes.has(p.code)).map((p) => ({ code: p.code, name: p.name })));
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const add = () => {
    const c = normalisePlanCode(code);
    if (!c) return setError('Enter a short code, like AC.');
    if (builtInCodes.has(c) || custom.some((p) => p.code === c)) return setError(`${c} is already in the list.`);
    setCustom((s) => [...s, { code: c, name: name.trim() || c }]);
    setCode('');
    setName('');
    setError('');
  };

  return (
    <Modal title="Plans" onClose={onClose} testId="ota-plans-modal">
      <table className="w-full">
        <tbody className="divide-y divide-slate-100">
          {DEFAULT_RATE_PLANS.map((p) => (
            <tr key={p.code}>
              <td className="py-1.5 font-black w-16">{p.code}</td>
              <td className="py-1.5 text-slate-600">{p.name}</td>
              <td className="py-1.5 text-right text-[10px] text-slate-400">built in</td>
            </tr>
          ))}
          {custom.map((p) => (
            <tr key={p.code}>
              <td className="py-1.5 font-black">{p.code}</td>
              <td className="py-1.5 text-slate-600">{p.name}</td>
              <td className="py-1.5 text-right">
                <button type="button" onClick={() => setCustom((s) => s.filter((x) => x.code !== p.code))} className="p-1 rounded hover:bg-rose-50 text-rose-600" aria-label={`Remove ${p.code}`}>
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex items-end gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50">
        <label className="flex flex-col gap-1 font-black text-slate-700 w-24">
          Code
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="AC" data-testid="ota-plan-code" className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold uppercase" />
        </label>
        <label className="flex flex-col gap-1 font-black text-slate-700 flex-1">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Room with AC" data-testid="ota-plan-name" className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold" />
        </label>
        <button type="button" onClick={add} data-testid="ota-plan-add" className="px-3 py-2 rounded-lg bg-slate-900 text-amber-300 font-black flex items-center gap-1">
          <Plus className="w-3.5 h-3.5" /> Add
        </button>
      </div>
      <p className="text-[10.5px] text-slate-500">
        A plan is sent to an OTA rate plan whose code ends with the plan code (for example executive-s-ep gets EP). Set the codes in the Aiosell room mapping.
      </p>
      {error && <p className="font-bold text-rose-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-300 font-bold">
          Cancel
        </button>
        <button
          type="button"
          disabled={saving}
          data-testid="ota-plans-save"
          onClick={async () => {
            setSaving(true);
            setError('');
            try {
              await onSave(custom);
            } catch (err: any) {
              setError(err?.message || 'Could not save the plans.');
            } finally {
              setSaving(false);
            }
          }}
          className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 font-black text-slate-950 disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Save plans'}
        </button>
      </div>
    </Modal>
  );
};
