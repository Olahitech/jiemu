import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  active?: boolean;
  size?: 'sm' | 'md' | 'lg';
  tooltip?: string;
  tooltipSide?: 'top' | 'bottom' | 'left' | 'right';
  children: ReactNode;
}

export function IconButton({
  label,
  active = false,
  size = 'md',
  tooltip,
  tooltipSide = 'bottom',
  className,
  children,
  ...props
}: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active || undefined}
      data-tooltip={tooltip ?? label}
      data-tooltip-side={tooltipSide}
      className={cn('icon-btn', `icon-btn--${size}`, active && 'is-active', className)}
      {...props}
    >
      {children}
    </button>
  );
}
