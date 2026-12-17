import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

// Minimal Web Speech API typings (not in the TypeScript DOM library).
interface SpeechRecognitionResultLike {
  readonly 0: { transcript: string };
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export type MicState = 'idle' | 'listening' | 'unsupported' | 'denied';

/** Optional voice input (browser-dependent). Audio is never stored. */
export function useSpeechInput(onTranscript: (text: string) => void) {
  const [state, setState] = useState<MicState>('idle');
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const callback = useRef(onTranscript);
  callback.current = onTranscript;

  useEffect(() => {
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setState('unsupported');
      return;
    }
    const rec = new Ctor();
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (e) => {
      callback.current(Array.from(e.results, (r) => r[0].transcript).join(''));
    };
    rec.onend = () => {
      setState((s) => (s === 'listening' ? 'idle' : s));
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed') {
        setState('denied');
        toast.error('Microphone access denied', {
          description: 'Enable it in your browser settings to use voice input.',
        });
      } else setState('idle');
    };
    recRef.current = rec;
    return () => {
      rec.stop();
    };
  }, []);

  const toggle = useCallback(() => {
    const rec = recRef.current;
    if (!rec) return;
    if (state === 'listening') {
      rec.stop();
      setState('idle');
      return;
    }
    try {
      rec.start();
      setState('listening');
    } catch {
      toast.error('Could not start listening');
    }
  }, [state]);

  return { state, toggle };
}
