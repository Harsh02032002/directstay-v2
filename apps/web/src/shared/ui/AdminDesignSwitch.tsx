import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { isAdminPage, setAdminDesign, useAureliaEnabled, type AdminDesign } from './aureliaTheme';

const OPTIONS: { id: AdminDesign; label: string; icon: typeof Sun }[] = [
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'light', label: 'Light', icon: Sun },
];

/** Switches /admin between the original dark design and the new light one. */
export const AdminDesignSwitch: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const current: AdminDesign = useAureliaEnabled() ? 'light' : 'dark';
  if (!isAdminPage()) return null;

  if (compact) {
    const next = current === 'light' ? OPTIONS[0] : OPTIONS[1];
    const Icon = next.icon;
    return (
      <button
        type="button"
        onClick={() => setAdminDesign(next.id)}
        aria-label={`Switch to ${next.label} design`}
        title={`Switch to ${next.label} design`}
        className="w-9 h-9 flex items-center justify-center rounded-xl text-[color:var(--ds-accent,#C49A3A)] cursor-pointer shrink-0"
      >
        <Icon className="w-4 h-4" />
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Design"
      className="flex items-center gap-0.5 p-0.5 rounded-xl border border-luxury-brown-200/70 bg-luxury-beige-50"
    >
      {OPTIONS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => setAdminDesign(id)}
          aria-pressed={current === id}
          title={`${label} design`}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            current === id
              ? 'bg-luxury-gold-500 text-luxury-brown-950 shadow-xs'
              : 'text-luxury-brown-600 hover:text-luxury-brown-950'
          }`}
        >
          <Icon className="w-3.5 h-3.5" />
          {label}
        </button>
      ))}
    </div>
  );
};
