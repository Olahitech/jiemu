import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface SliderFieldProps {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  label: string;
  formatValue?: (value: number) => ReactNode;
  className?: string;
}

export function SliderField({
  value,
  onChange,
  min,
  max,
  step = 1,
  label,
  formatValue,
  className,
}: SliderFieldProps) {
  return (
    <div className={cn('slider-field', className)}>
      <input
        type="range"
        className="slider-field__range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <span className="slider-field__value">{formatValue ? formatValue(value) : value}</span>
    </div>
  );
}
