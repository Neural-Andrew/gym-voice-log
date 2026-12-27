import { getLanguageMeta, resolveSarvamLangCode, type LangCode } from '../config/languages';

const PROXY_BASE = '/api/sarvam';

export interface ParsedWorkoutEntry {
  exercise: string;
  weightKg: number | null;
  sets: number;
  reps: number;
  feel: 'easy' | 'moderate' | 'heavy' | 'pr';
  coachTip: string;
  rawInput: string;
  language: LangCode;
  source: 'sarvam-105b' | 'fallback';
}

export interface PrismMuscleResult {
  muscleGroup: string;
  confidence: number;
  probabilities: Record<string, number>;
}

export interface ExtractedPlanExercise {
  exercise: string;
  sets: number;
  reps: number;
  weightKg: number | null;
}

export interface DictateWorkoutResult {
  text: string;
  transcript: string;
  languageCode: string | null;
}

const WORKOUT_PLAN_SCHEMA = JSON.stringify({
  type: 'object',
  properties: {
    exercises: {
      type: 'array',
      description: 'List of gym exercises in the workout plan',
      items: {
        type: 'object',
        properties: {
          exercise: { type: 'string' },
          sets: { type: 'integer' },
          reps: { type: 'integer' },
          weightKg: { type: 'number' },
        },
      },
    },
  },
});

function createCoachChimeDataUrl(): string {
  // Tiny silent/chime WAV fallback in case TTS fails
  return 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();

  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;

  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function normalizeCodeMixNumbers(input: string): string {
  const replacements: Array<[RegExp, string]> = [
    [/ஒரு/g, ' 1 '],
    [/(ரெண்டு|இரண்டு)/g, ' 2 '],
    [/(மூன்று|மூனு|மூணு|\bmoonu\b)/gi, ' 3 '],
    [/(நாலு|நான்கு)/g, ' 4 '],
    [/(அஞ்சு|ஐந்து)/g, ' 5 '],
  ];

  let out = input;
  for (const [pattern, replacement] of replacements) {
    out = out.replace(pattern, replacement);
  }
  return out.replace(/\s+/g, ' ').trim();
}

function parseOptionalNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value;
  }
  if (typeof value === 'string') {
    const match = value.match(/-?\d+(\.\d+)?/);
    if (match) {
      const n = Number(match[0]);
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  return null;
}

function parsePositiveInt(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.round(value);
  }
  if (typeof value === 'string') {
    const match = value.match(/\d+/);
    if (match) {
      const n = Number(match[0]);
      if (Number.isFinite(n) && n > 0) return Math.round(n);
    }
  }
  return fallback;
}

function parseLocalFallback(
  rawInput: string,
  language: LangCode,
  defaultCoachTip: string
): ParsedWorkoutEntry {
  const normalized = normalizeCodeMixNumbers(rawInput);

  const weightMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilos?|kilo)\b/i);
  const weightKg = weightMatch ? Number(weightMatch[1]) : null;

  const setsMatch = normalized.match(/(\d+)\s*(?:sets?|set)\b/i);
  const repsMatch = normalized.match(/(\d+)\s*(?:reps?|rep)\b/i);

  const sets = setsMatch ? Math.max(1, Number(setsMatch[1])) : 1;
  const reps = repsMatch ? Math.max(1, Number(repsMatch[1])) : 10;

  const lower = normalized.toLowerCase();
  let feel: ParsedWorkoutEntry['feel'] = 'moderate';
  if (/\b(pr|max|personal record)\b/.test(lower)) {
    feel = 'pr';
  } else if (/\b(heavy|hard|tough|kashtam|romba)\b/.test(lower)) {
    feel = 'heavy';
  } else if (/\b(easy|light)\b/.test(lower)) {
    feel = 'easy';
  }

  const exercise =
    rawInput
      .replace(/\b\d+(?:\.\d+)?\s*(?:kg|kilos?|kilo|sets?|set|reps?|rep)\b/gi, '')
      .split(/[,.]/)[0]
      ?.trim() || 'Workout Set';

  return {
    exercise,
    weightKg: weightKg && Number.isFinite(weightKg) ? weightKg : null,
    sets,
    reps,
    feel,
    coachTip: defaultCoachTip,
    rawInput,
    language,
    source: 'fallback',
  };
}

/**
- 1. Saaras v4 — Speech-to-Text
 */
export async function transcribeAudio(
  audioBlob: Blob,
  language: LangCode
): Promise<{ transcript: string; languageCode: string }> {
  const mimeType = (audioBlob.type || 'audio/webm').split(';')[0].trim();
  const ext = mimeType.includes('mp4') ? 'mp4' : mimeType.includes('ogg') ? 'ogg' : 'webm';
  const file = new File([audioBlob], `checkin.${ext}`, { type: mimeType });

  const formData = new FormData();
  formData.append('file', file);
  formData.append('model', 'saaras:v4');
  formData.append('language_code', resolveSarvamLangCode(language, 'rest'));
  formData.append('mode', 'codemix');

  const res = await fetch(`${PROXY_BASE}/speech-to-text`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Saaras v4 STT failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { transcript?: string; language_code?: string };
  return {
    transcript: (data.transcript || '').trim(),
    languageCode: data.language_code || language,
  };
}

/**
- 2. Sarvam 105B — Parse natural language workout log into structured JSON
 */
export async function parseWorkoutWithSarvam(
  rawInput: string,
  language: LangCode
): Promise<ParsedWorkoutEntry> {
  const meta = getLanguageMeta(language);
  const normalizedInput = normalizeCodeMixNumbers(rawInput);

  const systemPrompt = [
    'You are CheckItIn, a concise gym workout logger AI.',
    'Parse the user message (which may be English, Indian language, or code-mixed like Hinglish/Tanglish) into strict JSON only.',
    'Return ONLY valid JSON with these keys:',
    '{',
    '  "exercise": string,',
    '  "weightKg": number | null,',
    '  "sets": number,',
    '  "reps": number,',
    '  "feel": "easy" | "moderate" | "heavy" | "pr",',
    `  "coachTip": string (1 short encouraging sentence in ${meta.label})`,
    '}',
  ].join('\n');

  let contentSnippet = '';

  try {
    const res = await fetch(`${PROXY_BASE}/v2/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'sarvam-105b-conversations',
        temperature: 0.2,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: normalizedInput },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`Sarvam 105B failed (${res.status})`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    contentSnippet = (data.choices?.[0]?.message?.content || '').slice(0, 240);
    const parsed = extractJsonObject(data.choices?.[0]?.message?.content || '');
    if (!parsed) {
      throw new Error('No valid JSON object returned from Sarvam 105B');
    }

    const feelRaw = typeof parsed.feel === 'string' ? parsed.feel.toLowerCase() : 'moderate';
    const feel: ParsedWorkoutEntry['feel'] =
      feelRaw === 'easy' || feelRaw === 'moderate' || feelRaw === 'heavy' || feelRaw === 'pr'
        ? feelRaw
        : 'moderate';

    const exercise =
      typeof parsed.exercise === 'string' && parsed.exercise.trim()
        ? parsed.exercise.trim()
        : 'Workout Set';

    const coachTip =
      typeof parsed.coachTip === 'string' && parsed.coachTip.trim()
        ? parsed.coachTip.trim()
        : meta.defaultCoachTip;

    return {
      exercise,
      weightKg: parseOptionalNumber(parsed.weightKg),
      sets: parsePositiveInt(parsed.sets, 1),
      reps: parsePositiveInt(parsed.reps, 10),
      feel,
      coachTip,
      rawInput,
      language,
      source: 'sarvam-105b',
    };
  } catch (err) {
    console.warn('Falling back to local parser:', err, contentSnippet ? { contentSnippet } : '');
    return parseLocalFallback(rawInput, language, meta.defaultCoachTip);
  }
}

/**
- 3. Bulbul v4 Flash — Text-to-Speech
 */
export async function speakCoachTip(text: string, language: LangCode): Promise<string> {
  const meta = getLanguageMeta(language);
  if (!meta.supportsTts || !text.trim()) {
    return createCoachChimeDataUrl();
  }

  try {
    const res = await fetch(`${PROXY_BASE}/text-to-speech`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        inputs: [text],
        target_language_code: resolveSarvamLangCode(language, 'rest'),
        speaker: meta.speaker,
        model: 'bulbul:v4-flash',
      }),
    });

    if (!res.ok) {
      throw new Error(`Bulbul v4 TTS failed (${res.status})`);
    }

    const data = (await res.json()) as { audios?: string[] };
    const base64Audio = data.audios?.[0];
    if (base64Audio) {
      return `data:audio/wav;base64,${base64Audio}`;
    }
  } catch (err) {
    console.warn('Bulbul v4 TTS fallback:', err);
  }

  return createCoachChimeDataUrl();
}

export function stopCoachTipPlayback(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // No-op
    }
  }
}

export function playTimerCompleteChime(): void {
  try {
    const audio = new Audio(createCoachChimeDataUrl());
    void audio.play();
  } catch {
    // Ignore autoplay restriction errors
  }
}

/**
- 4. Mayura Translate — Translate workout notes or coach tips across 11 languages
 */
export async function translateWorkoutText(
  text: string,
  sourceLanguage: LangCode,
  targetLanguage: LangCode
): Promise<string> {
  if (!text.trim() || sourceLanguage === targetLanguage) {
    return text;
  }

  const res = await fetch(`${PROXY_BASE}/translate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: text,
      source_language_code: resolveSarvamLangCode(sourceLanguage, 'rest'),
      target_language_code: resolveSarvamLangCode(targetLanguage, 'rest'),
      model: 'mayura:v1',
      mode: 'modern-colloquial',
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Mayura translate failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { translated_text?: string };
  return data.translated_text?.trim() || text;
}

/**
- 5. Sarvam Prism — Fast calibrated muscle group classification
 */
export async function classifyMuscleWithPrism(
  transcript: string
): Promise<PrismMuscleResult | null> {
  if (!transcript.trim()) return null;

  try {
    const res = await fetch(`${PROXY_BASE}/v2/systemone`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'sarvam-prism',
        state: transcript,
        questions: {
          muscle_group: {
            type: 'choice',
            instructions: 'Which primary muscle group does this exercise train?',
            criteria: {
              Chest: 'Bench press, push-ups, chest flyes, dips',
              Back: 'Pull-ups, rows, lat pulldown, deadlift',
              Legs: 'Squats, lunges, leg press, calf raises, RDL',
              Shoulders: 'Overhead press, lateral raise, face pull',
              Arms: 'Bicep curls, tricep pushdowns, hammer curls',
              Core: 'Planks, crunches, leg raises, twists',
              Cardio: 'Running, cycling, rowing, jump rope',
            },
          },
        },
      }),
    });

    if (!res.ok) return null;

    const data = (await res.json()) as {
      answers?: {
        muscle_group?: {
          choice?: string;
          confidence?: number;
          probabilities?: Record<string, number>;
        };
      };
    };

    const mg = data?.answers?.muscle_group;
    if (!mg?.choice) return null;

    return {
      muscleGroup: mg.choice,
      confidence: typeof mg.confidence === 'number' ? mg.confidence : 0,
      probabilities: mg.probabilities ?? {},
    };
  } catch {
    return null;
  }
}

/**
- 6. Sarvam Document AI — Extract structured workout exercises from an image or PDF
 */
export async function extractWorkoutPlanWithDocAI(
  file: File,
  language: LangCode
): Promise<ExtractedPlanExercise[]> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('schema', WORKOUT_PLAN_SCHEMA);
  formData.append('language', resolveSarvamLangCode(language, 'rest'));

  const startRes = await fetch(`${PROXY_BASE}/doc-ai/v1/job/extract`, {
    method: 'POST',
    body: formData,
  });

  if (!startRes.ok) {
    const errText = await startRes.text().catch(() => '');
    throw new Error(`Document AI job start failed (${startRes.status}): ${errText}`);
  }

  const started = (await startRes.json()) as { job_id?: string; status?: string };
  const jobId = started.job_id;
  if (!jobId) {
    throw new Error('Document AI did not return a job_id');
  }

  let status = started.status || 'pending';
  const maxAttempts = 20;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (status === 'completed' || status === 'partially_completed') break;
    if (status === 'failed' || status === 'cancelled') {
      throw new Error(`Document AI job ${status}`);
    }

    await new Promise((r) => setTimeout(r, 1500));
    const statusRes = await fetch(`${PROXY_BASE}/doc-ai/v1/job/${jobId}/status`);
    if (!statusRes.ok) {
      throw new Error(`Document AI status check failed (${statusRes.status})`);
    }
    const statusData = (await statusRes.json()) as { status?: string };
    status = statusData.status || status;
  }

  if (status !== 'completed' && status !== 'partially_completed') {
    throw new Error('Document AI extraction timed out');
  }

  const resultsRes = await fetch(`${PROXY_BASE}/doc-ai/v1/job/${jobId}/results`);
  if (!resultsRes.ok) {
    const errText = await resultsRes.text().catch(() => '');
    throw new Error(`Document AI results fetch failed (${resultsRes.status}): ${errText}`);
  }

  const resultsData = (await resultsRes.json()) as {
    result?: {
      exercises?: Array<{
        exercise?: unknown;
        sets?: unknown;
        reps?: unknown;
        weightKg?: unknown;
      }>;
    };
  };

  const rawExercises = Array.isArray(resultsData.result?.exercises)
    ? resultsData.result.exercises
    : [];

  return rawExercises
    .map((item) => ({
      exercise:
        typeof item.exercise === 'string' && item.exercise.trim()
          ? item.exercise.trim()
          : 'Workout Set',
      sets: parsePositiveInt(item.sets, 1),
      reps: parsePositiveInt(item.reps, 10),
      weightKg: parseOptionalNumber(item.weightKg),
    }))
    .filter((item) => item.exercise.length > 0);
}

/**
- 7. Sarvam Dictate — Clean, vocabulary-aware dictation for gym voice clips
 */
export async function dictateWorkoutAudio(
  audioBlob: Blob,
  language: LangCode
): Promise<DictateWorkoutResult> {
  const mimeType = (audioBlob.type || 'audio/webm').split(';')[0].trim();
  const ext = mimeType.includes('mp4') ? 'mp4' : mimeType.includes('ogg') ? 'ogg' : 'webm';
  const file = new File([audioBlob], `dictate.${ext}`, { type: mimeType });

  const formData = new FormData();
  formData.append('file', file);
  formData.append('language_code', resolveSarvamLangCode(language, 'rest'));
  formData.append('mode', 'codemix');
  formData.append(
    'vocabulary',
    JSON.stringify([
      { word: 'Bench Press', description: 'Chest barbell press' },
      { word: 'Squats', sounds_like: 'squat', description: 'Lower body compound lift' },
      { word: 'Deadlift', description: 'Posterior chain lift' },
      { word: 'Lat Pulldown', description: 'Back cable exercise' },
      { word: 'Overhead Press', description: 'Shoulder press' },
      { word: 'Romanian Deadlift', sounds_like: 'RDL', description: 'Hamstring hinge' },
      { word: 'RPE', description: 'Rate of perceived exertion' },
      { word: 'PR', description: 'Personal record' },
    ])
  );

  const res = await fetch(`${PROXY_BASE}/v2/dictate`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Sarvam Dictate failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    text?: string;
    transcript?: string;
    language_code?: string | null;
  };

  return {
    text: (data.text || data.transcript || '').trim(),
    transcript: (data.transcript || '').trim(),
    languageCode: data.language_code ?? null,
  };
}

/**
- 8. Token Factory (Embeddings API) — Semantic vectors for workout search & similarity
 */
export async function embedWorkoutText(
  texts: string[],
  kind: 'document' | 'query' = 'document'
): Promise<number[][]> {
  if (texts.length === 0) return [];

  const formatted = texts.map((t) =>
    kind === 'query'
      ? `task: search result | query: ${t}`
      : `title: none | text: ${t}`
  );

  const res = await fetch(`${PROXY_BASE}/v2/embeddings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'embeddinggemma-2',
      input: formatted,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Token Factory embeddings failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    data?: Array<{ embedding?: number[]; index?: number }>;
  };

  return (data.data ?? [])
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((item) => item.embedding ?? []);
}

// Backward-compatible alias for App.tsx
export const parseWorkoutLog = parseWorkoutWithSarvam;