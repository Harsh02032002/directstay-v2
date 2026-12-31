import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useAppShell } from '../../app/app-shell/context';
import { showToast } from '@directstay/shared/lib/toast';
import {
  DEFAULT_FUNCTION_MENU,
  DEFAULT_FUNCTION_TERMS,
  type FunctionDiet,
  type FunctionMenuCategory,
  type FunctionPackage,
  hotelAdvancePercent,
  hotelFunctionMenu,
  hotelFunctionPackages,
  normalizeFunctionMenu,
  normalizeFunctionPackage,
} from '@directstay/shared/banquet/functionMenu';

/**
 * Function / Banquet Menu settings (only for hotels SuperAdmin switched ON): the banquet menu by
 * category, per-plate packages with item limits, and the terms printed on the Function Prospectus.
 * Everything is saved on the hotel's own record.
 */

const input = 'w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white';
const btn = 'px-3 py-2 rounded-xl font-bold text-xs disabled:opacity-50 cursor-pointer';
const inr = (n: number) => `₹${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-IN')}`;
const DIET_LABEL: Record<FunctionDiet, string> = { veg: 'Veg', nonveg: 'Non-Veg', any: 'Any' };
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export type FunctionSettingsTab = 'menu' | 'packages' | 'terms';

export default function FunctionMenuSettings({ tab, canEdit }: { tab: FunctionSettingsTab; canEdit: boolean }) {
  if (tab === 'packages') return <PackagesEditor canEdit={canEdit} />;
  if (tab === 'terms') return <TermsEditor canEdit={canEdit} />;
  return <MenuEditor canEdit={canEdit} />;
}

function useHotelSaver() {
  const shell = useAppShell();
  const hotel = useMemo(() => shell.activeHotelObj || {}, [shell.activeHotelObj]);
  const audit = (action: string, details: string) => {
    try {
      shell.handleAddAuditLogDirectly?.(action, details);
    } catch {
      /* audit is best effort */
    }
  };
  const save = (patch: Record<string, unknown>, action: string, details: string) => {
    shell.handleUpdateSingleHotel({ ...hotel, ...patch });
    audit(action, details);
  };
  return { hotel, save };
}

// ------------------------------------------------------------------ menu

function MenuEditor({ canEdit }: { canEdit: boolean }) {
  const { hotel, save } = useHotelSaver();
  const saved = useMemo(() => hotelFunctionMenu(hotel), [hotel]);
  const [menu, setMenu] = useState<FunctionMenuCategory[]>(saved);
  const [newItem, setNewItem] = useState<Record<string, string>>({});
  const [newCat, setNewCat] = useState('');
  const [newCatDiet, setNewCatDiet] = useState<FunctionDiet>('veg');
  const dirty = JSON.stringify(menu) !== JSON.stringify(saved);
  const usingStarter = !Array.isArray(hotel.functionMenu);

  const setCat = (id: string, fn: (c: FunctionMenuCategory) => FunctionMenuCategory) => setMenu((m) => m.map((c) => (c.id === id ? fn(c) : c)));
  const move = (i: number, d: number) =>
    setMenu((m) => {
      const j = i + d;
      if (j < 0 || j >= m.length) return m;
      const n = m.slice();
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });

  const addItem = (c: FunctionMenuCategory) => {
    const name = String(newItem[c.id] || '').trim();
    if (!name) return;
    if (c.items.some((it) => it.name.toLowerCase() === name.toLowerCase())) return showToast(`${name} is already in ${c.name}.`, 'error');
    setCat(c.id, (x) => ({ ...x, items: [...x.items, { id: uid('fmi'), name, active: true }] }));
    setNewItem({ ...newItem, [c.id]: '' });
  };

  const addCategory = () => {
    const name = newCat.trim();
    if (!name) return;
    if (menu.some((c) => c.name.toLowerCase() === name.toLowerCase())) return showToast(`${name} already exists.`, 'error');
    setMenu([...menu, { id: uid('fmc'), name, diet: newCatDiet, items: [] }]);
    setNewCat('');
  };

  const saveMenu = () => {
    const clean = normalizeFunctionMenu(menu);
    const count = clean.reduce((s, c) => s + c.items.length, 0);
    save({ functionMenu: clean }, 'Function Menu Updated', `${clean.length} categories, ${count} items`);
    setMenu(clean);
    showToast('Function menu saved.', 'success');
  };

  return (
    <div className="space-y-3 text-xs" id="function-menu-editor">
      <div className="flex flex-wrap items-center gap-2 bg-white p-3 rounded-2xl border border-slate-200/80">
        <div className="flex-1 min-w-[200px]">
          <div className="font-extrabold text-slate-900 text-sm">Banquet Menu</div>
          <div className="text-slate-500">
            {usingStarter ? 'A starter menu is shown. Edit it and press Save to make it your own.' : 'Your saved banquet menu. Staff tick items from this list when booking a function.'}
          </div>
        </div>
        {canEdit && (
          <>
            <button type="button" className={`${btn} bg-white border border-slate-200 text-slate-700`} onClick={() => window.confirm('Replace the menu below with the starter menu? (Not saved until you press Save.)') && setMenu(normalizeFunctionMenu(DEFAULT_FUNCTION_MENU))}>
              Load starter menu
            </button>
            <button type="button" className={`${btn} bg-emerald-600 text-white`} disabled={!dirty && !usingStarter} onClick={saveMenu} data-testid="function-menu-save">
              Save Menu
            </button>
          </>
        )}
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
        {menu.map((c, ci) => (
          <div key={c.id} className="bg-white rounded-2xl border border-slate-200/80 p-3 space-y-2" data-menu-category={c.name}>
            <div className="flex items-center gap-2">
              {canEdit ? (
                <input className={`${input} font-bold`} value={c.name} onChange={(e) => setCat(c.id, (x) => ({ ...x, name: e.target.value }))} />
              ) : (
                <div className="font-extrabold text-slate-900 flex-1">{c.name}</div>
              )}
              {canEdit && (
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" title="Move up" onClick={() => move(ci, -1)} className="p-1 text-slate-500"><ArrowUp className="w-3.5 h-3.5" /></button>
                  <button type="button" title="Move down" onClick={() => move(ci, 1)} className="p-1 text-slate-500"><ArrowDown className="w-3.5 h-3.5" /></button>
                  <button type="button" title="Delete category" onClick={() => window.confirm(`Delete ${c.name} and its ${c.items.length} items?`) && setMenu(menu.filter((x) => x.id !== c.id))} className="p-1 text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {(['veg', 'nonveg', 'any'] as FunctionDiet[]).map((d) => (
                <button key={d} type="button" disabled={!canEdit} onClick={() => setCat(c.id, (x) => ({ ...x, diet: d }))} className={`px-2 py-0.5 rounded-full font-bold ${c.diet === d ? (d === 'nonveg' ? 'bg-rose-600 text-white' : d === 'veg' ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-white') : 'bg-slate-100 text-slate-600'}`}>
                  {DIET_LABEL[d]}
                </button>
              ))}
              <label className="flex items-center gap-1 ml-auto">
                <input type="checkbox" disabled={!canEdit} checked={Boolean(c.complimentary)} onChange={(e) => setCat(c.id, (x) => ({ ...x, complimentary: e.target.checked || undefined }))} /> Complimentary
              </label>
            </div>
            <div className="space-y-1">
              {c.items.length === 0 && <div className="text-slate-400">No items yet.</div>}
              {c.items.map((it) => (
                <div key={it.id} className={`flex items-center gap-2 ${it.active ? '' : 'opacity-50'}`}>
                  {canEdit ? (
                    <input className="flex-1 px-2 py-1 rounded-lg border border-slate-200" value={it.name} onChange={(e) => setCat(c.id, (x) => ({ ...x, items: x.items.map((y) => (y.id === it.id ? { ...y, name: e.target.value } : y)) }))} />
                  ) : (
                    <span className="flex-1">{it.name}</span>
                  )}
                  {canEdit && (
                    <>
                      <button type="button" className="text-[10px] font-bold text-slate-600" onClick={() => setCat(c.id, (x) => ({ ...x, items: x.items.map((y) => (y.id === it.id ? { ...y, active: !y.active } : y)) }))}>
                        {it.active ? 'Hide' : 'Show'}
                      </button>
                      <button type="button" title="Delete item" className="text-rose-500" onClick={() => setCat(c.id, (x) => ({ ...x, items: x.items.filter((y) => y.id !== it.id) }))}>
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>
            {canEdit && (
              <div className="flex gap-2">
                <input className="flex-1 px-2 py-1 rounded-lg border border-slate-200" placeholder="Add item…" value={newItem[c.id] || ''} onChange={(e) => setNewItem({ ...newItem, [c.id]: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && addItem(c)} data-add-item={c.name} />
                <button type="button" className={`${btn} bg-slate-900 text-amber-400 py-1`} onClick={() => addItem(c)}>
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        ))}
        {canEdit && (
          <div className="bg-slate-50 rounded-2xl border border-dashed border-slate-300 p-3 space-y-2">
            <div className="font-bold text-slate-700">New category</div>
            <input className={input} placeholder="e.g. Live Counters" value={newCat} onChange={(e) => setNewCat(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addCategory()} data-testid="function-new-category" />
            <div className="flex gap-1">
              {(['veg', 'nonveg', 'any'] as FunctionDiet[]).map((d) => (
                <button key={d} type="button" onClick={() => setNewCatDiet(d)} className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${newCatDiet === d ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'}`}>
                  {DIET_LABEL[d]}
                </button>
              ))}
            </div>
            <button type="button" className={`${btn} bg-slate-900 text-amber-400 w-full`} onClick={addCategory}>
              <Plus className="w-3 h-3 inline mr-1" /> Add Category
            </button>
          </div>
        )}
      </div>
      {canEdit && dirty && <div className="sticky bottom-2 text-center"><button type="button" className={`${btn} bg-emerald-600 text-white shadow-lg px-6 py-2.5`} onClick={saveMenu}>Save Menu changes</button></div>}
    </div>
  );
}

// ------------------------------------------------------------------ packages

function PackagesEditor({ canEdit }: { canEdit: boolean }) {
  const { hotel, save } = useHotelSaver();
  const menu = useMemo(() => hotelFunctionMenu(hotel).filter((c) => !c.complimentary), [hotel]);
  const packages = useMemo(() => hotelFunctionPackages(hotel), [hotel]);
  const [editing, setEditing] = useState<FunctionPackage | null>(null);

  const startNew = () => setEditing({ id: '', name: '', menuType: 'Veg', ratePerPlate: 0, limits: {}, active: true });

  const savePkg = () => {
    if (!editing) return;
    const p = normalizeFunctionPackage({ ...editing, id: editing.id || uid('FPKG') });
    if (!p.name) return showToast('Enter the package name.', 'error');
    if (!(p.ratePerPlate > 0)) return showToast('Enter the rate per plate.', 'error');
    if (packages.some((x) => x.id !== p.id && x.name.toLowerCase() === p.name.toLowerCase())) return showToast('A package with this name already exists.', 'error');
    const next = editing.id ? packages.map((x) => (x.id === p.id ? p : x)) : [...packages, p];
    save({ functionPackages: next }, 'Function Package Saved', `${p.name}: ${inr(p.ratePerPlate)}/plate (${p.menuType})`);
    setEditing(null);
    showToast(`${p.name} saved.`, 'success');
  };

  const toggle = (p: FunctionPackage) => save({ functionPackages: packages.map((x) => (x.id === p.id ? { ...x, active: !x.active } : x)) }, 'Function Package ' + (p.active ? 'Hidden' : 'Shown'), p.name);
  const remove = (p: FunctionPackage) => window.confirm(`Delete package ${p.name}?`) && save({ functionPackages: packages.filter((x) => x.id !== p.id) }, 'Function Package Deleted', p.name);

  const limitText = (p: FunctionPackage) =>
    menu
      .filter((c) => p.limits[c.id])
      .map((c) => `${p.limits[c.id]} ${c.name}`)
      .join(' · ') || 'No item limits';

  return (
    <div className="space-y-3 text-xs" id="function-packages">
      <div className="flex flex-wrap items-center gap-2 bg-white p-3 rounded-2xl border border-slate-200/80">
        <div className="flex-1">
          <div className="font-extrabold text-slate-900 text-sm">Menu Packages</div>
          <div className="text-slate-500">Per-plate packages, e.g. "Silver Veg ₹500: 2 Snacks, 1 Paneer, 1 Dal". Picking a package on a booking sets the plate rate and warns when more items are ticked than allowed.</div>
        </div>
        {canEdit && (
          <button type="button" className={`${btn} bg-slate-900 text-amber-400`} onClick={startNew} data-testid="function-add-package">
            <Plus className="w-3.5 h-3.5 inline mr-1" /> Add Package
          </button>
        )}
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
        {packages.length === 0 && <div className="bg-white p-6 rounded-2xl border text-slate-500">No package yet. Bookings can still use any plate rate.</div>}
        {packages.map((p) => (
          <div key={p.id} className={`bg-white p-4 rounded-2xl border border-slate-200/80 space-y-1 ${p.active ? '' : 'opacity-60'}`} data-package={p.name}>
            <div className="flex items-center justify-between">
              <div className="font-extrabold text-slate-900">{p.name}</div>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.menuType === 'Veg' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{p.menuType}</span>
            </div>
            <div className="font-bold text-slate-800">{inr(p.ratePerPlate)} / plate</div>
            <div className="text-slate-500">{limitText(p)}</div>
            {canEdit && (
              <div className="flex gap-3 pt-1 font-bold">
                <button type="button" className="text-blue-700" onClick={() => setEditing({ ...p, limits: { ...p.limits } })}>Edit</button>
                <button type="button" className="text-slate-600" onClick={() => toggle(p)}>{p.active ? 'Hide' : 'Show'}</button>
                <button type="button" className="text-rose-600" onClick={() => remove(p)}>Delete</button>
              </div>
            )}
          </div>
        ))}
      </div>

      {editing && (
        <div className="bg-white rounded-2xl border-2 border-amber-300 p-4 space-y-3" id="function-package-form">
          <div className="font-extrabold text-slate-900">{editing.id ? `Edit ${editing.name}` : 'New package'}</div>
          <div className="grid grid-cols-3 gap-3">
            <label className="space-y-1 block">
              <span className="font-bold text-slate-600">Package name *</span>
              <input className={input} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} data-field="pkgName" />
            </label>
            <label className="space-y-1 block">
              <span className="font-bold text-slate-600">Rate per plate ₹ *</span>
              <input className={input} type="number" min={0} value={editing.ratePerPlate || ''} onChange={(e) => setEditing({ ...editing, ratePerPlate: Number(e.target.value) || 0 })} data-field="pkgRate" />
            </label>
            <label className="space-y-1 block">
              <span className="font-bold text-slate-600">Menu type</span>
              <select className={input} value={editing.menuType} onChange={(e) => setEditing({ ...editing, menuType: e.target.value === 'Non-Veg' ? 'Non-Veg' : 'Veg' })} data-field="pkgType">
                <option>Veg</option>
                <option>Non-Veg</option>
              </select>
            </label>
          </div>
          <div>
            <div className="font-bold text-slate-600 mb-1">How many items the guest can pick (empty = no limit)</div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {menu
                .filter((c) => editing.menuType === 'Non-Veg' || c.diet !== 'nonveg')
                .map((c) => (
                  <label key={c.id} className="flex items-center justify-between gap-2 bg-slate-50 rounded-lg px-2 py-1">
                    <span>{c.name}</span>
                    <input type="number" min={0} className="w-16 px-2 py-1 rounded border border-slate-200" value={editing.limits[c.id] || ''} onChange={(e) => setEditing({ ...editing, limits: { ...editing.limits, [c.id]: Math.max(0, Math.round(Number(e.target.value) || 0)) } })} data-limit={c.name} />
                  </label>
                ))}
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" className={`${btn} bg-slate-100 text-slate-700`} onClick={() => setEditing(null)}>Cancel</button>
            <button type="button" className={`${btn} bg-emerald-600 text-white`} onClick={savePkg} data-testid="function-package-save">Save Package</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ terms

function TermsEditor({ canEdit }: { canEdit: boolean }) {
  const { hotel, save } = useHotelSaver();
  const own = Array.isArray(hotel.functionTerms) && hotel.functionTerms.length ? (hotel.functionTerms as string[]) : DEFAULT_FUNCTION_TERMS;
  const [text, setText] = useState(own.join('\n'));
  const [pct, setPct] = useState(String(hotelAdvancePercent(hotel)));

  const saveTerms = () => {
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    const p = Number(pct);
    if (!Number.isFinite(p) || p < 0 || p > 100) return showToast('Advance % must be between 0 and 100.', 'error');
    save({ functionTerms: lines, functionAdvancePercent: p }, 'Function Terms Updated', `${lines.length} terms, advance ${p}%`);
    showToast('Terms saved.', 'success');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3 text-xs" id="function-terms">
      <div>
        <div className="font-extrabold text-slate-900 text-sm">Terms & Advance</div>
        <div className="text-slate-500">Printed on every Function Prospectus. One term per line. Write {'{advance}'} where the advance percent should appear.</div>
      </div>
      <label className="block space-y-1 max-w-[200px]">
        <span className="font-bold text-slate-600">Advance at booking (%)</span>
        <input className={input} type="number" min={0} max={100} value={pct} disabled={!canEdit} onChange={(e) => setPct(e.target.value)} data-field="advancePercent" />
      </label>
      <textarea className={`${input} font-mono`} rows={10} value={text} disabled={!canEdit} onChange={(e) => setText(e.target.value)} data-field="terms" />
      {canEdit && (
        <div className="flex gap-2 justify-end">
          <button type="button" className={`${btn} bg-white border border-slate-200 text-slate-700`} onClick={() => setText(DEFAULT_FUNCTION_TERMS.join('\n'))}>Use standard terms</button>
          <button type="button" className={`${btn} bg-emerald-600 text-white`} onClick={saveTerms} data-testid="function-terms-save">Save Terms</button>
        </div>
      )}
    </div>
  );
}
