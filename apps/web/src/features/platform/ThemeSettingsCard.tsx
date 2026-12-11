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
