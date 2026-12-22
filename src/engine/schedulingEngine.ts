import {
  cloneTimetable,
  formatRoomDisplay,
  OFFICIAL_FACULTY,
  OFFICIAL_ROOMS,
  OFFICIAL_TIMETABLE,
} from '../data/officialData';
import {
  AlternativeCandidate,
  BottleneckDetail,
  DisruptionTarget,
  ParsedDisruption,
  ProposedChange,
  RecoveryProposal,
  TimeInterval,
  TimetableEntry,
} from '../types/timetable';
import {
  isFacultyAvailableForEntry,
  isRoomAvailableForEntry,
  validateSchedule,
} from './conflictValidator';
import { analyzeImpact } from './impactAnalyzer';
import { formatInterval, intervalsOverlap, TIME_SLOTS } from './intervals';

interface OptionScore {
  start: number;
  end: number;
  faculty: string;
  room: string;
  roomType: 'classroom' | 'lab';
  score: number;
  rationale: string[];
}

function getChangedFields(
  before: { start: number; end: number; faculty: string; room: string },
  after: { start: number; end: number; faculty: string; room: string }
): Array<'time' | 'faculty' | 'room'> {
  const changed: Array<'time' | 'faculty' | 'room'> = [];
  if (before.start !== after.start || before.end !== after.end) changed.push('time');
  if (before.faculty.toLowerCase() !== after.faculty.toLowerCase()) changed.push('faculty');
  if (before.room.toLowerCase() !== after.room.toLowerCase()) changed.push('room');
  return changed;
}

/**
 * Generates and scores all individually feasible assignment options for a single lecture,
 * respecting:
 *  - Official availability + active disruptions
 *  - Room type compatibility (lab sessions → lab rooms)
 *  - Existing fixed entries in `fixedSchedule`
 *
 * Ranking criteria (deterministic & transparent):
 *  - Same time slot (+100)
 *  - Same room retained (+40)
 *  - Same faculty retained (+40)
 *  - Faculty load balance (-20 per other assigned lecture)
 *  - Avoid back-to-back fatigue (-15 per adjacent lecture for the same teacher)
 *  - Minimal change relative to original timetable (+10 if matches original slot/room)
 */
function generateCandidateOptions(
  entry: TimetableEntry,
  fixedSchedule: TimetableEntry[],
  allActiveDisruptions: DisruptionTarget[],
  baselineTimetable: TimetableEntry[]
): OptionScore[] {
  const options: OptionScore[] = [];
  const otherEntries = fixedSchedule.filter((e) => e.id !== entry.id);

  for (const slot of TIME_SLOTS) {
    // Check class clash with other entries in `otherEntries`
    const classBusy = otherEntries.some(
      (o) =>
        o.className.toLowerCase() === entry.className.toLowerCase() &&
        intervalsOverlap({ start: o.start, end: o.end }, slot)
    );
    if (classBusy) continue;

    for (const faculty of OFFICIAL_FACULTY) {
      // Teacher must be available and undisrupted
      const facAvail = isFacultyAvailableForEntry(
        faculty.name,
        slot,
        entry.id,
        allActiveDisruptions,
        baselineTimetable
      );
      if (!facAvail.available) continue;

      // Teacher must not already have an overlapping lecture
      const teacherBusy = otherEntries.some(
        (o) =>
          o.faculty.toLowerCase() === faculty.name.toLowerCase() &&
          intervalsOverlap({ start: o.start, end: o.end }, slot)
      );
      if (teacherBusy) continue;

      for (const room of OFFICIAL_ROOMS) {
        // Room type compatibility: labs MUST use labs; prefer classrooms for theory
        if (entry.sessionType === 'lab' && room.type !== 'lab') continue;
        if (entry.sessionType === 'theory' && room.type !== 'classroom') continue;

        // Room must be available and undisrupted
        const roomAvail = isRoomAvailableForEntry(
          room.name,
          slot,
          entry.id,
          allActiveDisruptions,
          baselineTimetable
        );
        if (!roomAvail.available) continue;

        // Room must not already host an overlapping lecture
        const roomBusy = otherEntries.some(
          (o) =>
            o.room.toLowerCase() === room.name.toLowerCase() &&
            intervalsOverlap({ start: o.start, end: o.end }, slot)
        );
        if (roomBusy) continue;

        // Skip no-op identical slot/faculty/room (since this entry is broken and needs change)
        if (
          slot.start === entry.start &&
          slot.end === entry.end &&
          faculty.name.toLowerCase() === entry.faculty.toLowerCase() &&
          room.name.toLowerCase() === entry.room.toLowerCase()
        ) {
          continue;
        }

        // Transparent scoring
        let score = 0;
        const rationale: string[] = [];

        const sameTime = slot.start === entry.start && slot.end === entry.end;
        const sameRoom = room.name.toLowerCase() === entry.room.toLowerCase();
        const sameFaculty = faculty.name.toLowerCase() === entry.faculty.toLowerCase();

        if (sameTime) {
          score += 100;
          rationale.push(`Keeps original ${formatInterval(slot)} time slot`);
        } else {
          rationale.push(`Moves to available ${formatInterval(slot)} slot (${entry.className} is free)`);
        }

        if (sameRoom) {
          score += 40;
          rationale.push(`Retains ${formatRoomDisplay(room.name)}`);
        } else {
          rationale.push(`Uses free compatible ${formatRoomDisplay(room.name)} (${room.type})`);
        }

        if (sameFaculty) {
          score += 40;
          rationale.push(`Retains ${faculty.name} (listed free ${formatInterval(slot)})`);
        } else {
          rationale.push(`Assigns ${faculty.name} (listed free ${formatInterval(slot)})`);
        }

        // Workload balance: count other lectures assigned to this faculty today
        const existingLoad = otherEntries.filter(
          (o) => o.faculty.toLowerCase() === faculty.name.toLowerCase()
        ).length;
        if (existingLoad === 0) {
          score += 20;
          rationale.push(`${faculty.name} has 0 other lectures today (balanced workload)`);
        } else {
          score -= existingLoad * 20;
        }

        // Avoid back-to-back lectures when possible
        const hasAdjacent = otherEntries.some(
          (o) =>
            o.faculty.toLowerCase() === faculty.name.toLowerCase() &&
            (o.end === slot.start || o.start === slot.end)
        );
        if (hasAdjacent && !sameFaculty) {
          score -= 15;
        } else if (!hasAdjacent && !sameFaculty && existingLoad > 0) {
          score += 5;
        }

        options.push({
          start: slot.start,
          end: slot.end,
          faculty: faculty.name,
          room: room.name,
          roomType: room.type,
          score,
          rationale,
        });
      }
    }
  }

  options.sort((a, b) => b.score - a.score);
  return options;
}

/**
 * Diagnoses exactly why no valid replacement exists for an entry without inventing resources.
 */
function diagnoseBottleneck(
  entry: TimetableEntry,
  fixedSchedule: TimetableEntry[],
  allActiveDisruptions: DisruptionTarget[],
  baselineTimetable: TimetableEntry[]
): BottleneckDetail {
  const reasons: string[] = [];
  const otherEntries = fixedSchedule.filter((e) => e.id !== entry.id);

  // Check compatible rooms across the entire day
  const compatibleRooms = OFFICIAL_ROOMS.filter((r) =>
    entry.sessionType === 'lab' ? r.type === 'lab' : r.type === 'classroom'
  );
  const availableRoomSlots: Array<{ room: string; slot: TimeInterval }> = [];

  for (const slot of TIME_SLOTS) {
    const classBusy = otherEntries.some(
      (o) =>
        o.className.toLowerCase() === entry.className.toLowerCase() &&
        intervalsOverlap({ start: o.start, end: o.end }, slot)
    );
    if (classBusy) continue;

    for (const room of compatibleRooms) {
      const avail = isRoomAvailableForEntry(
        room.name,
        slot,
        entry.id,
        allActiveDisruptions,
        baselineTimetable
      );
      const roomBusy = otherEntries.some(
        (o) =>
          o.room.toLowerCase() === room.name.toLowerCase() &&
          intervalsOverlap({ start: o.start, end: o.end }, slot)
      );
      if (avail.available && !roomBusy) {
        availableRoomSlots.push({ room: room.displayName, slot });
      }
    }
  }

  if (availableRoomSlots.length === 0) {
    reasons.push(
      `No compatible ${entry.sessionType === 'lab' ? 'laboratory' : 'classroom'} is free or operational in any slot between 10–1.`
    );
  } else {
    // Check why faculty couldn't cover those slots
    const facultyAvailSlots = TIME_SLOTS.filter((slot) => {
      const classBusy = otherEntries.some(
        (o) =>
          o.className.toLowerCase() === entry.className.toLowerCase() &&
          intervalsOverlap({ start: o.start, end: o.end }, slot)
      );
      if (classBusy) return false;
      return OFFICIAL_FACULTY.some((f) => {
        const av = isFacultyAvailableForEntry(
          f.name,
          slot,
          entry.id,
          allActiveDisruptions,
          baselineTimetable
        );
        const busy = otherEntries.some(
          (o) =>
            o.faculty.toLowerCase() === f.name.toLowerCase() &&
            intervalsOverlap({ start: o.start, end: o.end }, slot)
        );
        return av.available && !busy;
      });
    });

    if (facultyAvailSlots.length === 0) {
      reasons.push(
        `No undisrupted faculty member is available during any free slot for ${entry.className}.`
      );
    } else {
      reasons.push(
        `Available compatible rooms (${availableRoomSlots.map((x) => `${x.room} @ ${formatInterval(x.slot)}`).join(', ')}) do not align with any available faculty member.`
      );
    }
  }

  return {
    entryId: entry.id,
    className: entry.className,
    subject: entry.subject,
    sessionType: entry.sessionType,
    originalSlot: `${formatInterval({ start: entry.start, end: entry.end })} • ${entry.faculty} • ${formatRoomDisplay(entry.room)}`,
    reasons,
    suggestedFallback:
      entry.sessionType === 'lab'
        ? `Consider rescheduling ${entry.className} ${entry.subject} to a later period (e.g. 1–2 PM or next available lab day) after confirming Lab 1/Lab 2 readiness and faculty availability.`
        : `Consider rescheduling ${entry.className} ${entry.subject} to an extended period (e.g. 1–2 PM) after confirming faculty and classroom availability.`,
  };
}

/**
 * Deterministic scheduling engine.
 * Computes a conflict-free recovery proposal operating on the CURRENT committed timetable
 * while respecting ALL active disruptions (both previously recorded and newly reported).
 *
 * Always validates every proposed schedule with the independent conflictValidator.
 */
export function generateRecoveryProposal(
  disruption: ParsedDisruption,
  currentTimetable: TimetableEntry[],
  existingActiveDisruptions: DisruptionTarget[],
  baselineTimetable: TimetableEntry[] = OFFICIAL_TIMETABLE
): RecoveryProposal {
  const impact = analyzeImpact(currentTimetable, disruption.targets);

  if (disruption.status === 'needs_clarification') {
    const currentValidation = validateSchedule(
      currentTimetable,
      existingActiveDisruptions,
      baselineTimetable
    );
    return {
      id: `prop-${disruption.id}`,
      disruption,
      impact,
      status: 'needs_clarification',
      proposedTimetable: cloneTimetable(currentTimetable),
      changes: [],
      alternatives: [],
      validation: currentValidation,
      bottlenecks: [],
      summary: disruption.clarificationQuestion ?? 'More details are needed before scheduling.',
    };
  }

  const combinedDisruptions = [...existingActiveDisruptions, ...disruption.targets];

  // Also check if ANY existing entry violates the combined disruption constraints
  const preCheck = validateSchedule(currentTimetable, combinedDisruptions, baselineTimetable);
  const brokenIds = new Set<string>(impact.affectedEntries.map((a) => a.entry.id));
  for (const issue of preCheck.issues) {
    if (issue.rule === 'RESOURCE_AVAILABILITY' || issue.rule === 'LAB_COMPATIBILITY') {
      issue.entryIds.forEach((eid) => brokenIds.add(eid));
    }
  }

  if (brokenIds.size === 0 && preCheck.valid) {
    return {
      id: `prop-${disruption.id}`,
      disruption,
      impact,
      status: 'no_changes_needed',
      proposedTimetable: cloneTimetable(currentTimetable),
      changes: [],
      alternatives: [],
      validation: preCheck,
      bottlenecks: [],
      summary:
        impact.notes[0] ??
        'All scheduled lectures remain valid and unaffected. The disruption has been logged for future constraint checks.',
    };
  }

  // Entries to reschedule (prioritize lab sessions first because they are more tightly constrained)
  const entriesToReschedule = currentTimetable
    .filter((e) => brokenIds.has(e.id))
    .sort((a, b) => (a.sessionType === 'lab' ? -1 : 1) - (b.sessionType === 'lab' ? -1 : 1));

  // Fixed entries remain untouched — preserving all previously approved unaffected changes!
  const fixedEntries = currentTimetable.filter((e) => !brokenIds.has(e.id));

  // Recursive backtracking search with best-score ordering
  let bestSolution: TimetableEntry[] | null = null;
  let bestTotalScore = -Infinity;
  let bestChoices: Map<string, OptionScore> | null = null;

  function backtrack(
    index: number,
    working: TimetableEntry[],
    runningScore: number,
    chosen: Map<string, OptionScore>
  ) {
    if (index === entriesToReschedule.length) {
      // Independent check before accepting
      const report = validateSchedule(working, combinedDisruptions, baselineTimetable);
      if (report.valid && runningScore > bestTotalScore) {
        bestTotalScore = runningScore;
        bestSolution = cloneTimetable(working);
        bestChoices = new Map(chosen);
      }
      return;
    }

    const entry = entriesToReschedule[index];
    const options = generateCandidateOptions(
      entry,
      working,
      combinedDisruptions,
      baselineTimetable
    );

    for (const option of options) {
      const updatedEntry: TimetableEntry = {
        ...entry,
        start: option.start,
        end: option.end,
        faculty: option.faculty,
        room: option.room,
        roomType: option.roomType,
        modified: true,
      };
      working.push(updatedEntry);
      chosen.set(entry.id, option);
      backtrack(index + 1, working, runningScore + option.score, chosen);
      chosen.delete(entry.id);
      working.pop();
    }
  }

  backtrack(0, cloneTimetable(fixedEntries), 0, new Map());

  if (!bestSolution || !bestChoices) {
    const bottlenecks = entriesToReschedule.map((entry) =>
      diagnoseBottleneck(entry, fixedEntries, combinedDisruptions, baselineTimetable)
    );
    return {
      id: `prop-${disruption.id}`,
      disruption,
      impact,
      status: 'no_solution',
      proposedTimetable: cloneTimetable(currentTimetable),
      changes: [],
      alternatives: [],
      validation: preCheck,
      bottlenecks,
      summary: `No valid conflict-free replacement exists for ${entriesToReschedule.map((e) => `${e.className} ${e.subject}`).join(', ')}. No teachers or rooms were invented.`,
    };
  }

  const resolvedSchedule: TimetableEntry[] = bestSolution;
  const chosenMap: Map<string, OptionScore> = bestChoices;

  // Build transparent change log
  const changes: ProposedChange[] = [];
  for (const entry of entriesToReschedule) {
    const option = chosenMap.get(entry.id);
    if (!option) continue;
    const before = {
      start: entry.start,
      end: entry.end,
      faculty: entry.faculty,
      room: entry.room,
      roomType: entry.roomType,
    };
    const after = {
      start: option.start,
      end: option.end,
      faculty: option.faculty,
      room: option.room,
      roomType: option.roomType,
    };
    changes.push({
      entryId: entry.id,
      className: entry.className,
      subject: entry.subject,
      sessionType: entry.sessionType,
      before,
      after,
      changedFields: getChangedFields(before, after),
      rationale: option.rationale,
      score: option.score,
      isRepairOfPreviousChange: Boolean(entry.modified),
    });
  }

  // Gather alternative valid single-lecture options for coordinator transparency
  const alternatives: AlternativeCandidate[] = [];
  if (entriesToReschedule.length === 1) {
    const entry = entriesToReschedule[0];
    const allOptions = generateCandidateOptions(
      entry,
      fixedEntries,
      combinedDisruptions,
      baselineTimetable
    );
    for (const opt of allOptions.slice(1, 4)) {
      const candidateSchedule = [
        ...cloneTimetable(fixedEntries),
        {
          ...entry,
          start: opt.start,
          end: opt.end,
          faculty: opt.faculty,
          room: opt.room,
          roomType: opt.roomType,
          modified: true,
        },
      ];
      const check = validateSchedule(candidateSchedule, combinedDisruptions, baselineTimetable);
      alternatives.push({
        entryId: entry.id,
        label: `${formatInterval({ start: opt.start, end: opt.end })} • ${opt.faculty} • ${formatRoomDisplay(opt.room)}`,
        after: {
          start: opt.start,
          end: opt.end,
          faculty: opt.faculty,
          room: opt.room,
          roomType: opt.roomType,
        },
        score: opt.score,
        rationale: opt.rationale,
        isValid: check.valid,
      });
    }
  }

  // Restore original sort order (by start time, then className)
  resolvedSchedule.sort((a, b) => a.start - b.start || a.className.localeCompare(b.className));

  // Final independent validation
  const finalValidation = validateSchedule(
    resolvedSchedule,
    combinedDisruptions,
    baselineTimetable
  );

  const summaryParts = changes.map(
    (c) =>
      `${c.className} ${c.subject}: ${formatInterval(c.before)} (${c.before.faculty}, ${formatRoomDisplay(c.before.room)}) → ${formatInterval(c.after)} (${c.after.faculty}, ${formatRoomDisplay(c.after.room)})`
  );

  return {
    id: `prop-${disruption.id}`,
    disruption,
    impact,
    status: finalValidation.valid ? 'resolved' : 'no_solution',
    proposedTimetable: resolvedSchedule,
    changes,
    alternatives,
    validation: finalValidation,
    bottlenecks: [],
    summary: summaryParts.join(' | '),
  };
}
