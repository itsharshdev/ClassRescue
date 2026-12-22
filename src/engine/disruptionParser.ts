import { OFFICIAL_FACULTY, OFFICIAL_ROOMS } from '../data/officialData';
import {
  DisruptionTarget,
  DisruptionType,
  ParsedDisruption,
  TimeInterval,
  TimetableEntry,
} from '../types/timetable';
import { DAY_END, DAY_START, formatInterval } from './intervals';

let parseCounter = 0;

function nextDisruptionId(): string {
  parseCounter += 1;
  return `dis-${Date.now().toString(36)}-${parseCounter}`;
}

function normalizeHour(raw: number, hasPm: boolean): number {
  if (raw >= 1 && raw <= 6) return raw + 12; // Academic schedule 10 AM–6 PM
  if (hasPm && raw < 12) return raw + 12;
  return raw;
}

function extractDisruptionType(text: string, isRoom: boolean): DisruptionType {
  if (/\b(pc|pcs|computer|projector|ac|power|network|wifi|internet|broken|down|fault|crash|hardware|system|dead|not working)\b/i.test(text)) {
    return 'equipment_failure';
  }
  if (/\b(maintenance|repair|cleaning|renovation|painting|service|closed)\b/i.test(text)) {
    return 'maintenance';
  }
  if (/\b(emergency|urgent|medical|sick|ill|hospital)\b/i.test(text)) {
    return 'emergency';
  }
  if (/\b(leave|absent|out of town|holiday|off)\b/i.test(text)) {
    return isRoom ? 'unavailable' : 'leave';
  }
  return 'unavailable';
}

interface ExtractedTimeResult {
  interval: TimeInterval | null;
  explicit: boolean;
  isRemaining: boolean;
}

function extractTimeInterval(text: string): ExtractedTimeResult {
  const lower = text.toLowerCase();

  // Explicit range: "10-11", "10 to 11", "11–12", "12-1", "10am-12pm"
  const rangeMatch = lower.match(
    /\b(\d{1,2})(?::00)?\s*(am|pm)?\s*(?:-|–|—|to)\s*(\d{1,2})(?::00)?\s*(am|pm)?\b/i
  );
  if (rangeMatch) {
    const startRaw = parseInt(rangeMatch[1], 10);
    const startPm = rangeMatch[2] === 'pm';
    const endRaw = parseInt(rangeMatch[3], 10);
    const endPm = rangeMatch[4] === 'pm';
    const start = normalizeHour(startRaw, startPm);
    const end = normalizeHour(endRaw, endPm);
    if (start >= 8 && end <= 18 && start < end) {
      return {
        interval: {
          start: Math.max(DAY_START, start),
          end: Math.min(DAY_END, end),
        },
        explicit: true,
        isRemaining: false,
      };
    }
  }

  // "after 11", "post 11", "from 11", "since 11", "starting 11", "onwards from 11", "11 onwards"
  const afterMatch =
    lower.match(/\b(?:after|post|from|since|starting(?:\s+at)?)\s+(\d{1,2})(?::00)?\s*(am|pm)?\b/i) ||
    lower.match(/\b(\d{1,2})(?::00)?\s*(am|pm)?\s+(?:onwards|onward)\b/i);
  if (afterMatch) {
    const raw = parseInt(afterMatch[1], 10);
    const isPm = afterMatch[2] === 'pm';
    const start = normalizeHour(raw, isPm);
    if (start >= DAY_START && start < DAY_END) {
      return { interval: { start, end: DAY_END }, explicit: true, isRemaining: false };
    }
    if (start >= DAY_END) {
      return { interval: { start, end: start + 1 }, explicit: true, isRemaining: false };
    }
    if (start < DAY_START) {
      return { interval: { start: DAY_START, end: DAY_END }, explicit: true, isRemaining: false };
    }
  }

  // "before 12", "until 12", "till 12", "upto 12", "up to 12"
  const beforeMatch = lower.match(/\b(?:before|until|till|up\s*to|upto)\s+(\d{1,2})(?::00)?\s*(am|pm)?\b/i);
  if (beforeMatch) {
    const raw = parseInt(beforeMatch[1], 10);
    const isPm = beforeMatch[2] === 'pm';
    const end = normalizeHour(raw, isPm);
    if (end > DAY_START && end <= DAY_END) {
      return { interval: { start: DAY_START, end }, explicit: true, isRemaining: false };
    }
  }

  // "at 11", "during 11"
  const atMatch = lower.match(/\b(?:at|during|for the)\s+(\d{1,2})(?::00)?\s*(am|pm)?\b/i);
  if (atMatch) {
    const raw = parseInt(atMatch[1], 10);
    const isPm = atMatch[2] === 'pm';
    const start = normalizeHour(raw, isPm);
    if (start >= DAY_START && start < DAY_END) {
      return { interval: { start, end: start + 1 }, explicit: true, isRemaining: false };
    }
  }

  // "remaining lectures", "rest of the day", "rest of today"
  if (/\b(remaining|rest of (?:the )?day|rest of today|remainder)\b/i.test(lower)) {
    return { interval: { start: DAY_START, end: DAY_END }, explicit: true, isRemaining: true };
  }

  // "today", "all day", "full day", "whole day", "entire day"
  if (/\b(today|all day|full day|whole day|entire day|all day long|for the day)\b/i.test(lower)) {
    return { interval: { start: DAY_START, end: DAY_END }, explicit: true, isRemaining: false };
  }

  // Room/equipment outages without explicit time default to full day ("Lab 2 PCs are down", "Room 303 is unavailable")
  return { interval: null, explicit: false, isRemaining: false };
}

function findMentionedFaculty(text: string): string[] {
  const lower = text.toLowerCase();
  const matched: string[] = [];
  for (const faculty of OFFICIAL_FACULTY) {
    const regex = new RegExp(`\\b${faculty.name.toLowerCase()}\\b`, 'i');
    if (regex.test(lower)) {
      matched.push(faculty.name);
    }
  }
  return matched;
}

function findMentionedRooms(text: string): string[] {
  const lower = text.toLowerCase();
  const matched: string[] = [];

  // Special multi-lab shorthand: "all labs", "both labs"
  if (/\b(all|both)\s+labs?\b/i.test(lower)) {
    return ['Lab 1', 'Lab 2'];
  }

  // Special multi-lab list: "Lab 1 and Lab 2" or "Labs 1 and 2" or "Lab 1 & 2"
  if (/\blabs?\s*1\s*(?:and|&|,)\s*(?:lab\s*)?2\b/i.test(lower) || /\blabs?\s*2\s*(?:and|&|,)\s*(?:lab\s*)?1\b/i.test(lower)) {
    return ['Lab 1', 'Lab 2'];
  }

  // Special multi-room shorthand: "all classrooms", "all rooms"
  if (/\ball\s+classrooms?\b/i.test(lower)) {
    return ['301', '302', '303'];
  }
  if (/\ball\s+rooms?\b/i.test(lower)) {
    return OFFICIAL_ROOMS.map((r) => r.name);
  }

  for (const room of OFFICIAL_ROOMS) {
    const isLab = room.type === 'lab';
    const regex = isLab
      ? new RegExp(`\\blab\\s*${room.name.replace(/\D/g, '')}\\b`, 'i')
      : new RegExp(`\\b(?:room\\s*)?${room.name}\\b`, 'i');
    if (regex.test(lower)) {
      matched.push(room.name);
    }
  }
  return matched;
}

/**
 * Deterministic natural-language parser for academic timetable disruptions.
 * Guarantees safe offline operation without requiring a Gemini API key.
 * Requests clarification whenever the resource or time scope is genuinely ambiguous.
 */
export function parseDisruptionLocally(
  rawInput: string,
  currentTimetable: TimetableEntry[]
): ParsedDisruption {
  const id = nextDisruptionId();
  const trimmed = rawInput.trim();
  const now = new Date().toISOString();

  if (!trimmed || trimmed.length < 4) {
    return {
      id,
      rawInput: trimmed,
      source: 'local_parser',
      confidence: 'low',
      status: 'needs_clarification',
      targets: [],
      summary: 'Disruption description is too brief to interpret.',
      clarificationQuestion:
        'Please specify which faculty member or room is affected and from what time (for example: "Patil sir is on leave after 11." or "Lab 2 PCs are down today.").',
      suggestions: [
        'Patil sir is on leave after 11.',
        'Lab 2 PCs are down today.',
        'Kulkarni sir is unavailable from 12.',
      ],
      extractedAt: now,
    };
  }

  const facultyHits = findMentionedFaculty(trimmed);
  const roomHits = findMentionedRooms(trimmed);
  const timeInfo = extractTimeInterval(trimmed);

  // Detect ambiguous expressions ("someone", "a teacher", "a lab", "later", "busy")
  const hasVaguePhrase = /\b(someone|somebody|a teacher|a faculty|one teacher|a room|a lab|something|later|maybe|possibly)\b/i.test(
    trimmed
  );
  const hasDisruptionVerb = /\b(leave|absent|unavailable|not available|won't be available|wont be available|cannot|can't|down|broken|fault|maintenance|repair|emergency|sick|ill|off|closed|busy|out|pc|pcs|computer|projector)\b/i.test(
    trimmed
  );

  // Case 1: No known faculty or room mentioned at all
  if (facultyHits.length === 0 && roomHits.length === 0) {
    const looksLikeRoom = /\b(lab|room|classroom|projector|pc|pcs|computer)\b/i.test(trimmed);
    const looksLikeFaculty = /\b(teacher|faculty|prof|sir|mam|maam|lecturer|someone|absent|leave)\b/i.test(
      trimmed
    );

    let question =
      'Which faculty member or room is affected, and during which time period?';
    if (looksLikeRoom) {
      question =
        'Which specific room or lab is unavailable (Room 301, 302, 303, Lab 1, or Lab 2), and for which hours?';
    } else if (looksLikeFaculty) {
      question =
        'Which faculty member is unavailable (Patil, Kulkarni, Joshi, or Deshmukh), and starting at what time?';
    }

    return {
      id,
      rawInput: trimmed,
      source: 'local_parser',
      confidence: 'low',
      status: 'needs_clarification',
      targets: [],
      summary: 'Could not identify a specific faculty member or room from the input.',
      clarificationQuestion: question,
      suggestions: [
        'Patil sir is on leave after 11.',
        'Lab 2 PCs are down today.',
        'Room 303 is unavailable.',
      ],
      extractedAt: now,
    };
  }

  // Case 2: "is busy" / vague verb without explicit disruption or time when it's faculty
  if (!hasDisruptionVerb && facultyHits.length > 0 && !timeInfo.explicit) {
    return {
      id,
      rawInput: trimmed,
      source: 'local_parser',
      confidence: 'low',
      status: 'needs_clarification',
      targets: [],
      summary: `Detected ${facultyHits.join(', ')}, but the disruption reason and time window are unclear.`,
      clarificationQuestion: `What period is ${facultyHits.join(' / ')} unavailable for? Please include a time such as "after 11", "from 12", or "today".`,
      suggestions: [
        `${facultyHits[0]} sir is on leave after 11.`,
        `${facultyHits[0]} sir is unavailable from 12.`,
        `${facultyHits[0]} is absent today.`,
      ],
      extractedAt: now,
    };
  }

  // Case 3: Ambiguous "later" without a specific time for a faculty member
  if (hasVaguePhrase && !timeInfo.explicit && facultyHits.length > 0) {
    return {
      id,
      rawInput: trimmed,
      source: 'local_parser',
      confidence: 'low',
      status: 'needs_clarification',
      targets: [],
      summary: `Detected ${facultyHits.join(', ')}, but the time window is ambiguous.`,
      clarificationQuestion: `Please specify when ${facultyHits[0]} becomes unavailable (e.g., "after 11", "from 12", or "11–12").`,
      suggestions: [
        `${facultyHits[0]} is on leave after 11.`,
        `${facultyHits[0]} is unavailable from 12.`,
      ],
      extractedAt: now,
    };
  }

  // Case 4: Faculty mentioned without any time window AND without "absent/leave/unavailable" full-day cue
  if (facultyHits.length > 0 && !timeInfo.explicit && !/\b(today|absent|leave|unavailable|sick|medical|emergency)\b/i.test(trimmed)) {
    return {
      id,
      rawInput: trimmed,
      source: 'local_parser',
      confidence: 'medium',
      status: 'needs_clarification',
      targets: [],
      summary: `Detected ${facultyHits.join(', ')}, but no time period was specified.`,
      clarificationQuestion: `Which lectures for ${facultyHits.join(', ')} are affected? Specify "after 11", "from 12", or "all day".`,
      suggestions: [
        `${facultyHits[0]} is on leave after 11.`,
        `${facultyHits[0]} is unavailable from 12.`,
        `${facultyHits[0]} is absent all day.`,
      ],
      extractedAt: now,
    };
  }

  // Resolve interval for each target
  const targets: DisruptionTarget[] = [];

  for (const name of facultyHits) {
    let interval: TimeInterval = timeInfo.interval ?? { start: DAY_START, end: DAY_END };
    const disruptionType = extractDisruptionType(trimmed, false);

    // Special smart rule for "remaining lectures" without an explicit start hour:
    // If the teacher has >=2 lectures, "remaining" refers to lectures after the earliest ongoing/first lecture (11–13)
    // matching official example: "Patil is absent for the remaining lectures." -> Patil's SY-B DSA 11–12 (or if only 1 lecture, that lecture).
    if (timeInfo.isRemaining) {
      const teacherLectures = currentTimetable
        .filter((l) => l.faculty.toLowerCase() === name.toLowerCase())
        .sort((a, b) => a.start - b.start);
      if (teacherLectures.length > 1) {
        interval = { start: teacherLectures[0].end, end: DAY_END };
      } else if (teacherLectures.length === 1) {
        interval = { start: teacherLectures[0].start, end: DAY_END };
      }
    }

    targets.push({
      resourceName: name,
      resourceType: 'faculty',
      disruptionType,
      interval,
    });
  }

  for (const roomName of roomHits) {
    const interval: TimeInterval = timeInfo.interval ?? { start: DAY_START, end: DAY_END };
    const disruptionType = extractDisruptionType(trimmed, true);
    targets.push({
      resourceName: roomName,
      resourceType: 'room',
      disruptionType,
      interval,
    });
  }

  const targetDescriptions = targets.map((t) => {
    const label = t.resourceType === 'room' ? (t.resourceName.includes('Lab') ? t.resourceName : `Room ${t.resourceName}`) : t.resourceName;
    const typeLabel = t.disruptionType.replace('_', ' ');
    return `${label} (${typeLabel}, ${formatInterval(t.interval)})`;
  });

  return {
    id,
    rawInput: trimmed,
    source: 'local_parser',
    confidence: timeInfo.explicit ? 'high' : 'medium',
    status: 'parsed',
    targets,
    summary: `Identified disruption affecting ${targetDescriptions.join(' and ')}.`,
    extractedAt: now,
  };
}

const VALID_DISRUPTION_TYPES = new Set<DisruptionType>([
  'leave',
  'unavailable',
  'equipment_failure',
  'maintenance',
  'emergency',
]);

/**
 * Strictly validates an untrusted structured parser payload (e.g., from Gemini API)
 * against the known official resources and academic time bounds before accepting it.
 */
export function sanitizeExternalParseResult(
  payload: unknown
): {
  status: 'parsed' | 'needs_clarification';
  confidence: 'high' | 'medium' | 'low';
  targets: DisruptionTarget[];
  summary: string;
  clarificationQuestion?: string;
  suggestions?: string[];
} | null {
  if (!payload || typeof payload !== 'object') return null;
  const data = payload as Record<string, unknown>;

  if (data.status === 'needs_clarification') {
    const question =
      typeof data.clarificationQuestion === 'string' && data.clarificationQuestion.trim()
        ? data.clarificationQuestion.trim()
        : 'Please clarify which faculty member or room is unavailable and from what time.';
    const suggestions = Array.isArray(data.suggestions)
      ? data.suggestions.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 4)
      : undefined;
    return {
      status: 'needs_clarification',
      confidence: data.confidence === 'medium' || data.confidence === 'high' ? data.confidence : 'low',
      targets: [],
      summary: typeof data.summary === 'string' ? data.summary.trim() : question,
      clarificationQuestion: question,
      suggestions,
    };
  }

  if (data.status !== 'parsed' || !Array.isArray(data.targets) || data.targets.length === 0) {
    return null;
  }

  const sanitizedTargets: DisruptionTarget[] = [];
  for (const rawTarget of data.targets) {
    if (!rawTarget || typeof rawTarget !== 'object') return null;
    const t = rawTarget as Record<string, unknown>;
    const resourceType = t.resourceType;
    if (resourceType !== 'faculty' && resourceType !== 'room') return null;
    if (typeof t.resourceName !== 'string') return null;

    // Resolve canonical resource name strictly against official dataset
    let canonicalName: string | undefined;
    if (resourceType === 'faculty') {
      canonicalName = OFFICIAL_FACULTY.find(
        (f) => f.name.toLowerCase() === (t.resourceName as string).trim().toLowerCase()
      )?.name;
    } else {
      const cleaned = (t.resourceName as string).trim().toLowerCase();
      canonicalName = OFFICIAL_ROOMS.find(
        (r) =>
          r.name.toLowerCase() === cleaned ||
          r.displayName.toLowerCase() === cleaned ||
          r.aliases.includes(cleaned)
      )?.name;
    }
    if (!canonicalName) return null;

    const disruptionType =
      typeof t.disruptionType === 'string' && VALID_DISRUPTION_TYPES.has(t.disruptionType as DisruptionType)
        ? (t.disruptionType as DisruptionType)
        : 'unavailable';

    const interval = t.interval as Record<string, unknown> | undefined;
    if (!interval || typeof interval.start !== 'number' || typeof interval.end !== 'number') {
      return null;
    }
    if (
      !Number.isFinite(interval.start) ||
      !Number.isFinite(interval.end) ||
      interval.start < DAY_START ||
      interval.end > DAY_END ||
      interval.start >= interval.end
    ) {
      return null;
    }

    sanitizedTargets.push({
      resourceName: canonicalName,
      resourceType,
      disruptionType,
      interval: { start: Math.floor(interval.start), end: Math.ceil(interval.end) },
    });
  }

  return {
    status: 'parsed',
    confidence:
      data.confidence === 'high' || data.confidence === 'medium' || data.confidence === 'low'
        ? data.confidence
        : 'medium',
    targets: sanitizedTargets,
    summary:
      typeof data.summary === 'string' && data.summary.trim()
        ? data.summary.trim()
        : `Parsed disruption for ${sanitizedTargets.map((t) => t.resourceName).join(', ')}.`,
  };
}

/**
 * Safe Gemini API integration via an optional server-side endpoint (never exposes API keys in client JS).
 * Strictly validates Gemini JSON output and always falls back cleanly to the deterministic local parser.
 */
export async function parseDisruption(
  rawInput: string,
  currentTimetable: TimetableEntry[]
): Promise<ParsedDisruption> {
  const endpoint = import.meta.env.VITE_AI_ENDPOINT as string | undefined;

  if (endpoint) {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 5000);
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: rawInput,
          knownFaculty: OFFICIAL_FACULTY.map((f) => f.name),
          knownRooms: OFFICIAL_ROOMS.map((r) => r.name),
          dayWindow: { start: DAY_START, end: DAY_END },
        }),
        signal: controller.signal,
      });
      window.clearTimeout(timeout);

      if (response.ok) {
        const rawJson: unknown = await response.json();
        const sanitized = sanitizeExternalParseResult(rawJson);
        if (sanitized) {
          return {
            id: nextDisruptionId(),
            rawInput: rawInput.trim(),
            source: 'gemini_api',
            confidence: sanitized.confidence,
            status: sanitized.status,
            targets: sanitized.targets,
            summary: sanitized.summary,
            clarificationQuestion: sanitized.clarificationQuestion,
            suggestions: sanitized.suggestions,
            extractedAt: new Date().toISOString(),
          };
        }
      }
    } catch {
      // Safe fallback to deterministic local parser
    }
  }

  return parseDisruptionLocally(rawInput, currentTimetable);
}
