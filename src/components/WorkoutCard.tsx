import { useState, useRef, useEffect } from 'react';
import { Trash2, Volume2, Square, Sparkles, Languages, Loader2 } from 'lucide-react';
import { FeelLevel, WorkoutEntry } from '../types/workout';
import { getLanguageMeta, type LangCode } from '../config/languages';
import { translateWorkoutText } from '../services/aiService';

interface WorkoutCardProps {
  entry: WorkoutEntry;
  targetLanguage?: LangCode;
  isPlayingTip: boolean;
  onPlayTip: (entry: WorkoutEntry, tipText?: string) => void;
  onDelete: (id: string) => void;
}

const FEEL_STYLES: Record<string, string> = {
  Easy: 'bg-[#E6F4E8] text-[#174D24] border-obsidian',
  easy: 'bg-[#E6F4E8] text-[#174D24] border-obsidian',
  Solid: 'bg-marigold-soft text-obsidian border-obsidian',
  moderate: 'bg-marigold-soft text-obsidian border-obsidian',
  Heavy: 'bg-[#FFE0DA] text-[#8F1D10] border-obsidian',
  heavy: 'bg-[#FFE0DA] text-[#8F1D10] border-obsidian',
  'Max Effort': 'bg-vermilion text-paper border-obsidian',
  pr: 'bg-vermilion text-paper border-obsidian',
};

function formatRelativeTime(isoString: string): string {
  const diffMs = Date.now() - new Date(isoString).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(isoString).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function WorkoutCard({
  entry,
  targetLanguage,
  isPlayingTip,
  onPlayTip,
  onDelete,
}: WorkoutCardProps) {
  const totalVolume = Math.round(entry.sets * entry.reps * entry.weightKg);
  const desiredLang: LangCode = targetLanguage ?? (entry.language as LangCode) ?? 'en-IN';
  const sourceLang: LangCode = (entry.language as LangCode) ?? 'en-IN';

  const [showTranslated, setShowTranslated] = useState(false);
  const [translatedTip, setTranslatedTip] = useState<string | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);
  const cacheRef = useRef<Record<string, string>>({});

  // Reset translation view when the user switches the app's active language
  useEffect(() => {
    setShowTranslated(false);
    setTranslateError(null);
    const cached = cacheRef.current[desiredLang];
    setTranslatedTip(cached ?? null);
  }, [desiredLang, entry.id, entry.coachTip]);

  const activeTipText = showTranslated && translatedTip ? translatedTip : entry.coachTip;
  const canTranslate = desiredLang !== sourceLang;

  const handleToggleTranslate = async () => {
    if (!canTranslate) return;

    if (showTranslated) {
      setShowTranslated(false);
      return;
    }

    const cached = cacheRef.current[desiredLang];
    if (cached) {
      setTranslatedTip(cached);
      setShowTranslated(true);
      setTranslateError(null);
      return;
    }

    setIsTranslating(true);
    setTranslateError(null);
    try {
      const result = await translateWorkoutText(entry.coachTip, sourceLang, desiredLang);
      cacheRef.current[desiredLang] = result;
      setTranslatedTip(result);
      setShowTranslated(true);
    } catch {
      setTranslateError('Translation unavailable right now.');
    } finally {
      setIsTranslating(false);
    }
  };

  const feelStyle =
    FEEL_STYLES[entry.feel as FeelLevel] ?? 'bg-marigold-soft text-obsidian border-obsidian';

  return (
    <article
      data-mascot-anchor="workout-card"
      className="animate-card-pop rounded-2xl border-2 border-obsidian bg-paper p-4 poster-shadow"
    >
      {/* Header row */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-display text-lg font-extrabold leading-tight text-obsidian">
            {entry.exercise}
          </h3>
          <p className="mt-0.5 text-xs font-medium text-ink-muted">
            {entry.muscleGroup} · {formatRelativeTime(entry.timestamp)} ·{' '}
            {entry.weightKg > 0
              ? `${totalVolume.toLocaleString('en-IN')} kg vol`
              : `${entry.sets * entry.reps} total reps`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onDelete(entry.id)}
          aria-label={`Delete ${entry.exercise}`}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-transparent text-ink-muted transition-colors hover:border-obsidian hover:bg-sand/70 hover:text-vermilion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vermilion"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Metrics & RPE/Feel tag */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-obsidian/15 py-2.5">
        <div>
          <span className="block text-[11px] font-semibold text-ink-muted">
            Sets × Reps
          </span>
          <span className="font-display text-lg font-extrabold leading-none text-obsidian tabular-nums">
            {entry.sets} × {entry.reps}
          </span>
        </div>

        <div className="h-7 w-px bg-obsidian/15" aria-hidden="true" />

        <div>
          <span className="block text-[11px] font-semibold text-ink-muted">
            Weight
          </span>
          <span className="font-display text-lg font-extrabold leading-none text-obsidian tabular-nums">
            {entry.weightKg > 0 ? `${entry.weightKg} kg` : 'BW'}
          </span>
        </div>

        <div className="ml-auto">
          <span
            className={`inline-flex items-center rounded-lg border px-2 py-1 text-[11px] font-extrabold tabular-nums whitespace-nowrap ${feelStyle}`}
          >
            {entry.feel} · RPE {entry.rpe}
          </span>
        </div>
      </div>

      {/* Highlighted AI Coaching Tip + Translate & Play Voice Tip */}
      <div className="mt-3 rounded-xl border border-obsidian/80 bg-marigold-soft px-3 py-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-start gap-1.5">
            <Sparkles
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-vermilion"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold leading-snug text-obsidian">
                {activeTipText}
              </p>
              {showTranslated && (
                <span className="mt-1 inline-block text-[10px] font-bold text-ink-muted">
                  Translated to {getLanguageMeta(desiredLang).label}
                </span>
              )}
              {translateError && (
                <span className="mt-1 inline-block text-[10px] font-bold text-vermilion">
                  {translateError}
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {canTranslate && (
              <button
                type="button"
                onClick={handleToggleTranslate}
                disabled={isTranslating}
                aria-pressed={showTranslated}
                aria-label={
                  showTranslated
                    ? 'Show original coach tip'
                    : `Translate coach tip to ${getLanguageMeta(desiredLang).label}`
                }
                className={`poster-press inline-flex h-8 items-center gap-1 rounded-lg border-2 border-obsidian px-2 text-[11px] font-extrabold whitespace-nowrap transition-colors disabled:opacity-60 ${
                  showTranslated
                    ? 'bg-obsidian text-paper'
                    : 'bg-paper text-obsidian hover:bg-cream'
                }`}
              >
                {isTranslating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Languages className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{showTranslated ? 'Original' : getLanguageMeta(desiredLang).shortLabel}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onPlayTip(entry, activeTipText)}
              aria-label={isPlayingTip ? 'Stop voice tip' : 'Play voice tip'}
              className={`poster-press inline-flex h-8 items-center gap-1 rounded-lg border-2 border-obsidian px-2 text-[11px] font-extrabold whitespace-nowrap transition-colors ${
                isPlayingTip
                  ? 'bg-vermilion text-paper'
                  : 'bg-paper text-obsidian hover:bg-cream'
              }`}
            >
              {isPlayingTip ? (
                <>
                  <Square className="h-3 w-3 fill-paper" aria-hidden="true" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Voice Tip</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}