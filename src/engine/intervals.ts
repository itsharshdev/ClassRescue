import { TimeInterval } from '../types/timetable';

/** Standard academic day slots covered by the official sample data (10 AM - 1 PM). */
export const DAY_START = 10;
export const DAY_END = 13;

export const TIME_SLOTS: TimeInterval[] = [
  { start: 10, end: 11 },
  { start: 11, end: 12 },
  { start: 12, end: 13 },
];

/**
 * Half-open interval overlap check: [a.start, a.end) overlaps [b.start, b.end)
 * e.g. [10, 11) and [11, 13) do NOT overlap; [11, 12) and [11, 13) DO overlap.
 */
export function intervalsOverlap(a: TimeInterval, b: TimeInterval): boolean {
  return a.start < b.end && b.start < a.end;
}

/**
 * Returns true if `outer` completely covers `inner` ([outer.start, outer.end) >= [inner.start, inner.end)).
 */
export function intervalCovers(outer: TimeInterval, inner: TimeInterval): boolean {
  return outer.start <= inner.start && outer.end >= inner.end;
}

/**
 * Checks whether a list of free intervals (merging contiguous intervals first) covers `target`.
 */
export function intervalsCover(freeList: TimeInterval[], target: TimeInterval): boolean {
  if (freeList.length === 0) return false;
  const sorted = [...freeList].sort((a, b) => a.start - b.start);
  const merged: TimeInterval[] = [];
  for (const iv of sorted) {
    const prev = merged[merged.length - 1];
    if (prev && iv.start <= prev.end) {
      prev.end = Math.max(prev.end, iv.end);
    } else {
      merged.push({ start: iv.start, end: iv.end });
    }
  }
  return merged.some((iv) => intervalCovers(iv, target));
}

/**
 * Formats 24-hour number into compact 12-hour label without minutes: 10 -> "10", 12 -> "12", 13 -> "1".
 */
export function formatCompactHour(hour: number): string {
  const h = hour > 12 ? hour - 12 : hour;
  return `${h}`;
}

/**
 * Formats an interval in the official table notation, e.g. "10–11", "12–1".
 */
export function formatInterval(interval: TimeInterval): string {
  return `${formatCompactHour(interval.start)}–${formatCompactHour(interval.end)}`;
}

/**
 * Formats an interval with AM/PM for notices and human-friendly explanations.
 */
export function formatIntervalLong(interval: TimeInterval): string {
  const startLabel = formatHourWithMeridiem(interval.start);
  const endLabel = formatHourWithMeridiem(interval.end);
  return `${startLabel} – ${endLabel}`;
}

export function formatHourWithMeridiem(hour: number): string {
  const meridiem = hour >= 12 ? 'PM' : 'AM';
  const h = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  return `${h}:00 ${meridiem}`;
}

export function sameInterval(a: TimeInterval, b: TimeInterval): boolean {
  return a.start === b.start && a.end === b.end;
}
