import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { cloneTimetable } from '../data/officialData';
import { validateSchedule } from '../engine/conflictValidator';
import { DisruptionTarget, TimetableEntry, ValidationReport } from '../types/timetable';
import { StatusBadge } from './StatusBadge';

interface ValidationPanelProps {
  report: ValidationReport;
  title?: string;
  currentTimetable?: TimetableEntry[];
  activeDisruptions?: DisruptionTarget[];
  baselineTimetable?: TimetableEntry[];
  allowStressTest?: boolean;
}

export function ValidationPanel({
  report,
  title = 'Independent Conflict Validator',
  currentTimetable,
  activeDisruptions = [],
  baselineTimetable,
  allowStressTest = false,
}: ValidationPanelProps) {
  const [stressReport, setStressReport] = useState<{
    label: string;
    result: ValidationReport;
  } | null>(null);

  const runDoubleBookingTest = (kind: 'teacher' | 'room') => {
    if (!currentTimetable || currentTimetable.length < 2) return;
    const tampered = cloneTimetable(currentTimetable);
    if (kind === 'teacher') {
      const lab = tampered.find((e) => e.id === 'lec-sya-dbms-lab');
      const dsaB = tampered.find((e) => e.id === 'lec-syb-dsa');
      if (lab && dsaB) {
        lab.start = dsaB.start;
        lab.end = dsaB.end;
        lab.faculty = dsaB.faculty;
      }
      setStressReport({
        label: `Injected Teacher Double-Booking (${dsaB?.faculty ?? 'Patil'} assigned to 2 overlapping lectures)`,
        result: validateSchedule(tampered, activeDisruptions, baselineTimetable),
      });
    } else {
      const lab = tampered.find((e) => e.id === 'lec-sya-dbms-lab');
      const dsaB = tampered.find((e) => e.id === 'lec-syb-dsa');
      if (lab && dsaB) {
        lab.start = dsaB.start;
        lab.end = dsaB.end;
        lab.room = dsaB.room;
        lab.roomType = 'classroom';
      }
      setStressReport({
        label: `Injected Room Double-Booking & Lab Mismatch (Room ${dsaB?.room ?? '302'})`,
        result: validateSchedule(tampered, activeDisruptions, baselineTimetable),
      });
    }
  };

  const activeReport = stressReport ? stressReport.result : report;

  return (
    <section aria-label={title} className="cr-card rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
              activeReport.valid
                ? 'border-green-border bg-green-soft text-green-text'
                : 'border-red-border bg-red-soft text-red-text'
            }`}
          >
            {activeReport.valid ? (
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <div>
            <h2 className="text-sm font-semibold text-ink-primary">{title}</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Programmatic interval-overlap check across {activeReport.totalEntries} lectures. Zero
              AI guesswork.
            </p>
          </div>
        </div>

        <StatusBadge tone={activeReport.valid ? 'green' : 'red'} dot>
          {activeReport.valid
            ? '5 / 5 Passed'
            : `${activeReport.errorCount} Violation${activeReport.errorCount === 1 ? '' : 's'}`}
        </StatusBadge>
      </div>

      {stressReport && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-border bg-red-soft px-3 py-2 text-xs text-red-text"
        >
          <span>
            <strong className="font-semibold">Test Simulation:</strong> {stressReport.label} —{' '}
            {stressReport.result.valid ? 'Unexpectedly passed' : 'Correctly REJECTED by validator.'}
          </span>
          <button
            type="button"
            onClick={() => setStressReport(null)}
            className="rounded border border-red-border bg-surface px-2.5 py-1 text-[11px] font-medium text-red-text transition-colors hover:bg-red-soft"
          >
            Clear Test
          </button>
        </motion.div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        {activeReport.checks.map((check, i) => (
          <motion.div
            key={`${check.rule}-${activeReport.checkedAt}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04, duration: 0.22 }}
            className={`rounded-lg border p-3 ${
              check.passed
                ? 'border-border-subtle bg-surface-muted'
                : 'border-red-border bg-red-soft'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {check.passed ? (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--green-solid)]"
                  aria-hidden="true"
                />
              ) : (
                <XCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--red-solid)]"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0 flex-1">
                <p
                  className={`text-xs font-semibold ${
                    check.passed ? 'text-ink-primary' : 'text-red-text'
                  }`}
                >
                  {check.label}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">
                  {check.description}
                </p>
                <AnimatePresence>
                  {check.issues.length > 0 && (
                    <motion.ul
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-2 space-y-1 overflow-hidden border-t border-red-border pt-2"
                    >
                      {check.issues.map((issue, idx) => (
                        <li
                          key={`${issue.rule}-${idx}`}
                          className="text-[11px] leading-snug text-red-text"
                        >
                          {issue.message}
                        </li>
                      ))}
                    </motion.ul>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {allowStressTest && currentTimetable && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
            <FlaskConical className="h-3.5 w-3.5 text-brand-text" aria-hidden="true" />
            Verify validator rejection:
          </span>
          <button
            type="button"
            onClick={() => runDoubleBookingTest('teacher')}
            className="rounded-md border border-border-subtle bg-surface-muted px-2.5 py-1.5 text-[11px] font-medium text-ink-secondary transition-colors hover:border-red-border hover:bg-red-soft hover:text-red-text"
          >
            Simulate Teacher Clash
          </button>
          <button
            type="button"
            onClick={() => runDoubleBookingTest('room')}
            className="rounded-md border border-border-subtle bg-surface-muted px-2.5 py-1.5 text-[11px] font-medium text-ink-secondary transition-colors hover:border-red-border hover:bg-red-soft hover:text-red-text"
          >
            Simulate Room Clash
          </button>
        </div>
      )}
    </section>
  );
}
