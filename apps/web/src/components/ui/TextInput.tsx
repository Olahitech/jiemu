import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';

interface TextInputProps {
  value: string;
  onCommit: (value: string) => void;
  label: string;
  placeholder?: string;
  maxLength?: number;
  className?: string;
  autoFocus?: boolean;
}

export function TextInput({
  value,
  onCommit,
  label,
  placeholder,
  maxLength,
  className,
  autoFocus = false,
}: TextInputProps) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const commit = () => {
    const next = draft.trim();
    if (next && next !== value) onCommit(next);
    else setDraft(value);
  };

  return (
    <input
      className={cn('input', className)}
      value={draft}
      aria-label={label}
      placeholder={placeholder}
      maxLength={maxLength}
      autoFocus={autoFocus}
      spellCheck={false}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.currentTarget.blur();
        } else if (event.key === 'Escape') {
          setDraft(value);
          event.currentTarget.blur();
        }
      }}
    />
  );
}
