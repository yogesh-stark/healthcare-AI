import { SUPPORTED_LANGUAGES, type LanguageCode } from '../types/sentinel';

export interface VoiceAvailability {
  supported: boolean;
  voiceFound: boolean;
  voiceName: string | null;
  message: string | null;
}

export function getInstalledVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  return window.speechSynthesis.getVoices();
}

export function checkLanguageVoiceAvailability(language: LanguageCode): VoiceAvailability {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return {
      supported: false,
      voiceFound: false,
      voiceName: null,
      message: 'Speech synthesis is not supported in this browser; showing text only.',
    };
  }

  const langOption = SUPPORTED_LANGUAGES.find((l) => l.code === language) ?? SUPPORTED_LANGUAGES[0];
  const voices = getInstalledVoices();
  if (voices.length === 0) {
    // Voices list can populate asynchronously on Chrome/Edge; avoid false alarm if none loaded yet unless checked again
    return {
      supported: true,
      voiceFound: false,
      voiceName: null,
      message: `${langOption.label} voice not installed on this device, showing text only.`,
    };
  }

  const exact = voices.find(
    (v) => v.lang.toLowerCase() === langOption.locale.toLowerCase()
  );
  if (exact) {
    return {
      supported: true,
      voiceFound: true,
      voiceName: exact.name,
      message: null,
    };
  }

  const prefix = voices.find((v) =>
    v.lang.toLowerCase().startsWith(language.toLowerCase())
  );
  if (prefix) {
    return {
      supported: true,
      voiceFound: true,
      voiceName: prefix.name,
      message: null,
    };
  }

  return {
    supported: true,
    voiceFound: false,
    voiceName: null,
    message: `${langOption.label} voice not installed on this device, showing text only.`,
  };
}

export function speakText(
  text: string,
  language: LanguageCode,
  rate = 1.0,
  onStart?: () => void,
  onEnd?: () => void
): VoiceAvailability {
  const availability = checkLanguageVoiceAvailability(language);
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return availability;
  }

  if (!availability.voiceFound) {
    onEnd?.();
    return availability;
  }

  try {
    window.speechSynthesis.cancel();
    const langOption = SUPPORTED_LANGUAGES.find((l) => l.code === language) ?? SUPPORTED_LANGUAGES[0];
    const voices = getInstalledVoices();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === langOption.locale.toLowerCase()) ??
      voices.find((v) => v.lang.toLowerCase().startsWith(language.toLowerCase()));

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = matchedVoice?.lang ?? langOption.locale;
    if (matchedVoice) utterance.voice = matchedVoice;
    utterance.rate = Math.max(0.6, Math.min(1.6, rate));
    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();

    window.speechSynthesis.speak(utterance);
    return availability;
  } catch {
    onEnd?.();
    return availability;
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export interface SpeechRecognitionHandle {
  stop: () => void;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startVoiceInput(
  language: LanguageCode,
  onResult: (transcript: string) => void,
  onError: (msg: string) => void,
  onEnd: () => void
): SpeechRecognitionHandle | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  const RecognitionCtor = (w.SpeechRecognition || w.webkitSpeechRecognition) as
    | (new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: (event: { error: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      })
    | undefined;

  if (!RecognitionCtor) {
    onError('Voice input is not supported in this browser. Please type your question.');
    return null;
  }

  try {
    const langOption = SUPPORTED_LANGUAGES.find((l) => l.code === language) ?? SUPPORTED_LANGUAGES[0];
    const rec = new RecognitionCtor();
    rec.lang = langOption.locale;
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        onResult(transcript);
      }
    };
    rec.onerror = (event) => {
      onError(
        event.error === 'not-allowed'
          ? 'Microphone permission denied. Please allow mic access or type below.'
          : 'Could not capture voice input. Try typing your question.'
      );
    };
    rec.onend = () => onEnd();
    rec.start();
    return { stop: () => rec.stop() };
  } catch {
    onError('Unable to start microphone input.');
    return null;
  }
}
