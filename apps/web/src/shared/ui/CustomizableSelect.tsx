import React from 'react';

const CUSTOM_OPTION = '__custom__';

/** Values of the <option> children (also inside fragments / mapped arrays). */
function collectOptionValues(children: React.ReactNode, out: Set<string>): Set<string> {
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    const props = child.props as { value?: unknown; children?: React.ReactNode };
    if (child.type === 'option') {
      if (props.value !== undefined) out.add(String(props.value));
      else if (typeof props.children === 'string' || typeof props.children === 'number') out.add(String(props.children));
      return;
    }
    if (props.children) collectOptionValues(props.children, out);
  });
  return out;
}

type CustomizableSelectProps = React.SelectHTMLAttributes<HTMLSelectElement> & {
  /** Label of the extra option, default "Custom…". */
  customLabel?: string;
  /** Placeholder of the text box shown for a custom value. */
  customPlaceholder?: string;
  /** Class of the wrapper around the dropdown and the text box. */
  wrapperClassName?: string;
};

/**
 * A drop-down with the same options plus "Custom…": choosing it shows a text box, and whatever is typed there is
 * the value (onChange receives { target: { value } } like a normal select). A saved value that is not one of the
 * options opens straight in the text box. Drop-in replacement for <select> on descriptive fields only (not on
 * fields that drive billing, status or permissions).
 */
export function CustomizableSelect({
  value,
  onChange,
  children,
  className,
  disabled,
  customLabel = 'Custom…',
  customPlaceholder = 'Type your own',
  wrapperClassName = 'w-full space-y-1.5',
  ...rest
}: CustomizableSelectProps) {
  const current = value === undefined || value === null ? '' : String(value);
  const optionValues = collectOptionValues(children, new Set<string>());
  const isKnown = optionValues.has(current);
  const [customMode, setCustomMode] = React.useState(() => current !== '' && !isKnown);

  // A reset of the form to one of the options leaves custom mode
  React.useEffect(() => {
    if (isKnown && current !== '') setCustomMode(false);
  }, [isKnown, current]);

  const showCustom = customMode || (current !== '' && !isKnown);

  const emit = (next: string) => {
    onChange?.({ target: { value: next }, currentTarget: { value: next } } as unknown as React.ChangeEvent<HTMLSelectElement>);
  };

  return (
    <div className={wrapperClassName}>
      <select
        {...rest}
        disabled={disabled}
        className={className}
        value={showCustom ? CUSTOM_OPTION : current}
        onChange={(e) => {
          if (e.target.value === CUSTOM_OPTION) {
            setCustomMode(true);
            emit('');
          } else {
            setCustomMode(false);
            onChange?.(e);
          }
        }}
      >
        {children}
        <option value={CUSTOM_OPTION}>{customLabel}</option>
      </select>
      {showCustom && (
        <input
          type="text"
          disabled={disabled}
          autoFocus={customMode && current === ''}
          required={rest.required}
          placeholder={customPlaceholder}
          value={current}
          onChange={(e) => emit(e.target.value)}
          className={className}
        />
      )}
    </div>
  );
}
