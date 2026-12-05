import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  MessageSquare,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Radio,
  Send,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type { ChatMessage, ConversationTurn, LanguageCode } from '../types/sentinel';
import {
  isSpeechRecognitionSupported,
  startVoiceInput,
  type SpeechRecognitionHandle,
} from '../utils/speech';

interface OpsAssistantChatProps {
  language: LanguageCode;
  autoSpeak: boolean;
  onToggleAutoSpeak: (v: boolean) => void;
  speechRate: number;
  onChangeSpeechRate: (r: number) => void;
  onSpeakText: (text: string) => void;
  onStopSpeaking: () => void;
  isSpeaking: boolean;
  activeIncidentId: string | null;
}

const SUGGESTED_QUESTIONS = [
  'Why is the appointment app slow?',
  'What are the 30-day recurring trends?',
  'What is affected?',
  'Which fix is safest?',
  'Summarize this incident',
];

function createWelcomeMessage(): ChatMessage {
  return {
    id: 'welcome-msg',
    role: 'assistant',
    content:
      'Hello! I am your Sentinel Ops Assistant. Ask about live service health, 30-day recurring trends, affected dependencies, or switch to Live Voice for real-time audio conversation.',
    language: 'en',
    timestamp: new Date().toISOString(),
  };
}

function encodeFloat32ToPcm16Base64(float32: Float32Array): string {
  const buf = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function decodePcm16Base64ToFloat32(b64: string): Float32Array<ArrayBuffer> {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(len / 2);
  const float32 = new Float32Array(new ArrayBuffer(sampleCount * 4));
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

export const OpsAssistantChat: React.FC<OpsAssistantChatProps> = ({
  language,
  autoSpeak,
  onToggleAutoSpeak,
  speechRate,
  onChangeSpeechRate,
  onSpeakText,
  onStopSpeaking,
  isSpeaking,
  activeIncidentId,
}) => {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'text' | 'live'>('text');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [createWelcomeMessage()]);

  // Real-time Gemini Live state
  const [liveStatus, setLiveStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveTurns, setLiveTurns] = useState<Array<{ id: string; speaker: 'You' | 'Sentinel Live'; text: string }>>([]);

  const recognitionRef = useRef<SpeechRecognitionHandle | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const messagesRef = useRef<ChatMessage[]>(messages);

  const liveWsRef = useRef<WebSocket | null>(null);
  const captureCtxRef = useRef<AudioContext | null>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, liveTurns, open, loading, mode]);

  const stopPlaybackQueue = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped source
      }
    }
    activeSourcesRef.current = [];
    nextStartTimeRef.current = 0;
  }, []);

  const disconnectLiveVoice = useCallback(() => {
    stopPlaybackQueue();

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }

    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }

    if (captureCtxRef.current) {
      captureCtxRef.current.close().catch(() => undefined);
      captureCtxRef.current = null;
    }

    if (playbackCtxRef.current) {
      playbackCtxRef.current.close().catch(() => undefined);
      playbackCtxRef.current = null;
    }

    if (liveWsRef.current) {
      try {
        liveWsRef.current.close();
      } catch {
        // Ignore
      }
      liveWsRef.current = null;
    }

    setLiveStatus((prev) => (prev === 'error' ? 'error' : 'idle'));
  }, [stopPlaybackQueue]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      disconnectLiveVoice();
    };
  }, [disconnectLiveVoice]);

  const scheduleIncomingAudio = useCallback((b64Pcm: string) => {
    const ctx = playbackCtxRef.current;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => undefined);
    }

    const samples = decodePcm16Base64ToFloat32(b64Pcm);
    if (samples.length === 0) return;

    const audioBuffer = ctx.createBuffer(1, samples.length, 24000);
    audioBuffer.copyToChannel(samples, 0);

    const src = ctx.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(ctx.destination);

    const startAt = Math.max(nextStartTimeRef.current, ctx.currentTime + 0.02);
    nextStartTimeRef.current = startAt + audioBuffer.duration;

    activeSourcesRef.current.push(src);
    src.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== src);
    };
    src.start(startAt);
  }, []);

  const startLiveVoice = async () => {
    disconnectLiveVoice();
    setLiveError(null);
    setLiveStatus('connecting');

    if (!navigator.mediaDevices?.getUserMedia) {
      setLiveStatus('error');
      setLiveError('Microphone capture is unavailable in this browser context. Use Text Chat instead.');
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      micStreamRef.current = stream;
    } catch {
      setLiveStatus('error');
      setLiveError('Microphone permission denied or no mic found. Allow mic access or use Text Chat.');
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const capCtx = new AudioCtx({ sampleRate: 16000 });
      const playCtx = new AudioCtx({ sampleRate: 24000 });
      captureCtxRef.current = capCtx;
      playbackCtxRef.current = playCtx;
      nextStartTimeRef.current = 0;

      const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const ws = new WebSocket(`${protocol}://${window.location.host}/live?language=${encodeURIComponent(language)}`);
      liveWsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(String(event.data)) as {
            ready?: boolean;
            audio?: string;
            inputTranscript?: string;
            outputTranscript?: string;
            interrupted?: boolean;
            error?: string;
          };

          if (payload.error) {
            setLiveError(payload.error);
            setLiveStatus('error');
            disconnectLiveVoice();
            return;
          }

          if (payload.ready) {
            setLiveStatus('connected');
          }

          if (payload.interrupted) {
            stopPlaybackQueue();
          }

          if (payload.audio) {
            scheduleIncomingAudio(payload.audio);
          }

          if (payload.inputTranscript) {
            const text = payload.inputTranscript;
            setLiveTurns((prev) => {
              const last = prev[prev.length - 1];
              if (last && last.speaker === 'You') {
                return [...prev.slice(0, -1), { ...last, text: `${last.text} ${text}`.trim() }];
              }
              return [...prev, { id: `in-${Date.now()}`, speaker: 'You', text }];
            });
          }

          if (payload.outputTranscript) {
            const text = payload.outputTranscript;
            setLiveTurns((prev) => {
              const last = prev[prev.length - 1];
              if (last && last.speaker === 'Sentinel Live') {
                return [...prev.slice(0, -1), { ...last, text: `${last.text} ${text}`.trim() }];
              }
              return [...prev, { id: `out-${Date.now()}`, speaker: 'Sentinel Live', text }];
            });
          }
        } catch {
          // Ignore malformed WS message
        }
      };

      ws.onerror = () => {
        setLiveError('Live Voice WebSocket connection failed.');
        setLiveStatus('error');
      };

      ws.onclose = () => {
        setLiveStatus((prev) => (prev === 'error' ? 'error' : 'idle'));
      };

      ws.onopen = async () => {
        try {
          if (capCtx.state === 'suspended') await capCtx.resume();
          const source = capCtx.createMediaStreamSource(stream);
          const processor = capCtx.createScriptProcessor(4096, 1, 1);
          processorRef.current = processor;

          // Mute feedback loop through zero-gain sink node
          const silentGain = capCtx.createGain();
          silentGain.gain.value = 0;

          processor.onaudioprocess = (ev) => {
            if (!liveWsRef.current || liveWsRef.current.readyState !== WebSocket.OPEN) return;
            const channelData = ev.inputBuffer.getChannelData(0);
            const pcmB64 = encodeFloat32ToPcm16Base64(channelData);
            liveWsRef.current.send(JSON.stringify({ audio: pcmB64 }));
          };

          source.connect(processor);
          processor.connect(silentGain);
          silentGain.connect(capCtx.destination);
        } catch {
          setLiveError('Failed to start 16kHz microphone audio stream.');
          setLiveStatus('error');
          disconnectLiveVoice();
        }
      };
    } catch {
      setLiveStatus('error');
      setLiveError('Failed to initialize Gemini Live Voice audio pipeline.');
      disconnectLiveVoice();
    }
  };

  const sendQuestion = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setVoiceError(null);

    const historyTurns: ConversationTurn[] = messagesRef.current
      .filter((m) => m.id !== 'welcome-msg' && !m.id.startsWith('err-'))
      .slice(-8)
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      language,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          language,
          history: historyTurns,
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        source?: 'gemini' | 'rule-based-fallback';
        error?: string;
      };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || `Assistant error (${res.status})`);
      }

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        language,
        timestamp: new Date().toISOString(),
        source: data.source,
      };
      setMessages((prev) => [...prev, aiMsg]);
      if (autoSpeak) {
        onSpeakText(data.reply);
      }
    } catch (err) {
      const errDetail =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to reach the Ops Assistant backend right now.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: `Request issue: ${errDetail}`,
          language,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleMic = () => {
    setVoiceError(null);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      setVoiceError('Speech recognition is unavailable in this browser. Type below or try Live Voice.');
      return;
    }

    setListening(true);
    recognitionRef.current = startVoiceInput(
      language,
      (transcript) => {
        setInput(transcript);
        sendQuestion(transcript);
      },
      (err) => {
        setVoiceError(err);
      },
      () => {
        setListening(false);
      }
    );
  };

  const handleClearChat = () => {
    setMessages([createWelcomeMessage()]);
    setLiveTurns([]);
    setVoiceError(null);
    setLiveError(null);
  };

  return (
    <>
      {/* Floating Launcher Button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-20 md:bottom-6 right-5 z-40 flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#C8FF2E] hover:bg-[#d8ff66] text-[#12091E] font-extrabold text-sm border-2 border-[#12091E] shadow-[0_12px_32px_rgba(200,255,46,0.4)] transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF]"
          aria-label="Open Sentinel Ops Assistant chat"
        >
          <MessageSquare className="w-4 h-4" />
          <span>Ops Assistant</span>
          {activeIncidentId && (
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF3D7F]" aria-hidden="true" />
          )}
        </button>
      )}

      {/* Floating Panel (High-contrast Obsidian Plum, solid fill so no backdrop-filter overlaps WebGL) */}
      {open && (
        <section
          aria-label="Ops Assistant Chat"
          className="fixed bottom-20 md:bottom-6 right-4 left-4 sm:left-auto sm:w-[420px] max-h-[78vh] z-50 rounded-2xl bg-[#160C24] border-2 border-[#C8FF2E]/70 text-[#F6F0FF] shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-[#12091E] border-b border-[#332052] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#C8FF2E]/15 border border-[#C8FF2E]/60 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-[#C8FF2E]" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#F6F0FF] truncate">Sentinel Ops Assistant</div>
                <div className="text-[11px] text-[#00E5FF] font-semibold truncate">
                  Multi-turn Q&A · 30d Trends · Gemini Live Voice
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {isSpeaking && (
                <button
                  type="button"
                  onClick={onStopSpeaking}
                  className="p-1.5 rounded-lg bg-[#FF3D7F]/25 text-[#FF3D7F] hover:bg-[#FF3D7F]/40"
                  title="Stop speaking"
                  aria-label="Stop speaking"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                </button>
              )}
              <button
                type="button"
                onClick={handleClearChat}
                className="p-1.5 rounded-lg text-[#D6C8F0] hover:text-[#FF9422] hover:bg-[#221438]"
                title="Clear conversation"
                aria-label="Clear conversation"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  disconnectLiveVoice();
                  setOpen(false);
                }}
                className="p-1.5 rounded-lg text-[#D6C8F0] hover:text-white hover:bg-[#221438]"
                aria-label="Close Ops Assistant"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mode Tabs: Text Chat vs Gemini Live Voice */}
          <div className="px-3 py-2 bg-[#1B102B] border-b border-[#332052] flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#12091E] border border-[#332052]">
              <button
                type="button"
                onClick={() => {
                  disconnectLiveVoice();
                  setMode('text');
                }}
                className={`px-2.5 py-1 rounded-md text-[12px] font-bold ${
                  mode === 'text' ? 'bg-[#C8FF2E] text-[#12091E]' : 'text-[#D6C8F0]'
                }`}
              >
                Text Chat
              </button>
              <button
                type="button"
                onClick={() => setMode('live')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-bold ${
                  mode === 'live' ? 'bg-[#00E5FF] text-[#12091E]' : 'text-[#D6C8F0]'
                }`}
              >
                <Radio className="w-3 h-3" />
                <span>Live Voice</span>
              </button>
            </div>

            {mode === 'text' && (
              <div className="flex items-center gap-2 text-[11px] text-[#D6C8F0]">
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoSpeak}
                    onChange={(e) => onToggleAutoSpeak(e.target.checked)}
                    className="accent-[#C8FF2E] rounded"
                  />
                  <span>Auto-TTS</span>
                </label>
                <input
                  type="range"
                  min={0.75}
                  max={1.4}
                  step={0.05}
                  value={speechRate}
                  onChange={(e) => onChangeSpeechRate(Number(e.target.value))}
                  className="w-12 accent-[#00E5FF]"
                  aria-label="Voice speed"
                />
              </div>
            )}
          </div>

          {mode === 'text' ? (
            <>
              {/* Text Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[240px]">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-[#6246FF] text-white'
                          : 'bg-[#1E1233] border border-[#00E5FF]/35 text-[#F6F0FF]'
                      }`}
                    >
                      <div>{m.content}</div>
                      {m.role === 'assistant' && (
                        <div className="mt-2 flex items-center justify-between gap-3 pt-1.5 border-t border-[#332052] text-[11px] text-[#D6C8F0]">
                          <span>
                            {m.source === 'rule-based-fallback' ? 'Rule fallback' : 'Sentinel AI'}
                          </span>
                          <button
                            type="button"
                            onClick={() => onSpeakText(m.content)}
                            className="inline-flex items-center gap-1 text-[#C8FF2E] hover:text-white font-semibold"
                            aria-label="Read message aloud"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>Speak</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {loading && (
                  <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1E1233] border border-[#332052] w-fit">
                    <span className="w-2 h-2 rounded-full bg-[#C8FF2E] animate-bounce" />
                    <span
                      className="w-2 h-2 rounded-full bg-[#00E5FF] animate-bounce"
                      style={{ animationDelay: '0.15s' }}
                    />
                    <span
                      className="w-2 h-2 rounded-full bg-[#FF3D7F] animate-bounce"
                      style={{ animationDelay: '0.3s' }}
                    />
                  </div>
                )}
                <div ref={listEndRef} />
              </div>

              {/* Suggested Chips */}
              <div className="px-3 py-2 border-t border-[#332052] flex items-center gap-1.5 overflow-x-auto">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendQuestion(q)}
                    className="px-2.5 py-1 rounded-lg bg-[#221438] hover:bg-[#2E1D47] border border-[#452D6D] text-[12px] text-[#FAF0D7] hover:text-[#C8FF2E] whitespace-nowrap shrink-0"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {voiceError && (
                <div className="px-4 py-1.5 bg-[#FF3D7F]/20 text-[#FF85AE] text-[12px]">
                  {voiceError}
                </div>
              )}

              {/* Input Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendQuestion(input);
                }}
                className="p-3 bg-[#12091E] border-t border-[#332052] flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={handleToggleMic}
                  className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                    listening
                      ? 'bg-[#FF3D7F] border-[#FF3D7F] text-white'
                      : 'bg-[#221438] border-[#452D6D] text-[#00E5FF] hover:border-[#C8FF2E]'
                  }`}
                  aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                  title="Dictate question"
                >
                  {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about services, 30d trends, or fixes..."
                  className="flex-1 bg-[#1E1233] border border-[#452D6D] rounded-xl px-3 py-2 text-[14px] text-[#F6F0FF] placeholder:text-[#D6C8F0]/55 focus:outline-none focus:border-[#C8FF2E]"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || loading}
                  className="p-2.5 rounded-xl bg-[#C8FF2E] hover:bg-[#d8ff66] disabled:opacity-45 text-[#12091E] shrink-0 font-bold"
                  aria-label="Send message"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            /* Real-Time Gemini Live Voice Mode */
            <div className="flex-1 flex flex-col justify-between p-4 space-y-4 min-h-[300px]">
              <div className="rounded-xl bg-[#12091E] border border-[#00E5FF]/40 p-4 text-center space-y-3">
                <div className="text-[11px] uppercase tracking-wider font-extrabold text-[#00E5FF]">
                  Gemini 4 Live · Real-Time Audio Stream
                </div>
                <div className="text-[13px] text-[#D6C8F0]">
                  {liveStatus === 'connected'
                    ? 'Connected! Speak naturally about hospital IT services or interrupt anytime.'
                    : liveStatus === 'connecting'
                      ? 'Opening real-time 16kHz / 24kHz voice channel...'
                      : 'Hold a real-time hands-free voice conversation with Sentinel Ops.'}
                </div>

                {liveStatus === 'connected' || liveStatus === 'connecting' ? (
                  <button
                    type="button"
                    onClick={disconnectLiveVoice}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF3D7F] hover:bg-[#e52a6b] text-white text-sm font-extrabold"
                  >
                    <PhoneOff className="w-4 h-4" />
                    <span>End Live Voice</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startLiveVoice}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00E5FF] hover:bg-[#5ceeff] text-[#12091E] text-sm font-extrabold"
                  >
                    <PhoneCall className="w-4 h-4" />
                    <span>Start Live Voice Session</span>
                  </button>
                )}
              </div>

              {liveError && (
                <div className="rounded-xl bg-[#FF3D7F]/15 border border-[#FF3D7F]/60 p-3 text-[12px] text-[#FF85AE]">
                  {liveError}
                </div>
              )}

              <div className="flex-1 overflow-y-auto space-y-2 max-h-[180px] pr-1">
                {liveTurns.length === 0 ? (
                  <div className="text-center text-[12px] text-[#D6C8F0]/70 py-6">
                    Live voice transcripts will appear here as you speak.
                  </div>
                ) : (
                  liveTurns.map((turn) => (
                    <div
                      key={turn.id}
                      className={`rounded-xl px-3 py-2 text-[13px] ${
                        turn.speaker === 'You'
                          ? 'bg-[#6246FF]/35 border border-[#6246FF]/50 text-[#F6F0FF] ml-6'
                          : 'bg-[#1E1233] border border-[#C8FF2E]/40 text-[#FAF0D7] mr-6'
                      }`}
                    >
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#00E5FF] mb-0.5">
                        {turn.speaker}
                      </div>
                      <div>{turn.text}</div>
                    </div>
                  ))
                )}
                <div ref={listEndRef} />
              </div>
            </div>
          )}
        </section>
      )}
    </>
  );
};
