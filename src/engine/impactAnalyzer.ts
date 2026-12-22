import { formatRoomDisplay } from '../data/officialData';
import {
  AffectedEntryDetail,
  DisruptionTarget,
  ImpactReport,
  TimetableEntry,
} from '../types/timetable';
import { formatInterval, intervalsOverlap } from './intervals';

/**
 * Checks whether a single timetable entry is affected by a given disruption target
 * using half-open interval overlap logic.
 */
export function doesTargetAffectEntry(
  entry: TimetableEntry,
  target: DisruptionTarget
): boolean {
  const entryInterval = { start: entry.start, end: entry.end };
  if (!intervalsOverlap(entryInterval, target.interval)) {
    return false;
  }
  if (target.resourceType === 'faculty') {
    return entry.faculty.toLowerCase() === target.resourceName.toLowerCase();
  }
  return entry.room.toLowerCase() === target.resourceName.toLowerCase();
}

/**
 * Identifies every timetable entry impacted by the parsed disruption targets
 * and clearly separates affected from unaffected entries.
 */
export function analyzeImpact(
  currentTimetable: TimetableEntry[],
  targets: DisruptionTarget[]
): ImpactReport {
  const affectedEntries: AffectedEntryDetail[] = [];
  const unaffectedEntries: TimetableEntry[] = [];
  const notes: string[] = [];

  for (const entry of currentTimetable) {
    const matched = targets.find((t) => doesTargetAffectEntry(entry, t));
    if (matched) {
      const resourceLabel =
        matched.resourceType === 'room'
          ? formatRoomDisplay(matched.resourceName)
          : matched.resourceName;
      const reason =
        matched.resourceType === 'faculty'
          ? `${resourceLabel} is unavailable (${matched.disruptionType.replace('_', ' ')}) during ${formatInterval(matched.interval)}, which overlaps ${entry.className} ${entry.subject} (${formatInterval({ start: entry.start, end: entry.end })}).`
          : `${resourceLabel} is unavailable (${matched.disruptionType.replace('_', ' ')}) during ${formatInterval(matched.interval)}, where ${entry.className} ${entry.subject} is scheduled (${formatInterval({ start: entry.start, end: entry.end })}).`;

      affectedEntries.push({
        entry,
        reason,
        matchedTarget: matched,
        wasPreviouslyModified: Boolean(entry.modified),
      });
    } else {
      unaffectedEntries.push(entry);
    }
  }

  const reserveResourceImpacted = targets.length > 0 && affectedEntries.length === 0;
  if (reserveResourceImpacted) {
    const labels = targets
      .map((t) =>
        t.resourceType === 'room'
          ? `${formatRoomDisplay(t.resourceName)} (${formatInterval(t.interval)})`
          : `${t.resourceName} (${formatInterval(t.interval)})`
      )
      .join(', ');
    notes.push(
      `No scheduled lectures currently overlap ${labels}. The resource will be marked unavailable and excluded from future recovery plans.`
    );
  }

  if (affectedEntries.some((a) => a.wasPreviouslyModified)) {
    notes.push(
      'One or more affected entries were modified by an earlier recovery plan. Re-scheduling will preserve all other approved changes.'
    );
  }

  return {
    affectedEntries,
    unaffectedEntries,
    affectedCount: affectedEntries.length,
    totalEntries: currentTimetable.length,
    reserveResourceImpacted,
    notes,
  };
}
