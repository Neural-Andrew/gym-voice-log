import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  AlertCircle,
  Code2,
  Dumbbell,
  FileScan,
  LayoutList,
  Loader2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { SupportedLanguage, WorkoutEntry, StreakData, FeelLevel } from './types/workout';
import {
  loadLanguage,
  loadStreak,
  loadWorkouts,
  saveLanguage,
  saveWorkouts,
  incrementStreakOnLog,
} from './utils/storage';
import { inferMuscleGroup } from './utils/muscleGroup';
import { findSimilarWorkouts } from './utils/workoutEmbeddings';
import {
  classifyMuscleWithPrism,
  extractWorkoutPlanWithDocAI,
  parseWorkoutLog,
  speakCoachTip,
  stopCoachTipPlayback,
} from './services/aiService';
import { TopHeader } from './components/TopHeader';
import { VoiceLoggerCard } from './components/VoiceLoggerCard';
import { SummaryStrip } from './components/SummaryStrip';
import { RestTimerBar } from './components/RestTimerBar';
import { WorkoutCard } from './components/WorkoutCard';
import { JsonInspector } from './components/JsonInspector';
import { CoachMascot } from './components/CoachMascot';
import { SpotMeDrawer } from './components/SpotMeDrawer';

const MASCOT_ENABLED_KEY = 'checkitin_mascot_enabled_v1';

function loadMascotEnabled(): boolean {
  try {
    const raw = localStorage.getItem(MASCOT_ENABLED_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

function createWorkoutId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `checkin_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function buildWorkoutSummary(entry: WorkoutEntry): string {
  return `${entry.exercise} ${entry.muscleGroup} ${entry.sets} sets of ${entry.reps} reps at ${entry.weightKg}kg (${entry.feel}). ${entry.rawInput}`;
}

export default function App() {
  const [workouts, setWorkouts] = useState<WorkoutEntry[]>(() => loadWorkouts());
  const [streak, setStreak] = useState<StreakData>(() => loadStreak());
  const [language, setLanguage] = useState<SupportedLanguage>(() => loadLanguage());
  const [isParsing, setIsParsing] = useState(false);
  const [isScanningPlan, setIsScanningPlan] = useState(false);
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [inspectJson, setInspectJson] = useState(false);
  const [playingTipId, setPlayingTipId] = useState<string | null>(null);
  const [appError, setAppError] = useState<string | null>(null);
  const [mascotEnabled, setMascotEnabled] = useState<boolean>(() => loadMascotEnabled());
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [isRestTimerActive, setIsRestTimerActive] = useState(false);
  const [isHypeBurst, setIsHypeBurst] = useState(false);
  const [isAudioSpeaking, setIsAudioSpeaking] = useState(false);
  const [, setClockTick] = useState(0);

  // Semantic search (Token Factory Embeddings) state
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [similarMatches, setSimilarMatches] = useState<Array<{
    workout: WorkoutEntry;
    score: number;
  }> | null>(null);

  const frameRef = useRef<HTMLDivElement | null>(null);
  const planInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const tipTimeoutRef = useRef<number | null>(null);
  const hypeTimeoutRef = useRef<number | null>(null);
  const playSessionRef = useRef(0);

  useEffect(() => {
    try {
      localStorage.setItem(MASCOT_ENABLED_KEY, String(mascotEnabled));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [mascotEnabled]);

  useEffect(() => {
    saveWorkouts(workouts);
  }, [workouts]);

  useEffect(() => {
    saveLanguage(language);
  }, [language]);

  // Keep relative card timestamps ("1m ago", "2m ago") fresh
  useEffect(() => {
    const id = window.setInterval(() => {
      setClockTick((t) => t + 1);
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const stopActivePlayback = useCallback(() => {
    playSessionRef.current += 1;
    if (tipTimeoutRef.current !== null) {
      window.clearTimeout(tipTimeoutRef.current);
      tipTimeoutRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.onplay = null;
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.onpause = null;
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    stopCoachTipPlayback();
    setPlayingTipId(null);
    setIsAudioSpeaking(false);
  }, []);

  useEffect(() => {
    return () => {
      stopActivePlayback();
      if (hypeTimeoutRef.current !== null) {
        window.clearTimeout(hypeTimeoutRef.current);
        hypeTimeoutRef.current = null;
      }
    };
  }, [stopActivePlayback]);

  const handleToggleMascot = useCallback(() => {
    setMascotEnabled((prev) => !prev);
  }, []);

  const summary = useMemo(() => {
    let totalSets = 0;
    let totalVolumeKg = 0;
    for (const w of workouts) {
      totalSets += w.sets;
      totalVolumeKg += w.sets * w.reps * w.weightKg;
    }
    return {
      totalSets,
      totalVolumeKg: Math.round(totalVolumeKg),
    };
  }, [workouts]);

  const triggerHypeBurst = useCallback(() => {
    if (hypeTimeoutRef.current !== null) {
      window.clearTimeout(hypeTimeoutRef.current);
    }
    setIsHypeBurst(true);
    hypeTimeoutRef.current = window.setTimeout(() => {
      setIsHypeBurst(false);
      hypeTimeoutRef.current = null;
    }, 3800);
  }, []);

  const handleLogWorkout = useCallback(
    async (text: string) => {
      setAppError(null);
      setScanStatus(null);
      setIsParsing(true);
      try {
        const [parsed, prism] = await Promise.all([
          parseWorkoutLog(text, language),
          classifyMuscleWithPrism(text),
        ]);

        const fallbackMuscleGroup = inferMuscleGroup(parsed.exercise);
        const muscleGroup =
          prism && prism.confidence >= 0.65
            ? (prism.muscleGroup as WorkoutEntry['muscleGroup'])
            : fallbackMuscleGroup;

        const entry: WorkoutEntry = {
          id: createWorkoutId(),
          exercise: parsed.exercise,
          muscleGroup,
          sets: parsed.sets,
          reps: parsed.reps,
          weightKg: parsed.weightKg ?? 0,
          rpe:
            parsed.feel === 'pr'
              ? 10
              : parsed.feel === 'heavy'
              ? 8.5
              : parsed.feel === 'easy'
              ? 6
              : 7.5,
          feel: parsed.feel as FeelLevel,
          coachTip: parsed.coachTip,
          rawInput: parsed.rawInput,
          language: parsed.language,
          timestamp: new Date().toISOString(),
        };
        setWorkouts((prev) => [entry, ...prev]);
        setStreak((prev) => incrementStreakOnLog(prev));
        triggerHypeBurst();
      } catch (err) {
        setAppError('Could not save that workout set. Please try again.');
        throw err;
      } finally {
        setIsParsing(false);
      }
    },
    [language, triggerHypeBurst]
  );

  const handlePlanFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      setAppError(null);
      setScanStatus(`Scanning ${file.name} with Document AI...`);
      setIsScanningPlan(true);

      try {
        const extracted = await extractWorkoutPlanWithDocAI(file, language);
        if (extracted.length === 0) {
          setScanStatus(null);
          setAppError('No exercises were found in that workout plan.');
          return;
        }

        const now = Date.now();
        const importedEntries: WorkoutEntry[] = await Promise.all(
          extracted.map(async (item, idx) => {
            const label = `${item.exercise} ${item.sets}x${item.reps}${
              item.weightKg ? ` ${item.weightKg}kg` : ''
            }`;
            const prism = await classifyMuscleWithPrism(label);
            const muscleGroup =
              prism && prism.confidence >= 0.65
                ? (prism.muscleGroup as WorkoutEntry['muscleGroup'])
                : inferMuscleGroup(item.exercise);

            return {
              id: createWorkoutId(),
              exercise: item.exercise,
              muscleGroup,
              sets: item.sets,
              reps: item.reps,
              weightKg: item.weightKg ?? 0,
              rpe: 7.5,
              feel: 'moderate' as FeelLevel,
              coachTip: `Imported from ${file.name} — lock in clean form on every set.`,
              rawInput: label,
              language,
              timestamp: new Date(now - idx * 1000).toISOString(),
            };
          })
        );

        setWorkouts((prev) => [...importedEntries, ...prev]);
        setStreak((prev) => incrementStreakOnLog(prev));
        setScanStatus(`Imported ${importedEntries.length} exercises from ${file.name}.`);
        triggerHypeBurst();
      } catch (err) {
        console.error('Document AI import failed:', err);
        setScanStatus(null);
        setAppError('Could not scan that workout plan. Try a clearer image or PDF.');
      } finally {
        setIsScanningPlan(false);
      }
    },
    [language, triggerHypeBurst]
  );

  const handleSemanticSearch = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = searchQuery.trim();
      if (!trimmed || workouts.length === 0) return;

      setSearchError(null);
      setIsSearching(true);
      try {
        const candidates = workouts.map((w) => ({
          id: w.id,
          summaryText: buildWorkoutSummary(w),
          workout: w,
        }));
        const results = await findSimilarWorkouts(trimmed, candidates, 5);
        setSimilarMatches(
          results.map((r) => ({ workout: r.workout.workout, score: r.score }))
        );
      } catch {
        setSearchError('Could not run semantic search right now. Please try again.');
        setSimilarMatches(null);
      } finally {
        setIsSearching(false);
      }
    },
    [searchQuery, workouts]
  );

  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
    setSimilarMatches(null);
    setSearchError(null);
  }, []);

  const handleDeleteWorkout = useCallback(
    (id: string) => {
      if (playingTipId === id) {
        stopActivePlayback();
      }
      setWorkouts((prev) => prev.filter((item) => item.id !== id));
      setSimilarMatches((prev) =>
        prev ? prev.filter((item) => item.workout.id !== id) : null
      );
    },
    [playingTipId, stopActivePlayback]
  );

  const handlePlayTip = useCallback(
    async (entry: WorkoutEntry, tipText?: string) => {
      if (playingTipId === entry.id) {
        stopActivePlayback();
        return;
      }

      stopActivePlayback();
      const sessionId = playSessionRef.current;
      setPlayingTipId(entry.id);
      setAppError(null);

      const textToSpeak = tipText ?? entry.coachTip;
      const speakLang = tipText ? language : entry.language;

      try {
        const audioUrl = await speakCoachTip(textToSpeak, speakLang);
        // Guard against Stop/Delete clicked while speakCoachTip was awaiting
        if (playSessionRef.current !== sessionId) {
          stopCoachTipPlayback();
          return;
        }

        const audio = new Audio(audioUrl);
        audioRef.current = audio;

        audio.onplay = () => {
          if (playSessionRef.current === sessionId) {
            setIsAudioSpeaking(true);
          }
        };

        audio.onended = () => {
          if (playSessionRef.current === sessionId) {
            if (tipTimeoutRef.current !== null) {
              window.clearTimeout(tipTimeoutRef.current);
              tipTimeoutRef.current = null;
            }
            setIsAudioSpeaking(false);
            setPlayingTipId(null);
          }
        };

        audio.onpause = () => {
          if (playSessionRef.current === sessionId) {
            setIsAudioSpeaking(false);
          }
        };

        audio.onerror = () => {
          if (playSessionRef.current === sessionId) {
            setIsAudioSpeaking(false);
          }
        };

        void audio.play().catch(() => {
          // Ignore autoplay restrictions gracefully
          if (playSessionRef.current === sessionId) {
            setIsAudioSpeaking(true);
          }
        });

        // Safety fallback if audio metadata doesn't fire onended
        const estimatedMs = Math.max(2400, Math.min(6000, textToSpeak.length * 65));
        tipTimeoutRef.current = window.setTimeout(() => {
          if (playSessionRef.current === sessionId) {
            setPlayingTipId(null);
            setIsAudioSpeaking(false);
            tipTimeoutRef.current = null;
          }
        }, estimatedMs);
      } catch {
        if (playSessionRef.current === sessionId) {
          setPlayingTipId(null);
          setIsAudioSpeaking(false);
          setAppError('Could not play voice tip right now.');
        }
      }
    },
    [language, playingTipId, stopActivePlayback]
  );

  const displayedItems = similarMatches ?? workouts.map((w) => ({ workout: w, score: null }));

  return (
    <div className="poster-backdrop flex min-h-screen w-full items-start justify-center sm:items-center sm:px-6 sm:py-8">
      {/* Centered sleek mobile frame on desktop; edge-to-edge on mobile */}
      <div
        ref={frameRef}
        className="paper-grain relative flex min-h-screen w-full flex-col overflow-hidden bg-cream sm:min-h-0 sm:h-[min(860px,92vh)] sm:max-w-[430px] sm:rounded-[40px] sm:border-[4px] sm:border-cream/90 sm:shadow-[0_28px_80px_rgba(0,0,0,0.65),0_0_0_2px_#161412]"
      >
        <TopHeader
          streak={streak.currentStreak}
          language={language}
          onLanguageChange={setLanguage}
          mascotEnabled={mascotEnabled}
          onToggleMascot={handleToggleMascot}
        />

        <main className="frame-scroll flex-1 space-y-4 overflow-y-auto px-4 pb-8 pt-4">
          {appError && (
            <div
              role="alert"
              className="flex items-start justify-between gap-2 rounded-2xl border-2 border-obsidian bg-[#FFE0DA] px-3.5 py-2.5 text-xs font-bold text-obsidian poster-shadow"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-vermilion" aria-hidden="true" />
                <span>{appError}</span>
              </div>
              <button
                type="button"
                onClick={() => setAppError(null)}
                aria-label="Dismiss error"
                className="shrink-0 rounded-md p-0.5 hover:bg-obsidian/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {scanStatus && (
            <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-obsidian bg-marigold/30 px-3.5 py-2 text-xs font-bold text-obsidian poster-shadow">
              <span>{scanStatus}</span>
              <button
                type="button"
                onClick={() => setScanStatus(null)}
                aria-label="Dismiss scan status"
                className="shrink-0 rounded-md p-0.5 hover:bg-obsidian/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <VoiceLoggerCard
            language={language}
            isParsing={isParsing || isScanningPlan}
            onLogWorkout={handleLogWorkout}
            onRecordingStateChange={setIsRecordingVoice}
          />

          <SummaryStrip
            totalSets={summary.totalSets}
            totalVolumeKg={summary.totalVolumeKg}
            streak={streak.currentStreak}
          />

          <RestTimerBar onActiveChange={setIsRestTimerActive} />

          {/* Feed Section Header + Scan Plan + Developer Inspect JSON Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <h2 className="font-display text-xl font-extrabold tracking-tight text-obsidian whitespace-nowrap">
              Today&apos;s Log
              <span className="ml-1.5 text-sm font-bold text-ink-muted tabular-nums">
                ({workouts.length})
              </span>
            </h2>

            <div className="flex items-center gap-1.5">
              <input
                ref={planInputRef}
                type="file"
                accept="image/*,application/pdf"
                onChange={handlePlanFileChange}
                className="hidden"
                aria-label="Upload workout plan image or PDF"
              />
              <button
                type="button"
                disabled={isScanningPlan || isParsing}
                onClick={() => planInputRef.current?.click()}
                className="inline-flex h-9 items-center gap-1 rounded-full border-2 border-obsidian bg-marigold px-2.5 text-[11px] font-extrabold text-obsidian poster-shadow transition-colors hover:bg-marigold/90 disabled:opacity-60 whitespace-nowrap"
              >
                {isScanningPlan ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <FileScan className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{isScanningPlan ? 'Scanning...' : 'Scan Plan'}</span>
              </button>

              <div
                role="group"
                aria-label="Toggle feed view"
                className="inline-flex items-center rounded-full border-2 border-obsidian bg-paper p-0.5 poster-shadow"
              >
                <button
                  type="button"
                  onClick={() => setInspectJson(false)}
                  aria-pressed={!inspectJson}
                  className={`inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                    !inspectJson
                      ? 'bg-obsidian text-paper'
                      : 'text-obsidian hover:bg-sand/60'
                  }`}
                >
                  <LayoutList className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cards</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectJson(true)}
                  aria-pressed={inspectJson}
                  className={`inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                    inspectJson
                      ? 'bg-vermilion text-paper'
                      : 'text-obsidian hover:bg-sand/60'
                  }`}
                >
                  <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Inspect JSON</span>
                </button>
              </div>
            </div>
          </div>

          {/* Semantic Search Bar (Token Factory Embeddings) */}
          {!inspectJson && workouts.length > 0 && (
            <div className="space-y-2">
              <form onSubmit={handleSemanticSearch} className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (!e.target.value.trim()) {
                        setSimilarMatches(null);
                        setSearchError(null);
                      }
                    }}
                    placeholder='Find similar: "heavy chest day"'
                    aria-label="Semantic workout search"
                    className="h-10 w-full rounded-xl border-2 border-obsidian bg-paper pl-8 pr-8 text-xs font-semibold text-obsidian placeholder:text-ink-muted/80 focus-visible:border-vermilion focus-visible:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      aria-label="Clear search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-ink-muted hover:text-obsidian"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={!searchQuery.trim() || isSearching}
                  className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border-2 border-obsidian bg-obsidian px-3 text-[11px] font-extrabold text-paper poster-shadow hover:bg-obsidian-soft disabled:opacity-50 whitespace-nowrap"
                >
                  {isSearching ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-marigold" aria-hidden="true" />
                  )}
                  <span>{isSearching ? 'Matching...' : 'Match'}</span>
                </button>
              </form>

              {searchError && (
                <p role="alert" className="text-[11px] font-bold text-vermilion">
                  {searchError}
                </p>
              )}

              {similarMatches && (
                <div className="flex items-center justify-between text-[11px] font-bold text-ink-muted">
                  <span>
                    {similarMatches.length > 0
                      ? `${similarMatches.length} semantic match${similarMatches.length === 1 ? '' : 'es'} via Token Factory`
                      : 'No close matches found for that query.'}
                  </span>
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="text-vermilion underline decoration-2 underline-offset-2"
                  >
                    Show all
                  </button>
                </div>
              )}
            </div>
          )}

          {inspectJson ? (
            <JsonInspector workouts={workouts} />
          ) : workouts.length > 0 ? (
            displayedItems.length > 0 ? (
              <div className="space-y-3">
                {displayedItems.map(({ workout, score }) => (
                  <div key={workout.id} className="space-y-1">
                    {score !== null && (
                      <div className="inline-flex items-center gap-1 rounded-full border border-obsidian bg-marigold-soft px-2 py-0.5 text-[10px] font-extrabold text-obsidian">
                        <Sparkles className="h-2.5 w-2.5 text-vermilion" aria-hidden="true" />
                        <span>{Math.round(score * 100)}% match</span>
                      </div>
                    )}
                    <WorkoutCard
                      entry={workout}
                      targetLanguage={language}
                      isPlayingTip={playingTipId === workout.id}
                      onPlayTip={handlePlayTip}
                      onDelete={handleDeleteWorkout}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border-2 border-dashed border-obsidian/30 bg-paper/60 px-4 py-6 text-center text-xs font-semibold text-ink-muted">
                Try a broader phrase like &ldquo;upper body&rdquo; or &ldquo;heavy sets&rdquo;.
              </div>
            )
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-obsidian/40 bg-paper/70 px-6 py-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-obsidian bg-marigold text-obsidian poster-shadow">
                <Dumbbell className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="mt-3 font-display text-lg font-extrabold text-obsidian">
                No sets logged yet
              </p>
              <p className="mt-1 max-w-[240px] text-xs font-medium text-ink-muted">
                Hold the red mic button above, type a set, or tap Scan Plan to import a workout sheet.
              </p>
            </div>
          )}
        </main>

        <CoachMascot
          enabled={mascotEnabled}
          containerRef={frameRef}
          isRecording={isRecordingVoice}
          isHype={isHypeBurst || isAudioSpeaking || playingTipId !== null}
          isRestActive={isRestTimerActive}
          language={language}
          streak={streak.currentStreak}
          workoutCount={workouts.length}
        />
      </div>

      <SpotMeDrawer />
    </div>
  );
}