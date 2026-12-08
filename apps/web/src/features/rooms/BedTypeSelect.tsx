import React from 'react';

export const PRESET_BED_TYPES = ['King Size Bed', 'Queen Size Bed', 'Double Bed', 'Twin Beds', 'Suite Bedding'] as const;
const CUSTOM = '__custom__';

/**
 * Bed type picker: the preset types plus "Custom…", which shows a text box for any other bed type
 * (e.g. "2 Single Beds", "Bunk Bed"). The stored value is always the plain text.
 */
export function BedTypeSelect({
  value,
  onChange,
  disabled,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  const isPreset = (PRESET_BED_TYPES as readonly string[]).includes(value);
  const [customMode, setCustomMode] = React.useState(() => Boolean(value) && !isPreset);
  // A form reset (back to a preset) leaves custom mode
  React.useEffect(() => {
    if (isPreset) setCustomMode(false);
  }, [isPreset]);
  const showCustom = (customMode && !isPreset) || (Boolean(value) && !isPreset);

  return (
    <div className="space-y-1.5">
      <select
        disabled={disabled}
        value={showCustom ? CUSTOM : value}
        onChange={(e) => {
          if (e.target.value === CUSTOM) {
            setCustomMode(true);
            onChange('');
          } else {
            setCustomMode(false);
            onChange(e.target.value);
          }
        }}
        className={className}
      >
        {PRESET_BED_TYPES.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
        <option value={CUSTOM}>Custom…</option>
      </select>
      {showCustom && (
        <input
          type="text"
          disabled={disabled}
          autoFocus={customMode && !value}
          placeholder="Type bed type, e.g. 2 Single Beds"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={className}
        />
      )}
    </div>
  );
}
