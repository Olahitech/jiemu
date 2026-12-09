import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface InspectorSectionProps {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function InspectorSection({ title, action, children, className }: InspectorSectionProps) {
  return (
    <section className={cn('inspector-section', className)}>
      <header className="inspector-section__header">
        <h3 className="inspector-section__title">{title}</h3>
        {action}
      </header>
      <div className="inspector-section__body">{children}</div>
    </section>
  );
}
