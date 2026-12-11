import React, { useEffect, useState } from 'react';
import { Palette } from 'lucide-react';
import { applyHotelTheme, platformApi, type HotelTheme } from './platformApi';

const LABELS: Record<string, string> = {
  espresso: 'Espresso & Gold (default)',
  ocean: 'Ocean Blue',
  forest: 'Forest Green',
  royal: 'Royal Purple',
  maroon: 'Maroon',
  slate: 'Slate & Sky',
};

/** Hotel admin picks the colours of /admin and the mobile app for this hotel. */
export function ThemeSettingsCard({ canEdit }: { canEdit: boolean }) {
  const [presets, setPresets] = useState<Record<string, { primary: string; accent: string }>>({});
  const [theme, setTheme] = useState<HotelTheme | null>(null);
  const [saved, setSaved] = useState<HotelTheme | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    platformApi
      .getTheme()
      .then((r) => {
        setPresets(r.presets);
        setTheme(r.theme);
        setSaved(r.theme);
      })
      .catch((e) => setMsg(e.message));
  }, []);

  const preview = (t: HotelTheme) => {
    setTheme(t);
    applyHotelTheme(t);
  };

  const save = async () => {
    if (!theme) return;
    setBusy(true);
    setMsg('');
    try {
      const r = await platformApi.saveTheme(theme);
      setSaved(r.theme);
      applyHotelTheme(r.theme);
      setMsg('Saved. The mobile app picks up the new colours the next time it is opened.');
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    if (saved) preview(saved);
  };

  if (!theme) return msg ? <p className="text-xs text-red-700">{msg}</p> : null;

  return (
    <div className="space-y-3 rounded-2xl border border-[#E5DAC3] bg-white p-4">
      <div className="flex items-center gap-2">
        <Palette size={18} />
        <div>
          <p className="font-bold text-[color:var(--ds-primary,#17120F)]">Theme & Colours</p>
          <p className="text-xs text-[#8C7355]">Applies to /admin and the mobile app of this hotel.</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {Object.entries(presets).map(([id, c]) => (
          <button
            key={id}
            disabled={!canEdit}
            onClick={() => preview({ preset: id, ...c })}
            className={`flex items-center gap-2 rounded-xl border p-2 text-left text-xs ${theme.preset === id ? 'border-2 border-[color:var(--ds-accent,#C49A3A)]' : 'border-[#E5DAC3]'}`}
          >
            <span className="flex overflow-hidden rounded-md">
              <span className="h-6 w-5" style={{ background: c.primary }} />
              <span className="h-6 w-5" style={{ background: c.accent }} />
            </span>
            {LABELS[id] || id}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-4 text-xs">
        <label className="flex items-center gap-2">
          Main colour
          <input type="color" disabled={!canEdit} value={theme.primary} onChange={(e) => preview({ ...theme, preset: 'custom', primary: e.target.value })} />
        </label>
        <label className="flex items-center gap-2">
          Accent colour
          <input type="color" disabled={!canEdit} value={theme.accent} onChange={(e) => preview({ ...theme, preset: 'custom', accent: e.target.value })} />
        </label>
      </div>
      {canEdit ? (
        <div className="flex gap-2">
          <button disabled={busy} onClick={save} className="rounded-lg bg-[color:var(--ds-primary,#17120F)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {busy ? 'Saving…' : 'Save colours'}
          </button>
          <button onClick={reset} className="rounded-lg border border-[#E5DAC3] px-4 py-2 text-sm">
            Undo preview
          </button>
        </div>
      ) : (
        <p className="text-xs text-[#8C7355]">Only the hotel admin or owner can change colours.</p>
      )}
      <ThemePreview primary={theme.primary} accent={theme.accent} />
      {msg && <p className="text-xs text-[#5A3F0D]">{msg}</p>}
    </div>
  );
}

/** Loads this hotel's saved colours into /admin after sign-in or a property switch. */
export function HotelThemeLoader({ hotelId }: { hotelId?: string }) {
  useEffect(() => {
    if (!hotelId) return;
    let alive = true;
    platformApi
      .getTheme()
      .then((r) => alive && applyHotelTheme(r.theme))
      .catch(() => {});
    return () => {
      alive = false;
      applyHotelTheme(null);
    };
  }, [hotelId]);
  return null;
}

const tint = (hex: string, pct: number) => `color-mix(in srgb, ${hex} ${pct}%, white)`;

/** Small mock of /admin and the mobile app Home in the chosen colours. */
function ThemePreview({ primary, accent }: { primary: string; accent: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
      <div>
        <p className="mb-1 text-[11px] font-semibold text-[#8C7355]">/admin preview</p>
        <div className="flex h-[190px] overflow-hidden rounded-xl border border-[#E5DAC3] bg-[#F4F6F9]">
          <div className="flex w-[34%] flex-col gap-1.5 p-2" style={{ background: primary }}>
            <div className="mb-1 flex items-center gap-1.5">
              <span className="h-4 w-4 rounded" style={{ background: accent }} />
              <span className="h-2 w-12 rounded bg-white/70" />
            </div>
            <span className="h-5 rounded-md" style={{ background: accent }} />
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="h-2 w-3/4 rounded bg-white/35" />
            ))}
          </div>
          <div className="flex flex-1 flex-col gap-2 p-2.5">
            <div className="flex items-center justify-between">
              <span className="h-2.5 w-16 rounded bg-[#263449]/60" />
              <span className="rounded-md px-2 py-1 text-[9px] font-bold text-white" style={{ background: primary }}>
                + New
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {[0, 1].map((i) => (
                <div key={i} className="rounded-lg border border-[#DCE3EC] bg-white p-1.5">
                  <span className="block h-1.5 w-10 rounded bg-[#94A3B8]/60" />
                  <span className="mt-1 block h-3 w-12 rounded" style={{ background: primary }} />
                </div>
              ))}
            </div>
            <div className="flex gap-1.5">
              <span className="rounded-full px-2 py-0.5 text-[9px] font-semibold" style={{ background: tint(accent, 22), color: primary, border: `1px solid ${accent}` }}>
                Active
              </span>
              <span className="rounded-full border border-[#DCE3EC] bg-white px-2 py-0.5 text-[9px] text-[#5A6B82]">Tab</span>
            </div>
            <span className="mt-auto self-start rounded-md px-3 py-1 text-[10px] font-bold text-white" style={{ background: accent }}>
              Save
            </span>
          </div>
        </div>
      </div>
      <div>
        <p className="mb-1 text-[11px] font-semibold text-[#8C7355]">App preview</p>
        <div className="mx-auto flex h-[190px] w-[110px] flex-col gap-1.5 overflow-hidden rounded-[18px] border-4 border-[#24201B] bg-[#F9F8F4] p-1.5">
          <span className="h-1.5 w-12 rounded" style={{ background: primary }} />
          <div className="rounded-lg border border-[#EAE3D6] bg-white p-1.5">
            <span className="block h-1 w-10 rounded bg-[#8D8579]/50" />
            <span className="mt-1 block h-2.5 w-14 rounded" style={{ background: primary }} />
            <span className="mt-1 block h-1 w-full rounded" style={{ background: accent }} />
          </div>
          <div className="flex gap-1">
            <span className="h-3 flex-1 rounded-full" style={{ background: tint(accent, 22), border: `1px solid ${accent}` }} />
            <span className="h-3 flex-1 rounded-full border border-[#EAE3D6] bg-white" />
          </div>
          <div className="h-7 rounded-lg" style={{ background: tint(accent, 10), border: `1px solid ${tint(accent, 35)}` }} />
          <span className="mt-auto h-4 rounded-md" style={{ background: accent }} />
          <div className="flex justify-around pt-0.5">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="h-1.5 w-1.5 rounded-full" style={{ background: i === 0 ? accent : '#D9D2C5' }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
