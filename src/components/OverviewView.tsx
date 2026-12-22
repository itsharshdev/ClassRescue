import { useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  DoorOpen,
  History,
  UserCheck,
  Zap,
} from 'lucide-react';
import {
  EXAMPLE_PROMPTS,
  OFFICIAL_FACULTY,
  OFFICIAL_ROOMS,
} from '../data/officialData';
import { formatInterval, intervalsOverlap, TIME_SLOTS } from '../engine/intervals';
import { ThemeMode } from '../hooks/useTheme';
import { AppView, PersistedState, ValidationReport } from '../types/timetable';
import { StatusBadge } from './StatusBadge';
import { TimetableGrid } from './TimetableGrid';

interface OverviewViewProps {
  state: PersistedState;
  validation: ValidationReport;
  theme: ThemeMode;
  onQuickReport: (text: string) => void;
  onNavigate: (view: AppView) => void;
}

export function OverviewView({
  state,
  validation,
  theme,
  onQuickReport,
  onNavigate,
}: OverviewViewProps) {
  const [quickInput, setQuickInput] = useState('');

  const scheduledCount = state.currentTimetable.length;
  const activeDisruptionsCount = state.activeDisruptions.length;
  const modifiedLecturesCount = state.currentTimetable.filter((e) => e.modified).length;
  const resolvedCount = state.recoveryHistory.filter(
    (r) => r.status === 'applied' || r.status === 'no_changes_needed'
  ).length;
  const totalAffectedHandled = state.recoveryHistory.reduce(
    (sum, r) => sum + r.affectedCount,
    0
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!quickInput.trim()) return;
    onQuickReport(quickInput.trim());
    setQuickInput('');
  };

  const kpis = [
    {
      label: "Today's Lectures",
      value: scheduledCount,
      hint: `${modifiedLecturesCount} modified from original`,
      icon: CalendarDays,
      tone: 'text-brand-text bg-brand-soft border-brand-border',
    },
    {
      label: 'Active Disruptions',
      value: activeDisruptionsCount,
      hint:
        activeDisruptionsCount === 0
          ? 'No active resource outages'
          : 'Tracked in constraint solver',
      icon: AlertTriangle,
      tone:
        activeDisruptionsCount > 0
          ? 'text-amber-text bg-amber-soft border-amber-border'
          : 'text-ink-muted bg-surface-muted border-border-subtle',
    },
    {
      label: 'Lectures Impacted',
      value: totalAffectedHandled,
      hint:
        totalAffectedHandled === 0
          ? 'All slots running on original'
          : `${modifiedLecturesCount} currently reassigned`,
      icon: Zap,
      tone:
        totalAffectedHandled > 0
          ? 'text-brand-text bg-brand-soft border-brand-border'
          : 'text-ink-muted bg-surface-muted border-border-subtle',
    },
    {
      label: 'Resolved Incidents',
      value: resolvedCount,
      hint: validation.valid ? 'Validator: 5/5 passed' : `${validation.errorCount} clashes`,
      icon: CheckCircle2,
      tone: validation.valid
        ? 'text-green-text bg-green-soft border-green-border'
        : 'text-red-text bg-red-soft border-red-border',
    },
  ];

  const listedFaculty = OFFICIAL_FACULTY.filter((f) => f.freePeriods.length > 0);
  const listedRooms = OFFICIAL_ROOMS.filter((r) => r.freePeriods.length > 0);
  const bannerImage = theme === 'dark' ? '/images/campus-dark.jpg' : '/images/campus-light.jpg';

  return (
    <div className="space-y-6">
      {/* Editorial Campus Command Banner — Restraint + High Legibility Scrim */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="cr-card relative overflow-hidden rounded-2xl"
      >
        {/* Subtle campus photo pinned to right half with theme-matched scrim */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <img
            src={bannerImage}
            alt=""
            className="h-full w-full object-cover object-center opacity-55"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <div className="absolute inset-0" style={{ background: 'var(--banner-scrim)' }} />
        </div>

        <div className="relative z-10 p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-brand-border bg-brand-soft px-2.5 py-0.5 text-[11px] font-medium text-brand-text backdrop-blur-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand-primary)]" aria-hidden="true" />
                Academic Continuity Control Centre
              </div>
              <h2 className="mt-2.5 text-xl font-semibold tracking-tight text-ink-primary sm:text-2xl">
                Report a disruption. Recover a conflict-free timetable.
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                Describe a faculty absence or room outage in plain English. ClassRescue identifies
                impacted sessions, solves replacements against official availability, and validates
                every constraint deterministically.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('timetable')}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-border-strong bg-surface/90 px-3.5 py-2 text-xs font-medium text-ink-primary backdrop-blur-sm transition-colors hover:bg-surface-muted"
              >
                <CalendarDays className="h-4 w-4 text-brand-text" aria-hidden="true" />
                Live Timetable
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-5">
            <label htmlFor="quick-disruption-input" className="sr-only">
              Report a timetable disruption in everyday language
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <input
                id="quick-disruption-input"
                type="text"
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder='Try: "Patil sir is on leave after 11." or "Lab 2 PCs are down today."'
                className="min-h-[46px] flex-1 rounded-xl border border-border-strong bg-[var(--bg-input)] px-4 text-sm text-ink-primary placeholder:text-ink-muted transition-colors focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-brand-border"
              />
              <button
                type="submit"
                className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] active:scale-[0.99]"
              >
                Analyze Disruption
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-ink-muted">Quick scenarios:</span>
            {EXAMPLE_PROMPTS.slice(0, 4).map((prompt) => (
              <button
                key={prompt.text}
                type="button"
                onClick={() => onQuickReport(prompt.text)}
                className="rounded-lg border border-border-subtle bg-surface/85 px-2.5 py-1 text-xs text-ink-secondary backdrop-blur-sm transition-colors hover:border-brand-border hover:bg-brand-soft hover:text-brand-text"
              >
                {prompt.label}
              </button>
            ))}
          </div>
        </div>
      </motion.section>

      {/* Real Data-Derived KPI Strip */}
      <section aria-label="Operations summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {kpis.map((kpi, index) => {
          const Icon = kpi.icon;
          return (
            <motion.div
              key={kpi.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 * index, duration: 0.25 }}
              className="cr-card rounded-xl p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">{kpi.label}</span>
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${kpi.tone}`}>
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-ink-primary tabular-nums sm:text-3xl">
                {kpi.value}
              </p>
              <p className="mt-1 truncate text-[11px] text-ink-muted">{kpi.hint}</p>
            </motion.div>
          );
        })}
      </section>

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Live Timetable Snapshot */}
        <section className="cr-card space-y-3 rounded-2xl p-4 sm:p-5 xl:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink-primary">Today&apos;s Live Schedule</h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                {modifiedLecturesCount > 0
                  ? `${modifiedLecturesCount} approved recovery adjustment${modifiedLecturesCount === 1 ? '' : 's'} active`
                  : 'Running official AIgnite 2026 baseline timetable'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('timetable')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-text hover:underline"
            >
              Open full view
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <TimetableGrid
            entries={state.currentTimetable}
            baselineEntries={state.originalTimetable}
            compact
            layoutNamespace="overview"
          />
        </section>

        {/* Right Column */}
        <div className="space-y-5">
          {/* Resource Availability */}
          <section className="cr-card rounded-2xl p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-ink-primary">Resource Availability</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Official free periods reflecting current assignments &amp; outages
            </p>

            <div className="mt-4 space-y-2.5">
              {[
                ...listedFaculty.map((f) => ({
                  kind: 'faculty' as const,
                  name: f.name,
                  label: f.name,
                  freePeriods: f.freePeriods,
                })),
                ...listedRooms.map((r) => ({
                  kind: 'room' as const,
                  name: r.name,
                  label: r.displayName,
                  freePeriods: r.freePeriods,
                })),
              ].map((res) => {
                const Icon = res.kind === 'faculty' ? UserCheck : DoorOpen;
                return (
                  <div
                    key={`${res.kind}-${res.name}`}
                    className="rounded-lg border border-border-subtle bg-surface-muted p-2.5"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-medium text-ink-primary">
                        <Icon className="h-3.5 w-3.5 text-brand-text" aria-hidden="true" />
                        {res.label}
                      </span>
                      <span className="font-mono text-[10px] text-ink-muted tabular-nums">
                        Listed: {res.freePeriods.map(formatInterval).join(', ')}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {TIME_SLOTS.map((slot) => {
                        const isListedFree = res.freePeriods.some(
                          (fp) => fp.start <= slot.start && fp.end >= slot.end
                        );
                        const isDisrupted = state.activeDisruptions.some(
                          (d) =>
                            d.resourceType === res.kind &&
                            d.resourceName.toLowerCase() === res.name.toLowerCase() &&
                            intervalsOverlap(d.interval, slot)
                        );
                        const isAssigned = state.currentTimetable.some((e) => {
                          if (!intervalsOverlap({ start: e.start, end: e.end }, slot)) return false;
                          return res.kind === 'faculty'
                            ? e.faculty.toLowerCase() === res.name.toLowerCase()
                            : e.room.toLowerCase() === res.name.toLowerCase();
                        });

                        let cellClass = 'border-border-subtle bg-surface text-ink-muted';
                        let statusText = 'N/A';
                        if (isDisrupted) {
                          cellClass = 'border-red-border bg-red-soft text-red-text';
                          statusText = 'Outage';
                        } else if (isAssigned) {
                          cellClass = 'border-brand-border bg-brand-soft text-brand-text';
                          statusText = 'In Use';
                        } else if (isListedFree) {
                          cellClass = 'border-green-border bg-green-soft text-green-text';
                          statusText = 'Free';
                        }

                        return (
                          <div
                            key={`${res.name}-${slot.start}`}
                            className={`flex flex-col items-center rounded border py-1 text-center ${cellClass}`}
                          >
                            <span className="font-mono text-[10px] font-medium tabular-nums">
                              {formatInterval(slot)}
                            </span>
                            <span className="text-[10px] leading-tight">{statusText}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Recent Recovery Activity */}
          <section className="cr-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink-primary">Recent Recovery Activity</h2>
              {state.recoveryHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('history')}
                  className="text-xs font-semibold text-brand-text hover:underline"
                >
                  View all
                </button>
              )}
            </div>

            {state.recoveryHistory.length === 0 ? (
              <div className="mt-4 flex flex-col items-center rounded-lg border border-dashed border-border-strong px-4 py-6 text-center">
                <History className="h-6 w-6 text-ink-muted" aria-hidden="true" />
                <p className="mt-2 text-xs font-medium text-ink-secondary">
                  No disruptions applied yet
                </p>
                <p className="mt-1 text-[11px] text-ink-muted">
                  Run a scenario above to see impact analysis, validation, and recovery logs.
                </p>
              </div>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {state.recoveryHistory.slice(0, 4).map((rec) => (
                  <li
                    key={rec.id}
                    className="rounded-lg border border-border-subtle bg-surface-muted p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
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
                          ? 'Unresolved'
                          : 'Logged'}
                      </StatusBadge>
                      <span className="font-mono text-[10px] text-ink-muted tabular-nums">
                        {new Date(rec.appliedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-medium text-ink-primary">
                      &ldquo;{rec.disruption.rawInput}&rdquo;
                    </p>
                    <p className="mt-1 text-[11px] leading-snug text-ink-muted">{rec.summary}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
