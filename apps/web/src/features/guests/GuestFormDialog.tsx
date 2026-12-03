import { useState } from 'react';
import { getIdInputHint, sanitizeIdNumberInput, validateIdProofNumber, type Guest, type GuestInput } from '@directstay/shared';
import { Modal } from '../../shared/ui/Modal';
import { Button } from '../../shared/ui/Button';
import { useSaveGuest } from './api';

const ID_TYPES: NonNullable<Guest['idType']>[] = ['Aadhaar', 'PAN', 'Passport', 'Driving License', 'Voter ID', 'Other'];

export function GuestFormDialog({ guest, onClose }: { guest?: Guest; onClose: () => void }) {
  const [form, setForm] = useState<GuestInput>(() => ({ name: '', mobile: '', idType: 'Aadhaar', ...guest }));
  const save = useSaveGuest();
  const set = (patch: Partial<GuestInput>) => setForm((f) => ({ ...f, ...patch }));
  const idCheck = form.idNumber && form.idType && form.idType !== 'Other' ? validateIdProofNumber(form.idType, form.idNumber) : null;

  return (
    <Modal title={guest ? 'Edit guest' : 'Add guest'} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(form, { onSuccess: onClose });
        }}
      >
        <Field label="Full name *">
          <input className="input" value={form.name} onChange={(e) => set({ name: e.target.value })} required />
        </Field>
        <Field label="Mobile *">
          <input className="input" value={form.mobile} onChange={(e) => set({ mobile: e.target.value })} inputMode="tel" required />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="ID type">
            <select className="input" value={form.idType} onChange={(e) => set({ idType: e.target.value as Guest['idType'] })}>
              {ID_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="ID number">
            <input
              className="input"
              value={form.idNumber || ''}
              placeholder={getIdInputHint(form.idType).placeholder}
              onChange={(e) => set({ idNumber: sanitizeIdNumberInput(form.idType, e.target.value) })}
            />
          </Field>
        </div>
        {idCheck && !idCheck.valid && <p className="text-xs text-rose-600">{idCheck.error}</p>}
        <Field label="City">
          <input className="input" value={form.city || ''} onChange={(e) => set({ city: e.target.value })} />
        </Field>
        {save.error && <p className="text-sm text-rose-600">{(save.error as Error).message}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-semibold text-stone-700">{label}</span>
      {children}
    </label>
  );
}
