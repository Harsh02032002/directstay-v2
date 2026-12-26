import React from 'react';
import { Palette, RotateCcw } from 'lucide-react';
import { INVOICE_COLOUR_SWATCHES, normaliseHexColour } from '@directstay/shared/print/designColors';

interface Props {
  /** Picked colour (hex) or '' for the design's original colours. */
  value: string;
  onChange: (colour: string) => void;
  /** Show the "Original colours" choice (designs that have their own palette). */
  allowOriginal?: boolean;
  /** data-testid prefix: `${prefix}-blue`, `${prefix}-original`, `${prefix}-custom`. */
  testIdPrefix: string;
  disabled?: boolean;
}

/** Colour choice for a bill design: original colours, 12 ready colours, or any colour from the picker. */
export default function InvoiceColourPicker({ value, onChange, allowOriginal = true, testIdPrefix, disabled }: Props) {
  const current = normaliseHexColour(value);
  const isPreset = INVOICE_COLOUR_SWATCHES.some((c) => c.id === current);
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs" role="radiogroup" aria-label="Bill colour">
      <span className="inline-flex items-center gap-1 font-bold text-slate-700 mr-1">
        <Palette className="w-3.5 h-3.5" /> Colour:
      </span>
      {allowOriginal && (
        <button
          type="button"
          role="radio"
          aria-checked={!current}
          disabled={disabled}
          data-testid={`${testIdPrefix}-original`}
          onClick={() => onChange('')}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border font-bold disabled:opacity-50 ${
            !current ? 'border-slate-900 ring-2 ring-slate-300 bg-white' : 'border-slate-200 bg-white hover:bg-slate-50'
          }`}
        >
          <RotateCcw className="w-3 h-3" /> Original
        </button>
      )}
      {INVOICE_COLOUR_SWATCHES.map((c) => {
        const on = current === c.id;
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={c.label}
            title={c.label}
            disabled={disabled}
            data-testid={`${testIdPrefix}-${c.label.toLowerCase()}`}
            onClick={() => onChange(c.id)}
            className={`w-6 h-6 rounded-full border-2 disabled:opacity-50 ${on ? 'border-slate-900 ring-2 ring-offset-1 ring-slate-400' : 'border-white shadow-sm hover:scale-110'} transition-transform`}
            style={{ background: c.id }}
          />
        );
      })}
      <label
        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border cursor-pointer font-bold ${
          current && !isPreset ? 'border-slate-900 ring-2 ring-slate-300' : 'border-slate-200 hover:bg-slate-50'
        } ${disabled ? 'opacity-50 pointer-events-none' : ''}`}
        title="Pick any colour"
      >
        <input
          type="color"
          value={current || '#1e3a8a'}
          disabled={disabled}
          data-testid={`${testIdPrefix}-custom`}
          onChange={(e) => onChange(normaliseHexColour(e.target.value))}
          className="w-5 h-5 p-0 border-0 bg-transparent cursor-pointer"
          aria-label="Custom colour"
        />
        Custom{current && !isPreset ? ` ${current}` : ''}
      </label>
    </div>
  );
}
