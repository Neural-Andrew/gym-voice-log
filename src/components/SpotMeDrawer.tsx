import { useState } from 'react';
import { useAaravCoach } from '../hooks/useAaravCoach';

const QUICK_PROMPTS = [
  '60kg bench for 10, how long should I rest?',
  'I feel lower back tightness after deadlifts — form check?',
  'Innaiku chest day mudinchiduchu, next set advice kudu',
];

const STATUS_LABELS: Record<string, string> = {
  idle: 'Ready',
  connecting: 'Connecting to Aarav…',
  listening: 'Listening…',
  speaking: 'Aarav is speaking…',
  error: 'Proxy Error',
};

export function SpotMeDrawer() {
  const [open, setOpen] = useState(false);
  const {
    agentMeta,
    status,
    messages,
    error,
    sendPrompt,
    startListening,
    stopListening,
    clearError,
  } = useAaravCoach();

  const isListening = status === 'listening';

  return (
    <>
      {/* Floating button shifted clear of the Netlify badge */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-5 left-5 z-50 flex items-center gap-2 rounded-full border-2 border-black bg-[#FFD23F] px-4 py-2.5 text-sm font-bold text-black shadow-[4px_4px_0px_#000] transition-transform hover:-translate-y-0.5 active:translate-y-0"
      >
        <span className="inline-block h-2.5 w-2.5 rounded-full bg-black" />
        Spot me (Aarav)
      </button>

      {open && (
        <div className="fixed bottom-20 left-5 z-50 w-[330px] max-w-[calc(100vw-2.5rem)] rounded-2xl border-2 border-black bg-[#FFFDF7] p-4 shadow-[6px_6px_0px_#000]">
          <div className="flex items-start justify-between gap-2 border-b-2 border-black pb-2.5">
            <div>
              <h3 className="text-base font-extrabold leading-tight text-black">
                Spot me — Aarav
              </h3>
              <p className="font-mono text-[10px] text-neutral-600">
                Agent: {agentMeta.appId}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg border-2 border-black px-2 py-0.5 text-xs font-bold text-black hover:bg-neutral-100"
            >
              Close
            </button>
          </div>

          <div className="mt-2.5 flex items-center justify-between">
            <span className="rounded-full border border-black bg-neutral-100 px-2.5 py-0.5 text-[11px] font-semibold text-black">
              {STATUS_LABELS[status] ?? 'Ready'}
            </span>
            <button
              type="button"
              onClick={isListening ? stopListening : startListening}
              className={`rounded-full border-2 border-black px-3 py-1 text-xs font-bold transition-colors ${
                isListening
                  ? 'bg-red-500 text-white'
                  : 'bg-black text-white hover:bg-neutral-800'
              }`}
            >
              {isListening ? 'End Spot' : 'Start Spot'}
            </button>
          </div>

          {error && (
            <div className="mt-2.5 rounded-lg border-2 border-red-600 bg-red-50 p-2 text-xs text-red-800">
              <div className="flex items-center justify-between gap-2">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={clearError}
                  className="font-bold underline"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Quick demo prompts */}
          <div className="mt-3 flex flex-col gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wide text-neutral-500">
              Quick Prompts
            </span>
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendPrompt(prompt)}
                disabled={status === 'connecting'}
                className="rounded-xl border-2 border-black bg-white px-2.5 py-1.5 text-left text-xs font-medium text-black hover:bg-[#FFF3C4] disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Conversation log */}
          <div className="mt-3 max-h-40 space-y-2 overflow-y-auto border-t border-dashed border-neutral-300 pt-2">
            {messages.length === 0 ? (
              <p className="text-center text-xs text-neutral-500">
                Tap <strong>Start Spot</strong> or a quick prompt to check in with Aarav.
              </p>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={`${m.timestamp}-${idx}`}
                  className={`rounded-xl border border-black p-2 text-xs ${
                    m.role === 'aarav' ? 'bg-[#FFF3C4]' : 'bg-white'
                  }`}
                >
                  <div className="mb-0.5 flex justify-between font-bold text-[10px] uppercase">
                    <span>{m.role === 'aarav' ? 'Aarav' : 'You'}</span>
                    <span className="font-mono text-neutral-500">{m.timestamp}</span>
                  </div>
                  <p className="text-black">{m.text}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </>
  );
}