import React, { useState } from 'react';
import {
  ArrowRight,
  Bot,
  Cloud,
  Cpu,
  Database,
  DollarSign,
  Lock,
  ShieldCheck,
  Terminal,
  UserCheck,
} from 'lucide-react';

const PIPELINE_STAGES = [
  {
    id: 'sim',
    title: '1. Simulated Services',
    short: '6 Hospital IT Nodes',
    detail:
      'Synthetic telemetry generator simulates Web App, API, Database, Auth, Notification, and Network Gateway every 1.5s without touching any real clinical systems.',
  },
  {
    id: 'collector',
    title: '2. Metrics & Log Collector',
    short: '1.5s Rolling Buffer',
    detail:
      'Captures latency, CPU, RAM, error rate, and structured INFO/WARN/ERROR/FATAL event logs in memory.',
  },
  {
    id: 'detector',
    title: '3. Anomaly Detector',
    short: 'Alert Grouping',
    detail:
      'Detects SLA threshold breaches and correlates cascading downstream alerts to a shared upstream root cause.',
  },
  {
    id: 'llm',
    title: '4. LLM Diagnosis',
    short: 'Gemini + Fallback',
    detail:
      'Sends live metrics, logs, and past operator feedback to Gemini 4 Hydrogen via server-side structured JSON schema. Falls back to deterministic rules if unavailable.',
  },
  {
    id: 'recommend',
    title: '5. Fix Recommendation',
    short: 'Ranked Trade-offs',
    detail:
      'Produces 3 remediation options with plain-language benefit, risk, recovery time, hourly cloud cost, and What-If predictions.',
  },
  {
    id: 'approval',
    title: '6. Human Approval',
    short: 'Mandatory Gate',
    detail:
      'Operators review the change summary in a confirmation modal and explicitly Approve or Reject before execution.',
  },
  {
    id: 'executor',
    title: '7. Remediation Executor',
    short: 'Reversible Actions',
    detail:
      'Executes failover, scaling, restart, cache flush, or rollback on the simulation cluster with full Undo tracking.',
  },
  {
    id: 'verifier',
    title: '8. Recovery Verifier',
    short: 'Post-Fix Health Check',
    detail:
      'Confirms service metrics returned to nominal baseline. If ineffective, flags failure clearly and suggests the next option.',
  },
  {
    id: 'history',
    title: '9. History & Learning DB',
    short: 'Persistent Store',
    detail:
      'Writes incident records, MTTR, audit trails, and thumbs up/down feedback to JSON storage to inform future AI prompts.',
  },
];

export const ArchitecturePage: React.FC = () => {
  const [selectedStage, setSelectedStage] = useState(PIPELINE_STAGES[3]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display font-bold text-3xl text-[#0E1013] dark:text-[#FAF6EE]">
          System Architecture & AI Design
        </h1>
        <p className="text-[15px] text-[#262B34]/80 dark:text-[#D9C7A3]/85 max-w-3xl">
          End-to-end self-healing data flow, safety guardrails, cloud deployment topology, and estimated operational costs.
        </p>
      </div>

      {/* Interactive 9-Stage Data Flow Diagram */}
      <section className="rounded-3xl bg-[#14171C] text-[#FAF6EE] border border-[#262B34] p-6 sm:p-7 shadow-lg space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-xl">Closed-Loop Data Flow Diagram</h2>
            <p className="text-[13px] text-[#D9C7A3]/80">
              Click any pipeline stage to inspect inputs, outputs, and safety guarantees.
            </p>
          </div>
          <span className="font-mono-tabular text-[12px] text-[#3D8BFF]">9-Stage Pipeline</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {PIPELINE_STAGES.map((stage, idx) => {
            const active = selectedStage.id === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setSelectedStage(stage)}
                className={`text-left rounded-2xl p-4 border transition-all flex items-center justify-between gap-3 ${
                  active
                    ? 'bg-[#1F6FFF]/20 border-[#3D8BFF] shadow-[0_0_20px_rgba(31,111,255,0.25)]'
                    : 'bg-[#1B1F26] border-[#262B34] hover:border-[#3D8BFF]/60'
                }`}
              >
                <div>
                  <div className="font-display font-bold text-sm text-[#FAF6EE]">{stage.title}</div>
                  <div className="text-[12px] text-[#D9C7A3]/85 mt-0.5">{stage.short}</div>
                </div>
                {idx < PIPELINE_STAGES.length - 1 && (
                  <ArrowRight className="w-4 h-4 text-[#3D8BFF] shrink-0 hidden sm:block" />
                )}
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl bg-[#0E1013] border border-[#3D8BFF]/40 p-5 space-y-1.5">
          <div className="text-[12px] uppercase tracking-wider font-bold text-[#3D8BFF]">
            Selected Stage Detail
          </div>
          <div className="font-display font-bold text-lg text-[#FAF6EE]">
            {selectedStage.title}
          </div>
          <p className="text-[14px] text-[#E8DCC4]/90 leading-relaxed">{selectedStage.detail}</p>
        </div>
      </section>

      {/* How the AI Works + AI Safety Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl bg-[#FAF6EE] dark:bg-[#14171C] border border-[#D9C7A3]/70 dark:border-[#262B34] p-6 space-y-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#14171C] text-[#3D8BFF] flex items-center justify-center">
              <Bot className="w-5 h-5" />
            </div>
            <h2 className="font-display font-bold text-xl text-[#0E1013] dark:text-[#FAF6EE]">
              How the AI Works
            </h2>
          </div>
          <ul className="space-y-3 text-[14px] text-[#262B34]/90 dark:text-[#E8DCC4]">
            <li>
              <strong className="text-[#0E1013] dark:text-[#FAF6EE]">Structured JSON Reasoning:</strong>{' '}
              The Express backend invokes Gemini with a strict JSON schema (`responseSchema`) containing confidence, urgency, root cause service, evidence lines, and 3 ranked fix options.
            </li>
            <li>
              <strong className="text-[#0E1013] dark:text-[#FAF6EE]">Memory & Feedback Loop:</strong>{' '}
              Recent resolved incidents and thumbs-up/down operator votes are injected into the prompt so future diagnoses reference similar past cases.
            </li>
            <li>
              <strong className="text-[#0E1013] dark:text-[#FAF6EE]">Multilingual Generation:</strong>{' '}
              Selected language (`en`, `ta`, `hi`, `te`, `ml`, `kn`) instructs the AI to write diagnosis summaries, simple analogies, and chat replies directly in that script.
            </li>
            <li>
              <strong className="text-[#0E1013] dark:text-[#FAF6EE]">Zero-Downtime Fallback:</strong>{' '}
              If `GEMINI_API_KEY` is missing, rate-limited, or `SIMULATE_AI_FAILURE=true`, a deterministic rule engine generates structured diagnoses and localized explanations automatically.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl bg-[#FAF6EE] dark:bg-[#14171C] border border-[#D9C7A3]/70 dark:border-[#262B34] p-6 space-y-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#14171C] text-[#2FD38C] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h2 className="font-display font-bold text-xl text-[#0E1013] dark:text-[#FAF6EE]">
              AI Safety & Clinical Boundary
            </h2>
          </div>
          <ul className="space-y-3 text-[14px] text-[#262B34]/90 dark:text-[#E8DCC4]">
            <li className="flex items-start gap-2.5">
              <UserCheck className="w-4 h-4 text-[#1F6FFF] shrink-0 mt-1" />
              <span>
                <strong className="text-[#0E1013] dark:text-[#FAF6EE]">Human-in-the-Loop Gate:</strong>{' '}
                No restart, replica failover, or scaling action runs autonomously without an explicit Approve click and modal review.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-[#1F6FFF] shrink-0 mt-1" />
              <span>
                <strong className="text-[#0E1013] dark:text-[#FAF6EE]">Uncertainty Refusal:</strong>{' '}
                When telemetry evidence is weak or contradictory (Scenario 5), the AI refuses to guess and outputs an inspection checklist instead of fix buttons.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Terminal className="w-4 h-4 text-[#1F6FFF] shrink-0 mt-1" />
              <span>
                <strong className="text-[#0E1013] dark:text-[#FAF6EE]">Strict IT Infrastructure Scope:</strong>{' '}
                Never connects to real EHR/EMR databases, real patient records, or clinical diagnostic workflows.
              </span>
            </li>
          </ul>
        </section>
      </div>

      {/* Cloud Design, Scaling & Cost Estimate */}
      <section className="rounded-2xl bg-[#14171C] text-[#FAF6EE] border border-[#262B34] p-6 space-y-5 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Cloud className="w-6 h-6 text-[#3D8BFF]" />
            <div>
              <h2 className="font-display font-bold text-xl">
                Cloud Design, Auto-Scaling & Estimated Cost
              </h2>
              <p className="text-[13px] text-[#D9C7A3]/80">
                Single-container full-stack deployment built for Google Cloud Run or Render
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono-tabular text-sm font-bold text-[#2FD38C]">
            <DollarSign className="w-4 h-4" />
            ~$18 – $42 / month (Demo Tier)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl bg-[#1B1F26] border border-[#262B34] p-4 space-y-2">
            <div className="flex items-center gap-2 font-bold text-[#3D8BFF] text-sm">
              <Cpu className="w-4 h-4" />
              <span>Compute (Cloud Run / Render)</span>
            </div>
            <p className="text-[13px] text-[#E8DCC4]/85">
              1 vCPU, 512 MiB RAM serving both static Vite bundle and Express API on port 3000 with `/health` readiness probe.
            </p>
            <div className="font-mono-tabular text-sm font-bold text-[#FAF6EE]">~$12 – $24 / mo</div>
          </div>

          <div className="rounded-xl bg-[#1B1F26] border border-[#262B34] p-4 space-y-2">
            <div className="flex items-center gap-2 font-bold text-[#3D8BFF] text-sm">
              <Bot className="w-4 h-4" />
              <span>Gemini 4 Hydrogen API</span>
            </div>
            <p className="text-[13px] text-[#E8DCC4]/85">
              Server-side inference only on incident trigger, language switch, and Ops Assistant chat queries (~1.5k tokens/call).
            </p>
            <div className="font-mono-tabular text-sm font-bold text-[#FAF6EE]">~$4 – $12 / mo</div>
          </div>

          <div className="rounded-xl bg-[#1B1F26] border border-[#262B34] p-4 space-y-2">
            <div className="flex items-center gap-2 font-bold text-[#3D8BFF] text-sm">
              <Database className="w-4 h-4" />
              <span>Incident & Audit Persistence</span>
            </div>
            <p className="text-[13px] text-[#E8DCC4]/85">
              Atomic JSON store (`data/sentinel-store.json`) or optional SQLite volume mount for durable incident & feedback logs.
            </p>
            <div className="font-mono-tabular text-sm font-bold text-[#FAF6EE]">~$2 – $6 / mo</div>
          </div>
        </div>
      </section>
    </div>
  );
};
