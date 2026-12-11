import React, { useEffect, useState } from 'react';
import { Megaphone, Plus, Trash2, Upload } from 'lucide-react';
import { platformApi, type PromoBanner } from './platformApi';

const EMPTY: Partial<PromoBanner> = {
  title: '',
  subtitle: '',
  ctaLabel: '',
  linkUrl: '',
  imageUrl: '',
  backgroundColor: '#3B2A1E',
  audience: 'app',
  enabled: true,
  startAt: '',
  endAt: '',
  sortOrder: 0,
};

export function SuperAdminBannersTab() {
  const [banners, setBanners] = useState<PromoBanner[]>([]);
  const [draft, setDraft] = useState<Partial<PromoBanner> | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const load = () =>
    platformApi
      .listBanners()
      .then((r) => setBanners(r.banners))
      .catch((e) => setMsg(e.message));
  useEffect(() => {
    load();
  }, []);

  const pickImage = (file?: File | null) => {
    if (!file) return;
    if (file.size > 1_000_000) return setMsg('Image is too large. Use one under 1 MB (recommended 1200 × 500 px).');
    const reader = new FileReader();
    reader.onload = () => setDraft((d) => ({ ...(d || {}), imageUrl: String(reader.result || '') }));
    reader.readAsDataURL(file);
  };

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    setMsg('');
    try {
      await platformApi.saveBanner(draft);
      setDraft(null);
      await load();
      setMsg('Banner saved.');
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (b: PromoBanner) => {
    try {
      await platformApi.saveBanner({ ...b, enabled: !b.enabled });
      await load();
    } catch (e: any) {
      setMsg(e.message);
    }
  };

  const remove = async (b: PromoBanner) => {
    if (!window.confirm(`Delete banner "${b.title || 'untitled'}"?`)) return;
    try {
      await platformApi.deleteBanner(b.id);
      await load();
    } catch (e: any) {
      setMsg(e.message);
    }
  };

  const field = 'w-full rounded-lg border border-[#E5DAC3] bg-white px-3 py-2 text-sm';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-[color:var(--ds-primary,#17120F)]">
            <Megaphone size={18} /> App Promo Banners
          </h2>
          <p className="text-xs text-[#8C7355]">Banners shown on the Home screen of every hotel's mobile app.</p>
        </div>
        <button
          onClick={() => setDraft({ ...EMPTY })}
          className="flex items-center gap-1 rounded-lg bg-[color:var(--ds-accent,#C49A3A)] px-3 py-2 text-sm font-semibold text-white"
        >
          <Plus size={14} /> New banner
        </button>
      </div>
      {msg && <div className="rounded-lg bg-[#FBF4E0] px-3 py-2 text-xs text-[#5A3F0D]">{msg}</div>}

      {draft && (
        <div className="grid gap-4 rounded-2xl border border-[#E5DAC3] bg-[#FAF6F0] p-4 md:grid-cols-2">
          <div className="space-y-2">
            <input className={field} placeholder="Title (e.g. Diwali offer – 20% off yearly plan)" value={draft.title || ''} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            <input className={field} placeholder="Subtitle (optional)" value={draft.subtitle || ''} onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <input className={field} placeholder="Button text (e.g. Know more)" value={draft.ctaLabel || ''} onChange={(e) => setDraft({ ...draft, ctaLabel: e.target.value })} />
              <input className={field} placeholder="Link (https://…)" value={draft.linkUrl || ''} onChange={(e) => setDraft({ ...draft, linkUrl: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-[#8C7355]">
                Start (optional)
                <input type="date" className={field} value={(draft.startAt || '').slice(0, 10)} onChange={(e) => setDraft({ ...draft, startAt: e.target.value })} />
              </label>
              <label className="text-xs text-[#8C7355]">
                End (optional)
                <input type="date" className={field} value={(draft.endAt || '').slice(0, 10)} onChange={(e) => setDraft({ ...draft, endAt: e.target.value ? `${e.target.value}T23:59:59` : '' })} />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-[#8C7355]">
                Background
                <input type="color" className="h-9 w-full rounded-lg border border-[#E5DAC3]" value={draft.backgroundColor || '#3B2A1E'} onChange={(e) => setDraft({ ...draft, backgroundColor: e.target.value })} />
              </label>
              <label className="text-xs text-[#8C7355]">
                Order
                <input type="number" className={field} value={draft.sortOrder ?? 0} onChange={(e) => setDraft({ ...draft, sortOrder: Number(e.target.value) })} />
              </label>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[color:var(--ds-accent-dark,#8B691E)]">
              <Upload size={14} /> Upload image (JPG/PNG, under 1 MB, 1200 × 500 px works best)
              <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => pickImage(e.target.files?.[0])} />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={draft.enabled !== false} onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })} /> Live
            </label>
            <div className="flex gap-2">
              <button disabled={busy} onClick={save} className="rounded-lg bg-[color:var(--ds-primary,#17120F)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {busy ? 'Saving…' : 'Save banner'}
              </button>
              <button onClick={() => setDraft(null)} className="rounded-lg border border-[#E5DAC3] px-4 py-2 text-sm">
                Cancel
              </button>
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold text-[#8C7355]">Preview (phone)</p>
            <BannerPreview banner={draft} />
          </div>
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {banners.length === 0 && <p className="text-sm text-[#8C7355]">No banners yet.</p>}
        {banners.map((b) => (
          <div key={b.id} className="rounded-2xl border border-[#E5DAC3] bg-white p-3">
            <BannerPreview banner={b} />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className={b.enabled ? 'font-semibold text-green-700' : 'text-[#8C7355]'}>
                {b.enabled ? 'Live on app' : 'Off'}
                {b.startAt || b.endAt ? ` · ${(b.startAt || '…').slice(0, 10)} → ${(b.endAt || '…').slice(0, 10)}` : ''}
              </span>
              <div className="flex gap-2">
                <button onClick={() => toggle(b)} className="rounded border border-[#E5DAC3] px-2 py-1">{b.enabled ? 'Turn off' : 'Turn on'}</button>
                <button onClick={() => setDraft({ ...b })} className="rounded border border-[#E5DAC3] px-2 py-1">Edit</button>
                <button onClick={() => remove(b)} className="rounded border border-red-200 px-2 py-1 text-red-700" aria-label="Delete banner">
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BannerPreview({ banner }: { banner: Partial<PromoBanner> }) {
  const bg = banner.backgroundColor || '#3B2A1E';
  return (
    <div
      className="relative flex min-h-[120px] w-full max-w-[360px] items-end overflow-hidden rounded-2xl p-4 text-white"
      style={{
        background: banner.imageUrl ? `linear-gradient(to top, rgba(0,0,0,.55), rgba(0,0,0,0) 70%), url("${String(banner.imageUrl).replace(/["\\]/g, '')}") center/cover` : bg,
      }}
    >
      <div>
        {banner.title && <p className="text-base font-bold leading-tight">{banner.title}</p>}
        {banner.subtitle && <p className="mt-0.5 text-xs opacity-90">{banner.subtitle}</p>}
        {banner.ctaLabel && <span className="mt-2 inline-block rounded-full bg-white px-3 py-1 text-xs font-semibold text-[color:var(--ds-primary,#17120F)]">{banner.ctaLabel}</span>}
      </div>
    </div>
  );
}
