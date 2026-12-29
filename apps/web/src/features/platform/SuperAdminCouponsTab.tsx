// SuperAdmin -> Coupons: discount codes a new hotel can type on the website registration form.
// Saved on the server (/api/superadmin/coupons); the discount comes off the plan price, then 18% GST.
import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, RefreshCw, Tag, Trash2, X } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import type { PlatformCoupon } from '@directstay/shared/billing/platformCoupons';
import { authHeaders } from '../settings/profile/propertyAccount';

const PLAN_LABEL: Record<string, string> = { Monthly: 'Monthly', HalfYearly: '6 months', Yearly: 'Yearly' };

type Draft = {
  id?: string;
  code: string;
  type: 'percent' | 'flat';
  value: string;
  plans: string[];
  validFrom: string;
  validTo: string;
  maxUses: string;
  active: boolean;
  note: string;
};

const emptyDraft = (): Draft => ({ code: '', type: 'percent', value: '', plans: [], validFrom: '', validTo: '', maxUses: '', active: true, note: '' });

const input = 'w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300';

export function SuperAdminCouponsTab() {
  const [coupons, setCoupons] = useState<PlatformCoupon[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/superadmin/coupons', { headers: authHeaders(), credentials: 'include' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j?.success) throw new Error(j?.error || 'Could not load coupons.');
      setCoupons(Array.isArray(j.coupons) ? j.coupons : []);
    } catch (e: any) {
      showToast(e?.message || 'Could not load coupons.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (body: Record<string, any>) => {
    setSaving(true);
    setError('');
    try {
      const r = await fetch('/api/superadmin/coupons', {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j?.success) throw new Error(j?.error || 'Could not save the coupon.');
      await load();
      return true;
    } catch (e: any) {
      setError(e?.message || 'Could not save the coupon.');
      showToast(e?.message || 'Could not save the coupon.', 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const submit = async () => {
    if (!draft) return;
    const ok = await save({
      ...(draft.id ? { id: draft.id } : {}),
      code: draft.code,
      type: draft.type,
      value: Number(draft.value),
      plans: draft.plans,
      validFrom: draft.validFrom,
      validTo: draft.validTo,
      maxUses: Number(draft.maxUses) || 0,
      active: draft.active,
      note: draft.note,
    });
    if (ok) {
      showToast(draft.id ? 'Coupon updated.' : `Coupon ${draft.code.toUpperCase()} created.`, 'success');
      setDraft(null);
    }
  };

  const toggle = (c: PlatformCoupon) => save({ ...c, active: !c.active });

  const remove = async (c: PlatformCoupon) => {
    if (!window.confirm(`Delete coupon ${c.code}? Hotels that already used it keep their price.`)) return;
    const r = await fetch(`/api/superadmin/coupons/${encodeURIComponent(c.id)}`, {
      method: 'DELETE',
      headers: authHeaders(),
      credentials: 'include',
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j?.success) showToast(j?.error || 'Could not delete the coupon.', 'error');
    else {
      showToast(`Coupon ${c.code} deleted.`, 'success');
      await load();
    }
  };

  const edit = (c: PlatformCoupon) =>
    setDraft({
      id: c.id,
      code: c.code,
      type: c.type,
      value: String(c.value),
      plans: c.plans || [],
      validFrom: c.validFrom || '',
      validTo: c.validTo || '',
      maxUses: c.maxUses ? String(c.maxUses) : '',
      active: c.active,
      note: c.note || '',
    });

  return (
    <div className="space-y-5" data-testid="superadmin-coupons">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Tag className="w-5 h-5 text-amber-600" /> Subscription Coupons
          </h2>
          <p className="text-xs text-slate-500">
            A new hotel types the code on the website registration form, before paying. The discount comes off the plan price, then 18% GST.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => load()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold hover:bg-slate-50">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setError('');
              setDraft(emptyDraft());
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" /> New coupon
          </button>
        </div>
      </div>

      {draft ? (
        <div className="bg-white rounded-2xl border border-amber-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">{draft.id ? `Edit ${draft.code}` : 'New coupon'}</h3>
            <button type="button" onClick={() => setDraft(null)} className="p-1 rounded-lg hover:bg-slate-100" aria-label="Close">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="text-xs font-bold text-slate-600 space-y-1">
              <span>Code *</span>
              <input
                className={`${input} font-mono uppercase`}
                value={draft.code}
                onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase().replace(/\s+/g, '') })}
                placeholder="NEWYEAR25"
                maxLength={24}
              />
            </label>
            <label className="text-xs font-bold text-slate-600 space-y-1">
              <span>Discount type</span>
              <select className={input} value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value === 'flat' ? 'flat' : 'percent' })}>
                <option value="percent">Percent (%)</option>
                <option value="flat">Flat (₹)</option>
              </select>
            </label>
            <label className="text-xs font-bold text-slate-600 space-y-1">
              <span>{draft.type === 'percent' ? 'Percent off *' : 'Rupees off *'}</span>
              <input className={input} type="number" min={0} value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })} />
            </label>
            <label className="text-xs font-bold text-slate-600 space-y-1">
              <span>Valid from</span>
              <input className={input} type="date" value={draft.validFrom} onChange={(e) => setDraft({ ...draft, validFrom: e.target.value })} />
            </label>
            <label className="text-xs font-bold text-slate-600 space-y-1">
              <span>Valid to</span>
              <input className={input} type="date" value={draft.validTo} onChange={(e) => setDraft({ ...draft, validTo: e.target.value })} />
            </label>
            <label className="text-xs font-bold text-slate-600 space-y-1">
              <span>Max uses (blank = no limit)</span>
              <input className={input} type="number" min={0} value={draft.maxUses} onChange={(e) => setDraft({ ...draft, maxUses: e.target.value })} />
            </label>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold text-slate-600">Plans (none ticked = every paid plan)</p>
            <div className="flex flex-wrap gap-2">
              {Object.keys(PLAN_LABEL).map((p) => {
                const on = draft.plans.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setDraft({ ...draft, plans: on ? draft.plans.filter((x) => x !== p) : [...draft.plans, p] })}
                    className={`px-3 py-1.5 rounded-full border text-xs font-bold ${on ? 'bg-amber-500 border-amber-500 text-white' : 'border-slate-200 text-slate-600'}`}
                  >
                    {PLAN_LABEL[p]}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="block text-xs font-bold text-slate-600 space-y-1">
            <span>Note (only SuperAdmin sees it)</span>
            <input className={input} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} maxLength={200} />
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
            <input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} /> Active
          </label>
          {error ? <p className="text-xs text-rose-600">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDraft(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold">
              Cancel
            </button>
            <button type="button" disabled={saving} onClick={submit} className="px-4 py-2 rounded-xl bg-amber-500 text-white text-xs font-bold hover:bg-amber-600 disabled:opacity-60">
              {saving ? 'Saving…' : 'Save coupon'}
            </button>
          </div>
        </div>
      ) : null}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-2 text-left">Code</th>
              <th className="px-4 py-2 text-left">Discount</th>
              <th className="px-4 py-2 text-left">Plans</th>
              <th className="px-4 py-2 text-left">Valid</th>
              <th className="px-4 py-2 text-right">Used</th>
              <th className="px-4 py-2 text-left">Status</th>
              <th className="px-4 py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {coupons.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-xs text-slate-400">
                  {loading ? 'Loading…' : 'No coupons yet. Click "New coupon".'}
                </td>
              </tr>
            ) : (
              coupons.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-2 font-mono font-bold text-slate-900">
                    {c.code}
                    {c.note ? <span className="block text-[10px] font-sans font-normal text-slate-400">{c.note}</span> : null}
                  </td>
                  <td className="px-4 py-2">{c.type === 'percent' ? `${c.value}% off` : `₹${c.value} off`}</td>
                  <td className="px-4 py-2 text-xs">{c.plans?.length ? c.plans.map((p) => PLAN_LABEL[p] || p).join(', ') : 'All paid plans'}</td>
                  <td className="px-4 py-2 text-xs">
                    {c.validFrom || c.validTo ? `${c.validFrom || '…'} → ${c.validTo || '…'}` : 'Always'}
                  </td>
                  <td className="px-4 py-2 text-right text-xs font-mono">
                    {c.usedCount || 0}
                    {c.maxUses ? ` / ${c.maxUses}` : ''}
                  </td>
                  <td className="px-4 py-2">
                    <button
                      type="button"
                      onClick={() => toggle(c)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${c.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
                      title="Click to turn on / off"
                    >
                      {c.active ? 'Active' : 'Off'}
                    </button>
                  </td>
                  <td className="px-4 py-2 text-right whitespace-nowrap">
                    <button type="button" onClick={() => edit(c)} className="p-1.5 rounded-lg hover:bg-slate-100" aria-label={`Edit ${c.code}`}>
                      <Pencil className="w-4 h-4 text-slate-600" />
                    </button>
                    <button type="button" onClick={() => remove(c)} className="p-1.5 rounded-lg hover:bg-rose-50" aria-label={`Delete ${c.code}`}>
                      <Trash2 className="w-4 h-4 text-rose-600" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
