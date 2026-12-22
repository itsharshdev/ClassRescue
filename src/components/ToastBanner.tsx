import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'warning' | 'info';
  title: string;
  description?: string;
}

interface ToastBannerProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 lg:bottom-6 lg:justify-end lg:px-6"
      aria-live="polite"
      role="status"
    >
      <AnimatePresence mode="wait">
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className={`pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-xl border p-3.5 shadow-[var(--shadow-elevated)] backdrop-blur-md ${
              toast.tone === 'success'
                ? 'border-green-border bg-surface text-ink-primary'
                : toast.tone === 'warning'
                ? 'border-amber-border bg-surface text-ink-primary'
                : 'border-brand-border bg-surface text-ink-primary'
            }`}
          >
            {toast.tone === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--green-solid)]" aria-hidden="true" />
            ) : toast.tone === 'warning' ? (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--amber-solid)]" aria-hidden="true" />
            ) : (
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-tight text-ink-primary">{toast.title}</p>
              {toast.description && (
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="rounded-lg p-1 text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
