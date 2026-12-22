import { cloneTimetable, OFFICIAL_TIMETABLE } from '../data/officialData';
import {
  PersistedState,
  RecoveryProposal,
  RecoveryRecord,
  TimetableEntry,
} from '../types/timetable';
import { validateSchedule } from './conflictValidator';
import { parseDisruption, parseDisruptionLocally } from './disruptionParser';
import { generateStudentNotices } from './noticeGenerator';
import { generateRecoveryProposal } from './schedulingEngine';

export const STATE_VERSION = 1;

export function createInitialState(): PersistedState {
  return {
    version: STATE_VERSION,
    originalTimetable: cloneTimetable(OFFICIAL_TIMETABLE),
    currentTimetable: cloneTimetable(OFFICIAL_TIMETABLE),
    activeDisruptions: [],
    recoveryHistory: [],
    notices: [],
    lastUpdatedAt: new Date().toISOString(),
  };
}

/**
 * Synchronous deterministic analysis (used for tests and offline instant evaluation).
 */
export function analyzeDisruptionSync(
  rawInput: string,
  state: PersistedState
): RecoveryProposal {
  const parsed = parseDisruptionLocally(rawInput, state.currentTimetable);
  return generateRecoveryProposal(
    parsed,
    state.currentTimetable,
    state.activeDisruptions,
    state.originalTimetable
  );
}

/**
 * Async analysis (attempts optional server-side Gemini endpoint if configured,
 * falling back cleanly to the deterministic local parser).
 */
export async function analyzeDisruptionAsync(
  rawInput: string,
  state: PersistedState
): Promise<RecoveryProposal> {
  const parsed = await parseDisruption(rawInput, state.currentTimetable);
  return generateRecoveryProposal(
    parsed,
    state.currentTimetable,
    state.activeDisruptions,
    state.originalTimetable
  );
}

/**
 * Atomically commits a recovery proposal ONLY if its complete resulting schedule passes
 * the independent conflict validator. Never silently overwrites `originalTimetable`.
 */
export function commitRecoveryProposal(
  state: PersistedState,
  proposal: RecoveryProposal
): { nextState: PersistedState; committed: boolean; error?: string } {
  if (proposal.status === 'needs_clarification') {
    return {
      nextState: state,
      committed: false,
      error: 'Cannot commit a disruption that requires clarification.',
    };
  }

  if (proposal.status === 'no_solution') {
    // Still allow recording unresolved disruption? No — keep current timetable untouched and log record cleanly via logUnresolvedDisruption
    return {
      nextState: state,
      committed: false,
      error: 'Cannot apply an unresolvable schedule. No changes were committed to the timetable.',
    };
  }

  const nextActiveDisruptions = [
    ...state.activeDisruptions,
    ...proposal.disruption.targets,
  ];

  // Re-run independent validation right before atomic commit
  const revalidation = validateSchedule(
    proposal.proposedTimetable,
    nextActiveDisruptions,
    state.originalTimetable
  );

  if (!revalidation.valid) {
    return {
      nextState: state,
      committed: false,
      error: `Commit rejected by independent conflict validator (${revalidation.errorCount} error(s)).`,
    };
  }

  const now = new Date().toISOString();

  // Merge changeHistory onto modified entries
  const nextTimetable: TimetableEntry[] = cloneTimetable(proposal.proposedTimetable).map(
    (entry) => {
      const change = proposal.changes.find((c) => c.entryId === entry.id);
      if (!change) return entry;
      const existingHistory = state.currentTimetable.find((e) => e.id === entry.id)?.changeHistory ?? [];
      return {
        ...entry,
        modified: true,
        changeHistory: [
          ...existingHistory,
          {
            disruptionId: proposal.disruption.id,
            reason: proposal.disruption.rawInput,
            from: {
              start: change.before.start,
              end: change.before.end,
              faculty: change.before.faculty,
              room: change.before.room,
            },
            to: {
              start: change.after.start,
              end: change.after.end,
              faculty: change.after.faculty,
              room: change.after.room,
            },
            timestamp: now,
          },
        ],
      };
    }
  );

  const generatedNotices = generateStudentNotices(proposal.disruption, proposal.changes);

  const record: RecoveryRecord = {
    id: `rec-${proposal.disruption.id}`,
    disruption: proposal.disruption,
    status: proposal.status === 'no_changes_needed' ? 'no_changes_needed' : 'applied',
    affectedCount: proposal.impact.affectedCount,
    changes: proposal.changes,
    validationPassed: revalidation.valid,
    appliedAt: now,
    summary: proposal.summary,
  };

  return {
    committed: true,
    nextState: {
      ...state,
      // originalTimetable is strictly preserved untouched!
      originalTimetable: cloneTimetable(state.originalTimetable),
      currentTimetable: nextTimetable,
      activeDisruptions: nextActiveDisruptions,
      recoveryHistory: [record, ...state.recoveryHistory],
      notices: [...generatedNotices, ...state.notices],
      lastUpdatedAt: now,
    },
  };
}

/**
 * Logs an unresolvable disruption in recovery history without altering the live timetable.
 */
export function recordUnresolvedDisruption(
  state: PersistedState,
  proposal: RecoveryProposal
): PersistedState {
  const now = new Date().toISOString();
  const record: RecoveryRecord = {
    id: `rec-${proposal.disruption.id}`,
    disruption: proposal.disruption,
    status: 'no_solution',
    affectedCount: proposal.impact.affectedCount,
    changes: [],
    validationPassed: false,
    appliedAt: now,
    summary: proposal.summary,
    bottlenecks: proposal.bottlenecks,
  };
  return {
    ...state,
    recoveryHistory: [record, ...state.recoveryHistory],
    lastUpdatedAt: now,
  };
}
