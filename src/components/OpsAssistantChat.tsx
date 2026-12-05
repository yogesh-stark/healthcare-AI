import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  MessageSquare,
  Mic,
  MicOff,
  Send,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { ChatMessage, LanguageCode } from '../types/sentinel';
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
  'What is affected?',
  'Which fix is safest?',
  'Summarize this incident',
];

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
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      role: 'assistant',
      content:
        'Hello! I am your Sentinel Ops Assistant. Ask about live service health, affected dependencies, or which remediation option is safest.',
      language: 'en',
      timestamp: new Date().toISOString(),
    },
  ]);

  const recognitionRef = useRef<SpeechRecognitionHandle | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open, loading]);

  const sendQuestion = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setVoiceError(null);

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
        body: JSON.stringify({ question: trimmed, language }),
      });
      if (!res.ok) {
        throw new Error('Assistant request failed');
      }
      const data = (await res.json()) as {
        reply: string;
        source: 'gemini' | 'rule-based-fallback';
      };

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
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: 'Unable to reach the Ops Assistant backend right now. Please try again in a moment.',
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
      setVoiceError('Speech recognition is unavailable in this browser. Please type your question.');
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

  return (
    <>
      {/* Floating Launcher Button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-20 md:bottom-6 right-5 z-40 flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#1F6FFF] hover:bg-[#0A52E0] text-white font-semibold text-sm shadow-[0_12px_32px_rgba(31,111,255,0.45)] transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF6EE]"
          aria-label="Open Sentinel Ops Assistant chat"
        >
          <MessageSquare className="w-4 h-4" />
          <span>Ops Assistant</span>
          {activeIncidentId && (
            <span className="w-2 h-2 rounded-full bg-[#2FD38C]" aria-hidden="true" />
          )}
        </button>
      )}

      {/* Glass Floating Chat Panel */}
      {open && (
        <section
          aria-label="Ops Assistant Chat"
          className="fixed bottom-20 md:bottom-6 right-4 left-4 sm:left-auto sm:w-[400px] max-h-[76vh] z-50 rounded-2xl bg-[#14171C]/95 backdrop-blur-xl border border-[#262B34] text-[#FAF6EE] shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-[#0E1013] border-b border-[#262B34] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#1F6FFF]/20 border border-[#3D8BFF]/40 flex items-center justify-center">
                <Bot className="w-4 h-4 text-[#3D8BFF]" />
              </div>
              <div>
                <div className="text-sm font-bold text-[#FAF6EE]">Sentinel Ops Assistant</div>
                <div className="text-[12px] text-[#D9C7A3]/80">
                  IT infrastructure Q&A · Live state
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {isSpeaking && (
                <button
                  type="button"
                  onClick={onStopSpeaking}
                  className="p-1.5 rounded-lg bg-[#FF4D5E]/20 text-[#FF4D5E] hover:bg-[#FF4D5E]/30"
                  title="Stop speaking"
                  aria-label="Stop speaking"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-[#D9C7A3] hover:text-white hover:bg-[#1B1F26]"
                aria-label="Close Ops Assistant"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Voice Settings Strip */}
          <div className="px-4 py-2 bg-[#1B1F26] border-b border-[#262B34] flex items-center justify-between gap-3 text-[12px]">
            <label className="flex items-center gap-1.5 cursor-pointer text-[#D9C7A3]">
              <input
                type="checkbox"
                checked={autoSpeak}
                onChange={(e) => onToggleAutoSpeak(e.target.checked)}
                className="accent-[#1F6FFF] rounded"
              />
              <span>Auto-speak alerts</span>
            </label>
            <div className="flex items-center gap-2 text-[#D9C7A3]">
              <span>Speed</span>
              <input
                type="range"
                min={0.75}
                max={1.4}
                step={0.05}
                value={speechRate}
                onChange={(e) => onChangeSpeechRate(Number(e.target.value))}
                className="w-16 accent-[#1F6FFF]"
                aria-label="Voice speed"
              />
              <span className="font-mono-tabular">{speechRate.toFixed(2)}x</span>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[240px]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#1F6FFF] text-white'
                      : 'bg-[#1B1F26] border border-[#C4AB7E]/35 text-[#FAF6EE]'
                  }`}
                >
                  <div>{m.content}</div>
                  {m.role === 'assistant' && (
                    <div className="mt-2 flex items-center justify-between gap-3 pt-1.5 border-t border-[#262B34] text-[12px] text-[#D9C7A3]/80">
                      <span>{m.source === 'rule-based-fallback' ? 'Rule fallback' : 'Sentinel AI'}</span>
                      <button
                        type="button"
                        onClick={() => onSpeakText(m.content)}
                        className="inline-flex items-center gap-1 text-[#3D8BFF] hover:text-[#FAF6EE] font-medium"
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
              <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1B1F26] border border-[#262B34] w-fit">
                <span className="w-2 h-2 rounded-full bg-[#3D8BFF] animate-bounce" />
                <span
                  className="w-2 h-2 rounded-full bg-[#3D8BFF] animate-bounce"
                  style={{ animationDelay: '0.15s' }}
                />
                <span
                  className="w-2 h-2 rounded-full bg-[#3D8BFF] animate-bounce"
                  style={{ animationDelay: '0.3s' }}
                />
              </div>
            )}
            <div ref={listEndRef} />
          </div>

          {/* Suggested Chips */}
          <div className="px-3 py-2 border-t border-[#262B34] flex items-center gap-1.5 overflow-x-auto">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendQuestion(q)}
                className="px-2.5 py-1 rounded-lg bg-[#1B1F26] hover:bg-[#262B34] border border-[#262B34] text-[12px] text-[#D9C7A3] hover:text-[#FAF6EE] whitespace-nowrap shrink-0"
              >
                {q}
              </button>
            ))}
          </div>

          {voiceError && (
            <div className="px-4 py-1.5 bg-[#FF4D5E]/15 text-[#FF4D5E] text-[12px]">
              {voiceError}
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(input);
            }}
            className="p-3 bg-[#0E1013] border-t border-[#262B34] flex items-center gap-2"
          >
            <button
              type="button"
              onClick={handleToggleMic}
              className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                listening
                  ? 'bg-[#FF4D5E] border-[#FF4D5E] text-white animate-pulse'
                  : 'bg-[#1B1F26] border-[#262B34] text-[#D9C7A3] hover:text-white hover:border-[#3D8BFF]'
              }`}
              aria-label={listening ? 'Stop voice input' : 'Start voice input'}
              title="Voice input"
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about services, impact, or fixes..."
              className="flex-1 bg-[#1B1F26] border border-[#262B34] rounded-xl px-3 py-2 text-[14px] text-[#FAF6EE] placeholder:text-[#D9C7A3]/50 focus:outline-none focus:border-[#3D8BFF]"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="p-2.5 rounded-xl bg-[#1F6FFF] hover:bg-[#0A52E0] disabled:opacity-45 text-white shrink-0"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      )}
    </>
  );
};
