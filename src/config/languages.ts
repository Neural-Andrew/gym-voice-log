export type LangCode =
  | 'en-IN'
  | 'hi-IN'
  | 'bn-IN'
  | 'gu-IN'
  | 'kn-IN'
  | 'ml-IN'
  | 'mr-IN'
  | 'od-IN'
  | 'pa-IN'
  | 'ta-IN'
  | 'te-IN';

export interface LanguageMeta {
  code: LangCode;
  shortLabel: string;
  label: string;
  nativeLabel: string;
  samplePrompt: string;
  defaultCoachTip: string;
  supportsStt: boolean;
  supportsTts: boolean;
  supportsTranslate: boolean;
  /** Default Bulbul v4 Flash speaker name */
  speaker: string;
}

export const CHECKITIN_LANGUAGES: LanguageMeta[] = [
  {
    code: 'en-IN',
    shortLabel: 'EN',
    label: 'English',
    nativeLabel: 'English',
    samplePrompt: 'Bench press 60kg, 3 sets of 10, last set felt heavy',
    defaultCoachTip: 'Solid work! Control the eccentric and take a full 90 seconds before your next set.',
    supportsStt: true,
    supportsTts: true,
    supportsTranslate: true,
    speaker: 'shubh_en_sports',
  },
  {
    code: 'hi-IN',
    shortLabel: 'हिं',
    label: 'Hindi',
    nativeLabel: 'हिन्दी',
    samplePrompt: 'Bench press 60 kilo, teen set of 10, last set heavy laga',
    defaultCoachTip: 'Badiya set tha! Agle set se pehle 90 second rest lo aur form tight rakho.',
    supportsStt: true,
    supportsTts: true,
    supportsTranslate: true,
    speaker: 'ritu_hi_conversation',
  },
  {
    code: 'ta-IN',
    shortLabel: 'த',
    label: 'Tamil',
    nativeLabel: 'தமிழ்',
    samplePrompt: 'Squat 80 kilo, moonu set 8 reps, last set romba tough',
    defaultCoachTip: 'Super effort! Next set munnadi 90 seconds rest eduthukonga, breathing steady ah vechukonga.',
    supportsStt: true,
    supportsTts: true,
    supportsTranslate: true,
    speaker: 'gokul_ta_narration',
  },
  {
    code: 'te-IN',
    shortLabel: 'తె',
    label: 'Telugu',
    nativeLabel: 'తెలుగు',
    samplePrompt: 'Shoulder press 15 kilo dumbbells, 3 sets of 12',
    defaultCoachTip: 'Chala baga chesaru! Next set mundu 60–90 seconds rest teesukondi.',
    supportsStt: true,
    supportsTts: true,
    supportsTranslate: true,
    speaker: 'kavitha_te_conversation',
  },
  {
    code: 'kn-IN',
    shortLabel: 'ಕ',
    label: 'Kannada',
    nativeLabel: 'ಕನ್ನಡ',
    samplePrompt: 'Deadlift 100 kg, 2 sets of 5, form super',
    defaultCoachTip: 'Chennagide! Back straight itkondu next set ge 2 minutes rest thagolli.',
    supportsStt: true,
    supportsTts: true,
    supportsTranslate: true,
    speaker: 'chaitra_kn_conversation',
  },
  {
    code: 'ml-IN',
    shortLabel: 'മ',
    label: 'Malayalam',
    nativeLabel: 'മലയാളം',
    samplePrompt: 'Lat pulldown 50 kilo, 3 sets of 12 reps',
    defaultCoachTip: 'Kidu set! Next setinu munpu 60–90 seconds rest edukkuka.',
    supportsStt: true,
    supportsTts: true,
    supportsTranslate: true,
    speaker: 'anagha_ml_companion',
  },
  {
    code: 'mr-IN',
    shortLabel: 'म',
    label: 'Marathi',
    nativeLabel: 'मराठी',
    samplePrompt: 'Bicep curl 12 kilo, 3 sets of 12, last reps tight',
    defaultCoachTip: 'Chaan set jhala! Pudhchya set aadhi 60 seconds rest ghya.',
    supportsStt: true,
    supportsTts: true,
    supportsTranslate: true,
    speaker: 'ishita_mr_conversational',
  },
  {
    code: 'bn-IN',
    shortLabel: 'বা',
    label: 'Bengali',
    nativeLabel: 'বাংলা',
    samplePrompt: 'Incline bench 50 kilo, 3 sets of 10',
    defaultCoachTip: 'Darun set! Porer set-er aage 90 second bishram nao.',
    supportsStt: true,
    supportsTts: true,
    supportsTranslate: true,
    speaker: 'arnab_bn_conversation',
  },
  {
    code: 'gu-IN',
    shortLabel: 'ગુ',
    label: 'Gujarati',
    nativeLabel: 'ગુજરાતી',
    samplePrompt: 'Leg press 120 kilo, 3 sets of 12',
    defaultCoachTip: 'Saras set! Aagla set pela 90 second rest lo.',
    supportsStt: true,
    supportsTts: true,
    supportsTranslate: true,
    speaker: 'bhavik_gu_conversation',
  },
  {
    code: 'pa-IN',
    shortLabel: 'ਪੰ',
    label: 'Punjabi',
    nativeLabel: 'ਪੰਜਾਬੀ',
    samplePrompt: 'Push ups 20 reps, 3 sets done',
    defaultCoachTip: 'Vadiya set! Agle set ton pehlan 60 second rest lao.',
    supportsStt: true,
    supportsTts: true,
    supportsTranslate: true,
    speaker: 'anand_pa_conversation',
  },
  {
    code: 'od-IN',
    shortLabel: 'ଓ',
    label: 'Odia',
    nativeLabel: 'ଓଡ଼ିଆ',
    samplePrompt: 'Rows 45 kilo, 3 sets of 10 reps',
    defaultCoachTip: 'Bhala set hela! Para set purbaru 90 second bishrama nia.',
    supportsStt: true,
    supportsTts: true,
    supportsTranslate: true,
    speaker: 'debasish_or_narration',
  },
];

export const LANGUAGE_MAP: Record<LangCode, LanguageMeta> = CHECKITIN_LANGUAGES.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<LangCode, LanguageMeta>
);

export function getLanguageMeta(code?: string): LanguageMeta {
  if (code && Object.prototype.hasOwnProperty.call(LANGUAGE_MAP, code)) {
    return LANGUAGE_MAP[code as LangCode];
  }
  return LANGUAGE_MAP['en-IN'];
}

/**
 * Odia uses `od-IN` on REST STT/TTS/Translate endpoints,
 * and `or-IN` on realtime/dictate endpoints.
 */
export function resolveSarvamLangCode(
  code: LangCode,
  endpoint: 'rest' | 'realtime' = 'rest'
): string {
  if (code === 'od-IN' && endpoint === 'realtime') {
    return 'or-IN';
  }
  return code;
}

// --- Compatibility exports for existing components & types ---
export type SupportedLanguage = LangCode;
export type SarvamLangCode = LangCode;
export type SarvamEndpointMode = 'rest' | 'realtime';
export type LanguageOption = LanguageMeta;

export const LANGUAGE_OPTIONS: LanguageMeta[] = CHECKITIN_LANGUAGES;
export const SUPPORTED_LANGUAGE_CODES: LangCode[] = CHECKITIN_LANGUAGES.map((item) => item.code);

export function getLanguageOption(code?: string): LanguageMeta {
  return getLanguageMeta(code);
}

export function isSupportedLanguage(code?: string): code is LangCode {
  return Boolean(code && Object.prototype.hasOwnProperty.call(LANGUAGE_MAP, code));
}