import { useEffect, useId, useState } from 'react';
import { cn } from '@/lib/cn';

interface NumberFieldProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  label: string;
  className?: string;
  disabled?: boolean;
}

function format(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100);
}

export function NumberField({
  value,
  onChange,
  min = -100_000,
  max = 100_000,
  step = 1,
  suffix,
  label,
  className,
  disabled = false,
}: NumberFieldProps) {
  const id = useId();
  const [draft, setDraft] = useState(format(value));

  useEffect(() => {
    setDraft(format(value));
  }, [value]);

  return (
    <div className={cn('number-field', className)}>
      <input
        id={id}
        aria-label={label}
        className="input input--number"
        type="text"
        inputMode="decimal"
        value={draft}
        disabled={disabled}
        onChange={(event) => {
          const next = event.target.value;
          setDraft(next);
          const parsed = Number.parseFloat(next);
          if (Number.isFinite(parsed) && next.trim() !== '') {
            const clamped = Math.min(max, Math.max(min, parsed));
            if (clamped !== value) onChange(clamped);
          }
        }}
        onBlur={() => setDraft(format(value))}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.currentTarget.blur();
          } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault();
            const direction = event.key === 'ArrowUp' ? 1 : -1;
            const multiplier = event.shiftKey ? 10 : 1;
            const next = Math.min(max, Math.max(min, value + direction * step * multiplier));
            onChange(next);
            setDraft(format(next));
          }
        }}
      />
      {suffix ? <span className="number-field__suffix">{suffix}</span> : null}
    </div>
  );
}
