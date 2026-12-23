import React, { useEffect, useState } from 'react';
import { Building2, CheckCircle2, Shirt, Truck, Save } from 'lucide-react';
import { Hotel } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { LAUNDRY_MODE_LABEL, laundryModeOf, type LaundryMode } from '@directstay/shared/laundry/linenStock';

interface Props {
  activeHotel: Hotel;
  onUpdateGlobalHotels: (hotels: Hotel[]) => void;
  onAddAuditLog?: (action: string, details: string) => void;
}

const OPTIONS: Array<{ id: LaundryMode; icon: React.ComponentType<{ className?: string }>; text: string }> = [
  {
    id: 'inhouse',
    icon: Building2,
    text: 'Linen is washed by your own staff. Laundry shows batches, staff assignment, washing stages and in-house costs.',
  },
  {
    id: 'outside',
    icon: Truck,
    text: 'Linen goes to a laundry vendor. Laundry shows vendors, pending and partial returns, damaged/missing pieces, vendor bills and payments.',
  },
  { id: 'both', icon: Shirt, text: 'Some linen is washed in-house and some goes to a vendor. Both workflows are shown.' },
];

/** Property Setup → Laundry Settings: how this hotel washes its linen. */
export default function LaundrySettingsView({ activeHotel, onUpdateGlobalHotels, onAddAuditLog }: Props) {
  const saved = laundryModeOf(activeHotel as any);
  const [mode, setMode] = useState<LaundryMode>(saved);
  useEffect(() => setMode(laundryModeOf(activeHotel as any)), [activeHotel]);

  const save = () => {
    if (mode === saved && (activeHotel as any).laundryMode) return showToast('Nothing changed.', 'info');
    onUpdateGlobalHotels([{ ...activeHotel, laundryMode: mode } as Hotel]);
    onAddAuditLog?.('Laundry Settings Updated', `Laundry type set to ${LAUNDRY_MODE_LABEL[mode]} (was ${LAUNDRY_MODE_LABEL[saved]}).`);
    showToast(`Laundry type saved: ${LAUNDRY_MODE_LABEL[mode]}.`, 'success', 4000, 'Laundry Settings');
  };

  return (
    <div className="bg-white border border-luxury-brown-100 rounded-3xl p-6 shadow-sm space-y-5" id="laundry-settings">
      <div>
        <h3 className="text-base font-extrabold text-luxury-brown-900">Laundry Settings</h3>
        <p className="text-xs text-luxury-brown-500 mt-1">
          Choose how this hotel washes its linen. Housekeeping → Hotel Linen shows only the options for your choice.
        </p>
      </div>
      <div className="grid md:grid-cols-3 gap-3" role="radiogroup" aria-label="Laundry type">
        {OPTIONS.map((o) => {
          const on = mode === o.id;
          const Icon = o.icon;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setMode(o.id)}
              className={`text-left rounded-2xl border p-4 transition ${on ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200' : 'border-slate-200 hover:border-slate-300'}`}
            >
              <div className="flex items-center gap-2">
                <Icon className={`w-5 h-5 ${on ? 'text-emerald-700' : 'text-slate-500'}`} />
                <span className="font-extrabold text-sm text-slate-900">{LAUNDRY_MODE_LABEL[o.id]}</span>
                {on && <CheckCircle2 className="w-4 h-4 text-emerald-600 ml-auto" />}
              </div>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">{o.text}</p>
            </button>
          );
        })}
      </div>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={save}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-luxury-brown-900 text-white text-xs font-bold hover:bg-luxury-brown-800"
        >
          <Save className="w-3.5 h-3.5" /> Save Laundry Settings
        </button>
      </div>
    </div>
  );
}
