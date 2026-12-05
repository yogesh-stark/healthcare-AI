import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Cpu,
  Database,
  Flame,
  Globe,
  HardDrive,
  HelpCircle,
  Lock,
  Play,
  RotateCcw,
  Server,
  ShieldAlert,
  Wifi,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  IncidentRecord,
  ScenarioId,
  ServiceId,
  SimulatedService,
  SystemSnapshot,
} from '../types/sentinel';

interface DashboardPageProps {
  snapshot: SystemSnapshot;
  loadingScenario: ScenarioId | null;
  demoWalkthroughActive: boolean;
  onDismissWalkthrough: () => void;
  onRunMainDemo: () => void;
  onTriggerScenario: (id: ScenarioId) => void;
  onResetHealthy: () => void;
  onInspectIncident: () => void;
}

const SERVICE_ICONS: Record<ServiceId, React.ComponentType<{ className?: string }>> = {
  'web-app': Globe,
  api: Server,
  database: Database,
  auth: Lock,
  notification: Bell,
  network: Wifi,
};

const SCENARIO_CARDS: Array<{
  id: ScenarioId;
  title: string;
  badge: string;
  severity: 'Critical' | 'High' | 'Medium';
  description: string;
  expectedFix: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'db-delay',
    title: 'Database Delayed',
    badge: 'Main Demo',
    severity: 'Critical',
    description:
      'Simulates storage lock contention on Database Service (1900ms+), slowing Appointment API & Web App.',
    expectedFix: 'Failover to Standby Replica',
    icon: Database,
  },
  {
    id: 'high-cpu',
    title: 'High CPU on Appointment API',
    badge: 'Compute Burst',
    severity: 'High',
    description:
      'Simulates morning check-in spike driving API worker CPU to 96% and causing booking retries.',
    expectedFix: 'Scale Up (+2 Replicas)',
    icon: Cpu,
  },
  {
    id: 'memory-leak',
    title: 'Memory Leak in Notification',
    badge: 'Heap Exhaustion',
    severity: 'Medium',
    description:
      'Simulates uncollected template buffers exhausting 95% RAM in the SMS/email reminder worker.',
    expectedFix: 'Rolling Service Restart',
    icon: HardDrive,
  },
  {
    id: 'network-failure',
    title: 'Network Gateway Failure',
    badge: 'Alert Grouping',
    severity: 'Critical',
    description:
      'Simulates 14.8% packet drops on Hospital Network Gateway triggering 5 correlated alerts at once.',
    expectedFix: 'Rolling Gateway Restart',
    icon: Wifi,
  },
  {
    id: 'unknown-anomaly',
    title: 'Unknown Anomaly',
    badge: 'AI Uncertainty Test',
    severity: 'Medium',
    description:
      'Injects weak, conflicting micro-jitter so AI refuses to guess and requests human investigation.',
    expectedFix: 'Human Inspection Checklist',
    icon: HelpCircle,
  },
];

function useCountUp(target: number): number {
  const [display, setDisplay] = useState(target);
  useEffect(() => {
    const start = display;
    const diff = target - start;
    if (diff === 0) return;
    const steps = 12;
    let step = 0;
    const id = setInterval(() => {
      step += 1;
      if (step >= steps) {
        setDisplay(target);
        clearInterval(id);
      } else {
        setDisplay(Math.round(start + (diff * step) / steps));
      }
    }, 24);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return display;
}

function getStatusStyles(status: SimulatedService['status']) {
  if (status === 'critical') {
    return {
      label: 'Critical',
      textClass: 'text-[#FF4D5E]',
      bgClass: 'bg-[#FF4D5E]/15 border-[#FF4D5E]/40',
      dotClass: 'bg-[#FF4D5E]',
      Icon: ShieldAlert,
    };
  }
  if (status === 'degraded') {
    return {
      label: 'Degraded',
      textClass: 'text-[#D97706] dark:text-[#F5B544]',
      bgClass: 'bg-[#F5B544]/15 border-[#F5B544]/40',
      dotClass: 'bg-[#F5B544]',
      Icon: AlertTriangle,
    };
  }
  return {
    label: 'Healthy',
    textClass: 'text-[#0D8A57] dark:text-[#2FD38C]',
    bgClass: 'bg-[#2FD38C]/15 border-[#2FD38C]/35',
    dotClass: 'bg-[#2FD38C]',
    Icon: CheckCircle2,
  };
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  snapshot,
  loadingScenario,
  demoWalkthroughActive,
  onDismissWalkthrough,
  onRunMainDemo,
  onTriggerScenario,
  onResetHealthy,
  onInspectIncident,
}) => {
  const animatedHealth = useCountUp(snapshot.healthScore);
  const animatedMttr = useCountUp(snapshot.mttrSeconds);

  const activeIncident: IncidentRecord | null = snapshot.activeIncident;
  const hasIncident = Boolean(activeIncident && activeIncident.status !== 'resolved');

  const combinedChartData = useMemo(() => {
    const web = snapshot.services.find((s) => s.id === 'web-app')?.history ?? [];
    const api = snapshot.services.find((s) => s.id === 'api')?.history ?? [];
    const db = snapshot.services.find((s) => s.id === 'database')?.history ?? [];
    const net = snapshot.services.find((s) => s.id === 'network')?.history ?? [];

    return web.map((pt, idx) => ({
      time: new Date(pt.timestamp).toLocaleTimeString([], {
        minute: '2-digit',
        second: '2-digit',
      }),
      webApp: pt.responseTimeMs,
      api: api[idx]?.responseTimeMs ?? 0,
      database: db[idx]?.responseTimeMs ?? 0,
      network: net[idx]?.responseTimeMs ?? 0,
    }));
  }, [snapshot.services]);

  const serviceById = useMemo(() => {
    const map = new Map<ServiceId, SimulatedService>();
    for (const s of snapshot.services) map.set(s.id, s);
    return map;
  }, [snapshot.services]);

  const healthStrokeDash = 2 * Math.PI * 26;
  const healthOffset = healthStrokeDash * (1 - snapshot.healthScore / 100);

  return (
    <div className="space-y-8">
      {/* Guided On-Screen Walkthrough Banner when Run Demo is active */}
      {demoWalkthroughActive && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl bg-[#14171C] text-[#FAF6EE] border border-[#3D8BFF]/50 p-4 sm:p-5 shadow-[0_12px_32px_rgba(31,111,255,0.2)] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="text-[12px] uppercase tracking-wider font-bold text-[#3D8BFF]">
              Guided Walkthrough · Main Database Delay Demo
            </div>
            <p className="text-sm text-[#E8DCC4]">
              {hasIncident
                ? 'Fault detected! Database Service latency spiked and cascaded to API & Web App. Open the Incident Console to inspect AI evidence and approve the safest fix.'
                : 'Simulation recovered! All 6 services returned to baseline latency and the incident record was saved for future AI learning.'}
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            {hasIncident && (
              <button
                type="button"
                onClick={onInspectIncident}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1F6FFF] hover:bg-[#0A52E0] text-white text-sm font-semibold whitespace-nowrap"
              >
                <span>Open Incident Workflow</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onDismissWalkthrough}
              className="px-3 py-2 rounded-xl bg-[#1B1F26] hover:bg-[#262B34] text-[#D9C7A3] text-sm font-medium"
            >
              Dismiss
            </button>
          </div>
        </motion.div>
      )}

      {/* Hero Banner: Charcoal to Electric Blue with soft Sand glow */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0E1013] via-[#14171C] to-[#0A52E0]/85 text-[#FAF6EE] border border-[#262B34] p-6 sm:p-8 lg:p-10 shadow-xl">
        <div
          className="pointer-events-none absolute -right-20 -bottom-24 w-80 h-80 rounded-full blur-3xl opacity-35"
          style={{ background: 'radial-gradient(circle, #F3EBDC 0%, transparent 70%)' }}
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="text-[12px] uppercase tracking-[0.08em] font-semibold text-[#D9C7A3]">
              Simulated Hospital Appointment Infrastructure · IT Operations Only
            </div>
            <h1 className="font-display font-extrabold text-[clamp(2.25rem,4.5vw,3.75rem)] leading-[1.08] tracking-[-0.02em] sentinel-brand-gradient">
              PROJECT SENTINEL
            </h1>
            <p className="text-lg sm:text-xl font-semibold text-[#FAF6EE]">
              Detect. Diagnose. Heal. Safely.
            </p>
            <p className="text-[15px] text-[#E8DCC4]/90 max-w-xl leading-relaxed">
              Watches simulated hospital scheduling services in real time, explains root causes with evidence, compares recovery options, and waits for human approval before applying any fix.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onRunMainDemo}
              disabled={loadingScenario !== null}
              className="inline-flex items-center gap-2.5 px-5 py-3 rounded-xl bg-[#1F6FFF] hover:bg-[#3D8BFF] disabled:opacity-60 text-white font-semibold text-sm shadow-[0_0_24px_rgba(31,111,255,0.5)] transition-all active:scale-95 whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{loadingScenario === 'db-delay' ? 'Running Demo...' : 'Run Demo'}</span>
            </button>

            {hasIncident && (
              <button
                type="button"
                onClick={onInspectIncident}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#FF4D5E] hover:bg-[#e53e4e] text-white font-semibold text-sm whitespace-nowrap"
              >
                <AlertTriangle className="w-4 h-4" />
                <span>Inspect Incident</span>
              </button>
            )}

            <button
              type="button"
              onClick={onResetHealthy}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#1B1F26]/90 hover:bg-[#262B34] border border-[#D9C7A3]/30 text-[#FAF6EE] font-medium text-sm whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset to Healthy</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4 KPI Cards */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Health Score with Radial Gauge */}
        <div className="rounded-2xl bg-[#FAF6EE] dark:bg-[#14171C] border border-[#D9C7A3]/60 dark:border-[#262B34] p-5 shadow-sm flex items-center justify-between gap-4">
          <div>
            <div className="text-[12px] uppercase tracking-[0.06em] font-semibold text-[#262B34]/75 dark:text-[#D9C7A3]/80">
              Health Score
            </div>
            <div className="mt-1 font-mono-tabular font-bold text-3xl text-[#0E1013] dark:text-[#FAF6EE]">
              {animatedHealth}
              <span className="text-base font-medium text-[#262B34]/70 dark:text-[#D9C7A3]">/100</span>
            </div>
            <div className="mt-1 text-[13px] text-[#262B34]/80 dark:text-[#D9C7A3]/80">
              {snapshot.healthScore >= 90 ? 'Optimal baseline' : 'Degraded cascade'}
            </div>
          </div>
          <svg width="64" height="64" viewBox="0 0 64 64" className="shrink-0 -rotate-90" aria-hidden="true">
            <circle
              cx="32"
              cy="32"
              r="26"
              fill="none"
              stroke="currentColor"
              className="text-[#E8DCC4] dark:text-[#262B34]"
              strokeWidth="6"
            />
            <circle
              cx="32"
              cy="32"
              r="26"
              fill="none"
              stroke={
                snapshot.healthScore >= 85
                  ? '#2FD38C'
                  : snapshot.healthScore >= 60
                    ? '#F5B544'
                    : '#FF4D5E'
              }
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={healthStrokeDash}
              strokeDashoffset={healthOffset}
              style={{ transition: 'stroke-dashoffset 0.4s ease' }}
            />
          </svg>
        </div>

        {/* KPI 2: Active Incidents */}
        <div className="rounded-2xl bg-[#FAF6EE] dark:bg-[#14171C] border border-[#D9C7A3]/60 dark:border-[#262B34] p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[12px] uppercase tracking-[0.06em] font-semibold text-[#262B34]/75 dark:text-[#D9C7A3]/80">
              Active Incidents
            </span>
            <Activity className={`w-4 h-4 ${hasIncident ? 'text-[#FF4D5E]' : 'text-[#2FD38C]'}`} />
          </div>
          <div className="mt-2 font-mono-tabular font-bold text-3xl text-[#0E1013] dark:text-[#FAF6EE]">
            {snapshot.activeIncidentCount}
          </div>
          <div className="mt-1 text-[13px] text-[#262B34]/80 dark:text-[#D9C7A3]/80">
            {hasIncident ? activeIncident?.urgency + ' · ' + activeIncident?.id : 'No active alerts'}
          </div>
        </div>

        {/* KPI 3: MTTR */}
        <div className="rounded-2xl bg-[#FAF6EE] dark:bg-[#14171C] border border-[#D9C7A3]/60 dark:border-[#262B34] p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[12px] uppercase tracking-[0.06em] font-semibold text-[#262B34]/75 dark:text-[#D9C7A3]/80">
              Mean Time to Recover
            </span>
            <span className="text-[12px] font-semibold text-[#1F6FFF] dark:text-[#3D8BFF]">AI-assisted</span>
          </div>
          <div className="mt-2 font-mono-tabular font-bold text-3xl text-[#0E1013] dark:text-[#FAF6EE]">
            {animatedMttr}s
          </div>
          <div className="mt-1 text-[13px] text-[#262B34]/80 dark:text-[#D9C7A3]/80">
            Across {snapshot.incidentHistoryCount} recorded demos
          </div>
        </div>

        {/* KPI 4: Simulated Uptime */}
        <div className="rounded-2xl bg-[#FAF6EE] dark:bg-[#14171C] border border-[#D9C7A3]/60 dark:border-[#262B34] p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[12px] uppercase tracking-[0.06em] font-semibold text-[#262B34]/75 dark:text-[#D9C7A3]/80">
              Simulated Uptime
            </span>
            <span className="text-[12px] font-semibold text-[#0D8A57] dark:text-[#2FD38C]">30d window</span>
          </div>
          <div className="mt-2 font-mono-tabular font-bold text-3xl text-[#0E1013] dark:text-[#FAF6EE]">
            {snapshot.uptimePercent.toFixed(2)}%
          </div>
          <div className="mt-1 text-[13px] text-[#262B34]/80 dark:text-[#D9C7A3]/80">
            6/6 simulated services monitored
          </div>
        </div>
      </section>

      {/* Dependency Map + Live Telemetry Chart (Charcoal Contrast Panels) */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Interactive Dependency Topology */}
        <div className="xl:col-span-6 rounded-2xl bg-[#14171C] text-[#FAF6EE] border border-[#262B34] p-5 sm:p-6 shadow-md flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display font-bold text-lg text-[#FAF6EE]">
                Service Dependency Map
              </h2>
              <p className="text-[13px] text-[#D9C7A3]/80">
                Live call graph showing upstream faults cascading downstream
              </p>
            </div>
            <span className="text-[12px] font-mono-tabular text-[#3D8BFF]">
              Web App → API → DB / Auth / Notify · All → Network
            </span>
          </div>

          <div className="relative rounded-xl bg-[#0E1013] border border-[#262B34] p-4 overflow-x-auto">
            <svg
              viewBox="0 0 640 310"
              className="w-full min-w-[460px] h-auto"
              role="img"
              aria-label="Simulated hospital IT service dependency graph"
            >
              {/* Connection Lines */}
              {[
                { from: 'web-app', to: 'api', x1: 320, y1: 56, x2: 320, y2: 118 },
                { from: 'api', to: 'database', x1: 280, y1: 152, x2: 120, y2: 205 },
                { from: 'api', to: 'auth', x1: 320, y1: 156, x2: 320, y2: 205 },
                { from: 'api', to: 'notification', x1: 360, y1: 152, x2: 520, y2: 205 },
                { from: 'database', to: 'network', x1: 140, y1: 242, x2: 270, y2: 275 },
                { from: 'auth', to: 'network', x1: 320, y1: 244, x2: 320, y2: 270 },
                { from: 'notification', to: 'network', x1: 500, y1: 242, x2: 370, y2: 275 },
              ].map((edge) => {
                const fromSvc = serviceById.get(edge.from as ServiceId);
                const toSvc = serviceById.get(edge.to as ServiceId);
                const isBroken =
                  fromSvc?.status === 'critical' ||
                  toSvc?.status === 'critical' ||
                  fromSvc?.status === 'degraded' ||
                  toSvc?.status === 'degraded';
                const strokeColor =
                  toSvc?.status === 'critical' || fromSvc?.status === 'critical'
                    ? '#FF4D5E'
                    : isBroken
                      ? '#F5B544'
                      : '#3D8BFF';

                return (
                  <line
                    key={`${edge.from}-${edge.to}`}
                    x1={edge.x1}
                    y1={edge.y1}
                    x2={edge.x2}
                    y2={edge.y2}
                    stroke={strokeColor}
                    strokeWidth={isBroken ? 2.6 : 1.8}
                    strokeOpacity={isBroken ? 0.95 : 0.7}
                    className="topology-flow-line"
                  />
                );
              })}

              {/* Node Cards rendered in SVG for exact coordinate alignment */}
              {[
                { id: 'web-app' as ServiceId, x: 225, y: 12, w: 190, h: 46 },
                { id: 'api' as ServiceId, x: 225, y: 112, w: 190, h: 46 },
                { id: 'database' as ServiceId, x: 25, y: 200, w: 175, h: 46 },
                { id: 'auth' as ServiceId, x: 232, y: 200, w: 175, h: 46 },
                { id: 'notification' as ServiceId, x: 440, y: 200, w: 175, h: 46 },
                { id: 'network' as ServiceId, x: 205, y: 264, w: 230, h: 42 },
              ].map((node) => {
                const svc = serviceById.get(node.id);
                const status = svc?.status ?? 'healthy';
                const borderColor =
                  status === 'critical'
                    ? '#FF4D5E'
                    : status === 'degraded'
                      ? '#F5B544'
                      : '#3D8BFF';
                const fillColor = status === 'critical' ? '#2A1216' : '#14171C';

                return (
                  <g key={node.id}>
                    {status === 'critical' && (
                      <rect
                        x={node.x - 4}
                        y={node.y - 4}
                        width={node.w + 8}
                        height={node.h + 8}
                        rx="12"
                        fill="none"
                        stroke="#FF4D5E"
                        strokeOpacity="0.45"
                        strokeWidth="2"
                      />
                    )}
                    <rect
                      x={node.x}
                      y={node.y}
                      width={node.w}
                      height={node.h}
                      rx="10"
                      fill={fillColor}
                      stroke={borderColor}
                      strokeWidth={status === 'healthy' ? 1.2 : 2}
                    />
                    <text
                      x={node.x + 12}
                      y={node.y + 19}
                      fill="#FAF6EE"
                      fontSize="12"
                      fontWeight="700"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {svc?.shortName ?? node.id}
                    </text>
                    <text
                      x={node.x + 12}
                      y={node.y + 35}
                      fill={status === 'critical' ? '#FF4D5E' : status === 'degraded' ? '#F5B544' : '#2FD38C'}
                      fontSize="11"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {svc ? `${svc.responseTimeMs}ms · ${status.toUpperCase()}` : ''}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Live Telemetry Recharts AreaChart */}
        <div className="xl:col-span-6 rounded-2xl bg-[#14171C] text-[#FAF6EE] border border-[#262B34] p-5 sm:p-6 shadow-md flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display font-bold text-lg text-[#FAF6EE]">
                Live Latency Telemetry
              </h2>
              <p className="text-[13px] text-[#D9C7A3]/80">
                Real-time response time (ms) updated every 1.5s
              </p>
            </div>
            <div className="flex items-center gap-3 text-[12px]">
              <span className="text-[#3D8BFF] font-medium">Web App</span>
              <span className="text-[#2FD38C] font-medium">API</span>
              <span className="text-[#F5B544] font-medium">Database</span>
              <span className="text-[#FF4D5E] font-medium">Network</span>
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={combinedChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="blueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3D8BFF" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#3D8BFF" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="amberFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F5B544" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#F5B544" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(232, 220, 196, 0.12)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="time"
                  stroke="#C4AB7E"
                  tick={{ fontSize: 11, fill: '#D9C7A3' }}
                  minTickGap={24}
                />
                <YAxis
                  stroke="#C4AB7E"
                  tick={{ fontSize: 11, fill: '#D9C7A3' }}
                  unit="ms"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0E1013',
                    borderColor: '#262B34',
                    borderRadius: '12px',
                    color: '#FAF6EE',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="webApp"
                  name="Web App (ms)"
                  stroke="#3D8BFF"
                  strokeWidth={2}
                  fill="url(#blueFill)"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="api"
                  name="Appointment API (ms)"
                  stroke="#2FD38C"
                  strokeWidth={2}
                  fillOpacity={0}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="database"
                  name="Database (ms)"
                  stroke="#F5B544"
                  strokeWidth={2}
                  fill="url(#amberFill)"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="network"
                  name="Network Gateway (ms)"
                  stroke="#FF4D5E"
                  strokeWidth={2}
                  fillOpacity={0}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* 6 Simulated Services Grid */}
      <section aria-label="Simulated Hospital IT Services" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-[22px] text-[#0E1013] dark:text-[#FAF6EE]">
              Simulated Hospital IT Services
            </h2>
            <p className="text-[14px] text-[#262B34]/80 dark:text-[#D9C7A3]/80">
              Live synthetic metrics across 6 dependent services
            </p>
          </div>
          <span className="text-[13px] font-mono-tabular text-[#1F6FFF] dark:text-[#3D8BFF]">
            Polling every 1.5s
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {snapshot.services.map((svc, idx) => {
            const Icon = SERVICE_ICONS[svc.id];
            const st = getStatusStyles(svc.status);
            const StatusIcon = st.Icon;

            return (
              <motion.article
                key={svc.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.04 }}
                className={`rounded-2xl p-5 bg-[#FAF6EE] dark:bg-[#14171C] border transition-all hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(31,111,255,0.14)] ${
                  svc.status === 'critical'
                    ? 'border-[#FF4D5E]/70 shadow-[0_0_24px_rgba(255,77,94,0.18)]'
                    : svc.status === 'degraded'
                      ? 'border-[#F5B544]/70'
                      : 'border-[#D9C7A3]/70 dark:border-[#262B34] hover:border-[#3D8BFF]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#14171C] dark:bg-[#1B1F26] text-[#3D8BFF] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-base text-[#0E1013] dark:text-[#FAF6EE] truncate">
                        {svc.name}
                      </h3>
                      <p className="text-[13px] text-[#262B34]/75 dark:text-[#D9C7A3]/75 truncate">
                        {svc.role}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold border shrink-0 ${st.bgClass} ${st.textClass}`}
                  >
                    <StatusIcon className="w-3.5 h-3.5" />
                    <span>{st.label}</span>
                  </span>
                </div>

                {svc.affectedByCascade && svc.cascadeSource && (
                  <div className="mt-3 px-3 py-1.5 rounded-lg bg-[#FF4D5E]/10 border border-[#FF4D5E]/30 text-[12px] font-medium text-[#C81E2E] dark:text-[#FF4D5E]">
                    Cascading impact from {serviceById.get(svc.cascadeSource)?.name ?? svc.cascadeSource}
                  </div>
                )}

                {/* Metrics & Mini Sparkline */}
                <div className="mt-4 grid grid-cols-3 gap-2 text-center bg-[#F3EBDC] dark:bg-[#1B1F26] rounded-xl p-2.5">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#262B34]/70 dark:text-[#D9C7A3]/75">
                      Latency
                    </div>
                    <div className="font-mono-tabular font-bold text-[15px] text-[#0E1013] dark:text-[#FAF6EE]">
                      {svc.responseTimeMs}ms
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#262B34]/70 dark:text-[#D9C7A3]/75">
                      Errors
                    </div>
                    <div className="font-mono-tabular font-bold text-[15px] text-[#0E1013] dark:text-[#FAF6EE]">
                      {svc.errorRate.toFixed(1)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#262B34]/70 dark:text-[#D9C7A3]/75">
                      Replicas
                    </div>
                    <div className="font-mono-tabular font-bold text-[15px] text-[#1F6FFF] dark:text-[#3D8BFF]">
                      {svc.replicas}x
                    </div>
                  </div>
                </div>

                {/* Progress Bars for CPU & Memory */}
                <div className="mt-3.5 space-y-2.5">
                  <div>
                    <div className="flex justify-between text-[12px] mb-1">
                      <span className="text-[#262B34]/80 dark:text-[#D9C7A3]">CPU Usage</span>
                      <span className="font-mono-tabular font-semibold">{svc.cpuPercent}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#E8DCC4] dark:bg-[#262B34] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          svc.cpuPercent > 85
                            ? 'bg-[#FF4D5E]'
                            : svc.cpuPercent > 65
                              ? 'bg-[#F5B544]'
                              : 'bg-[#1F6FFF]'
                        }`}
                        style={{ width: `${svc.cpuPercent}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[12px] mb-1">
                      <span className="text-[#262B34]/80 dark:text-[#D9C7A3]">Memory Usage</span>
                      <span className="font-mono-tabular font-semibold">{svc.memoryPercent}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#E8DCC4] dark:bg-[#262B34] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          svc.memoryPercent > 85
                            ? 'bg-[#FF4D5E]'
                            : svc.memoryPercent > 70
                              ? 'bg-[#F5B544]'
                              : 'bg-[#2FD38C]'
                        }`}
                        style={{ width: `${svc.memoryPercent}%` }}
                      />
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* Chaos Lab: 5 Repeatable Failure Scenarios */}
      <section
        aria-label="Chaos Lab Fault Injection"
        className="rounded-3xl bg-[#14171C] text-[#FAF6EE] border border-[#262B34] p-6 sm:p-7 shadow-lg space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FF4D5E]/15 border border-[#FF4D5E]/40 flex items-center justify-center">
              <Flame className="w-5 h-5 text-[#FF4D5E]" />
            </div>
            <div>
              <h2 className="font-display font-bold text-xl text-[#FAF6EE]">
                Chaos Lab · Simulated Failure Scenarios
              </h2>
              <p className="text-[13px] text-[#D9C7A3]/85">
                Inject repeatable infrastructure faults to observe detection, AI diagnosis, and human-approved recovery.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onResetHealthy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1B1F26] hover:bg-[#262B34] border border-[#262B34] text-sm font-medium text-[#FAF6EE]"
          >
            <RotateCcw className="w-4 h-4 text-[#2FD38C]" />
            <span>Reset to Healthy</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
          {SCENARIO_CARDS.map((card) => {
            const Icon = card.icon;
            const isRunning = loadingScenario === card.id;
            const isActiveThis = activeIncident?.scenarioId === card.id && activeIncident.status !== 'resolved';
            const sevStyles =
              card.severity === 'Critical'
                ? 'bg-[#FF4D5E]/15 text-[#FF4D5E] border-[#FF4D5E]/40'
                : card.severity === 'High'
                  ? 'bg-[#F5B544]/15 text-[#F5B544] border-[#F5B544]/40'
                  : 'bg-[#3D8BFF]/15 text-[#3D8BFF] border-[#3D8BFF]/40';

            return (
              <div
                key={card.id}
                className={`rounded-2xl p-4 bg-[#1B1F26] border flex flex-col justify-between gap-4 transition-colors ${
                  isActiveThis ? 'border-[#FF4D5E]' : 'border-[#262B34] hover:border-[#3D8BFF]/70'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-9 h-9 rounded-lg bg-[#0E1013] border border-[#262B34] flex items-center justify-center text-[#3D8BFF]">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${sevStyles}`}>
                      {card.severity}
                    </span>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#C4AB7E] font-semibold">
                      {card.badge}
                    </div>
                    <h3 className="font-display font-bold text-[15px] text-[#FAF6EE] mt-0.5">
                      {card.title}
                    </h3>
                  </div>
                  <p className="text-[13px] text-[#D9C7A3]/85 leading-relaxed">
                    {card.description}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="text-[12px] text-[#D9C7A3]/70">
                    Target fix: <span className="text-[#FAF6EE] font-medium">{card.expectedFix}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTriggerScenario(card.id)}
                    disabled={loadingScenario !== null}
                    className={`w-full py-2 px-3 rounded-xl text-[13px] font-semibold transition-colors ${
                      isActiveThis
                        ? 'bg-[#FF4D5E] text-white'
                        : 'bg-[#1F6FFF] hover:bg-[#3D8BFF] text-white disabled:opacity-50'
                    }`}
                  >
                    {isRunning ? 'Injecting...' : isActiveThis ? 'Active Fault' : 'Inject Fault'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
