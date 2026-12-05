import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  DollarSign,
  Eye,
  HelpCircle,
  History,
  Layers,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  ThumbsDown,
  ThumbsUp,
  Undo2,
  Volume2,
  XCircle,
} from 'lucide-react';
import type {
  FixOption,
  IncidentRecord,
  LanguageCode,
} from '../types/sentinel';

interface IncidentPageProps {
  incident: IncidentRecord | null;
  language: LanguageCode;
  actionLoading: boolean;
  onRunMainDemo: () => void;
  onGoToDashboard: () => void;
  onGoToHistory: () => void;
  onExecuteFix: (fixOptionId: string) => void;
  onUndoAction: (actionId: string) => void;
  onRejectFix: (reason: string) => void;
  onSubmitFeedback: (
    incidentId: string,
    vote: { diagnosisVote?: 'up' | 'down'; fixVote?: 'up' | 'down' }
  ) => void;
  onSpeakText: (text: string) => void;
  onResetHealthy: () => void;
}

export const IncidentPage: React.FC<IncidentPageProps> = ({
  incident,
  actionLoading,
  onRunMainDemo,
  onGoToDashboard,
  onGoToHistory,
  onExecuteFix,
  onUndoAction,
  onRejectFix,
  onSubmitFeedback,
  onSpeakText,
  onResetHealthy,
}) => {
  const [showSimpleWhy, setShowSimpleWhy] = useState(false);
  const [whatIfMode, setWhatIfMode] = useState(false);
  const [confirmFix, setConfirmFix] = useState<FixOption | null>(null);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  // Reset local interactive modals/toggles whenever a new incident is loaded
  useEffect(() => {
    setShowSimpleWhy(false);
    setWhatIfMode(false);
    setConfirmFix(null);
    setRejectModalOpen(false);
    setRejectReason('');
  }, [incident?.id]);

  if (!incident) {
    return (
      <div className="rounded-3xl bg-[#DFF7EE] dark:bg-[#160D24] border-2 border-[#00C49A]/50 dark:border-[#332052] p-8 sm:p-12 text-center max-w-2xl mx-auto mt-6 space-y-5 shadow-md">
        <div className="w-16 h-16 rounded-2xl bg-[#12091E] border-2 border-[#C8FF2E]/70 text-[#C8FF2E] flex items-center justify-center mx-auto shadow-[0_0_24px_rgba(200,255,46,0.25)]">
          <ShieldCheck className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display font-bold text-2xl text-[#12091E] dark:text-[#F6F0FF]">
            No Active Infrastructure Incident
          </h1>
          <p className="text-[15px] text-[#2E1D47] dark:text-[#D6C8F0] max-w-md mx-auto">
            All 6 simulated hospital IT services are operating normally. Start the Main Database Delay demo or inject a fault from Chaos Lab to inspect the self-healing workflow.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onRunMainDemo}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C8FF2E] hover:bg-[#d8ff66] text-[#12091E] text-sm font-extrabold shadow"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Run Main Demo (DB Delay)</span>
          </button>
          <button
            type="button"
            onClick={onGoToDashboard}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#160C24] hover:bg-[#231438] text-[#00E5FF] border border-[#00E5FF]/50 text-sm font-semibold"
          >
            <span>Open Chaos Lab</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  const diag = incident.diagnosis;
  const confidence = diag?.confidence ?? 0;
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - confidence / 100);

  const urgencyColors: Record<string, string> = {
    Critical: 'bg-[#FF3D7F]/20 text-[#B9124E] dark:text-[#FF85AE] border-[#FF3D7F]/60',
    High: 'bg-[#FF9422]/20 text-[#A85300] dark:text-[#FF9422] border-[#FF9422]/60',
    Medium: 'bg-[#6246FF]/15 text-[#4328D9] dark:text-[#A99BFF] border-[#6246FF]/50',
    Low: 'bg-[#00C49A]/20 text-[#046A52] dark:text-[#00E5FF] border-[#00C49A]/50',
  };

  const handleRequestFix = (fix: FixOption) => {
    if (fix.risky) {
      setConfirmFix(fix);
    } else {
      onExecuteFix(fix.id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Summary Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono-tabular text-[13px] font-bold px-2.5 py-0.5 rounded-lg bg-[#160C24] text-[#00E5FF] border border-[#00E5FF]/40">
              {incident.id}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[12px] font-bold border ${
                urgencyColors[incident.urgency] ?? urgencyColors.Medium
              }`}
            >
              {incident.urgency} Urgency
            </span>
            <span className="text-[13px] text-[#2E1D47] dark:text-[#D6C8F0]">
              Started {new Date(incident.startedAt).toLocaleTimeString()}
            </span>
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-[28px] text-[#12091E] dark:text-[#F6F0FF]">
            {incident.title}
          </h1>
          <p className="text-[14px] text-[#2E1D47]/90 dark:text-[#D6C8F0]">
            {incident.urgencyReason}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {diag && (
            <button
              type="button"
              onClick={() => onSpeakText(`${diag.plainLanguageCause}. ${diag.urgencyReason}`)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#160C24] text-[#00E5FF] border border-[#00E5FF]/50 hover:border-[#C8FF2E] text-sm font-semibold"
            >
              <Volume2 className="w-4 h-4 text-[#C8FF2E]" />
              <span>Speak Diagnosis</span>
            </button>
          )}
          <button
            type="button"
            onClick={onResetHealthy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FAF0D7] dark:bg-[#1B102B] border-2 border-[#FF9422]/60 text-[#12091E] dark:text-[#FAF0D7] text-sm font-bold"
          >
            <RotateCcw className="w-4 h-4 text-[#FF9422]" />
            <span>Reset Simulation</span>
          </button>
        </div>
      </div>

      {/* Recovery Celebration Banner */}
      {incident.status === 'resolved' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-2xl bg-[#12091E] border-2 border-[#C8FF2E] text-[#F6F0FF] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_0_32px_rgba(200,255,46,0.25)]"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[#C8FF2E]/20 border border-[#C8FF2E] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6 text-[#C8FF2E]" />
            </div>
            <div>
              <div className="font-display font-bold text-lg text-[#C8FF2E]">
                Recovery Verified · All Services Nominal
              </div>
              <div className="text-[14px] text-[#FAF0D7]">
                {incident.outcome} — Saved to Incident History for future AI pattern matching.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToHistory}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00E5FF] hover:bg-[#5ceeff] text-[#12091E] text-sm font-extrabold shrink-0"
          >
            <History className="w-4 h-4" />
            <span>View Incident History</span>
          </button>
        </motion.div>
      )}

      {/* Failed Fix Warning Banner */}
      {incident.lastFailedFixMessage && incident.status !== 'resolved' && (
        <div
          role="alert"
          className="rounded-2xl bg-[#FF3D7F]/15 border-2 border-[#FF3D7F] p-4 flex items-start gap-3 text-[#880A35] dark:text-[#FF9AC0]"
        >
          <AlertTriangle className="w-5 h-5 text-[#FF3D7F] shrink-0 mt-0.5" />
          <div className="text-[14px] font-semibold">{incident.lastFailedFixMessage}</div>
        </div>
      )}

      {/* Core Flow Timeline + AI Diagnosis Card */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Vertical Core-Flow Timeline (Butter-Apricot Mixed Card) */}
        <section className="xl:col-span-5 rounded-2xl bg-[#FAF0D7] dark:bg-[#160D24] border-2 border-[#FF9422]/55 dark:border-[#332052] p-5 sm:p-6 shadow-sm">
          <h2 className="font-display font-bold text-lg text-[#12091E] dark:text-[#C8FF2E] mb-4">
            Self-Healing Core Flow
          </h2>
          <ol className="relative space-y-4">
            {incident.timeline.map((step, idx) => {
              const isCompleted = step.status === 'completed';
              const isActive = step.status === 'active';
              const isFailed = step.status === 'failed';

              return (
                <motion.li
                  key={step.id}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.04 }}
                  className="flex items-start gap-3"
                >
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 border text-xs font-bold ${
                      isCompleted
                        ? 'bg-[#00C49A]/25 border-[#00A882] text-[#045E48] dark:text-[#C8FF2E] dark:border-[#C8FF2E]'
                        : isFailed
                          ? 'bg-[#FF3D7F]/25 border-[#FF3D7F] text-[#B9124E] dark:text-[#FF3D7F]'
                          : isActive
                            ? 'bg-[#6246FF] border-[#C8FF2E] text-white shadow-[0_0_12px_rgba(98,70,255,0.5)]'
                            : 'bg-[#EADBB8] dark:bg-[#221438] border-[#C49E5A]/60 dark:border-[#332052] text-[#2E1D47]/70 dark:text-[#D6C8F0]/60'
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : isFailed ? (
                      <XCircle className="w-3.5 h-3.5" />
                    ) : (
                      idx + 1
                    )}
                  </div>
                  <div className="flex-1 min-w-0 pb-2 border-b border-[#D8BE86]/60 dark:border-[#332052] last:border-b-0">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[14px] font-bold ${
                          isFailed
                            ? 'text-[#B9124E] dark:text-[#FF3D7F]'
                            : isActive
                              ? 'text-[#4328D9] dark:text-[#00E5FF]'
                              : 'text-[#12091E] dark:text-[#F6F0FF]'
                        }`}
                      >
                        {step.label}
                      </span>
                      {step.timestamp && (
                        <span className="font-mono-tabular text-[11px] text-[#2E1D47]/75 dark:text-[#D6C8F0]/70 shrink-0">
                          {new Date(step.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                    <p className="text-[13px] text-[#2E1D47]/85 dark:text-[#D6C8F0]/85">
                      {step.detail}
                    </p>
                  </div>
                </motion.li>
              );
            })}
          </ol>
        </section>

        {/* AI Diagnosis + Alert Grouping + Evidence */}
        <div className="xl:col-span-7 space-y-6">
          {/* AI Diagnosis Card (Obsidian Plum Contrast Panel) */}
          {diag && (
            <section className="rounded-2xl bg-[#160C24] text-[#F6F0FF] border-2 border-[#6246FF]/65 p-5 sm:p-6 shadow-md space-y-5">
              {diag.fallbackNotice && (
                <div className="px-3.5 py-2 rounded-xl bg-[#FF9422]/20 border border-[#FF9422]/60 text-[#FFB35C] text-[13px] font-semibold">
                  {diag.fallbackNotice}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-[12px] uppercase tracking-wider text-[#C8FF2E] font-extrabold">
                    <span>
                      {diag.source === 'gemini' ? 'Gemini AI Diagnosis' : 'Rule-Based Fallback Diagnosis'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#00E5FF]">Root Cause: {diag.rootCauseServiceName}</span>
                  </div>
                  <h2 className="font-display font-bold text-xl text-[#F6F0FF]">
                    {diag.plainLanguageCause}
                  </h2>
                </div>

                {/* Circular Confidence Meter */}
                <div className="flex items-center gap-3 shrink-0 bg-[#12091E] border border-[#332052] rounded-2xl px-4 py-2.5">
                  <div className="relative w-20 h-20 flex items-center justify-center">
                    <svg width="80" height="80" viewBox="0 0 80 80" className="-rotate-90" aria-hidden="true">
                      <circle
                        cx="40"
                        cy="40"
                        r={radius}
                        fill="none"
                        stroke="#2E1D47"
                        strokeWidth="6"
                      />
                      <circle
                        cx="40"
                        cy="40"
                        r={radius}
                        fill="none"
                        stroke={diag.uncertain ? '#FF9422' : '#C8FF2E'}
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeOffset}
                      />
                    </svg>
                    <span className="absolute font-mono-tabular font-bold text-[15px] text-[#F6F0FF]">
                      {confidence}%
                    </span>
                  </div>
                  <div className="text-[12px] text-[#D6C8F0]">
                    <div className="font-bold text-[#F6F0FF]">Confidence</div>
                    <div className={diag.uncertain ? 'text-[#FF9422]' : 'text-[#00E5FF]'}>
                      {diag.uncertain ? 'Inconclusive' : 'Verified match'}
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-[14px] text-[#FAF0D7]/90 leading-relaxed">
                {diag.summary}
              </p>

              {/* "Why?" Simpler Words Toggle + Feedback */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSimpleWhy((s) => !s)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#6246FF]/30 hover:bg-[#6246FF]/45 border border-[#00E5FF]/60 text-[#F6F0FF] text-[13px] font-bold"
                  >
                    <HelpCircle className="w-4 h-4 text-[#C8FF2E]" />
                    <span>{showSimpleWhy ? 'Hide Simple Explanation' : 'Why? (Explain Simply)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSpeakText(showSimpleWhy ? diag.simplerExplanation : diag.plainLanguageCause)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#221438] hover:bg-[#2E1D47] border border-[#452D6D] text-[13px] text-[#00E5FF] font-semibold"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Read Aloud</span>
                  </button>
                </div>

                {/* Diagnosis Thumbs Up / Down Learning Feedback */}
                <div className="flex items-center gap-2 text-[13px] text-[#D6C8F0]">
                  <span>Helpful diagnosis?</span>
                  <button
                    type="button"
                    onClick={() => onSubmitFeedback(incident.id, { diagnosisVote: 'up' })}
                    className={`p-1.5 rounded-lg border ${
                      incident.feedback?.diagnosisVote === 'up'
                        ? 'bg-[#C8FF2E]/20 border-[#C8FF2E] text-[#C8FF2E]'
                        : 'bg-[#221438] border-[#332052] hover:border-[#00E5FF]'
                    }`}
                    aria-label="Thumbs up diagnosis"
                  >
                    <ThumbsUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSubmitFeedback(incident.id, { diagnosisVote: 'down' })}
                    className={`p-1.5 rounded-lg border ${
                      incident.feedback?.diagnosisVote === 'down'
                        ? 'bg-[#FF3D7F]/20 border-[#FF3D7F] text-[#FF3D7F]'
                        : 'bg-[#221438] border-[#332052] hover:border-[#FF3D7F]'
                    }`}
                    aria-label="Thumbs down diagnosis"
                  >
                    <ThumbsDown className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {showSimpleWhy && (
                <div className="rounded-xl bg-[#12091E] border border-[#C8FF2E]/55 p-4 text-[14px] text-[#FAF0D7] leading-relaxed">
                  <div className="text-[12px] font-bold uppercase tracking-wider text-[#C8FF2E] mb-1">
                    Plain-Words Explanation
                  </div>
                  {diag.simplerExplanation}
                </div>
              )}

              {/* Similar Past Incidents Learning Links */}
              {diag.similarIncidentIds && diag.similarIncidentIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#D6C8F0]">
                  <span>Similar past incidents used in context:</span>
                  {diag.similarIncidentIds.map((simId) => (
                    <button
                      key={simId}
                      type="button"
                      onClick={onGoToHistory}
                      className="font-mono-tabular text-[#00E5FF] hover:underline font-bold"
                    >
                      {simId}
                    </button>
                  ))}
                </div>
              )}

              {/* Uncertainty Checklist (Unknown Anomaly) */}
              {diag.uncertain && (
                <div className="rounded-xl bg-[#FF9422]/15 border border-[#FF9422]/60 p-4 space-y-3">
                  <div className="flex items-center gap-2 font-display font-bold text-[#FF9422]">
                    <ShieldAlert className="w-5 h-5" />
                    <span>Insufficient Evidence — Human Investigation Required</span>
                  </div>
                  <p className="text-[14px] text-[#FAF0D7]">
                    Sentinel intentionally avoids guessing remediation when telemetry signals conflict. Check these areas manually:
                  </p>
                  <ul className="space-y-1.5 text-[14px] text-[#F6F0FF] list-disc pl-5">
                    {diag.investigationSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* Alert Grouping Panel (Mint-Pistachio Mixed Surface) */}
          {incident.groupedAlerts.length > 0 && (
            <section className="rounded-2xl bg-[#DFF7EE] dark:bg-[#160D24] border-2 border-[#00C49A]/60 dark:border-[#332052] p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#6246FF] dark:text-[#00E5FF]" />
                  <h2 className="font-display font-bold text-base text-[#12091E] dark:text-[#F6F0FF]">
                    Alert Grouping ({incident.groupedAlerts.length} correlated alerts)
                  </h2>
                </div>
                <span className="text-[13px] font-semibold text-[#045E48] dark:text-[#C8FF2E]">
                  Shared root cause: {diag?.rootCauseServiceName ?? incident.rootCauseServiceId}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {incident.groupedAlerts.map((alt) => (
                  <div
                    key={alt.id}
                    className="rounded-xl bg-[#F6F0FF] dark:bg-[#1E1233] border border-[#6246FF]/35 dark:border-[#332052] p-3"
                  >
                    <div className="flex items-center justify-between gap-2 text-[13px] font-bold text-[#12091E] dark:text-[#F6F0FF]">
                      <span className="truncate">{alt.serviceName}</span>
                      <span className="text-[11px] font-extrabold text-[#FF3D7F]">{alt.severity}</span>
                    </div>
                    <div className="text-[13px] text-[#2E1D47] dark:text-[#D6C8F0] mt-0.5">
                      {alt.title}
                    </div>
                    <div className="font-mono-tabular text-[12px] text-[#4328D9] dark:text-[#00E5FF] mt-1">
                      {alt.metricSummary}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Terminal-Style Evidence Box */}
          <section className="rounded-2xl bg-[#12091E] text-[#F6F0FF] border-2 border-[#00E5FF]/45 p-5 shadow-md space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-[#F6F0FF]">
                <Terminal className="w-4 h-4 text-[#C8FF2E]" />
                <span>Collected Evidence (Logs & Metric Snapshot)</span>
              </div>
              <span className="font-mono-tabular text-[12px] text-[#00E5FF]">
                {incident.evidenceLogs.length} log entries
              </span>
            </div>
            <div className="rounded-xl bg-[#090512] border border-[#332052] p-3.5 font-mono-tabular text-[12px] space-y-2 max-h-56 overflow-y-auto">
              {incident.evidenceLogs.map((log) => {
                const lvlColor =
                  log.level === 'FATAL' || log.level === 'ERROR'
                    ? 'text-[#FF3D7F]'
                    : log.level === 'WARN'
                      ? 'text-[#FF9422]'
                      : 'text-[#C8FF2E]';
                return (
                  <div key={log.id} className="leading-relaxed">
                    <span className="text-[#9E88C9]">
                      {new Date(log.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </span>{' '}
                    <span className={`font-bold ${lvlColor}`}>[{log.level}]</span>{' '}
                    <span className="text-[#00E5FF]">{log.serviceName}:</span>{' '}
                    <span className="text-[#F6F0FF]">{log.message}</span>
                  </div>
                );
              })}
              {diag?.evidenceSummary.map((ev, i) => (
                <div key={`sum-${i}`} className="text-[#FAF0D7] border-t border-[#2E1D47] pt-1.5">
                  • {ev}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Fix Comparison Section */}
      {diag && !diag.uncertain && diag.fixOptions.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-xl text-[#12091E] dark:text-[#F6F0FF]">
                Proposed Remediation Options
              </h2>
              <p className="text-[14px] text-[#2E1D47]/85 dark:text-[#D6C8F0]">
                Compare benefit, risk, recovery speed, and hourly cloud cost before approving.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setWhatIfMode((w) => !w)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border-2 text-sm font-bold transition-colors ${
                  whatIfMode
                    ? 'bg-[#C8FF2E] border-[#12091E] text-[#12091E]'
                    : 'bg-[#F6E4F6] dark:bg-[#1B102B] border-[#DF87E8] dark:border-[#452D6D] text-[#12091E] dark:text-[#F6F0FF]'
                }`}
              >
                <Eye className="w-4 h-4" />
                <span>{whatIfMode ? 'What-If Mode: ON' : 'What if? Preview'}</span>
              </button>

              {incident.status !== 'resolved' && (
                <button
                  type="button"
                  onClick={() => setRejectModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FF3D7F]/15 hover:bg-[#FF3D7F]/25 border-2 border-[#FF3D7F]/60 text-[#B9124E] dark:text-[#FF85AE] text-sm font-bold"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Reject All Fixes</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {diag.fixOptions.map((fix, idx) => {
              const altCardBg =
                idx === 1
                  ? 'bg-[#F6E4F6] dark:bg-[#160D24] border-[#DF87E8] dark:border-[#332052]'
                  : 'bg-[#FAF0D7] dark:bg-[#160D24] border-[#FF9422]/60 dark:border-[#332052]';
              return (
                <article
                  key={fix.id}
                  className={`rounded-2xl p-5 flex flex-col justify-between gap-4 border-2 transition-all ${
                    fix.recommended
                      ? 'bg-[#160C24] text-[#F6F0FF] border-[#C8FF2E] shadow-[0_10px_30px_rgba(200,255,46,0.18)]'
                      : `${altCardBg} text-[#12091E] dark:text-[#F6F0FF]`
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      {fix.recommended ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#C8FF2E] text-[#12091E] text-[12px] font-extrabold">
                          Recommended
                        </span>
                      ) : (
                        <span className="text-[12px] font-bold text-[#6246FF] dark:text-[#00E5FF]">
                          Alternative Option
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 font-mono-tabular text-[12px] font-bold ${
                          fix.recommended ? 'text-[#00E5FF]' : 'text-[#B9124E] dark:text-[#FF85AE]'
                        }`}
                      >
                        <DollarSign className="w-3.5 h-3.5" />
                        {fix.extraCostPerHourUsd === 0
                          ? '$0.00/hr'
                          : `+$${fix.extraCostPerHourUsd.toFixed(2)}/hr`}
                      </span>
                    </div>

                    <h3 className="font-display font-bold text-lg">{fix.title}</h3>
                    <p
                      className={`text-[14px] leading-relaxed ${
                        fix.recommended
                          ? 'text-[#FAF0D7]/90'
                          : 'text-[#2E1D47]/90 dark:text-[#D6C8F0]'
                      }`}
                    >
                      {fix.description}
                    </p>

                    {/* Benefit & Risk Bars */}
                    <div className="space-y-2.5 pt-1">
                      <div>
                        <div className="flex justify-between text-[12px] mb-1">
                          <span
                            className={`font-bold ${
                              fix.recommended ? 'text-[#C8FF2E]' : 'text-[#046A52] dark:text-[#C8FF2E]'
                            }`}
                          >
                            Benefit
                          </span>
                          <span className="font-mono-tabular font-bold">{fix.benefitScore}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-[#2E1D47]/20 dark:bg-[#2E1D47] overflow-hidden">
                          <div
                            className="h-full bg-[#00C49A] rounded-full"
                            style={{ width: `${fix.benefitScore}%` }}
                          />
                        </div>
                        <div className="text-[12px] opacity-90 mt-1">{fix.benefit}</div>
                      </div>

                      <div>
                        <div className="flex justify-between text-[12px] mb-1">
                          <span className="font-bold text-[#D95F00] dark:text-[#FF9422]">Risk</span>
                          <span className="font-mono-tabular font-bold">{fix.riskScore}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-[#2E1D47]/20 dark:bg-[#2E1D47] overflow-hidden">
                          <div
                            className="h-full bg-[#FF3D7F] rounded-full"
                            style={{ width: `${fix.riskScore}%` }}
                          />
                        </div>
                        <div className="text-[12px] opacity-90 mt-1">{fix.risk}</div>
                      </div>
                    </div>

                    {/* What-If Prediction Panel */}
                    {whatIfMode && (
                      <div className="rounded-xl bg-[#00E5FF]/15 border border-[#00E5FF]/55 p-3 text-[13px]">
                        <div className="text-[11px] uppercase tracking-wider font-extrabold text-[#00738A] dark:text-[#00E5FF] mb-1">
                          What-If Dry Run Simulation
                        </div>
                        {fix.predictedOutcome}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3 pt-2 border-t border-current/15">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="inline-flex items-center gap-1.5 opacity-80">
                        <Clock className="w-3.5 h-3.5" />
                        Est. Recovery
                      </span>
                      <span className="font-mono-tabular font-bold">{fix.estimatedRecoverySec}s</span>
                    </div>

                    <button
                      type="button"
                      disabled={actionLoading || incident.status === 'resolved'}
                      onClick={() => handleRequestFix(fix)}
                      className={`w-full py-2.5 px-4 rounded-xl text-sm font-extrabold transition-all disabled:opacity-45 ${
                        fix.recommended
                          ? 'bg-[#C8FF2E] hover:bg-[#d8ff66] text-[#12091E] shadow-[0_0_18px_rgba(200,255,46,0.35)]'
                          : 'bg-[#12091E] dark:bg-[#2E1D47] hover:bg-[#221438] text-[#00E5FF]'
                      }`}
                    >
                      {incident.status === 'resolved'
                        ? 'Incident Resolved'
                        : fix.risky
                          ? 'Review & Approve Fix'
                          : 'Approve & Execute'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Executed Actions & Undo History */}
      {incident.executedActions.length > 0 && (
        <section className="rounded-2xl bg-[#DFF7EE] dark:bg-[#160D24] border-2 border-[#00C49A]/50 dark:border-[#332052] p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-bold text-lg text-[#12091E] dark:text-[#F6F0FF]">
              Executed Actions & Undo Controls
            </h2>
            <div className="flex items-center gap-2 text-[13px]">
              <span>Was this fix effective?</span>
              <button
                type="button"
                onClick={() => onSubmitFeedback(incident.id, { fixVote: 'up' })}
                className={`p-1.5 rounded-lg border ${
                  incident.feedback?.fixVote === 'up'
                    ? 'bg-[#00C49A]/25 border-[#00A882] text-[#045E48] dark:text-[#C8FF2E]'
                    : 'border-[#00C49A]/50 dark:border-[#332052]'
                }`}
                aria-label="Thumbs up fix"
              >
                <ThumbsUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onSubmitFeedback(incident.id, { fixVote: 'down' })}
                className={`p-1.5 rounded-lg border ${
                  incident.feedback?.fixVote === 'down'
                    ? 'bg-[#FF3D7F]/20 border-[#FF3D7F] text-[#FF3D7F]'
                    : 'border-[#00C49A]/50 dark:border-[#332052]'
                }`}
                aria-label="Thumbs down fix"
              >
                <ThumbsDown className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {incident.executedActions.map((act) => (
              <div
                key={act.id}
                className="rounded-xl bg-[#F6F0FF] dark:bg-[#1E1233] border border-[#6246FF]/30 dark:border-[#332052] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[12px] font-bold px-2 py-0.5 rounded-full ${
                        act.undone
                          ? 'bg-[#FF9422]/25 text-[#8A4400] dark:text-[#FF9422]'
                          : act.succeeded
                            ? 'bg-[#00C49A]/25 text-[#045E48] dark:text-[#C8FF2E]'
                            : 'bg-[#FF3D7F]/20 text-[#B9124E] dark:text-[#FF85AE]'
                      }`}
                    >
                      {act.undone ? 'Undone' : act.succeeded ? 'Verified Healthy' : 'Verification Failed'}
                    </span>
                    <span className="font-bold text-[15px] text-[#12091E] dark:text-[#F6F0FF]">
                      {act.title}
                    </span>
                  </div>
                  <div className="text-[13px] text-[#2E1D47] dark:text-[#D6C8F0]">
                    {act.verificationMessage} · By {act.executedBy}
                  </div>
                </div>

                {!act.undone && (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => onUndoAction(act.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#160C24] hover:bg-[#2E1D47] text-[#FF9422] border border-[#FF9422]/50 text-[13px] font-bold shrink-0"
                  >
                    <Undo2 className="w-4 h-4" />
                    <span>Undo Action</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Human Approval Confirmation Modal */}
      {confirmFix && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="approve-modal-title"
          className="fixed inset-0 z-50 bg-[#090512]/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-lg rounded-2xl bg-[#160C24] text-[#F6F0FF] border-2 border-[#C8FF2E]/70 shadow-2xl p-6 space-y-5"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FF9422]/20 border border-[#FF9422]/50 flex items-center justify-center shrink-0">
                <AlertOctagon className="w-5 h-5 text-[#FF9422]" />
              </div>
              <div>
                <h3 id="approve-modal-title" className="font-display font-bold text-lg">
                  Confirm Simulated Infrastructure Change
                </h3>
                <p className="text-[13px] text-[#D6C8F0]">
                  Human approval required before modifying simulated cluster state.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#0D0617] border border-[#332052] p-4 space-y-2 text-[14px]">
              <div className="font-bold text-[#C8FF2E]">{confirmFix.title}</div>
              <div>{confirmFix.changeSummary}</div>
              <div className="pt-2 border-t border-[#332052] flex flex-wrap gap-4 text-[13px] text-[#00E5FF]">
                <span>Est. Recovery: {confirmFix.estimatedRecoverySec}s</span>
                <span>Extra Cost: +${confirmFix.extraCostPerHourUsd.toFixed(2)}/hr</span>
                <span>Risk Score: {confirmFix.riskScore}/100</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmFix(null)}
                className="px-4 py-2.5 rounded-xl bg-[#2E1D47] hover:bg-[#3d285d] text-[#F6F0FF] text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => {
                  const id = confirmFix.id;
                  setConfirmFix(null);
                  onExecuteFix(id);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#C8FF2E] hover:bg-[#d8ff66] text-[#12091E] text-sm font-extrabold shadow-[0_0_20px_rgba(200,255,46,0.4)]"
              >
                {actionLoading ? 'Executing...' : 'Approve & Execute Fix'}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Reject Confirmation Modal */}
      {rejectModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-modal-title"
          className="fixed inset-0 z-50 bg-[#090512]/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#160C24] text-[#F6F0FF] border-2 border-[#FF3D7F] shadow-2xl p-6 space-y-4">
            <h3 id="reject-modal-title" className="font-display font-bold text-lg">
              Reject Automated Remediation
            </h3>
            <p className="text-[14px] text-[#D6C8F0]">
              Record why automated fixes were declined so the audit log and AI feedback history stay accurate.
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Optional reason (e.g., escalating to manual database trace)..."
              className="w-full rounded-xl bg-[#0D0617] border border-[#332052] p-3 text-sm text-[#F6F0FF] focus:outline-none focus:border-[#FF3D7F]"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#2E1D47] text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onRejectFix(rejectReason);
                  setRejectReason('');
                  setRejectModalOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-[#FF3D7F] hover:bg-[#e52a6b] text-white text-sm font-bold"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
