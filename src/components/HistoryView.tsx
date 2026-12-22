import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  History,
  XCircle,
} from 'lucide-react';
import { formatRoomDisplay } from '../data/officialData';
import { formatInterval } from '../engine/intervals';
import { AppView, RecoveryRecord } from '../types/timetable';
import { StatusBadge } from './StatusBadge';

interface HistoryViewProps {
  records: RecoveryRecord[];
  onNavigate: (view: AppView) => void;
}

export function HistoryView({ records, onNavigate }: HistoryViewProps) {
  if (records.length === 0) {
    return (
      <section className="cr-card flex flex-col items-center justify-center rounded-2xl border-dashed px-6 py-16 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-border-subtle bg-surface-muted text-ink-muted">
          <History className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-ink-primary">No recovery history yet</h2>
        <p className="mt-1.5 max-w-md text-sm text-ink-secondary">
          Every analyzed and applied timetable recovery is recorded here with full before/after
          diffs and validation status.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('disruptions')}
          className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-hover)]"
        >
          Report a Disruption
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-ink-primary">
          Disruption &amp; Recovery Audit Trail
        </h2>
        <p className="mt-0.5 text-xs text-ink-muted">
          {records.length} recorded event{records.length === 1 ? '' : 's'} persisted locally in your
          browser.
        </p>
      </div>

      <div className="space-y-3">
        {records.map((rec, index) => (
          <motion.article
            key={rec.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.04, duration: 0.22 }}
            className="cr-card rounded-2xl p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    tone={
                      rec.status === 'applied'
                        ? 'green'
                        : rec.status === 'no_solution'
                        ? 'red'
                        : 'brand'
                    }
                    dot
                  >
                    {rec.status === 'applied'
                      ? 'Applied'
                      : rec.status === 'no_solution'
                      ? 'No Solution'
                      : 'Reserve Logged'}
                  </StatusBadge>
                  <StatusBadge tone="neutral">
                    {rec.affectedCount} lecture{rec.affectedCount === 1 ? '' : 's'} impacted
                  </StatusBadge>
                  {rec.validationPassed ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-green-text">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      5/5 Verified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-red-text">
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Unresolved
                    </span>
                  )}
                </div>

                <h3 className="mt-2.5 text-sm font-semibold text-ink-primary">
                  &ldquo;{rec.disruption.rawInput}&rdquo;
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{rec.summary}</p>
              </div>

              <span className="shrink-0 font-mono text-[11px] text-ink-muted tabular-nums">
                {new Date(rec.appliedAt).toLocaleString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  day: '2-digit',
                  month: 'short',
                })}
              </span>
            </div>

            {rec.changes.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-border-subtle pt-3">
                {rec.changes.map((c) => (
                  <div
                    key={`${rec.id}-${c.entryId}`}
                    className="flex flex-col gap-2 rounded-lg border border-border-subtle bg-surface-muted p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-brand-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brand-text">
                        {c.className}
                      </span>
                      <span className="font-semibold text-ink-primary">{c.subject}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
                      <span className="text-ink-muted line-through">
                        {formatInterval(c.before)} • {c.before.faculty} •{' '}
                        {formatRoomDisplay(c.before.room)}
                      </span>
                      <ArrowRight
                        className="h-3.5 w-3.5 text-[var(--green-solid)]"
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-green-text">
                        {formatInterval(c.after)} • {c.after.faculty} •{' '}
                        {formatRoomDisplay(c.after.room)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {rec.bottlenecks && rec.bottlenecks.length > 0 && (
              <div className="mt-3 space-y-1.5 rounded-lg border border-red-border bg-red-soft p-3 text-xs text-red-text">
                {rec.bottlenecks.map((b) => (
                  <div key={b.entryId} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      <strong>
                        {b.className} {b.subject}:
                      </strong>{' '}
                      {b.reasons.join(' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </motion.article>
        ))}
      </div>
    </div>
  );
}
