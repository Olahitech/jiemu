import { useEffect, useState } from 'react';
import { hexForPicker, isValidHex } from '@/lib/color';
import { cn } from '@/lib/cn';

interface ColorFieldProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  className?: string;
}

export function ColorField({ value, onChange, label, className }: ColorFieldProps) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  return (
    <div className={cn('color-field', className)}>
      <label className="color-field__swatch" aria-label={label} style={{ backgroundColor: value }}>
        <input
          type="color"
          value={hexForPicker(value)}
          onChange={(event) => onChange(event.target.value)}
          aria-label={label}
          tabIndex={-1}
        />
      </label>
      <input
        className="input input--color"
        aria-label={`${label}色值`}
        value={draft}
        spellCheck={false}
        onChange={(event) => {
          const next = event.target.value;
          setDraft(next);
          if (isValidHex(next)) onChange(next);
        }}
        onBlur={() => setDraft(value)}
      />
    </div>
  );
}
