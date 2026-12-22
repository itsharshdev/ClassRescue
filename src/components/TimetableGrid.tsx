import { useState } from 'react';
import { motion, LayoutGroup } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  DoorOpen,
  Monitor,
  UserCheck,
} from 'lucide-react';
import { formatRoomDisplay } from '../data/officialData';
import { formatInterval, TIME_SLOTS } from '../engine/intervals';
import { TimetableEntry } from '../types/timetable';
import { StatusBadge } from './StatusBadge';

export type TimetableMode = 'current' | 'original' | 'proposed';

interface TimetableGridProps {
  entries: TimetableEntry[];
  baselineEntries?: TimetableEntry[];
  affectedIds?: string[];
  modeLabel?: string;
  compact?: boolean;
  layoutNamespace?: string;
  showFilters?: boolean;
  toggleModes?: {
    active: 'original' | 'target';
    targetLabel: string;
    onChange: (next: 'original' | 'target') => void;
  };
}

type ClassFilter = 'all' | 'SY-A' | 'SY-B' | 'modified';

export function TimetableGrid({
  entries,
  baselineEntries,
  affectedIds = [],
  modeLabel,
  compact = false,
  layoutNamespace = 'live',
  showFilters = false,
  toggleModes,
}: TimetableGridProps) {
  const [filter, setFilter] = useState<ClassFilter>('all');
  const affectedSet = new Set(affectedIds);

  const visibleEntries = entries.filter((entry) => {
    if (filter === 'all') return true;
    if (filter === 'SY-A') return entry.className === 'SY-A';
    if (filter === 'SY-B') return entry.className === 'SY-B';
    const base = baselineEntries?.find((b) => b.id === entry.id);
    const isDiff =
      base &&
      (base.start !== entry.start ||
        base.end !== entry.end ||
        base.faculty !== entry.faculty ||
        base.room !== entry.room);
    return Boolean(entry.modified || isDiff || affectedSet.has(entry.id));
  });

  const filters: Array<{ id: ClassFilter; label: string }> = [
    { id: 'all', label: 'All Classes' },
    { id: 'SY-A', label: 'SY-A' },
    { id: 'SY-B', label: 'SY-B' },
    { id: 'modified', label: 'Changed' },
  ];

  return (
    <div className="space-y-4">
      {(showFilters || toggleModes || modeLabel) && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {showFilters ? (
            <div
              className="flex flex-wrap items-center gap-1 rounded-lg border border-border-subtle bg-surface-muted p-1"
              role="group"
              aria-label="Filter timetable entries"
            >
              {filters.map((f) => {
                const isActive = filter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    aria-pressed={isActive}
                    className={`relative rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      isActive ? 'text-ink-primary' : 'text-ink-muted hover:text-ink-secondary'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId={`${layoutNamespace}-filter-pill`}
                        transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                        className="absolute inset-0 rounded-md bg-brand-soft ring-1 ring-brand-border"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{f.label}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {modeLabel && (
                <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                  {modeLabel}
                </span>
              )}
            </div>
          )}

          {toggleModes && (
            <div
              className="inline-flex self-start rounded-lg border border-border-subtle bg-surface-muted p-1 sm:self-auto"
              role="group"
              aria-label="Compare schedule view"
            >
              <button
                type="button"
                onClick={() => toggleModes.onChange('original')}
                aria-pressed={toggleModes.active === 'original'}
                className={`relative rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  toggleModes.active === 'original'
                    ? 'text-ink-primary'
                    : 'text-ink-muted hover:text-ink-secondary'
                }`}
              >
                {toggleModes.active === 'original' && (
                  <motion.span
                    layoutId={`${layoutNamespace}-mode-pill`}
                    transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                    className="absolute inset-0 rounded-md bg-surface shadow-sm ring-1 ring-border-strong"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">Original</span>
              </button>
              <button
                type="button"
                onClick={() => toggleModes.onChange('target')}
                aria-pressed={toggleModes.active === 'target'}
                className={`relative rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  toggleModes.active === 'target'
                    ? 'text-brand-text'
                    : 'text-ink-muted hover:text-ink-secondary'
                }`}
              >
                {toggleModes.active === 'target' && (
                  <motion.span
                    layoutId={`${layoutNamespace}-mode-pill`}
                    transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                    className="absolute inset-0 rounded-md bg-brand-soft shadow-sm ring-1 ring-brand-border"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{toggleModes.targetLabel}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Time-slot matrix (3 columns on md+, stacked timeline on mobile — zero horizontal page overflow!) */}
      <LayoutGroup id={`timetable-${layoutNamespace}`}>
        <div
          className={`grid grid-cols-1 gap-3 ${
            compact ? 'md:grid-cols-3' : 'md:grid-cols-3 lg:gap-4'
          }`}
        >
          {TIME_SLOTS.map((slot) => {
            const slotEntries = visibleEntries
              .filter((e) => e.start === slot.start && e.end === slot.end)
              .sort((a, b) => a.className.localeCompare(b.className));

            return (
              <div
                key={`${slot.start}-${slot.end}`}
                className="ops-grid-bg flex min-h-[164px] flex-col rounded-xl border border-border-subtle bg-surface-muted p-3"
              >
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-border-subtle pb-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-brand-text" aria-hidden="true" />
                    <span className="font-mono text-xs font-semibold text-ink-primary tabular-nums">
                      {formatInterval(slot)}
                    </span>
                    {!compact && (
                      <span className="truncate text-[11px] text-ink-muted">
                        {slot.start === 10
                          ? '10:00–11:00 AM'
                          : slot.start === 11
                          ? '11:00–12:00 PM'
                          : '12:00–1:00 PM'}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 font-mono text-[10px] font-medium text-ink-muted tabular-nums">
                    {slotEntries.length} {slotEntries.length === 1 ? 'class' : 'classes'}
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-2.5">
                  {slotEntries.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border-strong px-3 py-6 text-center text-xs text-ink-muted">
                      {filter === 'all' ? 'No lectures scheduled' : 'No matching lectures'}
                    </div>
                  ) : (
                    slotEntries.map((entry) => {
                      const base = baselineEntries?.find((b) => b.id === entry.id);
                      const timeChanged = Boolean(
                        base && (base.start !== entry.start || base.end !== entry.end)
                      );
                      const facultyChanged = Boolean(
                        base && base.faculty.toLowerCase() !== entry.faculty.toLowerCase()
                      );
                      const roomChanged = Boolean(
                        base && base.room.toLowerCase() !== entry.room.toLowerCase()
                      );
                      const isModified = Boolean(
                        entry.modified || timeChanged || facultyChanged || roomChanged
                      );
                      const isAffected = affectedSet.has(entry.id);

                      const cardToneClass = isAffected
                        ? 'border-amber-border bg-amber-soft border-l-[3px] border-l-[var(--amber-solid)]'
                        : isModified
                        ? 'border-green-border bg-green-soft border-l-[3px] border-l-[var(--green-solid)]'
                        : 'border-border-subtle bg-surface border-l-[3px] border-l-[var(--brand-primary)] hover:border-border-strong shadow-[var(--shadow-card)]';

                      return (
                        <motion.article
                          key={entry.id}
                          layout
                          layoutId={`${layoutNamespace}-lec-${entry.id}`}
                          transition={{
                            layout: { type: 'spring', stiffness: 320, damping: 30 },
                          }}
                          className={`rounded-lg border p-3 transition-colors ${cardToneClass}`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5">
                              <span className="rounded bg-brand-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brand-text">
                                {entry.className}
                              </span>
                              <span className="text-[11px] font-medium text-ink-muted">
                                {entry.sessionType === 'lab' ? 'Lab' : 'Lecture'}
                              </span>
                            </div>

                            {isAffected ? (
                              <StatusBadge tone="amber" dot>
                                Affected
                              </StatusBadge>
                            ) : isModified ? (
                              <StatusBadge tone="green" dot>
                                Recovered
                              </StatusBadge>
                            ) : (
                              <StatusBadge tone="neutral">Original</StatusBadge>
                            )}
                          </div>

                          <h3 className="mt-2 flex items-center gap-2 text-sm font-semibold text-ink-primary">
                            {entry.sessionType === 'lab' && (
                              <Monitor
                                className="h-4 w-4 shrink-0 text-brand-text"
                                aria-hidden="true"
                              />
                            )}
                            <span className="truncate">{entry.subject}</span>
                          </h3>

                          <div className="mt-2.5 space-y-1.5 text-xs">
                            <div className="flex flex-wrap items-center gap-1.5 text-ink-secondary">
                              <UserCheck
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  facultyChanged ? 'text-[var(--green-solid)]' : 'text-ink-muted'
                                }`}
                                aria-hidden="true"
                              />
                              {facultyChanged && base ? (
                                <span className="inline-flex flex-wrap items-center gap-1">
                                  <span className="text-ink-muted line-through">
                                    {base.faculty}
                                  </span>
                                  <ArrowRight className="h-3 w-3 text-[var(--green-solid)]" aria-hidden="true" />
                                  <span className="font-semibold text-green-text">
                                    {entry.faculty}
                                  </span>
                                </span>
                              ) : (
                                <span className="font-medium text-ink-primary">{entry.faculty}</span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-ink-secondary">
                              <DoorOpen
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  roomChanged ? 'text-[var(--green-solid)]' : 'text-ink-muted'
                                }`}
                                aria-hidden="true"
                              />
                              {roomChanged && base ? (
                                <span className="inline-flex flex-wrap items-center gap-1">
                                  <span className="text-ink-muted line-through">
                                    {formatRoomDisplay(base.room)}
                                  </span>
                                  <ArrowRight className="h-3 w-3 text-[var(--green-solid)]" aria-hidden="true" />
                                  <span className="font-semibold text-green-text">
                                    {formatRoomDisplay(entry.room)}
                                  </span>
                                </span>
                              ) : (
                                <span className="font-medium text-ink-primary">
                                  {formatRoomDisplay(entry.room)}
                                </span>
                              )}
                            </div>

                            {timeChanged && base && (
                              <div className="flex items-center gap-1.5 pt-0.5 text-[11px] font-medium text-green-text">
                                <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--green-solid)]" aria-hidden="true" />
                                <span className="font-mono text-ink-muted line-through tabular-nums">
                                  {formatInterval({ start: base.start, end: base.end })}
                                </span>
                                <ArrowRight className="h-3 w-3 text-[var(--green-solid)]" aria-hidden="true" />
                                <span className="font-mono font-semibold tabular-nums">
                                  {formatInterval({ start: entry.start, end: entry.end })}
                                </span>
                              </div>
                            )}
                          </div>

                          {isAffected && (
                            <div className="mt-2.5 flex items-center gap-1.5 border-t border-amber-border pt-2 text-[11px] font-medium text-amber-text">
                              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Impacted by disruption</span>
                            </div>
                          )}
                          {!isAffected && isModified && (
                            <div className="mt-2.5 flex items-center gap-1.5 border-t border-green-border pt-2 text-[11px] font-medium text-green-text">
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Conflict-free recovery</span>
                            </div>
                          )}
                        </motion.article>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </LayoutGroup>
    </div>
  );
}
