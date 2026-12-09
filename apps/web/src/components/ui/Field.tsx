import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface FieldProps {
  label?: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
  inline?: boolean;
}

export function Field({ label, hint, children, className, inline = false }: FieldProps) {
  return (
    <div className={cn('field', inline && 'field--inline', className)}>
      {label !== undefined ? (
        <div className="field__heading">
          <span className="field__label">{label}</span>
          {hint !== undefined ? <span className="field__hint">{hint}</span> : null}
        </div>
      ) : null}
      <div className="field__control">{children}</div>
    </div>
  );
}
