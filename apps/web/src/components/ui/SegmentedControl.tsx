import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface SegmentOption<T extends string | number> {
  value: T;
  label?: ReactNode;
  icon?: ReactNode;
  ariaLabel?: string;
}

interface SegmentedControlProps<T extends string | number> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
  compact?: boolean;
}

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  label,
  className,
  compact = false,
}: SegmentedControlProps<T>) {
  return (
    <div
      className={cn('segmented', compact && 'segmented--compact', className)}
      role="group"
      aria-label={label}
    >
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          className={cn('segmented__item', option.value === value && 'is-active')}
          aria-label={option.ariaLabel ?? (typeof option.label === 'string' ? option.label : undefined)}
          aria-pressed={option.value === value}
          title={option.ariaLabel}
          onClick={() => onChange(option.value)}
        >
          {option.icon}
          {option.label !== undefined ? <span>{option.label}</span> : null}
        </button>
      ))}
    </div>
  );
}
