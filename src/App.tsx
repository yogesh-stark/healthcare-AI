import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AboutPage } from './components/AboutPage';
import { ArchitecturePage } from './components/ArchitecturePage';
import { DashboardPage } from './components/DashboardPage';
import { HistoryPage } from './components/HistoryPage';
import { IncidentPage } from './components/IncidentPage';
import { LayoutShell, type PageId } from './components/LayoutShell';
import { OpsAssistantChat } from './components/OpsAssistantChat';
import { ThreeInfraScene } from './components/ThreeInfraScene';
import {
  SUPPORTED_LANGUAGES,
  type LanguageCode,
  type ScenarioId,
  type SystemSnapshot,
} from './types/sentinel';
import { audioEngine } from './utils/audio';
import {
  checkLanguageVoiceAvailability,
  speakText,
  stopSpeaking,
  type VoiceAvailability,
} from './utils/speech';

interface ToastItem {
  id: string;
  title: string;
  tone: 'info' | 'success' | 'error';
}

export default function App() {
  const [page, setPage] = useState<PageId>('dashboard');
  const [darkMode, setDarkMode] = useState(false);
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [snapshot, setSnapshot] = useState<SystemSnapshot | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [loadingScenario, setLoadingScenario] = useState<ScenarioId | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [demoWalkthroughActive, setDemoWalkthroughActive] = useState(false);

  const [soundUnlocked, setSoundUnlocked] = useState(false);
  const [sirenActive, setSirenActive] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.45);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speechRate, setSpeechRate] = useState(1.0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<VoiceAvailability | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const lastAlertedIncidentId = useRef<string | null>(null);

  const pushToast = useCallback((title: string, tone: ToastItem['tone'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setToasts((prev) => [...prev.slice(-2), { id, title, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  // Sync dark mode and multilingual font classes on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', darkMode);
    for (const opt of SUPPORTED_LANGUAGES) {
      root.classList.remove(opt.fontClass);
    }
    const current = SUPPORTED_LANGUAGES.find((l) => l.code === language) ?? SUPPORTED_LANGUAGES[0];
    root.classList.add(current.fontClass);
    root.lang = current.locale;
  }, [darkMode, language]);

  // Monitor installed speech voices
  useEffect(() => {
    const updateVoices = () => {
      setVoiceStatus(checkLanguageVoiceAvailability(language));
    };
    updateVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', updateVoices);
      return () => {
        window.speechSynthesis.removeEventListener('voiceschanged', updateVoices);
      };
    }
    return undefined;
  }, [language]);

  const handleSpeakText = useCallback(
    (text: string) => {
      const avail = speakText(
        text,
        language,
        speechRate,
        () => setIsSpeaking(true),
        () => setIsSpeaking(false)
      );
      setVoiceStatus(avail);
      if (!avail.voiceFound && avail.message) {
        pushToast(avail.message, 'info');
      }
    },
    [language, speechRate, pushToast]
  );

  const handleStopSpeaking = useCallback(() => {
    stopSpeaking();
    setIsSpeaking(false);
  }, []);

  // Poll live backend state every 1.5s
  const fetchSnapshot = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error('State fetch failed');
      const data = (await res.json()) as SystemSnapshot;
      setSnapshot(data);
      setFetchError(null);
      setLoadingInitial(false);
    } catch {
      setFetchError('Reconnecting to simulated hospital IT telemetry server...');
      setLoadingInitial(false);
    }
  }, []);

  useEffect(() => {
    fetchSnapshot();
    const id = setInterval(fetchSnapshot, 1500);
    return () => clearInterval(id);
  }, [fetchSnapshot]);

  // Synchronize siren & alerts with active incident urgency
  useEffect(() => {
    const inc = snapshot?.activeIncident;
    if (!inc || inc.status === 'resolved' || inc.status === 'acknowledged' || inc.status === 'investigating') {
      if (audioEngine.isSirenActive()) {
        audioEngine.stopSiren();
        setSirenActive(false);
      }
      return;
    }

    if (inc.urgency === 'Critical' && inc.status === 'active') {
      if (soundUnlocked && !muted) {
        audioEngine.startCriticalSiren().then((started) => {
          setSirenActive(started);
        });
      }
    }

    if (lastAlertedIncidentId.current !== inc.id) {
      lastAlertedIncidentId.current = inc.id;
      if (inc.urgency === 'High' && soundUnlocked && !muted) {
        audioEngine.playHighBeep();
      }
      if (autoSpeak && inc.diagnosis?.plainLanguageCause) {
        fetch('/api/alerts/localize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ language }),
        })
          .then((r) => r.json())
          .then((d: { text?: string }) => {
            if (d.text) handleSpeakText(d.text);
          })
          .catch(() => {
            // Ignore localized TTS prefetch error
          });
      }
    }
  }, [snapshot?.activeIncident, soundUnlocked, muted, autoSpeak, language, handleSpeakText]);

  const handleEnableSound = async () => {
    const ok = await audioEngine.playTestSound();
    setSoundUnlocked(ok);
    if (ok) {
      pushToast('Alert audio armed and tested.', 'success');
    } else {
      pushToast('Browser blocked audio playback. Try clicking again.', 'error');
    }
  };

  const handleTestSound = async () => {
    const ok = await audioEngine.playTestSound();
    setSoundUnlocked(ok);
    pushToast(ok ? 'Test chime played.' : 'Unable to play test sound.', ok ? 'info' : 'error');
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    audioEngine.setMuted(next);
    if (next) setSirenActive(false);
  };

  const handleVolumeChange = (v: number) => {
    setVolume(v);
    audioEngine.setVolume(v);
  };

  const handleChangeLanguage = async (nextLang: LanguageCode) => {
    setLanguage(nextLang);
    stopSpeaking();
    setIsSpeaking(false);
    if (snapshot?.activeIncident) {
      try {
        const res = await fetch('/api/incidents/retranslate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ language: nextLang }),
        });
        if (res.ok) {
          const data = (await res.json()) as { snapshot: SystemSnapshot };
          setSnapshot(data.snapshot);
        }
      } catch {
        // Ignore transient translation error
      }
    }
  };

  const handleTriggerScenario = async (scenarioId: ScenarioId, isMainDemo = false) => {
    setLoadingScenario(scenarioId);
    if (!soundUnlocked) {
      const ok = await audioEngine.unlock();
      if (ok) setSoundUnlocked(true);
    }

    try {
      const res = await fetch('/api/scenarios/trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenarioId, language }),
      });
      if (!res.ok) throw new Error('Scenario trigger failed');
      const data = (await res.json()) as { snapshot: SystemSnapshot };
      setSnapshot(data.snapshot);
      if (isMainDemo) {
        setDemoWalkthroughActive(true);
      } else {
        setPage('incident');
      }
      pushToast(`Injected scenario: ${scenarioId}`, 'info');
    } catch {
      pushToast('Failed to trigger simulation scenario.', 'error');
    } finally {
      setLoadingScenario(null);
    }
  };

  const handleResetHealthy = async () => {
    audioEngine.stopSiren();
    setSirenActive(false);
    stopSpeaking();
    try {
      const res = await fetch('/api/scenarios/reset', { method: 'POST' });
      if (res.ok) {
        const data = (await res.json()) as { snapshot: SystemSnapshot };
        setSnapshot(data.snapshot);
        pushToast('All 6 simulated services reset to healthy baseline.', 'success');
      }
    } catch {
      pushToast('Failed to reset simulation.', 'error');
    }
  };

  const handleAcknowledgeCritical = async () => {
    audioEngine.stopSiren();
    setSirenActive(false);
    try {
      const res = await fetch('/api/incidents/acknowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actor: 'Sarah Jenkins (SRE)' }),
      });
      if (res.ok) {
        const data = (await res.json()) as { snapshot: SystemSnapshot };
        setSnapshot(data.snapshot);
        pushToast('Critical alert acknowledged and siren muted.', 'info');
      }
    } catch {
      pushToast('Failed to acknowledge alert.', 'error');
    }
  };

  const handleExecuteFix = async (fixOptionId: string) => {
    setActionLoading(true);
    try {
      const res = await fetch('/api/incidents/fix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fixOptionId, actor: 'Sarah Jenkins (SRE)' }),
      });
      if (!res.ok) throw new Error('Fix execution failed');
      const data = (await res.json()) as {
        succeeded: boolean;
        message: string;
        snapshot: SystemSnapshot;
      };
      setSnapshot(data.snapshot);
      if (data.succeeded) {
        audioEngine.stopSiren();
        setSirenActive(false);
        audioEngine.playRecoveryChime();
        pushToast('Recovery verified! All services restored.', 'success');
      } else {
        pushToast(data.message, 'error');
      }
    } catch {
      pushToast('Error executing remediation action.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleUndoAction = async (actionId: string) => {
    setActionLoading(true);
    try {
      const res = await fetch('/api/incidents/undo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actionId, actor: 'Sarah Jenkins (SRE)' }),
      });
      if (res.ok) {
        const data = (await res.json()) as { snapshot: SystemSnapshot };
        setSnapshot(data.snapshot);
        pushToast('Action undone and previous state restored.', 'info');
      }
    } catch {
      pushToast('Unable to undo action.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectFix = async (reason: string) => {
    setActionLoading(true);
    try {
      const res = await fetch('/api/incidents/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, actor: 'Sarah Jenkins (SRE)' }),
      });
      if (res.ok) {
        const data = (await res.json()) as { snapshot: SystemSnapshot };
        setSnapshot(data.snapshot);
        audioEngine.stopSiren();
        setSirenActive(false);
        pushToast('Automated remediation rejected and logged.', 'info');
      }
    } catch {
      pushToast('Failed to log rejection.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSubmitFeedback = async (
    incidentId: string,
    vote: { diagnosisVote?: 'up' | 'down'; fixVote?: 'up' | 'down' }
  ) => {
    try {
      const res = await fetch(`/api/incidents/${encodeURIComponent(incidentId)}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(vote),
      });
      if (res.ok) {
        const data = (await res.json()) as { snapshot: SystemSnapshot };
        setSnapshot(data.snapshot);
        pushToast('Feedback saved for future AI learning.', 'success');
      }
    } catch {
      pushToast('Failed to save feedback.', 'error');
    }
  };

  const handleToggleDemoMode = async (enabled: boolean) => {
    try {
      const res = await fetch('/api/settings/demo-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      });
      if (res.ok) {
        const data = (await res.json()) as { snapshot: SystemSnapshot };
        setSnapshot(data.snapshot);
      }
    } catch {
      // Ignore
    }
  };

  const handleToggleAiFallback = async (enabled: boolean) => {
    try {
      const res = await fetch('/api/settings/ai-fallback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      });
      if (res.ok) {
        const data = (await res.json()) as { snapshot: SystemSnapshot };
        setSnapshot(data.snapshot);
        pushToast(
          enabled ? 'Simulated AI failure enabled (rule-based fallback active).' : 'Live Gemini AI mode enabled.',
          'info'
        );
      }
    } catch {
      // Ignore
    }
  };

  const handleSpeakCurrentAlert = () => {
    const inc = snapshot?.activeIncident;
    if (!inc) return;
    const text = inc.diagnosis?.plainLanguageCause || inc.title;
    handleSpeakText(text);
  };

  return (
    <MotionConfig reducedMotion="user">
      <LayoutShell
        currentPage={page}
        onNavigate={setPage}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        language={language}
        onChangeLanguage={handleChangeLanguage}
        voiceStatus={voiceStatus}
        demoMode={snapshot?.demoMode ?? true}
        onToggleDemoMode={handleToggleDemoMode}
        simulateAiFailure={snapshot?.simulateAiFailure ?? false}
        onToggleAiFallback={handleToggleAiFallback}
        activeIncident={snapshot?.activeIncident ?? null}
        soundUnlocked={soundUnlocked}
        sirenActive={sirenActive}
        muted={muted}
        volume={volume}
        onEnableSound={handleEnableSound}
        onTestSound={handleTestSound}
        onToggleMute={handleToggleMute}
        onVolumeChange={handleVolumeChange}
        onAcknowledgeCritical={handleAcknowledgeCritical}
        onSpeakAlert={handleSpeakCurrentAlert}
      >
        {fetchError && (
          <div className="mb-4 rounded-xl bg-[#FF9422]/20 border-2 border-[#FF9422]/60 px-4 py-3 text-sm font-semibold text-[#8A4400] dark:text-[#FF9422]">
            {fetchError}
          </div>
        )}

        {loadingInitial || !snapshot ? (
          <div className="space-y-6 p-4">
            <div className="h-52 rounded-3xl bg-[#160C24]/25 dark:bg-[#160C24] animate-pulse" />
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-28 rounded-2xl bg-[#DFF7EE]/80 dark:bg-[#160C24] animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : page === '3d-twin' ? (
          <ThreeInfraScene
            services={snapshot.services}
            activeIncident={snapshot.activeIncident}
            onInspectIncident={() => setPage('incident')}
          />
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={page}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              {page === 'dashboard' && (
                <DashboardPage
                  snapshot={snapshot}
                  loadingScenario={loadingScenario}
                  demoWalkthroughActive={demoWalkthroughActive}
                  onDismissWalkthrough={() => setDemoWalkthroughActive(false)}
                  onRunMainDemo={() => handleTriggerScenario('db-delay', true)}
                  onTriggerScenario={(id) => handleTriggerScenario(id, false)}
                  onResetHealthy={handleResetHealthy}
                  onInspectIncident={() => setPage('incident')}
                  onOpen3dTwin={() => setPage('3d-twin')}
                />
              )}

              {page === 'incident' && (
                <IncidentPage
                  incident={snapshot.activeIncident}
                  language={language}
                  actionLoading={actionLoading}
                  onRunMainDemo={() => handleTriggerScenario('db-delay', true)}
                  onGoToDashboard={() => setPage('dashboard')}
                  onGoToHistory={() => setPage('history')}
                  onExecuteFix={handleExecuteFix}
                  onUndoAction={handleUndoAction}
                  onRejectFix={handleRejectFix}
                  onSubmitFeedback={handleSubmitFeedback}
                  onSpeakText={handleSpeakText}
                  onResetHealthy={handleResetHealthy}
                />
              )}

              {page === 'history' && (
                <HistoryPage onSubmitFeedback={handleSubmitFeedback} />
              )}

              {page === 'architecture' && <ArchitecturePage />}

              {page === 'about' && <AboutPage />}
            </motion.div>
          </AnimatePresence>
        )}
      </LayoutShell>

      {/* Floating Ops Assistant Chat & Gemini Live Voice */}
      <OpsAssistantChat
        language={language}
        autoSpeak={autoSpeak}
        onToggleAutoSpeak={setAutoSpeak}
        speechRate={speechRate}
        onChangeSpeechRate={setSpeechRate}
        onSpeakText={handleSpeakText}
        onStopSpeaking={handleStopSpeaking}
        isSpeaking={isSpeaking}
        activeIncidentId={snapshot?.activeIncident?.id ?? null}
      />

      {/* Toast Stack */}
      <div
        className="fixed top-20 right-5 z-50 flex flex-col gap-2 max-w-sm pointer-events-none"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto px-4 py-3 rounded-xl shadow-xl border-2 text-sm font-semibold ${
              t.tone === 'success'
                ? 'bg-[#12091E] border-[#C8FF2E] text-[#C8FF2E]'
                : t.tone === 'error'
                  ? 'bg-[#12091E] border-[#FF3D7F] text-[#FF85AE]'
                  : 'bg-[#160C24] border-[#00E5FF] text-[#F6F0FF]'
            }`}
          >
            {t.title}
          </div>
        ))}
      </div>
    </MotionConfig>
  );
}
