import { useId } from 'react';
import { cn } from '@/lib/cn';

interface LogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
  tone?: 'light' | 'dark';
}

export function Logo({ size = 30, showWordmark = true, className, tone = 'light' }: LogoProps) {
  const gradientId = useId().replace(/[:]/g, '');

  return (
    <span className={cn('logo', tone === 'dark' && 'logo--dark', className)}>
      <svg
        className="logo__mark"
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradientId} x1="8" y1="6" x2="56" y2="60" gradientUnits="userSpaceOnUse">
            <stop stopColor="#ff9a72" />
            <stop offset="1" stopColor="#ff4d2e" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="17" fill="#14151c" />
        <circle cx="32" cy="32" r="17" stroke={`url(#${gradientId})`} strokeWidth="3" />
        <path
          d="M38 18v18c0 5.5-4.5 10-10 10-4.6 0-8.3-2.5-10-6.2"
          stroke="#f7f2e9"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="46" cy="18" r="4" fill={`url(#${gradientId})`} />
      </svg>
      {showWordmark ? (
        <span className="logo__wordmark">
          解幕
          <span className="logo__studio">studio</span>
        </span>
      ) : null}
    </span>
  );
}
