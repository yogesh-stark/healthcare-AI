import { GoogleGenAI, Modality, type LiveServerMessage } from '@google/genai';
import type http from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { simulator } from './simulator.ts';
import type { LanguageCode } from '../src/types/sentinel.ts';

const LANGUAGE_MAP: Record<LanguageCode, string> = {
  en: 'English',
  ta: 'Tamil',
  hi: 'Hindi',
  te: 'Telugu',
  ml: 'Malayalam',
  kn: 'Kannada',
};

// Dedicated module-scope v1beta client required for Gemini Live API
const apiKey = process.env.GEMINI_API_KEY?.trim();
const liveAi =
  apiKey && apiKey !== 'MY_GEMINI_API_KEY'
    ? new GoogleGenAI({
        apiKey,
        apiVersion: 'v1beta',
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      })
    : null;

export function attachLiveVoiceServer(server: http.Server): void {
  const wss = new WebSocketServer({ server, path: '/live' });

  wss.on('connection', async (clientWs: WebSocket, req) => {
    const reqUrl = new URL(req.url || '/live', 'http://localhost');
    const rawLang = reqUrl.searchParams.get('language') || 'en';
    const lang: LanguageCode = (['en', 'ta', 'hi', 'te', 'ml', 'kn'] as const).includes(
      rawLang as LanguageCode
    )
      ? (rawLang as LanguageCode)
      : 'en';

    const snap = simulator.getSnapshot();
    if (!liveAi || snap.simulateAiFailure) {
      clientWs.send(
        JSON.stringify({
          error: snap.simulateAiFailure
            ? 'AI Fallback simulation is currently enabled. Disable "Test AI Fallback Mode" in the sidebar to use Gemini Live Voice.'
            : 'Gemini API key is not configured for Live Voice. Text Ops Assistant and browser TTS remain active.',
        })
      );
      clientWs.close();
      return;
    }

    let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let closed = false;
    let sentReady = false;

    const sendReady = () => {
      if (!sentReady && !closed && clientWs.readyState === 1) {
        sentReady = true;
        clientWs.send(JSON.stringify({ ready: true }));
      }
    };

    try {
      const liveContext = simulator.getLiveVoiceContextString();
      const targetLanguage = LANGUAGE_MAP[lang] || 'English';

      session = await liveAi.live.connect({
        model: 'gemini-4-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Zephyr' },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: `You are PROJECT SENTINEL Live Voice Assistant for a SIMULATED hospital IT appointment infrastructure (never patient care or clinical advice).
Speak clearly, calmly, and concisely in ${targetLanguage} (2-3 short sentences per turn).
Live simulated infrastructure snapshot: ${liveContext}`,
        },
        callbacks: {
          onopen: () => {
            sendReady();
          },
          onmessage: (message: LiveServerMessage) => {
            if (closed || clientWs.readyState !== 1) return;
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ inputTranscript: content.inputTranscription.text })
              );
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ outputTranscript: content.outputTranscription.text })
              );
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
          },
          onerror: (err) => {
            console.warn('Gemini Live session error:', err);
            if (!closed && clientWs.readyState === 1) {
              clientWs.send(
                JSON.stringify({ error: 'Gemini Live voice session encountered an upstream error.' })
              );
            }
          },
          onclose: () => {
            if (!closed && clientWs.readyState === 1) {
              clientWs.close();
            }
          },
        },
      });
      sendReady();
    } catch (err) {
      console.warn('Failed to open Gemini Live session:', err);
      if (clientWs.readyState === 1) {
        clientWs.send(
          JSON.stringify({
            error: 'Unable to connect to Gemini Live API right now. Please use Text Ops Chat.',
          })
        );
        clientWs.close();
      }
      return;
    }

    clientWs.on('message', (raw) => {
      if (!session || closed) return;
      try {
        const msg = JSON.parse(raw.toString()) as { audio?: string; text?: string };
        if (typeof msg.audio === 'string' && msg.audio.length > 0) {
          session.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (typeof msg.text === 'string' && msg.text.trim()) {
          session.sendRealtimeInput({ text: msg.text.trim() });
        }
      } catch {
        // Ignore malformed client audio frame
      }
    });

    clientWs.on('close', () => {
      closed = true;
      try {
        session?.close();
      } catch {
        // Ignore close errors
      }
    });
  });
}
