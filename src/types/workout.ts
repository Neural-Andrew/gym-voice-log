import type { SupportedLanguage } from '../config/languages';

export {
  LANGUAGE_OPTIONS,
  SUPPORTED_LANGUAGE_CODES,
  getLanguageOption,
  isSupportedLanguage,
  resolveSarvamLangCode,
} from '../config/languages';

export type {
  LanguageOption,
  SarvamEndpointMode,
  SarvamLangCode,
  SupportedLanguage,
} from '../config/languages';

export type FeelLevel = 'Easy' | 'Solid' | 'Heavy' | 'Max Effort';

export interface WorkoutEntry {
  id: string;
  exercise: string;
  muscleGroup: string;
  sets: number;
  reps: number;
  weightKg: number;
  rpe: number;
  feel: FeelLevel;
  coachTip: string;
  rawInput: string;
  language: SupportedLanguage;
  timestamp: string;
}

export interface StreakData {
  currentStreak: number;
  lastLoggedDate: string | null;
}
