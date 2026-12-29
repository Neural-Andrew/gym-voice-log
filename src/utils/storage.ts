import {
  FeelLevel,
  SUPPORTED_LANGUAGE_CODES,
  StreakData,
  SupportedLanguage,
  WorkoutEntry,
} from '../types/workout';

const WORKOUTS_KEY = 'gymlog_ai_workouts_v1';
const STREAK_KEY = 'gymlog_ai_streak_v1';
const LANGUAGE_KEY = 'gymlog_ai_language_v1';

const VALID_FEELS = new Set<FeelLevel>(['Easy', 'Solid', 'Heavy', 'Max Effort']);
const VALID_LANGS = new Set<SupportedLanguage>(SUPPORTED_LANGUAGE_CODES);

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getYesterdayDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isValidWorkoutEntry(item: unknown): item is WorkoutEntry {
  if (typeof item !== 'object' || item === null) return false;
  const w = item as Record<string, unknown>;
  return (
    typeof w.id === 'string' &&
    typeof w.exercise === 'string' &&
    typeof w.muscleGroup === 'string' &&
    typeof w.sets === 'number' &&
    Number.isFinite(w.sets) &&
    typeof w.reps === 'number' &&
    Number.isFinite(w.reps) &&
    typeof w.weightKg === 'number' &&
    Number.isFinite(w.weightKg) &&
    typeof w.rpe === 'number' &&
    Number.isFinite(w.rpe) &&
    VALID_FEELS.has(w.feel as FeelLevel) &&
    typeof w.coachTip === 'string' &&
    typeof w.rawInput === 'string' &&
    VALID_LANGS.has(w.language as SupportedLanguage) &&
    typeof w.timestamp === 'string'
  );
}

function createStarterWorkouts(): WorkoutEntry[] {
  const now = Date.now();
  return [
    {
      id: 'starter-bench-01',
      exercise: 'Bench Press',
      muscleGroup: 'Chest',
      sets: 3,
      reps: 10,
      weightKg: 60,
      rpe: 8.5,
      feel: 'Heavy',
      coachTip: 'Drive feet into the floor and pause 1s at the chest before pressing.',
      rawInput: 'Bench press 60 kilo, teen set of 10, last set felt heavy',
      language: 'hi-IN',
      timestamp: new Date(now - 1000 * 60 * 18).toISOString(),
    },
    {
      id: 'starter-squat-02',
      exercise: 'Back Squat',
      muscleGroup: 'Legs',
      sets: 4,
      reps: 8,
      weightKg: 80,
      rpe: 7.5,
      feel: 'Solid',
      coachTip: 'Strong tempo! Keep bracing your core before each descent.',
      rawInput: 'Squat 80 kg, 4 sets of 8, felt solid',
      language: 'en-IN',
      timestamp: new Date(now - 1000 * 60 * 7).toISOString(),
    },
  ];
}

export function loadWorkouts(): WorkoutEntry[] {
  try {
    const raw = localStorage.getItem(WORKOUTS_KEY);
    if (!raw) {
      const starter = createStarterWorkouts();
      saveWorkouts(starter);
      return starter;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidWorkoutEntry);
  } catch {
    return [];
  }
}

export function saveWorkouts(workouts: WorkoutEntry[]): void {
  try {
    localStorage.setItem(WORKOUTS_KEY, JSON.stringify(workouts));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadStreak(): StreakData {
  try {
    const raw = localStorage.getItem(STREAK_KEY);
    if (!raw) {
      const initial: StreakData = {
        currentStreak: 1,
        lastLoggedDate: getTodayDateString(),
      };
      saveStreak(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<StreakData>;
    const today = getTodayDateString();
    const yesterday = getYesterdayDateString();

    if (
      typeof parsed.lastLoggedDate === 'string' &&
      parsed.lastLoggedDate !== today &&
      parsed.lastLoggedDate !== yesterday
    ) {
      return { currentStreak: 0, lastLoggedDate: parsed.lastLoggedDate };
    }

    const count =
      typeof parsed.currentStreak === 'number' && Number.isFinite(parsed.currentStreak)
        ? Math.max(0, Math.floor(parsed.currentStreak))
        : 0;

    return {
      currentStreak: count,
      lastLoggedDate: typeof parsed.lastLoggedDate === 'string' ? parsed.lastLoggedDate : null,
    };
  } catch {
    return { currentStreak: 1, lastLoggedDate: getTodayDateString() };
  }
}

export function saveStreak(streak: StreakData): void {
  try {
    localStorage.setItem(STREAK_KEY, JSON.stringify(streak));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function incrementStreakOnLog(current: StreakData): StreakData {
  const today = getTodayDateString();
  const yesterday = getYesterdayDateString();

  if (current.lastLoggedDate === today) {
    const updated: StreakData = {
      currentStreak: Math.max(1, current.currentStreak),
      lastLoggedDate: today,
    };
    saveStreak(updated);
    return updated;
  }

  const nextStreak =
    current.lastLoggedDate === yesterday
      ? Math.max(1, current.currentStreak) + 1
      : 1;

  const updated: StreakData = {
    currentStreak: nextStreak,
    lastLoggedDate: today,
  };
  saveStreak(updated);
  return updated;
}

export function formatStreakDay(day: number): string {
  const safeDay = Math.max(1, Math.floor(day));
  return `Day ${safeDay}`;
}

export function loadLanguage(): SupportedLanguage {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY) as SupportedLanguage | null;
    if (saved && VALID_LANGS.has(saved)) {
      return saved;
    }
    return 'en-IN';
  } catch {
    return 'en-IN';
  }
}

export function saveLanguage(language: SupportedLanguage): void {
  try {
    localStorage.setItem(LANGUAGE_KEY, language);
  } catch {
    // Ignore storage quota errors gracefully
  }
}