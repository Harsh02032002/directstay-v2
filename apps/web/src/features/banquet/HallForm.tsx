import React, { useState } from 'react';
import { useAppShell } from '../../app/app-shell/context';
import { showToast } from '@directstay/shared/lib/toast';
import { type BanquetHall, hotelHalls, normalizeHall } from '@directstay/shared/banquet/banquet';

const inr = (n: number) => `₹${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-IN')}`;
const input = 'w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white';
const btn = 'px-3 py-2 rounded-xl font-bold text-xs disabled:opacity-50 cursor-pointer';

const emptyHall = (): BanquetHall => ({
  id: '',
  name: '',
  capacity: 0,
  floor: '',
  fullDayRent: 0,
  halfDayRent: 0,
  hourlyRent: 0,
  perPlateRate: 0,
  gstRate: 18,
  active: true,
  notes: '',
});

export const canEditHalls = (role: unknown): boolean => ['Owner', 'Admin', 'Manager', 'SuperAdmin'].includes(String(role || ''));

const Field: React.FC<{ label: string; span?: boolean; children: React.ReactNode }> = ({ label, span, children }) => (
  <label className={`block space-y-1 ${span ? 'col-span-2' : ''}`}>
    <span className="font-bold text-slate-600">{label}</span>
    {children}
  </label>
);

/** Add or edit a banquet hall. Used on Property Setup → Banquet Halls and inside the event booking form. */
export default function HallForm({ hall, onSaved, onCancel }: { hall?: BanquetHall | null; onSaved: (hall: BanquetHall) => void; onCancel: () => void }) {
  const shell = useAppShell();
  const [editing, setEditing] = useState<BanquetHall>(() => (hall ? { ...hall } : emptyHall()));
  const set = (patch: Partial<BanquetHall>) => setEditing((h) => ({ ...h, ...patch }));

  const save = () => {
    const hotel = shell.activeHotelObj || {};
    const halls = hotelHalls(hotel);
    const h = normalizeHall({ ...editing, id: editing.id || `HALL-${Date.now()}` });
    if (!h.name) return showToast('Enter the hall name.', 'error');
    if (h.capacity <= 0) return showToast('Enter how many guests the hall holds.', 'error');
    if (!h.fullDayRent && !h.halfDayRent && !h.hourlyRent && !h.perPlateRate) return showToast('Enter at least one price.', 'error');
    if (halls.some((x) => x.id !== h.id && x.name.toLowerCase() === h.name.toLowerCase())) return showToast('A hall with this name already exists.', 'error');
    const exists = halls.some((x) => x.id === h.id);
    shell.handleUpdateSingleHotel({ ...hotel, banquetHalls: exists ? halls.map((x) => (x.id === h.id ? h : x)) : [...halls, h] });
    try {
      shell.handleAddAuditLogDirectly?.(
        exists ? 'Banquet Hall Updated' : 'Banquet Hall Added',
        `${h.name}: ${h.capacity} guests, full day ${inr(h.fullDayRent)}, half day ${inr(h.halfDayRent)}, per hour ${inr(h.hourlyRent)}, per plate ${inr(h.perPlateRate)}, GST ${h.gstRate}%`
      );
    } catch {
      /* audit is best effort */
    }
    showToast(`${h.name} saved.`, 'success');
    onSaved(h);
  };

  const price = (label: string, key: 'fullDayRent' | 'halfDayRent' | 'hourlyRent' | 'perPlateRate', placeholder: string, field: string) => (
    <Field label={label}>
      <input className={input} type="number" min={0} value={editing[key] || ''} onChange={(e) => set({ [key]: Number(e.target.value) })} placeholder={placeholder} data-field={field} />
    </Field>
  );

  return (
    // Enter must not submit the booking form around this one.
    <div onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') e.preventDefault(); }}>
      <div className="grid grid-cols-2 gap-3 text-xs" id="banquet-hall-form">
        <Field label="Hall name *" span>
          <input className={input} value={editing.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Grand Hall / Lawn" data-field="name" />
        </Field>
        <Field label="Guests it holds *">
          <input className={input} type="number" min={0} value={editing.capacity || ''} onChange={(e) => set({ capacity: Number(e.target.value) })} placeholder="200" data-field="capacity" />
        </Field>
        <Field label="Floor / place">
          <input className={input} value={editing.floor || ''} onChange={(e) => set({ floor: e.target.value })} placeholder="Ground Floor" />
        </Field>
        {price('Full day rent ₹', 'fullDayRent', '25000', 'full')}
        {price('Half day rent ₹', 'halfDayRent', '15000', 'half')}
        {price('Per hour ₹', 'hourlyRent', '3000', 'hour')}
        {price('Food per plate ₹', 'perPlateRate', '500', 'plate')}
        <Field label="GST %">
          <input className={input} type="number" min={0} max={28} value={editing.gstRate} onChange={(e) => set({ gstRate: Number(e.target.value) })} data-field="gst" />
        </Field>
        <Field label="Notes" span>
          <input className={input} value={editing.notes || ''} onChange={(e) => set({ notes: e.target.value })} placeholder="e.g. AC, stage, parking for 50 cars" />
        </Field>
      </div>
      <div className="flex justify-end gap-2 pt-4">
        <button type="button" className={`${btn} bg-slate-100 text-slate-700`} onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className={`${btn} bg-slate-900 text-amber-400`} onClick={save} id="banquet-save-hall">
          Save Hall
        </button>
      </div>
    </div>
  );
}
