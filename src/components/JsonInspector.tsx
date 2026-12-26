import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { WorkoutEntry } from '../types/workout';

interface JsonInspectorProps {
  workouts: WorkoutEntry[];
}

export function JsonInspector({ workouts }: JsonInspectorProps) {
  const [copied, setCopied] = useState(false);

  const jsonString = JSON.stringify(workouts, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jsonString);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      return;
    } catch {
      // Fallback for sandboxed iframes where Clipboard API is restricted
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = jsonString;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (ok) {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      // Ignore copy failure gracefully
    }
  };

  return (
    <section
      aria-label="Structured JSON workout log"
      className="overflow-hidden rounded-2xl border-2 border-obsidian bg-obsidian text-cream poster-shadow-lg"
    >
      <div className="flex items-center justify-between border-b border-cream/15 px-3.5 py-2.5">
        <span className="font-mono text-xs font-semibold text-marigold tabular-nums">
          workouts.json ({workouts.length} {workouts.length === 1 ? 'entry' : 'entries'})
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-cream/25 bg-cream/10 px-2.5 text-[11px] font-bold text-cream transition-colors hover:bg-cream/20"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-marigold" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      <pre className="frame-scroll max-h-[380px] overflow-auto p-3.5 font-mono text-[11px] leading-relaxed text-cream/90">
        <code>{jsonString}</code>
      </pre>
    </section>
  );
}
