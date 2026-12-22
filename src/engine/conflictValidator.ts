import {
  formatRoomDisplay,
  getFacultyByName,
  getRoomByName,
  OFFICIAL_FACULTY,
  OFFICIAL_ROOMS,
  OFFICIAL_TIMETABLE,
} from '../data/officialData';
import {
  DisruptionTarget,
  TimeInterval,
  TimetableEntry,
  ValidationCheckResult,
  ValidationIssue,
  ValidationReport,
} from '../types/timetable';
import { formatInterval, intervalsCover, intervalsOverlap } from './intervals';

/**
 * Checks whether a faculty member is available during `interval` according to:
 * 1) Active disruption targets (always overrides everything)
 * 2) Either explicit free periods from the official availability table,
 *    OR the teacher's original assigned slot for this exact lecture (if un-disrupted).
 */
export function isFacultyAvailableForEntry(
  facultyName: string,
  interval: TimeInterval,
  entryId: string,
  activeDisruptions: DisruptionTarget[],
  baselineTimetable: TimetableEntry[] = OFFICIAL_TIMETABLE
): { available: boolean; reason?: string } {
  const facultyRecord = getFacultyByName(facultyName);
  if (!facultyRecord) {
    return { available: false, reason: `Unknown faculty member "${facultyName}".` };
  }

  // Disruption override check
  const blocking = activeDisruptions.find(
    (d) =>
      d.resourceType === 'faculty' &&
      d.resourceName.toLowerCase() === facultyName.toLowerCase() &&
      intervalsOverlap(interval, d.interval)
  );
  if (blocking) {
    return {
      available: false,
      reason: `${facultyName} has an active disruption (${blocking.disruptionType.replace('_', ' ')}) during ${formatInterval(blocking.interval)}.`,
    };
  }

  // Explicit free period check
  if (intervalsCover(facultyRecord.freePeriods, interval)) {
    return { available: true };
  }

  // Retaining own original slot (only if teacher & time match the baseline entry)
  const baseline = baselineTimetable.find((e) => e.id === entryId);
  if (
    baseline &&
    baseline.faculty.toLowerCase() === facultyName.toLowerCase() &&
    baseline.start === interval.start &&
    baseline.end === interval.end
  ) {
    return { available: true };
  }

  const freeText =
    facultyRecord.freePeriods.length > 0
      ? facultyRecord.freePeriods.map(formatInterval).join(', ')
      : 'none listed outside original slot';
  return {
    available: false,
    reason: `${facultyName} is not listed as free during ${formatInterval(interval)} (listed free: ${freeText}).`,
  };
}

/**
 * Checks whether a room is available during `interval` according to:
 * 1) Active disruption targets
 * 2) Either explicit free periods from the official availability table,
 *    OR the room's original assigned slot for this exact lecture (e.g., retaining Room 302 for SY-B DSA 11–12).
 */
export function isRoomAvailableForEntry(
  roomName: string,
  interval: TimeInterval,
  entryId: string,
  activeDisruptions: DisruptionTarget[],
  baselineTimetable: TimetableEntry[] = OFFICIAL_TIMETABLE
): { available: boolean; reason?: string } {
  const roomRecord = getRoomByName(roomName);
  if (!roomRecord) {
    return { available: false, reason: `Unknown room "${roomName}".` };
  }

  // Disruption override check
  const blocking = activeDisruptions.find(
    (d) =>
      d.resourceType === 'room' &&
      d.resourceName.toLowerCase() === roomName.toLowerCase() &&
      intervalsOverlap(interval, d.interval)
  );
  if (blocking) {
    return {
      available: false,
      reason: `${roomRecord.displayName} has an active disruption (${blocking.disruptionType.replace('_', ' ')}) during ${formatInterval(blocking.interval)}.`,
    };
  }

  // Explicit free period check
  if (intervalsCover(roomRecord.freePeriods, interval)) {
    return { available: true };
  }

  // Retaining own original slot room (e.g. SY-B DSA retains Room 302 at 11–12 when Patil → Deshmukh)
  const baseline = baselineTimetable.find((e) => e.id === entryId);
  if (
    baseline &&
    baseline.room.toLowerCase() === roomName.toLowerCase() &&
    baseline.start === interval.start &&
    baseline.end === interval.end
  ) {
    return { available: true };
  }

  const freeText =
    roomRecord.freePeriods.length > 0
      ? roomRecord.freePeriods.map(formatInterval).join(', ')
      : 'none listed outside original slot';
  return {
    available: false,
    reason: `${roomRecord.displayName} is not listed as free during ${formatInterval(interval)} (listed free: ${freeText}).`,
  };
}

/**
 * Independent programmatic conflict validator.
 * Checks ALL 5 scheduling invariants using real interval-overlap math:
 *  1. NO_TEACHER_CLASH       — A teacher cannot teach two overlapping lectures.
 *  2. NO_CLASS_CLASH         — A class/division cannot attend two overlapping lectures.
 *  3. NO_ROOM_CLASH          — A room cannot host two overlapping lectures.
 *  4. LAB_COMPATIBILITY      — A lab session must use a lab room.
 *  5. RESOURCE_AVAILABILITY  — Assigned teacher & room must be available and undisrupted.
 *
 * Never depends on AI or LLM explanations.
 */
export function validateSchedule(
  schedule: TimetableEntry[],
  activeDisruptions: DisruptionTarget[] = [],
  baselineTimetable: TimetableEntry[] = OFFICIAL_TIMETABLE
): ValidationReport {
  const teacherIssues: ValidationIssue[] = [];
  const classIssues: ValidationIssue[] = [];
  const roomIssues: ValidationIssue[] = [];
  const labIssues: ValidationIssue[] = [];
  const availabilityIssues: ValidationIssue[] = [];

  // Pairwise interval overlap checks (Rules 1, 2, 3)
  for (let i = 0; i < schedule.length; i++) {
    for (let j = i + 1; j < schedule.length; j++) {
      const a = schedule[i];
      const b = schedule[j];
      const aIv = { start: a.start, end: a.end };
      const bIv = { start: b.start, end: b.end };

      if (!intervalsOverlap(aIv, bIv)) continue;

      const overlapIv: TimeInterval = {
        start: Math.max(a.start, b.start),
        end: Math.min(a.end, b.end),
      };

      // 1. Teacher clash
      if (a.faculty.toLowerCase() === b.faculty.toLowerCase()) {
        teacherIssues.push({
          rule: 'NO_TEACHER_CLASH',
          severity: 'error',
          message: `Teacher double-booking: ${a.faculty} assigned to both ${a.className} ${a.subject} (${formatInterval(aIv)}) and ${b.className} ${b.subject} (${formatInterval(bIv)}).`,
          entryIds: [a.id, b.id],
          interval: overlapIv,
          resourceName: a.faculty,
        });
      }

      // 2. Class clash
      if (a.className.toLowerCase() === b.className.toLowerCase()) {
        classIssues.push({
          rule: 'NO_CLASS_CLASH',
          severity: 'error',
          message: `Class double-booking: ${a.className} scheduled for both ${a.subject} (${formatInterval(aIv)}) and ${b.subject} (${formatInterval(bIv)}).`,
          entryIds: [a.id, b.id],
          interval: overlapIv,
          resourceName: a.className,
        });
      }

      // 3. Room clash
      if (a.room.toLowerCase() === b.room.toLowerCase()) {
        roomIssues.push({
          rule: 'NO_ROOM_CLASH',
          severity: 'error',
          message: `Room double-booking: ${formatRoomDisplay(a.room)} hosts both ${a.className} ${a.subject} (${formatInterval(aIv)}) and ${b.className} ${b.subject} (${formatInterval(bIv)}).`,
          entryIds: [a.id, b.id],
          interval: overlapIv,
          resourceName: a.room,
        });
      }
    }
  }

  // Per-entry checks (Rules 4 & 5)
  for (const entry of schedule) {
    const iv = { start: entry.start, end: entry.end };
    const roomMeta = getRoomByName(entry.room);
    const actualRoomType = roomMeta?.type ?? entry.roomType;

    // 4. Lab room compatibility
    if (entry.sessionType === 'lab' && actualRoomType !== 'lab') {
      labIssues.push({
        rule: 'LAB_COMPATIBILITY',
        severity: 'error',
        message: `Incompatible room: ${entry.className} ${entry.subject} is a laboratory session and cannot be held in ${formatRoomDisplay(entry.room)} (${actualRoomType}).`,
        entryIds: [entry.id],
        interval: iv,
        resourceName: entry.room,
      });
    }

    // 5a. Faculty availability & disruption check
    const facKnown = OFFICIAL_FACULTY.some((f) => f.name.toLowerCase() === entry.faculty.toLowerCase());
    if (!facKnown) {
      availabilityIssues.push({
        rule: 'RESOURCE_AVAILABILITY',
        severity: 'error',
        message: `Unrecognized faculty "${entry.faculty}" assigned to ${entry.className} ${entry.subject}.`,
        entryIds: [entry.id],
        interval: iv,
        resourceName: entry.faculty,
      });
    } else {
      const facCheck = isFacultyAvailableForEntry(
        entry.faculty,
        iv,
        entry.id,
        activeDisruptions,
        baselineTimetable
      );
      if (!facCheck.available) {
        availabilityIssues.push({
          rule: 'RESOURCE_AVAILABILITY',
          severity: 'error',
          message: `${entry.className} ${entry.subject} (${formatInterval(iv)}): ${facCheck.reason}`,
          entryIds: [entry.id],
          interval: iv,
          resourceName: entry.faculty,
        });
      }
    }

    // 5b. Room availability & disruption check
    const roomKnown = OFFICIAL_ROOMS.some((r) => r.name.toLowerCase() === entry.room.toLowerCase());
    if (!roomKnown) {
      availabilityIssues.push({
        rule: 'RESOURCE_AVAILABILITY',
        severity: 'error',
        message: `Unrecognized room "${entry.room}" assigned to ${entry.className} ${entry.subject}.`,
        entryIds: [entry.id],
        interval: iv,
        resourceName: entry.room,
      });
    } else {
      const roomCheck = isRoomAvailableForEntry(
        entry.room,
        iv,
        entry.id,
        activeDisruptions,
        baselineTimetable
      );
      if (!roomCheck.available) {
        availabilityIssues.push({
          rule: 'RESOURCE_AVAILABILITY',
          severity: 'error',
          message: `${entry.className} ${entry.subject} (${formatInterval(iv)}): ${roomCheck.reason}`,
          entryIds: [entry.id],
          interval: iv,
          resourceName: entry.room,
        });
      }
    }
  }

  const checks: ValidationCheckResult[] = [
    {
      rule: 'NO_TEACHER_CLASH',
      label: 'No Teacher Double-Booking',
      description: 'Each faculty member teaches at most one class per overlapping interval.',
      passed: teacherIssues.length === 0,
      issues: teacherIssues,
    },
    {
      rule: 'NO_CLASS_CLASH',
      label: 'No Class Double-Booking',
      description: 'Each division attends at most one session per overlapping interval.',
      passed: classIssues.length === 0,
      issues: classIssues,
    },
    {
      rule: 'NO_ROOM_CLASH',
      label: 'No Room Double-Booking',
      description: 'Each classroom or lab hosts at most one session per overlapping interval.',
      passed: roomIssues.length === 0,
      issues: roomIssues,
    },
    {
      rule: 'LAB_COMPATIBILITY',
      label: 'Lab Room Compatibility',
      description: 'Laboratory sessions are strictly assigned to equipped lab rooms.',
      passed: labIssues.length === 0,
      issues: labIssues,
    },
    {
      rule: 'RESOURCE_AVAILABILITY',
      label: 'Resource Availability & Disruptions',
      description: 'All teachers and rooms are available and free of active disruptions.',
      passed: availabilityIssues.length === 0,
      issues: availabilityIssues,
    },
  ];

  const allIssues = checks.flatMap((c) => c.issues);

  return {
    valid: allIssues.length === 0,
    checkedAt: new Date().toISOString(),
    totalEntries: schedule.length,
    errorCount: allIssues.length,
    checks,
    issues: allIssues,
  };
}
