import { motion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';
import { ThemeMode } from '../hooks/useTheme';

interface ThemeToggleProps {
  theme: ThemeMode;
  onToggle: () => void;
  /** Unique layoutId namespace when multiple toggles exist in DOM */
  id?: string;
}

export function ThemeToggle({ theme, onToggle, id = 'global-theme' }: ThemeToggleProps) {
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={onToggle}
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className="relative inline-flex h-9 items-center gap-0.5 rounded-full border border-border-subtle bg-surface-muted p-1 transition-colors hover:border-border-strong"
    >
      <span className="relative z-10 flex h-7 w-7 items-center justify-center rounded-full">
        {!isDark && (
          <motion.span
            layoutId={`${id}-thumb`}
            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            className="absolute inset-0 rounded-full bg-surface shadow-sm ring-1 ring-border-subtle"
            aria-hidden="true"
          />
        )}
        <Sun
          className={`relative z-10 h-3.5 w-3.5 transition-colors ${
            !isDark ? 'text-amber-600' : 'text-ink-muted'
          }`}
          aria-hidden="true"
        />
      </span>
      <span className="relative z-10 flex h-7 w-7 items-center justify-center rounded-full">
        {isDark && (
          <motion.span
            layoutId={`${id}-thumb`}
            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            className="absolute inset-0 rounded-full bg-surface-elevated shadow-sm ring-1 ring-border-strong"
            aria-hidden="true"
          />
        )}
        <Moon
          className={`relative z-10 h-3.5 w-3.5 transition-colors ${
            isDark ? 'text-blue-300' : 'text-ink-muted'
          }`}
          aria-hidden="true"
        />
      </span>
    </button>
  );
}
