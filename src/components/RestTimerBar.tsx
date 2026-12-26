import { useEffect, useState } from 'react';
import { ChevronDown, Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { playTimerCompleteChime } from '../services/aiService';

const PRESETS = [60, 90, 120] as const;

function formatClock(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface RestTimerBarProps {
  onActiveChange?: (isActive: boolean) => void;
}

export function RestTimerBar({ onActiveChange }: RestTimerBarProps) {
  const [expanded, setExpanded] = useState(false);
  const [selectedDuration, setSelectedDuration] = useState<number>(90);
  const [remaining, setRemaining] = useState<number>(90);
  const [isRunning, setIsRunning] = useState(false);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    onActiveChange?.(isRunning);
  }, [isRunning, onActiveChange]);

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning]);

  useEffect(() => {
    if (isRunning && remaining === 0) {
      setIsRunning(false);
      setFinished(true);
      playTimerCompleteChime();
    }
  }, [isRunning, remaining]);

  const handleSelectPreset = (seconds: number) => {
    setSelectedDuration(seconds);
    setRemaining(seconds);
    setFinished(false);
    setIsRunning(true);
  };

  const handleToggleRun = () => {
    if (remaining === 0) {
      setRemaining(selectedDuration);
      setFinished(false);
      setIsRunning(true);
      return;
    }
    setIsRunning((prev) => !prev);
  };

  const handleReset = () => {
    setIsRunning(false);
    setFinished(false);
    setRemaining(selectedDuration);
  };

  const progressPct =
    selectedDuration > 0
      ? Math.max(0, Math.min(100, ((selectedDuration - remaining) / selectedDuration) * 100))
      : 0;

  return (
    <div
      data-mascot-anchor="rest-timer"
      className="overflow-hidden rounded-2xl border-2 border-obsidian bg-paper poster-shadow"
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex h-12 w-full items-center justify-between px-3.5 text-left transition-colors hover:bg-sand/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-vermilion"
      >
        <div className="flex items-center gap-2">
          <Timer
            className={`h-4 w-4 ${isRunning ? 'text-vermilion' : 'text-obsidian'}`}
            aria-hidden="true"
          />
          <span className="text-sm font-extrabold text-obsidian">
            Rest Timer
          </span>
          {(isRunning || finished || remaining !== selectedDuration) && (
            <span
              className={`font-mono text-xs font-semibold tabular-nums ${
                finished ? 'text-vermilion' : 'text-ink-muted'
              }`}
            >
              {finished ? '· Time!' : `· ${formatClock(remaining)}`}
            </span>
          )}
        </div>

        <ChevronDown
          className={`h-4 w-4 text-obsidian transition-transform duration-150 ${
            expanded ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {expanded && (
        <div className="border-t-2 border-obsidian bg-cream px-3.5 py-3.5">
          {/* Presets */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {PRESETS.map((sec) => {
                const active = selectedDuration === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => handleSelectPreset(sec)}
                    className={`poster-press h-10 min-w-[54px] rounded-xl border-2 border-obsidian px-2.5 font-mono text-xs font-semibold tabular-nums transition-colors ${
                      active
                        ? 'bg-vermilion text-paper'
                        : 'bg-paper text-obsidian hover:bg-sand/60'
                    }`}
                  >
                    {sec}s
                  </button>
                );
              })}
            </div>

            <div className="font-mono text-2xl font-semibold leading-none tracking-tight text-obsidian tabular-nums">
              {formatClock(remaining)}
            </div>
          </div>

          {/* Progress Bar */}
          <div
            className="mt-3 h-2.5 w-full overflow-hidden rounded-full border border-obsidian bg-paper"
            aria-hidden="true"
          >
            <div
              className="h-full bg-vermilion transition-transform duration-200 origin-left"
              style={{ transform: `scaleX(${progressPct / 100})` }}
            />
          </div>

          {/* Controls */}
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleRun}
              className="poster-press flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-obsidian bg-obsidian text-xs font-extrabold text-paper poster-shadow hover:bg-obsidian-soft"
            >
              {isRunning ? (
                <>
                  <Pause className="h-3.5 w-3.5 fill-paper" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-paper" aria-hidden="true" />
                  <span>{finished ? 'Restart' : 'Start'}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset rest timer"
              className="poster-press flex h-10 w-10 items-center justify-center rounded-xl border-2 border-obsidian bg-paper text-obsidian poster-shadow hover:bg-sand/60"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
