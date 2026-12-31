import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { type FunctionMenuCategory, type FunctionPackage } from '@directstay/shared/banquet/functionMenu';

/**
 * Tick the dishes the guest wants, category-wise, with an optional note per dish (e.g. "2 pc").
 * Categories of the wrong diet are hidden for a Veg menu; package limits are shown next to each category.
 */
export default function FunctionMenuPicker({
  menu,
  menuType,
  pkg,
  picked,
  notes,
  onToggle,
  onNote,
}: {
  menu: FunctionMenuCategory[];
  menuType: string;
  pkg: FunctionPackage | null;
  picked: Record<string, boolean>;
  notes: Record<string, string>;
  onToggle: (itemId: string, on: boolean) => void;
  onNote: (itemId: string, note: string) => void;
}) {
  const [q, setQ] = useState('');
  const [onlyPicked, setOnlyPicked] = useState(false);
  const query = q.trim().toLowerCase();
  const cats = useMemo(
    () =>
      menu
        .filter((c) => !(menuType === 'Veg' && c.diet === 'nonveg'))
        .map((c) => ({
          ...c,
          items: c.items.filter((it) => (it.active || picked[it.id]) && (!query || it.name.toLowerCase().includes(query)) && (!onlyPicked || picked[it.id])),
        }))
        .filter((c) => c.items.length > 0),
    [menu, menuType, picked, query, onlyPicked]
  );
  const total = menu.reduce((s, c) => s + c.items.filter((it) => picked[it.id]).length, 0);

  return (
    <div className="space-y-2" id="function-menu-picker">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
          <input className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-sm" placeholder="Search dish…" value={q} onChange={(e) => setQ(e.target.value)} data-testid="function-menu-search" />
        </div>
        <label className="flex items-center gap-1 font-bold text-slate-600">
          <input type="checkbox" checked={onlyPicked} onChange={(e) => setOnlyPicked(e.target.checked)} /> Show ticked only
        </label>
        <span className="px-2 py-1 rounded-lg bg-slate-900 text-amber-400 font-bold" data-testid="function-menu-count">{total} items ticked</span>
      </div>
      <div className="grid sm:grid-cols-2 gap-2 max-h-[42vh] overflow-y-auto pr-1">
        {cats.length === 0 && <div className="text-slate-400 p-4">No dish matches. Add dishes in Function Menu.</div>}
        {cats.map((c) => {
          const count = menu.find((m) => m.id === c.id)?.items.filter((it) => picked[it.id]).length || 0;
          const limit = pkg && !c.complimentary ? pkg.limits[c.id] || 0 : 0;
          const over = limit > 0 && count > limit;
          return (
            <div key={c.id} className={`rounded-xl border p-2 ${over ? 'border-rose-300 bg-rose-50/40' : 'border-slate-200 bg-white'}`} data-pick-category={c.name}>
              <div className="flex items-center justify-between mb-1">
                <span className="font-extrabold text-slate-800 uppercase tracking-wide text-[11px]">
                  {c.name}
                  {c.diet === 'nonveg' && <span className="ml-1 text-rose-600">●</span>}
                  {c.complimentary && <span className="ml-1 text-emerald-700 normal-case">(free)</span>}
                </span>
                <span className={`text-[10px] font-bold ${over ? 'text-rose-700' : 'text-slate-500'}`}>{limit ? `${count}/${limit}` : count ? `${count} ticked` : ''}</span>
              </div>
              {c.items.map((it) => (
                <div key={it.id} className="flex items-center gap-2 py-0.5">
                  <label className="flex items-center gap-2 flex-1 cursor-pointer">
                    <input type="checkbox" checked={Boolean(picked[it.id])} onChange={(e) => onToggle(it.id, e.target.checked)} data-pick-item={it.name} />
                    <span className={picked[it.id] ? 'font-bold text-slate-900' : 'text-slate-700'}>{it.name}</span>
                  </label>
                  {picked[it.id] && (
                    <input className="w-20 px-1.5 py-0.5 rounded border border-slate-200 text-[11px]" placeholder="note/qty" value={notes[it.id] || ''} onChange={(e) => onNote(it.id, e.target.value)} data-item-note={it.name} />
                  )}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
