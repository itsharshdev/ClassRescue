import { describe, expect, it } from 'vitest';
import { OFFICIAL_TIMETABLE, cloneTimetable } from '../../data/officialData';
import { resolveInitialTheme } from '../../hooks/useTheme';
import { validateSchedule } from '../conflictValidator';
import { parseDisruptionLocally, sanitizeExternalParseResult } from '../disruptionParser';
import { intervalsOverlap } from '../intervals';
import { generateStudentNotices } from '../noticeGenerator';
import { STORAGE_KEY, loadPersistedState } from '../persistence';
import {
  analyzeDisruptionSync,
  commitRecoveryProposal,
  createInitialState,
  recordUnresolvedDisruption,
} from '../recoveryManager';
import { PersistedState } from '../../types/timetable';

describe('Interval math', () => {
  it('uses half-open intervals so touching slots do not overlap', () => {
    expect(intervalsOverlap({ start: 10, end: 11 }, { start: 11, end: 12 })).toBe(false);
    expect(intervalsOverlap({ start: 11, end: 12 }, { start: 11, end: 13 })).toBe(true);
    expect(intervalsOverlap({ start: 12, end: 13 }, { start: 11, end: 13 })).toBe(true);
    expect(intervalsOverlap({ start: 10, end: 11 }, { start: 11, end: 13 })).toBe(false);
  });
});

describe('Theme default behavior', () => {
  it('defaults to light theme on fresh visit (null/invalid saved value)', () => {
    expect(resolveInitialTheme(null)).toBe('light');
    expect(resolveInitialTheme('')).toBe('light');
    expect(resolveInitialTheme('sepia')).toBe('light');
  });

  it('respects explicitly saved dark or light preference', () => {
    expect(resolveInitialTheme('dark')).toBe('dark');
    expect(resolveInitialTheme('light')).toBe('light');
  });
});

describe('ClassRescue Official Acceptance Scenarios', () => {
  it('baseline official timetable passes all 5 validation rules', () => {
    const report = validateSchedule(OFFICIAL_TIMETABLE, [], OFFICIAL_TIMETABLE);
    expect(report.valid).toBe(true);
    expect(report.errorCount).toBe(0);
    expect(report.checks).toHaveLength(5);
    expect(report.checks.every((c) => c.passed)).toBe(true);
  });

  it('TEST A: "Patil sir is on leave after 11." assigns Deshmukh retaining Room 302', () => {
    const state = createInitialState();
    const proposal = analyzeDisruptionSync('Patil sir is on leave after 11.', state);

    expect(proposal.status).toBe('resolved');
    expect(proposal.impact.affectedCount).toBe(1);
    expect(proposal.impact.affectedEntries[0].entry.id).toBe('lec-syb-dsa');

    const change = proposal.changes[0];
    expect(change.className).toBe('SY-B');
    expect(change.subject).toBe('DSA');
    expect(change.after.start).toBe(11);
    expect(change.after.end).toBe(12);
    expect(change.after.faculty).toBe('Deshmukh');
    expect(change.after.room).toBe('302');
    expect(proposal.validation.valid).toBe(true);

    // Alternative candidate Joshi is transparently exposed lower-ranked
    expect(proposal.alternatives.some((a) => a.after.faculty === 'Joshi')).toBe(true);

    // SY-A DSA 10–11 must remain unaffected
    const syaDsa = proposal.proposedTimetable.find((e) => e.id === 'lec-sya-dsa');
    expect(syaDsa?.faculty).toBe('Patil');
    expect(syaDsa?.start).toBe(10);
  });

  it('TEST A paraphrase: "Patil sir won\'t be available post 11." produces identical valid recovery', () => {
    const state = createInitialState();
    const proposal = analyzeDisruptionSync("Patil sir won't be available post 11.", state);
    expect(proposal.status).toBe('resolved');
    expect(proposal.changes[0].after.faculty).toBe('Deshmukh');
    expect(proposal.changes[0].after.room).toBe('302');
    expect(proposal.validation.valid).toBe(true);
  });

  it('TEST A paraphrase: "Patil is absent for the remaining lectures." affects SY-B DSA 11–12', () => {
    const state = createInitialState();
    const proposal = analyzeDisruptionSync('Patil is absent for the remaining lectures.', state);
    expect(proposal.status).toBe('resolved');
    expect(proposal.impact.affectedEntries[0].entry.id).toBe('lec-syb-dsa');
    expect(proposal.changes[0].after.faculty).toBe('Deshmukh');
  });

  it('TEST B: "Lab 2 PCs are down today." moves SY-A DBMS Lab to 12–1 in Lab 1 with Kulkarni', () => {
    const state = createInitialState();
    const proposal = analyzeDisruptionSync('Lab 2 PCs are down today.', state);

    expect(proposal.status).toBe('resolved');
    expect(proposal.impact.affectedCount).toBe(1);
    expect(proposal.impact.affectedEntries[0].entry.id).toBe('lec-sya-dbms-lab');

    const change = proposal.changes[0];
    expect(change.after.start).toBe(12);
    expect(change.after.end).toBe(13);
    expect(change.after.room).toBe('Lab 1');
    expect(change.after.faculty).toBe('Kulkarni');
    expect(proposal.validation.valid).toBe(true);

    const maths = proposal.proposedTimetable.find((e) => e.id === 'lec-syb-maths');
    expect(maths?.faculty).toBe('Joshi');
    expect(maths?.room).toBe('302');
    expect(maths?.start).toBe(12);
  });

  it('TEST C: Sequential disruptions retain first approved change through second disruption', () => {
    const initial = createInitialState();

    const prop1 = analyzeDisruptionSync('Patil sir is on leave after 11.', initial);
    expect(prop1.status).toBe('resolved');
    const commit1 = commitRecoveryProposal(initial, prop1);
    expect(commit1.committed).toBe(true);

    // Original timetable strictly untouched
    const origSyb = commit1.nextState.originalTimetable.find((e) => e.id === 'lec-syb-dsa');
    expect(origSyb?.faculty).toBe('Patil');

    const prop2 = analyzeDisruptionSync('Lab 2 PCs are down today.', commit1.nextState);
    expect(prop2.status).toBe('resolved');
    expect(prop2.validation.valid).toBe(true);

    const commit2 = commitRecoveryProposal(commit1.nextState, prop2);
    expect(commit2.committed).toBe(true);

    const finalSybDsa = commit2.nextState.currentTimetable.find((e) => e.id === 'lec-syb-dsa');
    const finalSyaLab = commit2.nextState.currentTimetable.find((e) => e.id === 'lec-sya-dbms-lab');
    const finalMaths = commit2.nextState.currentTimetable.find((e) => e.id === 'lec-syb-maths');
    const finalSyaDsa = commit2.nextState.currentTimetable.find((e) => e.id === 'lec-sya-dsa');

    expect(finalSybDsa?.faculty).toBe('Deshmukh');
    expect(finalSybDsa?.room).toBe('302');
    expect(finalSybDsa?.start).toBe(11);

    expect(finalSyaLab?.faculty).toBe('Kulkarni');
    expect(finalSyaLab?.room).toBe('Lab 1');
    expect(finalSyaLab?.start).toBe(12);

    expect(finalMaths?.faculty).toBe('Joshi');
    expect(finalSyaDsa?.faculty).toBe('Patil');

    const finalValidation = validateSchedule(
      commit2.nextState.currentTimetable,
      commit2.nextState.activeDisruptions,
      commit2.nextState.originalTimetable
    );
    expect(finalValidation.valid).toBe(true);

    // Metrics consistency checks
    expect(commit2.nextState.currentTimetable.filter((e) => e.modified)).toHaveLength(2);
    expect(commit2.nextState.notices).toHaveLength(2);
    expect(commit2.nextState.recoveryHistory).toHaveLength(2);
  });

  it('TEST D: No-solution lab outage honestly reports bottleneck without inventing resources', () => {
    const state = createInitialState();
    const proposal = analyzeDisruptionSync('Lab 1 and Lab 2 are down today.', state);

    expect(proposal.status).toBe('no_solution');
    expect(proposal.bottlenecks).toHaveLength(1);
    expect(proposal.bottlenecks[0].className).toBe('SY-A');
    expect(proposal.bottlenecks[0].subject).toBe('DBMS Lab');
    expect(proposal.bottlenecks[0].reasons[0]).toMatch(/laboratory/i);

    const attempt = commitRecoveryProposal(state, proposal);
    expect(attempt.committed).toBe(false);
    expect(attempt.nextState.currentTimetable).toEqual(state.currentTimetable);

    const logged = recordUnresolvedDisruption(state, proposal);
    expect(logged.recoveryHistory).toHaveLength(1);
    expect(logged.recoveryHistory[0].status).toBe('no_solution');
    expect(logged.currentTimetable).toEqual(state.currentTimetable);
  });

  it('TEST D (faculty exhaustion): All backup faculty unavailable returns no_solution', () => {
    const state = createInitialState();
    const proposal = analyzeDisruptionSync(
      'Patil, Joshi, Deshmukh, and Kulkarni are unavailable today.',
      state
    );
    expect(proposal.status).toBe('no_solution');
    expect(proposal.bottlenecks.length).toBeGreaterThan(0);
    expect(commitRecoveryProposal(state, proposal).committed).toBe(false);
  });

  it('TEST E: Ambiguous disruptions request clarification rather than guessing', () => {
    const state = createInitialState();
    const cases = [
      'A teacher is unavailable later.',
      'Someone is on leave.',
      'Lab issue today.',
      'Patil is busy',
      'Change the timetable',
      '',
      'hi',
    ];
    for (const input of cases) {
      const parsed = parseDisruptionLocally(input, state.currentTimetable);
      expect(parsed.status).toBe('needs_clarification');
      expect(parsed.clarificationQuestion).toBeTruthy();

      const proposal = analyzeDisruptionSync(input, state);
      expect(proposal.status).toBe('needs_clarification');
      expect(commitRecoveryProposal(state, proposal).committed).toBe(false);
    }
  });

  it('TEST F: Validator rejects teacher clash, class clash, room clash, lab mismatch, and unknown resources', () => {
    const teacherClash = cloneTimetable(OFFICIAL_TIMETABLE);
    teacherClash[1].faculty = 'Patil';
    const r1 = validateSchedule(teacherClash, [], OFFICIAL_TIMETABLE);
    expect(r1.valid).toBe(false);
    expect(r1.issues.some((i) => i.rule === 'NO_TEACHER_CLASH')).toBe(true);

    const roomClash = cloneTimetable(OFFICIAL_TIMETABLE);
    roomClash[1].room = '302';
    roomClash[1].roomType = 'classroom';
    const r2 = validateSchedule(roomClash, [], OFFICIAL_TIMETABLE);
    expect(r2.valid).toBe(false);
    expect(r2.issues.some((i) => i.rule === 'NO_ROOM_CLASH')).toBe(true);
    expect(r2.issues.some((i) => i.rule === 'LAB_COMPATIBILITY')).toBe(true);

    const classClash = cloneTimetable(OFFICIAL_TIMETABLE);
    classClash[0].start = 11;
    classClash[0].end = 12;
    const r3 = validateSchedule(classClash, [], OFFICIAL_TIMETABLE);
    expect(r3.valid).toBe(false);
    expect(r3.issues.some((i) => i.rule === 'NO_CLASS_CLASH')).toBe(true);

    const fakeResource = cloneTimetable(OFFICIAL_TIMETABLE);
    fakeResource[0].faculty = 'InventedProf';
    fakeResource[0].room = 'Room 999';
    const r4 = validateSchedule(fakeResource, [], OFFICIAL_TIMETABLE);
    expect(r4.valid).toBe(false);
    expect(r4.issues.filter((i) => i.rule === 'RESOURCE_AVAILABILITY').length).toBeGreaterThanOrEqual(2);

    const state = createInitialState();
    const fakeBadProposal = analyzeDisruptionSync('Patil sir is on leave after 11.', state);
    const corrupted = { ...fakeBadProposal, proposedTimetable: teacherClash };
    expect(commitRecoveryProposal(state, corrupted).committed).toBe(false);
  });

  it('Handles reserve resource disruption ("Room 303 is unavailable.") cleanly', () => {
    const state = createInitialState();
    const prop = analyzeDisruptionSync('Room 303 is unavailable.', state);
    expect(prop.status).toBe('no_changes_needed');
    expect(prop.impact.affectedCount).toBe(0);
    expect(prop.impact.reserveResourceImpacted).toBe(true);

    const committed = commitRecoveryProposal(state, prop);
    expect(committed.committed).toBe(true);
    expect(committed.nextState.activeDisruptions.some((d) => d.resourceName === '303')).toBe(true);
  });

  it('Repairs a previously modified lecture when a 3rd disruption hits it', () => {
    const s0 = createInitialState();
    const s1 = commitRecoveryProposal(
      s0,
      analyzeDisruptionSync('Patil sir is on leave after 11.', s0)
    ).nextState;
    const s2 = commitRecoveryProposal(
      s1,
      analyzeDisruptionSync('Lab 2 PCs are down today.', s1)
    ).nextState;

    const p3 = analyzeDisruptionSync('Kulkarni sir is unavailable from 12.', s2);
    expect(p3.status).toBe('resolved');
    expect(p3.impact.affectedEntries).toHaveLength(1);
    expect(p3.impact.affectedEntries[0].entry.id).toBe('lec-sya-dbms-lab');
    expect(p3.impact.affectedEntries[0].wasPreviouslyModified).toBe(true);
    expect(p3.changes[0].isRepairOfPreviousChange).toBe(true);
    expect(p3.changes[0].after.faculty).toBe('Deshmukh');
    expect(p3.changes[0].after.room).toBe('Lab 1');
    expect(p3.validation.valid).toBe(true);

    const s3 = commitRecoveryProposal(s2, p3).nextState;
    expect(s3.currentTimetable.find((e) => e.id === 'lec-syb-dsa')?.faculty).toBe('Deshmukh');
    expect(s3.currentTimetable.find((e) => e.id === 'lec-sya-dbms-lab')?.faculty).toBe('Deshmukh');
    expect(validateSchedule(s3.currentTimetable, s3.activeDisruptions, s3.originalTimetable).valid).toBe(true);
  });
});

describe('Student Notice Generator', () => {
  it('generates concise notices with unchanged timing noted for faculty-only swap', () => {
    const state = createInitialState();
    const prop = analyzeDisruptionSync('Patil sir is on leave after 11.', state);
    const notices = generateStudentNotices(prop.disruption, prop.changes);
    expect(notices).toHaveLength(1);
    expect(notices[0].className).toBe('SY-B');
    expect(notices[0].subject).toBe('DSA');
    expect(notices[0].timeChanged).toBe(false);
    expect(notices[0].facultyChanged).toBe(true);
    expect(notices[0].replacementFaculty).toBe('Deshmukh');
    expect(notices[0].replacementRoom).toBe('Room 302');
    expect(notices[0].announcementText).toContain('Deshmukh');
    expect(notices[0].announcementText).toContain('Room 302');
    expect(notices[0].announcementText).toContain('Unchanged');
  });

  it('includes revised timing and replacement lab when lab moves period', () => {
    const state = createInitialState();
    const prop = analyzeDisruptionSync('Lab 2 PCs are down today.', state);
    const notices = generateStudentNotices(prop.disruption, prop.changes);
    expect(notices[0].timeChanged).toBe(true);
    expect(notices[0].roomChanged).toBe(true);
    expect(notices[0].replacementRoom).toBe('Lab 1');
    expect(notices[0].announcementText).toContain('Revised Time');
    expect(notices[0].announcementText).toContain('Lab 1');
    expect(notices[0].announcementText).toContain('Kulkarni');
  });
});

describe('Gemini Payload Sanitizer (Security Guard)', () => {
  it('accepts valid structured payload and canonicalizes room display names', () => {
    const valid = sanitizeExternalParseResult({
      status: 'parsed',
      confidence: 'high',
      targets: [
        {
          resourceName: 'Room 303',
          resourceType: 'room',
          disruptionType: 'maintenance',
          interval: { start: 10, end: 13 },
        },
      ],
      summary: 'Room 303 under maintenance.',
    });
    expect(valid).not.toBeNull();
    expect(valid?.targets[0].resourceName).toBe('303');
  });

  it('rejects hallucinated faculty, unknown rooms, and out-of-bounds intervals', () => {
    expect(
      sanitizeExternalParseResult({
        status: 'parsed',
        targets: [
          {
            resourceName: 'GhostProfessor',
            resourceType: 'faculty',
            disruptionType: 'leave',
            interval: { start: 11, end: 12 },
          },
        ],
      })
    ).toBeNull();

    expect(
      sanitizeExternalParseResult({
        status: 'parsed',
        targets: [
          {
            resourceName: 'Patil',
            resourceType: 'faculty',
            disruptionType: 'leave',
            interval: { start: 12, end: 10 }, // reversed interval!
          },
        ],
      })
    ).toBeNull();

    expect(
      sanitizeExternalParseResult({
        status: 'parsed',
        targets: [
          {
            resourceName: 'Patil',
            resourceType: 'faculty',
            disruptionType: 'leave',
            interval: { start: 8, end: 19 }, // outside academic window!
          },
        ],
      })
    ).toBeNull();

    expect(sanitizeExternalParseResult('malformed')).toBeNull();
  });

  it('passes through needs_clarification safely', () => {
    const res = sanitizeExternalParseResult({
      status: 'needs_clarification',
      confidence: 'low',
      clarificationQuestion: 'Which faculty member is on leave?',
      suggestions: ['Patil sir is on leave after 11.'],
    });
    expect(res?.status).toBe('needs_clarification');
    expect(res?.targets).toHaveLength(0);
  });
});

describe('Persistence & Corruption Guards', () => {
  it('serialization round-trip preserves approved timetable, original, history & notices', () => {
    const initial = createInitialState();
    const prop1 = analyzeDisruptionSync('Patil sir is on leave after 11.', initial);
    const { nextState } = commitRecoveryProposal(initial, prop1);
    const serialized = JSON.stringify(nextState);
    const hydrated = JSON.parse(serialized) as PersistedState;

    expect(hydrated.currentTimetable.find((e) => e.id === 'lec-syb-dsa')?.faculty).toBe('Deshmukh');
    expect(hydrated.originalTimetable.find((e) => e.id === 'lec-syb-dsa')?.faculty).toBe('Patil');
    expect(hydrated.recoveryHistory).toHaveLength(1);
    expect(hydrated.notices).toHaveLength(1);
  });

  it('falls back safely to initial official state when storage is missing or malformed', () => {
    // In Node environment without window.localStorage, loadPersistedState safely returns baseline
    expect(STORAGE_KEY).toBe('classrescue_state_v1');
    const safe = loadPersistedState();
    expect(safe.originalTimetable).toHaveLength(4);
    expect(safe.currentTimetable).toHaveLength(4);
    expect(safe.activeDisruptions).toHaveLength(0);
  });
});
