export type ResourceType = 'faculty' | 'room';
export type RoomType = 'classroom' | 'lab';
export type DisruptionType =
  | 'leave'
  | 'unavailable'
  | 'equipment_failure'
  | 'maintenance'
  | 'emergency';

export interface TimeInterval {
  /** 24-hour integer start (e.g., 10 for 10:00 AM, 12 for 12:00 PM) */
  start: number;
  /** 24-hour integer end exclusive (e.g., 13 for 1:00 PM) */
  end: number;
}

export interface TimetableEntry {
  id: string;
  className: string; // e.g. 'SY-A', 'SY-B'
  subject: string; // e.g. 'DSA', 'DBMS Lab', 'Maths'
  sessionType: 'theory' | 'lab';
  faculty: string; // e.g. 'Patil', 'Kulkarni', 'Joshi', 'Deshmukh'
  room: string; // e.g. '301', '302', '303', 'Lab 1', 'Lab 2'
  roomType: RoomType;
  start: number;
  end: number;
  /** Indicates whether this entry was modified from the original timetable */
  modified?: boolean;
  /** Tracks the change metadata from the most recent applied disruption */
  changeHistory?: EntryChange[];
}

export interface EntryChange {
  disruptionId: string;
  reason: string;
  from: { start: number; end: number; faculty: string; room: string };
  to: { start: number; end: number; faculty: string; room: string };
  timestamp: string;
}

export interface FacultyResource {
  name: string;
  aliases: string[];
  freePeriods: TimeInterval[];
}

export interface RoomResource {
  name: string; // Canonical name: '301', '302', '303', 'Lab 1', 'Lab 2'
  displayName: string; // e.g. 'Room 301', 'Lab 2'
  type: RoomType;
  aliases: string[];
  freePeriods: TimeInterval[];
}

export interface DisruptionTarget {
  resourceName: string;
  resourceType: ResourceType;
  disruptionType: DisruptionType;
  interval: TimeInterval;
}

export interface ParsedDisruption {
  id: string;
  rawInput: string;
  source: 'local_parser' | 'gemini_api';
  confidence: 'high' | 'medium' | 'low';
  status: 'parsed' | 'needs_clarification';
  targets: DisruptionTarget[];
  summary: string;
  clarificationQuestion?: string;
  suggestions?: string[];
  extractedAt: string;
}

export interface AffectedEntryDetail {
  entry: TimetableEntry;
  reason: string;
  matchedTarget: DisruptionTarget;
  wasPreviouslyModified: boolean;
}

export interface ImpactReport {
  affectedEntries: AffectedEntryDetail[];
  unaffectedEntries: TimetableEntry[];
  affectedCount: number;
  totalEntries: number;
  /** Whether a disruption targets a currently free reserve resource (0 immediate clashes) */
  reserveResourceImpacted: boolean;
  notes: string[];
}

export type ValidationRuleCode =
  | 'NO_TEACHER_CLASH'
  | 'NO_CLASS_CLASH'
  | 'NO_ROOM_CLASH'
  | 'LAB_COMPATIBILITY'
  | 'RESOURCE_AVAILABILITY';

export interface ValidationIssue {
  rule: ValidationRuleCode;
  severity: 'error' | 'warning';
  message: string;
  entryIds: string[];
  interval?: TimeInterval;
  resourceName?: string;
}

export interface ValidationCheckResult {
  rule: ValidationRuleCode;
  label: string;
  description: string;
  passed: boolean;
  issues: ValidationIssue[];
}

export interface ValidationReport {
  valid: boolean;
  checkedAt: string;
  totalEntries: number;
  errorCount: number;
  checks: ValidationCheckResult[];
  issues: ValidationIssue[];
}

export interface ProposedChange {
  entryId: string;
  className: string;
  subject: string;
  sessionType: 'theory' | 'lab';
  before: { start: number; end: number; faculty: string; room: string; roomType: RoomType };
  after: { start: number; end: number; faculty: string; room: string; roomType: RoomType };
  changedFields: Array<'time' | 'faculty' | 'room'>;
  rationale: string[];
  score: number;
  isRepairOfPreviousChange?: boolean;
}

export interface AlternativeCandidate {
  entryId: string;
  label: string;
  after: { start: number; end: number; faculty: string; room: string; roomType: RoomType };
  score: number;
  rationale: string[];
  isValid: boolean;
}

export interface BottleneckDetail {
  entryId: string;
  className: string;
  subject: string;
  sessionType: 'theory' | 'lab';
  originalSlot: string;
  reasons: string[];
  suggestedFallback: string;
}

export interface RecoveryProposal {
  id: string;
  disruption: ParsedDisruption;
  impact: ImpactReport;
  status: 'resolved' | 'no_changes_needed' | 'no_solution' | 'needs_clarification';
  proposedTimetable: TimetableEntry[];
  changes: ProposedChange[];
  alternatives: AlternativeCandidate[];
  validation: ValidationReport;
  bottlenecks: BottleneckDetail[];
  summary: string;
}

export interface RecoveryRecord {
  id: string;
  disruption: ParsedDisruption;
  status: 'applied' | 'no_changes_needed' | 'no_solution';
  affectedCount: number;
  changes: ProposedChange[];
  validationPassed: boolean;
  appliedAt: string;
  summary: string;
  bottlenecks?: BottleneckDetail[];
}

export interface StudentNotice {
  id: string;
  disruptionId: string;
  entryId: string;
  className: string;
  subject: string;
  originalTiming: string;
  newTiming: string;
  timeChanged: boolean;
  originalFaculty: string;
  replacementFaculty: string;
  facultyChanged: boolean;
  originalRoom: string;
  replacementRoom: string;
  roomChanged: boolean;
  reason: string;
  announcementText: string;
  createdAt: string;
}

export interface PersistedState {
  version: number;
  originalTimetable: TimetableEntry[];
  currentTimetable: TimetableEntry[];
  activeDisruptions: DisruptionTarget[];
  recoveryHistory: RecoveryRecord[];
  notices: StudentNotice[];
  lastUpdatedAt: string;
}

export type AppView =
  | 'overview'
  | 'timetable'
  | 'disruptions'
  | 'history'
  | 'notices';
