/**
 * Optional Netlify Function for secure server-side Gemini API structured disruption parsing.
 * NEVER exposes GEMINI_API_KEY to the browser bundle.
 *
 * To activate on Netlify:
 * 1. Set GEMINI_API_KEY in Netlify Site Configuration → Environment Variables.
 * 2. Set VITE_AI_ENDPOINT=/.netlify/functions/parse-disruption in Netlify Build Env.
 */

interface RequestBody {
  input: string;
  knownFaculty: string[];
  knownRooms: string[];
  dayWindow: { start: number; end: number };
}

const VALID_TYPES = new Set([
  'leave',
  'unavailable',
  'equipment_failure',
  'maintenance',
  'emergency',
]);

function isValidGeminiPayload(
  raw: unknown,
  knownFaculty: string[],
  knownRooms: string[],
  dayWindow: { start: number; end: number }
): boolean {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (obj.status === 'needs_clarification') {
    return typeof obj.clarificationQuestion === 'string' && obj.clarificationQuestion.length > 0;
  }
  if (obj.status !== 'parsed' || !Array.isArray(obj.targets) || obj.targets.length === 0) {
    return false;
  }
  const facSet = new Set(knownFaculty.map((f) => f.toLowerCase()));
  const roomSet = new Set(knownRooms.map((r) => r.toLowerCase()));

  return obj.targets.every((item) => {
    if (!item || typeof item !== 'object') return false;
    const t = item as Record<string, unknown>;
    if (typeof t.resourceName !== 'string') return false;
    const nameLower = t.resourceName.trim().toLowerCase();
    if (t.resourceType === 'faculty' && !facSet.has(nameLower)) return false;
    if (t.resourceType === 'room' && !roomSet.has(nameLower)) return false;
    if (t.resourceType !== 'faculty' && t.resourceType !== 'room') return false;
    if (typeof t.disruptionType !== 'string' || !VALID_TYPES.has(t.disruptionType)) return false;
    const iv = t.interval as Record<string, unknown> | undefined;
    if (!iv || typeof iv.start !== 'number' || typeof iv.end !== 'number') return false;
    return iv.start >= dayWindow.start && iv.end <= dayWindow.end && iv.start < iv.end;
  });
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: 'GEMINI_API_KEY is not configured on the server.' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const body = (await req.json()) as RequestBody;
    if (!body?.input || typeof body.input !== 'string' || body.input.length > 500) {
      return new Response(JSON.stringify({ error: 'Invalid input' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const knownFaculty = Array.isArray(body.knownFaculty) ? body.knownFaculty : [];
    const knownRooms = Array.isArray(body.knownRooms) ? body.knownRooms : [];
    const dayWindow =
      body.dayWindow &&
      typeof body.dayWindow.start === 'number' &&
      typeof body.dayWindow.end === 'number'
        ? body.dayWindow
        : { start: 10, end: 13 };

    const prompt = `Extract timetable disruption details as strict JSON from this message: "${body.input}".
Known faculty: ${knownFaculty.join(', ')}.
Known rooms: ${knownRooms.join(', ')}.
Academic window: ${dayWindow.start} to ${dayWindow.end} (24h integer hours, where 13 means 1 PM).

Return ONLY JSON matching this schema:
{
  "status": "parsed" | "needs_clarification",
  "confidence": "high" | "medium" | "low",
  "targets": [
    {
      "resourceName": string (must exactly match a known faculty or room name),
      "resourceType": "faculty" | "room",
      "disruptionType": "leave" | "unavailable" | "equipment_failure" | "maintenance" | "emergency",
      "interval": { "start": number, "end": number }
    }
  ],
  "summary": string,
  "clarificationQuestion": string | null,
  "suggestions": string[]
}
Rules:
- For "after 11", "post 11", or "from 11", use interval { "start": 11, "end": 13 }.
- For "from 12", use interval { "start": 12, "end": 13 }.
- For "today" or room/equipment outage without times, use { "start": ${dayWindow.start}, "end": ${dayWindow.end} }.
- If the resource or time is ambiguous, set status to "needs_clarification" and ask a concise question instead of guessing.`;

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0,
          },
        }),
      }
    );

    if (!geminiRes.ok) {
      return new Response(JSON.stringify({ error: 'Gemini upstream error' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const result = (await geminiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = result.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      return new Response(JSON.stringify({ error: 'Empty Gemini response' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const parsedJson: unknown = JSON.parse(text);
    if (!isValidGeminiPayload(parsedJson, knownFaculty, knownRooms, dayWindow)) {
      return new Response(
        JSON.stringify({ error: 'Gemini output failed schema validation' }),
        { status: 422, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify(parsedJson), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Failed to parse disruption' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
