import { useState, useRef, useEffect, useCallback } from 'react';
import { ArrowRight, Loader2, Mic, Square, AlertCircle, CheckCircle2 } from 'lucide-react';
import { LANGUAGE_OPTIONS, SupportedLanguage } from '../types/workout';
import { transcribeAudio, dictateWorkoutAudio } from '../services/aiService';

interface VoiceLoggerCardProps {
  language: SupportedLanguage;
  isParsing: boolean;
  onLogWorkout: (text: string) => Promise<void>;
  onRecordingStateChange?: (isRecording: boolean) => void;
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function getFriendlyMicError(error: unknown): string {
  const name =
    typeof error === 'object' && error !== null && 'name' in error
      ? String((error as { name?: unknown }).name)
      : '';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return 'Microphone permission was blocked. Allow mic access in your browser settings or type your set below.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone was found on this device. Type your set below.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Your microphone is busy in another app. Close it and try again, or type below.';
  }
  return 'Could not access the microphone. Check permissions or type your set below.';
}

function createSafeMediaRecorder(stream: MediaStream): MediaRecorder {
  const preferredTypes = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];

  if (typeof MediaRecorder.isTypeSupported === 'function') {
    for (const type of preferredTypes) {
      if (MediaRecorder.isTypeSupported(type)) {
        try {
          return new MediaRecorder(stream, { mimeType: type });
        } catch {
          // Try next supported type
        }
      }
    }
  }

  return new MediaRecorder(stream);
}

export function VoiceLoggerCard({
  language,
  isParsing,
  onLogWorkout,
  onRecordingStateChange,
}: VoiceLoggerCardProps) {
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [useDictate, setUseDictate] = useState(false);

  useEffect(() => {
    onRecordingStateChange?.(isRecording);
  }, [isRecording, onRecordingStateChange]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);

  const isMountedRef = useRef(true);
  const isRecordingRef = useRef(false);
  const isStartingRef = useRef(false);
  const isTranscribingRef = useRef(false);
  const isParsingRef = useRef(isParsing);
  const languageRef = useRef(language);
  const useDictateRef = useRef(false);
  const pendingStopRef = useRef(false);
  const pointerHeldRef = useRef(false);
  const pressStartRef = useRef(0);
  const skipClickToggleRef = useRef(false);

  isParsingRef.current = isParsing;
  languageRef.current = language;
  useDictateRef.current = useDictate;

  const activeLang =
    LANGUAGE_OPTIONS.find((opt) => opt.code === language) ?? LANGUAGE_OPTIONS[0];

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      streamRef.current = null;
    }
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopRecording = useCallback(() => {
    clearTimer();
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        // Flush any buffered audio data before stopping
        if (typeof recorder.requestData === 'function' && recorder.state === 'recording') {
          recorder.requestData();
        }
      } catch {
        // Some browsers throw if requestData is called too quickly
      }
      try {
        recorder.stop();
      } catch {
        isRecordingRef.current = false;
        if (isMountedRef.current) setIsRecording(false);
        stopTracks();
      }
    } else if (isStartingRef.current) {
      // Mic permission/stream is still opening — cancel immediately once resolved
      pendingStopRef.current = true;
    } else {
      isRecordingRef.current = false;
      stopTracks();
      if (isMountedRef.current) setIsRecording(false);
    }
  }, [clearTimer, stopTracks]);

  const startRecording = useCallback(async () => {
    if (isRecordingRef.current || isStartingRef.current || isTranscribingRef.current || isParsingRef.current) {
      return;
    }

    setMicError(null);
    setStatusMessage(null);
    pendingStopRef.current = false;

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMicError('Voice recording is not supported in this browser. Type your set below.');
      return;
    }

    isStartingRef.current = true;
    setIsStarting(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Handle unmount or user releasing while mic was opening
      if (!isMountedRef.current || pendingStopRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        pendingStopRef.current = false;
        isStartingRef.current = false;
        if (isMountedRef.current) setIsStarting(false);
        return;
      }

      streamRef.current = stream;
      const recorder = createSafeMediaRecorder(stream);
      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        clearTimer();
        stopTracks();
        isRecordingRef.current = false;
        mediaRecorderRef.current = null;
        if (isMountedRef.current) {
          setIsRecording(false);
          setRecordSeconds(0);
          setMicError('Recording failed unexpectedly. Please try again or type below.');
        }
      };

      recorder.onstop = async () => {
        clearTimer();
        stopTracks();
        isRecordingRef.current = false;
        mediaRecorderRef.current = null;

        if (!isMountedRef.current) return;
        setIsRecording(false);

        const blobType = recorder.mimeType || 'audio/webm';
        const audioBlob = new Blob(chunksRef.current, { type: blobType });
        chunksRef.current = [];

        if (audioBlob.size === 0) {
          setRecordSeconds(0);
          setMicError('Recording was too short. Hold for a moment and speak, or type below.');
          return;
        }

        const currentLang = languageRef.current;
        const shouldDictate = useDictateRef.current;
        isTranscribingRef.current = true;
        setIsTranscribing(true);

        try {
          const result = shouldDictate
            ? await dictateWorkoutAudio(audioBlob, currentLang)
            : await transcribeAudio(audioBlob, currentLang);

          const transcript =
            ('text' in result && typeof result.text === 'string' && result.text.trim()) ||
            result.transcript.trim();

          if (!transcript) {
            setMicError('No speech detected. Try speaking closer to the mic or type below.');
            return;
          }

          if (!isMountedRef.current) return;
          setInputText(transcript);
          await onLogWorkout(transcript);
          if (!isMountedRef.current) return;
          setInputText('');
          setStatusMessage(
            shouldDictate ? `Dictated & logged: "${transcript}"` : `Logged: "${transcript}"`
          );
        } catch (err) {
          if (isMountedRef.current) {
            const msg = err instanceof Error ? err.message : '';
            setMicError(
              msg.includes('30 s')
                ? 'Dictate clips must be under 30s. Trim your recording or switch off Dictate.'
                : 'Could not process your voice log. Your text is kept below to retry.'
            );
          }
        } finally {
          isTranscribingRef.current = false;
          if (isMountedRef.current) {
            setIsTranscribing(false);
            setRecordSeconds(0);
          }
        }
      };

      // Use 100ms timeslice so chunks arrive even on brief recordings
      try {
        recorder.start(100);
      } catch {
        recorder.start();
      }

      isStartingRef.current = false;
      isRecordingRef.current = true;
      setIsStarting(false);
      setIsRecording(true);
      setRecordSeconds(0);

      timerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      isStartingRef.current = false;
      isRecordingRef.current = false;
      pendingStopRef.current = false;
      stopTracks();
      if (isMountedRef.current) {
        setIsStarting(false);
        setIsRecording(false);
        setMicError(getFriendlyMicError(err));
      }
    }
  }, [clearTimer, onLogWorkout, stopTracks]);

  // Listen globally for pointer release so sliding off the mic button still ends a hold
  useEffect(() => {
    const handleGlobalRelease = () => {
      if (!pointerHeldRef.current) return;
      pointerHeldRef.current = false;
      const heldMs = Date.now() - pressStartRef.current;

      if (heldMs >= 320) {
        if (isRecordingRef.current || isStartingRef.current) {
          stopRecording();
        }
      }
      // If heldMs < 320ms, treat as quick tap toggle — stay recording until tapped again.
    };

    window.addEventListener('pointerup', handleGlobalRelease);
    window.addEventListener('pointercancel', handleGlobalRelease);
    return () => {
      window.removeEventListener('pointerup', handleGlobalRelease);
      window.removeEventListener('pointercancel', handleGlobalRelease);
    };
  }, [stopRecording]);

  // Clean unmount teardown
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearTimer();
      const recorder = mediaRecorderRef.current;
      if (recorder) {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        recorder.onerror = null;
        if (recorder.state !== 'inactive') {
          try {
            recorder.stop();
          } catch {
            // Ignore cleanup stop errors
          }
        }
        mediaRecorderRef.current = null;
      }
      stopTracks();
    };
  }, [clearTimer, stopTracks]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (isTranscribingRef.current || isParsingRef.current) return;

    // Prevent the trailing synthetic click event from double-toggling
    skipClickToggleRef.current = true;
    pressStartRef.current = Date.now();
    pointerHeldRef.current = true;

    if (isRecordingRef.current) {
      pointerHeldRef.current = false;
      stopRecording();
      return;
    }

    if (isStartingRef.current) {
      pointerHeldRef.current = false;
      pendingStopRef.current = true;
      return;
    }

    void startRecording();
  };

  const handleButtonClick = () => {
    // Pointer interactions already ran in handlePointerDown
    if (skipClickToggleRef.current) {
      skipClickToggleRef.current = false;
      return;
    }
    if (isTranscribingRef.current || isParsingRef.current) return;

    if (isRecordingRef.current || isStartingRef.current) {
      stopRecording();
    } else {
      void startRecording();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isParsing || isTranscribing) return;
    setMicError(null);
    setStatusMessage(null);
    try {
      await onLogWorkout(trimmed);
      setInputText('');
      setStatusMessage(null);
    } catch {
      setMicError('Could not log workout. Please check your connection and try again.');
    }
  };

  const isBusy = isParsing || isTranscribing;

  return (
    <section
      data-mascot-anchor="voice-card"
      aria-label="Log a workout"
      className="rounded-3xl border-2 border-obsidian bg-paper p-5 poster-shadow-lg"
    >
      {/* Top copy */}
      <div className="mb-4 flex items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-[22px] font-extrabold leading-tight tracking-tight text-obsidian text-balance">
            Speak it. Log it. Lift.
          </h2>
          <p className="mt-1 text-xs font-medium text-ink-muted">
            Say your set in {activeLang.label} — AI handles the rest.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setUseDictate((prev) => !prev)}
            disabled={isBusy || isRecording}
            aria-pressed={useDictate}
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap transition-colors disabled:opacity-50 ${
              useDictate
                ? 'border-obsidian bg-marigold text-obsidian'
                : 'border-obsidian/40 bg-cream text-ink-muted hover:text-obsidian'
            }`}
          >
            {useDictate ? 'Dictate: ON' : 'Dictate'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMicError(null);
              setStatusMessage(null);
              setInputText(activeLang.samplePrompt);
            }}
            disabled={isBusy || isRecording}
            className="text-xs font-bold text-vermilion underline decoration-2 underline-offset-2 hover:text-vermilion-dark disabled:opacity-50 whitespace-nowrap"
          >
            Try sample
          </button>
        </div>
      </div>

      {/* Hold to Log Mic Control */}
      <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-obsidian bg-cream px-4 py-6">
        <div className="relative flex items-center justify-center">
          {isRecording && (
            <>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute h-24 w-24 rounded-full bg-vermilion/40 animate-mic-ripple"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute h-24 w-24 rounded-full bg-marigold/45 animate-mic-ripple-delayed"
              />
            </>
          )}

          <button
            type="button"
            onPointerDown={handlePointerDown}
            onClick={handleButtonClick}
            disabled={isBusy}
            aria-pressed={isRecording}
            aria-label={isRecording ? 'Stop recording workout' : 'Hold to log workout with microphone'}
            className={`poster-press relative z-10 flex h-24 w-24 select-none flex-col items-center justify-center rounded-full border-2 border-obsidian poster-shadow-red focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-marigold disabled:opacity-70 touch-none ${
              isRecording
                ? 'bg-obsidian text-paper'
                : 'bg-vermilion text-paper hover:bg-vermilion-dark'
            }`}
          >
            {isTranscribing || isStarting ? (
              <Loader2 className="h-9 w-9 animate-spin" aria-hidden="true" />
            ) : isRecording ? (
              <Square className="h-7 w-7 fill-vermilion text-vermilion" aria-hidden="true" />
            ) : (
              <Mic className="h-9 w-9" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="mt-4 text-center">
          <p className="font-display text-base font-extrabold text-obsidian tabular-nums">
            {isTranscribing
              ? useDictate
                ? 'Dictating voice...'
                : 'Transcribing voice...'
              : isStarting
              ? 'Opening mic...'
              : isRecording
              ? `Recording · ${formatDuration(recordSeconds)}`
              : 'Hold to Log'}
          </p>
          <p className="mt-0.5 text-xs font-medium text-ink-muted">
            {isTranscribing
              ? 'Parsing sets, reps, weight & coaching tip'
              : isStarting
              ? 'Allow microphone access if prompted'
              : isRecording
              ? 'Release or tap square when finished'
              : 'Press & hold (or tap once) to speak'}
          </p>
        </div>

        {micError && (
          <div
            role="alert"
            className="mt-3 flex w-full items-start gap-2 rounded-xl border-2 border-obsidian bg-vermilion/10 px-3 py-2 text-xs font-semibold text-obsidian"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-vermilion" aria-hidden="true" />
            <span>{micError}</span>
          </div>
        )}

        {statusMessage && !micError && !isRecording && !isTranscribing && (
          <div
            role="status"
            className="mt-3 flex w-full items-start gap-2 rounded-xl border border-obsidian/60 bg-marigold-soft px-3 py-2 text-xs font-semibold text-obsidian"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#174D24]" aria-hidden="true" />
            <span className="min-w-0 break-words">{statusMessage}</span>
          </div>
        )}
      </div>

      {/* Text Input Fallback */}
      <form onSubmit={handleSubmit} className="mt-4 space-y-2.5">
        <label htmlFor="workout-text-input" className="sr-only">
          Type your workout log
        </label>
        <input
          id="workout-text-input"
          type="text"
          value={inputText}
          onChange={(e) => {
            setInputText(e.target.value);
            if (micError) setMicError(null);
          }}
          disabled={isBusy || isRecording}
          placeholder='e.g. "Bench press 60 kilo, teen set of 10, last set felt heavy"'
          className="h-12 w-full rounded-xl border-2 border-obsidian bg-cream px-3.5 text-sm font-medium text-obsidian placeholder:text-ink-muted/80 focus-visible:border-vermilion focus-visible:bg-paper focus-visible:outline-none disabled:opacity-60"
        />

        <button
          type="submit"
          disabled={!inputText.trim() || isBusy || isRecording}
          className="poster-press flex h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-obsidian bg-obsidian px-4 text-sm font-extrabold text-paper poster-shadow hover:bg-obsidian-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vermilion focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isParsing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Parsing workout...</span>
            </>
          ) : (
            <>
              <span>Log Workout</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>
    </section>
  );
}