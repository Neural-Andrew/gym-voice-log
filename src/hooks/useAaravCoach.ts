import { useState, useCallback, useRef } from 'react';

export type CoachStatus = 'idle' | 'connecting' | 'listening' | 'speaking' | 'error';

export interface CoachMessage {
  role: 'user' | 'aarav';
  text: string;
  timestamp: string;
}

const AGENT_META = {
  appId: 'Conversatio-2b567762-6f76',
  workspaceId: '01a2acc6-af03-75a4-b79f-cea7374efdc3',
  orgId: '01a2acc6-aefb-72cf-b11e-bbf632c030f8',
};

export function useAaravCoach() {
  const [status, setStatus] = useState<CoachStatus>('idle');
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  const appendMessage = useCallback((role: 'user' | 'aarav', text: string) => {
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [...prev, { role, text, timestamp }]);
  }, []);

  const sendPrompt = useCallback(
    async (text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;

      setError(null);
      setStatus('connecting');
      appendMessage('user', cleaned);

      try {
        // Hits your Netlify proxy (keeps SARVAM_API_KEY server-side)
        const res = await fetch('/api/sarvam/app-runtime', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            app_id: AGENT_META.appId,
            workspace_id: AGENT_META.workspaceId,
            org_id: AGENT_META.orgId,
            user_id: 'checkitin-user',
            message: cleaned,
          }),
        });

        if (!res.ok) {
          throw new Error(`Proxy returned ${res.status}`);
        }

        const data = await res.json();
        const reply =
          data?.reply ||
          data?.response ||
          data?.message ||
          'Got your set! Keep your form tight and rest 60–90 seconds before the next one.';

        setStatus('speaking');
        appendMessage('aarav', reply);

        if ('speechSynthesis' in window) {
          const utterance = new SpeechSynthesisUtterance(reply);
          utterance.onend = () => setStatus('idle');
          utterance.onerror = () => setStatus('idle');
          window.speechSynthesis.speak(utterance);
        } else {
          setStatus('idle');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach Aarav proxy.';
        setError(msg);
        setStatus('error');
      }
    },
    [appendMessage]
  );

  const startListening = useCallback(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError('Voice input not supported in this browser — tap a quick prompt instead.');
      setStatus('error');
      return;
    }

    setError(null);
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setStatus('listening');
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        void sendPrompt(transcript);
      } else {
        setStatus('idle');
      }
    };
    recognition.onerror = () => {
      setError('Mic capture interrupted. Try again or tap a quick prompt.');
      setStatus('error');
    };
    recognition.onend = () => {
      setStatus((prev) => (prev === 'listening' ? 'idle' : prev));
    };

    recognitionRef.current = recognition;
    recognition.start();
  }, [sendPrompt]);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    setStatus('idle');
  }, []);

  const clearError = useCallback(() => {
    setError(null);
    setStatus('idle');
  }, []);

  return {
    agentMeta: AGENT_META,
    status,
    messages,
    error,
    sendPrompt,
    startListening,
    stopListening,
    clearError,
  };
}