import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'brand' | 'amber' | 'green' | 'red';

interface StatusBadgeProps {
  tone: BadgeTone;
  children: ReactNode;
  dot?: boolean;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-surface-muted text-ink-secondary border-border-subtle',
  brand: 'bg-brand-soft text-brand-text border-brand-border',
  amber: 'bg-amber-soft text-amber-text border-amber-border',
  green: 'bg-green-soft text-green-text border-green-border',
  red: 'bg-red-soft text-red-text border-red-border',
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-ink-muted',
  brand: 'bg-[var(--brand-primary)]',
  amber: 'bg-[var(--amber-solid)]',
  green: 'bg-[var(--green-solid)]',
  red: 'bg-[var(--red-solid)]',
};

export function StatusBadge({ tone, children, dot = false, className = '' }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-wide ${TONE_CLASSES[tone]} ${className}`}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT_CLASSES[tone]}`}
        />
      )}
      {children}
    </span>
  );
}
