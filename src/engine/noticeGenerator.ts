import { formatRoomDisplay } from '../data/officialData';
import { ParsedDisruption, ProposedChange, StudentNotice } from '../types/timetable';
import { formatInterval, formatIntervalLong } from './intervals';

/**
 * Generates concise, copy-ready student notices for each changed timetable entry.
 */
export function generateStudentNotices(
  disruption: ParsedDisruption,
  changes: ProposedChange[]
): StudentNotice[] {
  const now = new Date().toISOString();

  return changes.map((change, idx) => {
    const timeChanged = change.changedFields.includes('time');
    const facultyChanged = change.changedFields.includes('faculty');
    const roomChanged = change.changedFields.includes('room');

    const originalTiming = formatIntervalLong(change.before);
    const newTiming = formatIntervalLong(change.after);
    const originalRoom = formatRoomDisplay(change.before.room);
    const replacementRoom = formatRoomDisplay(change.after.room);

    const lines: string[] = [
      `CLASSRESCUE NOTICE — ${change.className} | ${change.subject}`,
      `Original Time: ${originalTiming} (${formatInterval(change.before)})`,
      timeChanged
        ? `Revised Time: ${newTiming} (${formatInterval(change.after)})`
        : `Time: Unchanged (${formatInterval(change.after)})`,
      facultyChanged
        ? `Faculty: ${change.after.faculty} (covering for ${change.before.faculty})`
        : `Faculty: ${change.after.faculty} (unchanged)`,
      roomChanged
        ? `Venue: ${replacementRoom} (moved from ${originalRoom})`
        : `Venue: ${replacementRoom} (unchanged)`,
      `Reason: ${disruption.rawInput}`,
    ];

    return {
      id: `notice-${disruption.id}-${idx + 1}`,
      disruptionId: disruption.id,
      entryId: change.entryId,
      className: change.className,
      subject: change.subject,
      originalTiming,
      newTiming,
      timeChanged,
      originalFaculty: change.before.faculty,
      replacementFaculty: change.after.faculty,
      facultyChanged,
      originalRoom,
      replacementRoom,
      roomChanged,
      reason: disruption.rawInput,
      announcementText: lines.join('\n'),
      createdAt: now,
    };
  });
}
