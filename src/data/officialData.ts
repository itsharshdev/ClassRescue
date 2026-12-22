import { FacultyResource, RoomResource, TimetableEntry } from '../types/timetable';

/**
 * Official AIgnite 2026 sample timetable.
 * Keep this immutable; runtime modifications occur strictly on a cloned `currentTimetable`.
 */
export const OFFICIAL_TIMETABLE: TimetableEntry[] = [
  {
    id: 'lec-sya-dsa',
    className: 'SY-A',
    subject: 'DSA',
    sessionType: 'theory',
    faculty: 'Patil',
    room: '301',
    roomType: 'classroom',
    start: 10,
    end: 11,
    modified: false,
    changeHistory: [],
  },
  {
    id: 'lec-sya-dbms-lab',
    className: 'SY-A',
    subject: 'DBMS Lab',
    sessionType: 'lab',
    faculty: 'Kulkarni',
    room: 'Lab 2',
    roomType: 'lab',
    start: 11,
    end: 12,
    modified: false,
    changeHistory: [],
  },
  {
    id: 'lec-syb-dsa',
    className: 'SY-B',
    subject: 'DSA',
    sessionType: 'theory',
    faculty: 'Patil',
    room: '302',
    roomType: 'classroom',
    start: 11,
    end: 12,
    modified: false,
    changeHistory: [],
  },
  {
    id: 'lec-syb-maths',
    className: 'SY-B',
    subject: 'Maths',
    sessionType: 'theory',
    faculty: 'Joshi',
    room: '302',
    roomType: 'classroom',
    start: 12,
    end: 13,
    modified: false,
    changeHistory: [],
  },
];

/**
 * Official resource availability table.
 * Do NOT assume other teachers or rooms are free outside their explicitly listed periods.
 */
export const OFFICIAL_FACULTY: FacultyResource[] = [
  {
    name: 'Joshi',
    aliases: ['joshi', 'prof joshi', 'joshi sir', 'joshi mam', 'joshi maam'],
    freePeriods: [{ start: 10, end: 12 }],
  },
  {
    name: 'Deshmukh',
    aliases: ['deshmukh', 'prof deshmukh', 'deshmukh sir', 'deshmukh mam', 'deshmukh maam'],
    freePeriods: [{ start: 11, end: 13 }],
  },
  {
    name: 'Kulkarni',
    aliases: ['kulkarni', 'prof kulkarni', 'kulkarni sir', 'kulkarni mam', 'kulkarni maam'],
    freePeriods: [{ start: 12, end: 13 }],
  },
  {
    name: 'Patil',
    aliases: ['patil', 'prof patil', 'patil sir', 'patil mam', 'patil maam'],
    freePeriods: [],
  },
];

export const OFFICIAL_ROOMS: RoomResource[] = [
  {
    name: '303',
    displayName: 'Room 303',
    type: 'classroom',
    aliases: ['room 303', 'r303', '303'],
    freePeriods: [{ start: 10, end: 13 }],
  },
  {
    name: 'Lab 1',
    displayName: 'Lab 1',
    type: 'lab',
    aliases: ['lab 1', 'lab1', 'laboratory 1', 'computer lab 1'],
    freePeriods: [{ start: 12, end: 13 }],
  },
  {
    name: '301',
    displayName: 'Room 301',
    type: 'classroom',
    aliases: ['room 301', 'r301', '301'],
    freePeriods: [],
  },
  {
    name: '302',
    displayName: 'Room 302',
    type: 'classroom',
    aliases: ['room 302', 'r302', '302'],
    freePeriods: [],
  },
  {
    name: 'Lab 2',
    displayName: 'Lab 2',
    type: 'lab',
    aliases: ['lab 2', 'lab2', 'laboratory 2', 'computer lab 2'],
    freePeriods: [],
  },
];

export const EXAMPLE_PROMPTS = [
  {
    label: 'Patil leave after 11',
    text: 'Patil sir is on leave after 11.',
    tag: 'Scenario 1',
  },
  {
    label: 'Lab 2 PCs down',
    text: 'Lab 2 PCs are down today.',
    tag: 'Scenario 2',
  },
  {
    label: 'Kulkarni unavailable from 12',
    text: 'Kulkarni sir is unavailable from 12.',
    tag: 'Faculty',
  },
  {
    label: 'Room 303 unavailable',
    text: 'Room 303 is unavailable.',
    tag: 'Reserve',
  },
  {
    label: 'Both labs down (no solution)',
    text: 'Lab 1 and Lab 2 are down today.',
    tag: 'Edge Case',
  },
  {
    label: 'Ambiguous report',
    text: 'A teacher is unavailable later.',
    tag: 'Clarify',
  },
] as const;

export function cloneTimetable(entries: TimetableEntry[]): TimetableEntry[] {
  return entries.map((e) => ({
    ...e,
    changeHistory: e.changeHistory ? e.changeHistory.map((c) => ({ ...c, from: { ...c.from }, to: { ...c.to } })) : [],
  }));
}

export function getRoomByName(name: string): RoomResource | undefined {
  return OFFICIAL_ROOMS.find((r) => r.name.toLowerCase() === name.toLowerCase());
}

export function getFacultyByName(name: string): FacultyResource | undefined {
  return OFFICIAL_FACULTY.find((f) => f.name.toLowerCase() === name.toLowerCase());
}

export function formatRoomDisplay(name: string): string {
  const found = getRoomByName(name);
  if (found) return found.displayName;
  return name.toLowerCase().includes('lab') ? name : `Room ${name}`;
}
