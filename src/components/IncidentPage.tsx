import React, { useState } from 'react';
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

  if (!incident) {
    return (
      <div className="rounded-3xl bg-[#FAF6EE] dark:bg-[#14171C] border border-[#D9C7A3]/70 dark:border-[#262B34] p-8 sm:p-12 text-center max-w-2xl mx-auto mt-6 space-y-5 shadow-sm">
        <div className="w-16 h-16 rounded-2xl bg-[#14171C] dark:bg-[#1B1F26] border border-[#3D8BFF]/40 text-[#2FD38C] flex items-center justify-center mx-auto shadow-[0_0_24px_rgba(31,111,255,0.2)]">
          <ShieldCheck className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display font-bold text-2xl text-[#0E1013] dark:text-[#FAF6EE]">
            No Active Infrastructure Incident
          </h1>
          <p className="text-[15px] text-[#262B34]/80 dark:text-[#D9C7A3]/85 max-w-md mx-auto">
            All 6 simulated hospital IT services are operating normally. Start the Main Database Delay demo or inject a fault from Chaos Lab to inspect the self-healing workflow.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onRunMainDemo}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1F6FFF] hover:bg-[#0A52E0] text-white text-sm font-semibold shadow"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Run Main Demo (DB Delay)</span>
          </button>
          <button
            type="button"
            onClick={onGoToDashboard}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E8DCC4] dark:bg-[#1B1F26] text-[#0E1013] dark:text-[#FAF6EE] text-sm font-semibold"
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
    Critical: 'bg-[#FF4D5E]/15 text-[#FF4D5E] border-[#FF4D5E]/40',
    High: 'bg-[#F5B544]/15 text-[#D97706] dark:text-[#F5B544] border-[#F5B544]/40',
    Medium: 'bg-[#3D8BFF]/15 text-[#1F6FFF] dark:text-[#3D8BFF] border-[#3D8BFF]/40',
    Low: 'bg-[#2FD38C]/15 text-[#0D8A57] dark:text-[#2FD38C] border-[#2FD38C]/40',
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
            <span className="font-mono-tabular text-[13px] font-bold text-[#1F6FFF] dark:text-[#3D8BFF]">
              {incident.id}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[12px] font-bold border ${
                urgencyColors[incident.urgency] ?? urgencyColors.Medium
              }`}
            >
              {incident.urgency} Urgency
            </span>
            <span className="text-[13px] text-[#262B34]/75 dark:text-[#D9C7A3]/80">
              Started {new Date(incident.startedAt).toLocaleTimeString()}
            </span>
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-[28px] text-[#0E1013] dark:text-[#FAF6EE]">
            {incident.title}
          </h1>
          <p className="text-[14px] text-[#262B34]/85 dark:text-[#D9C7A3]">
            {incident.urgencyReason}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {diag && (
            <button
              type="button"
              onClick={() => onSpeakText(`${diag.plainLanguageCause}. ${diag.urgencyReason}`)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#14171C] text-[#FAF6EE] border border-[#262B34] hover:border-[#3D8BFF] text-sm font-medium"
            >
              <Volume2 className="w-4 h-4 text-[#3D8BFF]" />
              <span>Speak Diagnosis</span>
            </button>
          )}
          <button
            type="button"
            onClick={onResetHealthy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E8DCC4] dark:bg-[#1B1F26] text-[#0E1013] dark:text-[#FAF6EE] text-sm font-semibold"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Simulation</span>
          </button>
        </div>
      </div>

      {/* Recovery Celebration Banner */}
      {incident.status === 'resolved' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-2xl bg-[#0E1013] border-2 border-[#2FD38C] text-[#FAF6EE] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_0_32px_rgba(47,211,140,0.25)]"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[#2FD38C]/20 border border-[#2FD38C] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6 text-[#2FD38C]" />
            </div>
            <div>
              <div className="font-display font-bold text-lg text-[#2FD38C]">
                Recovery Verified · All Services Nominal
              </div>
              <div className="text-[14px] text-[#E8DCC4]">
                {incident.outcome} — Saved to Incident History for future AI pattern matching.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToHistory}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1F6FFF] hover:bg-[#3D8BFF] text-white text-sm font-semibold shrink-0"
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
          className="rounded-2xl bg-[#FF4D5E]/15 border border-[#FF4D5E]/50 p-4 flex items-start gap-3 text-[#8E111E] dark:text-[#FF8A95]"
        >
          <AlertTriangle className="w-5 h-5 text-[#FF4D5E] shrink-0 mt-0.5" />
          <div className="text-[14px] font-medium">{incident.lastFailedFixMessage}</div>
        </div>
      )}

      {/* Core Flow Timeline + AI Diagnosis Card */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Vertical Core-Flow Timeline */}
        <section className="xl:col-span-5 rounded-2xl bg-[#FAF6EE] dark:bg-[#14171C] border border-[#D9C7A3]/70 dark:border-[#262B34] p-5 sm:p-6 shadow-sm">
          <h2 className="font-display font-bold text-lg text-[#0E1013] dark:text-[#FAF6EE] mb-4">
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
                        ? 'bg-[#2FD38C]/20 border-[#2FD38C] text-[#0D8A57] dark:text-[#2FD38C]'
                        : isFailed
                          ? 'bg-[#FF4D5E]/20 border-[#FF4D5E] text-[#FF4D5E]'
                          : isActive
                            ? 'bg-[#1F6FFF] border-[#3D8BFF] text-white shadow-[0_0_12px_rgba(31,111,255,0.5)]'
                            : 'bg-[#E8DCC4]/60 dark:bg-[#1B1F26] border-[#C4AB7E]/40 dark:border-[#262B34] text-[#262B34]/60 dark:text-[#D9C7A3]/50'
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
                  <div className="flex-1 min-w-0 pb-2 border-b border-[#D9C7A3]/40 dark:border-[#262B34] last:border-b-0">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[14px] font-semibold ${
                          isFailed
                            ? 'text-[#FF4D5E]'
                            : isActive
                              ? 'text-[#1F6FFF] dark:text-[#3D8BFF]'
                              : 'text-[#0E1013] dark:text-[#FAF6EE]'
                        }`}
                      >
                        {step.label}
                      </span>
                      {step.timestamp && (
                        <span className="font-mono-tabular text-[11px] text-[#262B34]/65 dark:text-[#D9C7A3]/65 shrink-0">
                          {new Date(step.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                    <p className="text-[13px] text-[#262B34]/75 dark:text-[#D9C7A3]/80">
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
          {/* AI Diagnosis Card (Charcoal Contrast Panel) */}
          {diag && (
            <section className="rounded-2xl bg-[#14171C] text-[#FAF6EE] border border-[#262B34] p-5 sm:p-6 shadow-md space-y-5">
              {diag.fallbackNotice && (
                <div className="px-3.5 py-2 rounded-xl bg-[#F5B544]/15 border border-[#F5B544]/40 text-[#F5B544] text-[13px] font-medium">
                  {diag.fallbackNotice}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-[12px] uppercase tracking-wider text-[#3D8BFF] font-bold">
                    <span>
                      {diag.source === 'gemini' ? 'Gemini AI Diagnosis' : 'Rule-Based Fallback Diagnosis'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#D9C7A3]">Root Cause: {diag.rootCauseServiceName}</span>
                  </div>
                  <h2 className="font-display font-bold text-xl text-[#FAF6EE]">
                    {diag.plainLanguageCause}
                  </h2>
                </div>

                {/* Circular Confidence Meter */}
                <div className="flex items-center gap-3 shrink-0 bg-[#0E1013] border border-[#262B34] rounded-2xl px-4 py-2.5">
                  <div className="relative w-20 h-20 flex items-center justify-center">
                    <svg width="80" height="80" viewBox="0 0 80 80" className="-rotate-90" aria-hidden="true">
                      <circle
                        cx="40"
                        cy="40"
                        r={radius}
                        fill="none"
                        stroke="#262B34"
                        strokeWidth="6"
                      />
                      <circle
                        cx="40"
                        cy="40"
                        r={radius}
                        fill="none"
                        stroke={diag.uncertain ? '#F5B544' : '#3D8BFF'}
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeOffset}
                      />
                    </svg>
                    <span className="absolute font-mono-tabular font-bold text-[15px] text-[#FAF6EE]">
                      {confidence}%
                    </span>
                  </div>
                  <div className="text-[12px] text-[#D9C7A3]">
                    <div className="font-semibold text-[#FAF6EE]">Confidence</div>
                    <div>{diag.uncertain ? 'Inconclusive' : 'Verified match'}</div>
                  </div>
                </div>
              </div>

              <p className="text-[14px] text-[#E8DCC4]/90 leading-relaxed">
                {diag.summary}
              </p>

              {/* "Why?" Simpler Words Toggle + Feedback */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSimpleWhy((s) => !s)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1F6FFF]/20 hover:bg-[#1F6FFF]/30 border border-[#3D8BFF]/50 text-[#FAF6EE] text-[13px] font-semibold"
                  >
                    <HelpCircle className="w-4 h-4 text-[#3D8BFF]" />
                    <span>{showSimpleWhy ? 'Hide Simple Explanation' : 'Why? (Explain Simply)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSpeakText(showSimpleWhy ? diag.simplerExplanation : diag.plainLanguageCause)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1B1F26] hover:bg-[#262B34] border border-[#262B34] text-[13px] text-[#D9C7A3]"
                  >
                    <Volume2 className="w-4 h-4 text-[#3D8BFF]" />
                    <span>Read Aloud</span>
                  </button>
                </div>

                {/* Diagnosis Thumbs Up / Down Learning Feedback */}
                <div className="flex items-center gap-2 text-[13px] text-[#D9C7A3]">
                  <span>Helpful diagnosis?</span>
                  <button
                    type="button"
                    onClick={() => onSubmitFeedback(incident.id, { diagnosisVote: 'up' })}
                    className={`p-1.5 rounded-lg border ${
                      incident.feedback?.diagnosisVote === 'up'
                        ? 'bg-[#2FD38C]/20 border-[#2FD38C] text-[#2FD38C]'
                        : 'bg-[#1B1F26] border-[#262B34] hover:border-[#3D8BFF]'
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
                        ? 'bg-[#FF4D5E]/20 border-[#FF4D5E] text-[#FF4D5E]'
                        : 'bg-[#1B1F26] border-[#262B34] hover:border-[#3D8BFF]'
                    }`}
                    aria-label="Thumbs down diagnosis"
                  >
                    <ThumbsDown className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {showSimpleWhy && (
                <div className="rounded-xl bg-[#0E1013] border border-[#3D8BFF]/40 p-4 text-[14px] text-[#FAF6EE] leading-relaxed">
                  <div className="text-[12px] font-bold uppercase tracking-wider text-[#3D8BFF] mb-1">
                    Plain-Words Explanation
                  </div>
                  {diag.simplerExplanation}
                </div>
              )}

              {/* Similar Past Incidents Learning Links */}
              {diag.similarIncidentIds && diag.similarIncidentIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#D9C7A3]">
                  <span>Similar past incidents used in context:</span>
                  {diag.similarIncidentIds.map((simId) => (
                    <button
                      key={simId}
                      type="button"
                      onClick={onGoToHistory}
                      className="font-mono-tabular text-[#3D8BFF] hover:underline font-semibold"
                    >
                      {simId}
                    </button>
                  ))}
                </div>
              )}

              {/* Uncertainty Checklist (Unknown Anomaly) */}
              {diag.uncertain && (
                <div className="rounded-xl bg-[#F5B544]/10 border border-[#F5B544]/40 p-4 space-y-3">
                  <div className="flex items-center gap-2 font-display font-bold text-[#F5B544]">
                    <ShieldAlert className="w-5 h-5" />
                    <span>Insufficient Evidence — Human Investigation Required</span>
                  </div>
                  <p className="text-[14px] text-[#E8DCC4]">
                    Sentinel intentionally avoids guessing remediation when telemetry signals conflict. Check these areas manually:
                  </p>
                  <ul className="space-y-1.5 text-[14px] text-[#FAF6EE] list-disc pl-5">
                    {diag.investigationSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* Alert Grouping Panel */}
          {incident.groupedAlerts.length > 0 && (
            <section className="rounded-2xl bg-[#FAF6EE] dark:bg-[#14171C] border border-[#D9C7A3]/70 dark:border-[#262B34] p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#1F6FFF] dark:text-[#3D8BFF]" />
                  <h2 className="font-display font-bold text-base text-[#0E1013] dark:text-[#FAF6EE]">
                    Alert Grouping ({incident.groupedAlerts.length} correlated alerts)
                  </h2>
                </div>
                <span className="text-[13px] font-medium text-[#262B34]/80 dark:text-[#D9C7A3]">
                  Shared root cause: {diag?.rootCauseServiceName ?? incident.rootCauseServiceId}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {incident.groupedAlerts.map((alt) => (
                  <div
                    key={alt.id}
                    className="rounded-xl bg-[#F3EBDC] dark:bg-[#1B1F26] border border-[#D9C7A3]/60 dark:border-[#262B34] p-3"
                  >
                    <div className="flex items-center justify-between gap-2 text-[13px] font-bold text-[#0E1013] dark:text-[#FAF6EE]">
                      <span className="truncate">{alt.serviceName}</span>
                      <span className="text-[11px] text-[#FF4D5E]">{alt.severity}</span>
                    </div>
                    <div className="text-[13px] text-[#262B34]/85 dark:text-[#E8DCC4] mt-0.5">
                      {alt.title}
                    </div>
                    <div className="font-mono-tabular text-[12px] text-[#262B34]/70 dark:text-[#D9C7A3]/80 mt-1">
                      {alt.metricSummary}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Terminal-Style Evidence Box */}
          <section className="rounded-2xl bg-[#0E1013] text-[#FAF6EE] border border-[#262B34] p-5 shadow-md space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-[#FAF6EE]">
                <Terminal className="w-4 h-4 text-[#3D8BFF]" />
                <span>Collected Evidence (Logs & Metric Snapshot)</span>
              </div>
              <span className="font-mono-tabular text-[12px] text-[#D9C7A3]/70">
                {incident.evidenceLogs.length} log entries
              </span>
            </div>
            <div className="rounded-xl bg-[#14171C] border border-[#262B34] p-3.5 font-mono-tabular text-[12px] space-y-2 max-h-56 overflow-y-auto">
              {incident.evidenceLogs.map((log) => {
                const lvlColor =
                  log.level === 'FATAL' || log.level === 'ERROR'
                    ? 'text-[#FF4D5E]'
                    : log.level === 'WARN'
                      ? 'text-[#F5B544]'
                      : 'text-[#2FD38C]';
                return (
                  <div key={log.id} className="leading-relaxed">
                    <span className="text-[#C4AB7E]">
                      {new Date(log.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </span>{' '}
                    <span className={`font-bold ${lvlColor}`}>[{log.level}]</span>{' '}
                    <span className="text-[#3D8BFF]">{log.serviceName}:</span>{' '}
                    <span className="text-[#FAF6EE]">{log.message}</span>
                  </div>
                );
              })}
              {diag?.evidenceSummary.map((ev, i) => (
                <div key={`sum-${i}`} className="text-[#D9C7A3] border-t border-[#262B34] pt-1.5">
                  • {ev}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Fix Comparison Section (when AI has proposals and incident not yet resolved) */}
      {diag && !diag.uncertain && diag.fixOptions.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-xl text-[#0E1013] dark:text-[#FAF6EE]">
                Proposed Remediation Options
              </h2>
              <p className="text-[14px] text-[#262B34]/80 dark:text-[#D9C7A3]/85">
                Compare benefit, risk, recovery speed, and hourly cloud cost before approving.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* "What if?" Dry-Run Preview Toggle */}
              <button
                type="button"
                onClick={() => setWhatIfMode((w) => !w)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-semibold transition-colors ${
                  whatIfMode
                    ? 'bg-[#1F6FFF] border-[#3D8BFF] text-white'
                    : 'bg-[#FAF6EE] dark:bg-[#14171C] border-[#D9C7A3] dark:border-[#262B34] text-[#0E1013] dark:text-[#FAF6EE]'
                }`}
              >
                <Eye className="w-4 h-4" />
                <span>{whatIfMode ? 'What-If Mode: ON' : 'What if? Preview'}</span>
              </button>

              {incident.status !== 'resolved' && (
                <button
                  type="button"
                  onClick={() => setRejectModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FF4D5E]/15 hover:bg-[#FF4D5E]/25 border border-[#FF4D5E]/40 text-[#C81E2E] dark:text-[#FF4D5E] text-sm font-semibold"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Reject All Fixes</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {diag.fixOptions.map((fix) => (
              <article
                key={fix.id}
                className={`rounded-2xl p-5 flex flex-col justify-between gap-4 border transition-all ${
                  fix.recommended
                    ? 'bg-[#14171C] text-[#FAF6EE] border-[#3D8BFF] shadow-[0_10px_30px_rgba(31,111,255,0.22)]'
                    : 'bg-[#FAF6EE] dark:bg-[#14171C] text-[#0E1013] dark:text-[#FAF6EE] border-[#D9C7A3]/80 dark:border-[#262B34]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    {fix.recommended ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#1F6FFF] text-white text-[12px] font-bold">
                        Recommended
                      </span>
                    ) : (
                      <span className="text-[12px] font-semibold text-[#C4AB7E]">Alternative Option</span>
                    )}
                    <span className="inline-flex items-center gap-1 font-mono-tabular text-[12px] font-semibold text-[#3D8BFF]">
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
                        ? 'text-[#E8DCC4]/90'
                        : 'text-[#262B34]/85 dark:text-[#D9C7A3]/85'
                    }`}
                  >
                    {fix.description}
                  </p>

                  {/* Benefit & Risk Bars */}
                  <div className="space-y-2.5 pt-1">
                    <div>
                      <div className="flex justify-between text-[12px] mb-1">
                        <span className="font-medium text-[#2FD38C]">Benefit</span>
                        <span className="font-mono-tabular">{fix.benefitScore}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#262B34]/20 dark:bg-[#262B34] overflow-hidden">
                        <div
                          className="h-full bg-[#2FD38C] rounded-full"
                          style={{ width: `${fix.benefitScore}%` }}
                        />
                      </div>
                      <div className="text-[12px] opacity-85 mt-1">{fix.benefit}</div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[12px] mb-1">
                        <span className="font-medium text-[#F5B544]">Risk</span>
                        <span className="font-mono-tabular">{fix.riskScore}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#262B34]/20 dark:bg-[#262B34] overflow-hidden">
                        <div
                          className="h-full bg-[#F5B544] rounded-full"
                          style={{ width: `${fix.riskScore}%` }}
                        />
                      </div>
                      <div className="text-[12px] opacity-85 mt-1">{fix.risk}</div>
                    </div>
                  </div>

                  {/* What-If Prediction Panel */}
                  {whatIfMode && (
                    <div className="rounded-xl bg-[#1F6FFF]/15 border border-[#3D8BFF]/45 p-3 text-[13px]">
                      <div className="text-[11px] uppercase tracking-wider font-bold text-[#3D8BFF] mb-1">
                        What-If Dry Run Simulation
                      </div>
                      {fix.predictedOutcome}
                    </div>
                  )}
                </div>

                <div className="space-y-3 pt-2 border-t border-current/10">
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
                    className={`w-full py-2.5 px-4 rounded-xl text-sm font-semibold transition-all disabled:opacity-45 ${
                      fix.recommended
                        ? 'bg-[#1F6FFF] hover:bg-[#3D8BFF] text-white shadow-[0_0_18px_rgba(31,111,255,0.4)]'
                        : 'bg-[#0E1013] dark:bg-[#262B34] hover:bg-[#1B1F26] text-[#FAF6EE]'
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
            ))}
          </div>
        </section>
      )}

      {/* Executed Actions & Undo History */}
      {incident.executedActions.length > 0 && (
        <section className="rounded-2xl bg-[#FAF6EE] dark:bg-[#14171C] border border-[#D9C7A3]/70 dark:border-[#262B34] p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-bold text-lg text-[#0E1013] dark:text-[#FAF6EE]">
              Executed Actions & Undo Controls
            </h2>
            <div className="flex items-center gap-2 text-[13px]">
              <span>Was this fix effective?</span>
              <button
                type="button"
                onClick={() => onSubmitFeedback(incident.id, { fixVote: 'up' })}
                className={`p-1.5 rounded-lg border ${
                  incident.feedback?.fixVote === 'up'
                    ? 'bg-[#2FD38C]/20 border-[#2FD38C] text-[#0D8A57] dark:text-[#2FD38C]'
                    : 'border-[#D9C7A3] dark:border-[#262B34]'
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
                    ? 'bg-[#FF4D5E]/20 border-[#FF4D5E] text-[#FF4D5E]'
                    : 'border-[#D9C7A3] dark:border-[#262B34]'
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
                className="rounded-xl bg-[#F3EBDC] dark:bg-[#1B1F26] border border-[#D9C7A3]/60 dark:border-[#262B34] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[12px] font-bold px-2 py-0.5 rounded-full ${
                        act.undone
                          ? 'bg-[#C4AB7E]/30 text-[#262B34] dark:text-[#D9C7A3]'
                          : act.succeeded
                            ? 'bg-[#2FD38C]/20 text-[#0D8A57] dark:text-[#2FD38C]'
                            : 'bg-[#FF4D5E]/20 text-[#FF4D5E]'
                      }`}
                    >
                      {act.undone ? 'Undone' : act.succeeded ? 'Verified Healthy' : 'Verification Failed'}
                    </span>
                    <span className="font-semibold text-[15px] text-[#0E1013] dark:text-[#FAF6EE]">
                      {act.title}
                    </span>
                  </div>
                  <div className="text-[13px] text-[#262B34]/80 dark:text-[#D9C7A3]">
                    {act.verificationMessage} · By {act.executedBy}
                  </div>
                </div>

                {!act.undone && (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => onUndoAction(act.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#14171C] hover:bg-[#262B34] text-[#FAF6EE] text-[13px] font-semibold shrink-0"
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

      {/* Human Approval Confirmation Modal (Blurred Backdrop) */}
      {confirmFix && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="approve-modal-title"
          className="fixed inset-0 z-50 bg-[#0E1013]/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-lg rounded-2xl bg-[#14171C] text-[#FAF6EE] border border-[#3D8BFF]/50 shadow-2xl p-6 space-y-5"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F5B544]/20 border border-[#F5B544]/40 flex items-center justify-center shrink-0">
                <AlertOctagon className="w-5 h-5 text-[#F5B544]" />
              </div>
              <div>
                <h3 id="approve-modal-title" className="font-display font-bold text-lg">
                  Confirm Simulated Infrastructure Change
                </h3>
                <p className="text-[13px] text-[#D9C7A3]">
                  Human approval required before modifying simulated cluster state.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#0E1013] border border-[#262B34] p-4 space-y-2 text-[14px]">
              <div className="font-bold text-[#3D8BFF]">{confirmFix.title}</div>
              <div>{confirmFix.changeSummary}</div>
              <div className="pt-2 border-t border-[#262B34] flex flex-wrap gap-4 text-[13px] text-[#D9C7A3]">
                <span>Est. Recovery: {confirmFix.estimatedRecoverySec}s</span>
                <span>Extra Cost: +${confirmFix.extraCostPerHourUsd.toFixed(2)}/hr</span>
                <span>Risk Score: {confirmFix.riskScore}/100</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmFix(null)}
                className="px-4 py-2.5 rounded-xl bg-[#262B34] hover:bg-[#333a46] text-[#FAF6EE] text-sm font-medium"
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
                className="px-5 py-2.5 rounded-xl bg-[#1F6FFF] hover:bg-[#3D8BFF] text-white text-sm font-semibold shadow-[0_0_20px_rgba(31,111,255,0.45)]"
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
          className="fixed inset-0 z-50 bg-[#0E1013]/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#14171C] text-[#FAF6EE] border border-[#262B34] shadow-2xl p-6 space-y-4">
            <h3 id="reject-modal-title" className="font-display font-bold text-lg">
              Reject Automated Remediation
            </h3>
            <p className="text-[14px] text-[#D9C7A3]">
              Record why automated fixes were declined so the audit log and AI feedback history stay accurate.
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Optional reason (e.g., escalating to manual database trace)..."
              className="w-full rounded-xl bg-[#0E1013] border border-[#262B34] p-3 text-sm text-[#FAF6EE] focus:outline-none focus:border-[#3D8BFF]"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#262B34] text-sm font-medium"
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
                className="px-4 py-2 rounded-xl bg-[#FF4D5E] hover:bg-[#e53e4e] text-white text-sm font-semibold"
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
