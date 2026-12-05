import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  Box,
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
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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
  onOpen3dTwin: () => void;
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
      textClass: 'text-[#B9124E] dark:text-[#FF85AE]',
      bgClass: 'bg-[#FF3D7F]/20 border-[#FF3D7F]/60',
      Icon: ShieldAlert,
    };
  }
  if (status === 'degraded') {
    return {
      label: 'Degraded',
      textClass: 'text-[#9E4E00] dark:text-[#FF9422]',
      bgClass: 'bg-[#FF9422]/20 border-[#FF9422]/60',
      Icon: AlertTriangle,
    };
  }
  return {
    label: 'Healthy',
    textClass: 'text-[#045E48] dark:text-[#C8FF2E]',
    bgClass: 'bg-[#00C49A]/20 border-[#00C49A]/50 dark:bg-[#C8FF2E]/15 dark:border-[#C8FF2E]/50',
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
  onOpen3dTwin,
}) => {
  const animatedHealth = useCountUp(snapshot.healthScore);
  const animatedMttr = useCountUp(snapshot.mttrSeconds);
  const [trendLayout, setTrendLayout] = useState<'stacked' | 'grouped'>('stacked');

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

  const trendStats = useMemo(() => {
    const totals = snapshot.recentTrends.reduce(
      (acc, d) => ({
        dbDelay: acc.dbDelay + d.dbDelay,
        highCpu: acc.highCpu + d.highCpu,
        memoryLeak: acc.memoryLeak + d.memoryLeak,
        networkFailure: acc.networkFailure + d.networkFailure,
        unknownAnomaly: acc.unknownAnomaly + d.unknownAnomaly,
        total: acc.total + d.total,
      }),
      { dbDelay: 0, highCpu: 0, memoryLeak: 0, networkFailure: 0, unknownAnomaly: 0, total: 0 }
    );

    const ranked = [
      { label: 'Database Delay', count: totals.dbDelay, color: '#FF3D7F' },
      { label: 'High CPU', count: totals.highCpu, color: '#FF9422' },
      { label: 'Memory Leak', count: totals.memoryLeak, color: '#C8FF2E' },
      { label: 'Network Failure', count: totals.networkFailure, color: '#00E5FF' },
      { label: 'Unknown Anomaly', count: totals.unknownAnomaly, color: '#A99BFF' },
    ].sort((a, b) => b.count - a.count);

    return { totals, ranked, topCulprit: ranked[0] };
  }, [snapshot.recentTrends]);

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
          className="rounded-2xl bg-[#160C24] text-[#F6F0FF] border-2 border-[#C8FF2E] p-4 sm:p-5 shadow-[0_12px_32px_rgba(200,255,46,0.2)] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="text-[12px] uppercase tracking-wider font-extrabold text-[#C8FF2E]">
              Guided Walkthrough · Main Database Delay Demo
            </div>
            <p className="text-sm text-[#FAF0D7]">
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
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#C8FF2E] hover:bg-[#d8ff66] text-[#12091E] text-sm font-extrabold whitespace-nowrap"
              >
                <span>Open Incident Workflow</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onDismissWalkthrough}
              className="px-3 py-2 rounded-xl bg-[#2E1D47] hover:bg-[#3f2861] text-[#D6C8F0] text-sm font-medium"
            >
              Dismiss
            </button>
          </div>
        </motion.div>
      )}

      {/* Hero Banner: Weird Mixed Obsidian Plum + Electric Violet + Coral Magenta + Acid Chartreuse */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#12091E] via-[#261245] to-[#6D1B52] text-[#F6F0FF] border-2 border-[#FF3D7F]/60 p-6 sm:p-8 lg:p-10 shadow-xl">
        <div
          className="pointer-events-none absolute -right-16 -bottom-20 w-80 h-80 rounded-full blur-3xl opacity-35"
          style={{ background: 'radial-gradient(circle, #C8FF2E 0%, transparent 70%)' }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute top-[-60px] left-[45%] w-64 h-64 rounded-full blur-3xl opacity-30"
          style={{ background: 'radial-gradient(circle, #00E5FF 0%, transparent 70%)' }}
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="text-[12px] uppercase tracking-[0.08em] font-bold text-[#00E5FF]">
              Simulated Hospital Appointment Infrastructure · IT Operations Only
            </div>
            <h1 className="font-display font-extrabold text-[clamp(2.25rem,4.5vw,3.75rem)] leading-[1.08] tracking-[-0.02em] sentinel-brand-gradient">
              PROJECT SENTINEL
            </h1>
            <p className="text-lg sm:text-xl font-bold text-[#FAF0D7]">
              Detect. Diagnose. Heal. Safely.
            </p>
            <p className="text-[15px] text-[#E6DCFA] max-w-xl leading-relaxed">
              Watches simulated hospital scheduling services in real time, tracks 30-day recurring bottlenecks, streams 3D cluster telemetry, and waits for human approval before applying any fix.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onRunMainDemo}
              disabled={loadingScenario !== null}
              className="inline-flex items-center gap-2.5 px-5 py-3 rounded-xl bg-[#C8FF2E] hover:bg-[#d8ff66] disabled:opacity-60 text-[#12091E] font-extrabold text-sm shadow-[0_0_24px_rgba(200,255,46,0.45)] transition-all active:scale-95 whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{loadingScenario === 'db-delay' ? 'Running Demo...' : 'Run Demo'}</span>
            </button>

            <button
              type="button"
              onClick={onOpen3dTwin}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#00E5FF]/20 hover:bg-[#00E5FF]/30 border-2 border-[#00E5FF] text-[#00E5FF] font-bold text-sm whitespace-nowrap"
            >
              <Box className="w-4 h-4" />
              <span>Open 3D Twin</span>
            </button>

            {hasIncident && (
              <button
                type="button"
                onClick={onInspectIncident}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#FF3D7F] hover:bg-[#e52b6b] text-white font-bold text-sm whitespace-nowrap shadow-[0_0_20px_rgba(255,61,127,0.45)]"
              >
                <AlertTriangle className="w-4 h-4" />
                <span>Inspect Incident</span>
              </button>
            )}

            <button
              type="button"
              onClick={onResetHealthy}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#1B102B]/90 hover:bg-[#2E1D47] border border-[#FF9422]/60 text-[#FF9422] font-semibold text-sm whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset to Healthy</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4 Mixed-Hue KPI Cards */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Mint Pistachio Card */}
        <div className="rounded-2xl bg-[#DFF7EE] dark:bg-[#160D24] border-2 border-[#00C49A]/60 dark:border-[#00E5FF]/40 p-5 shadow-sm flex items-center justify-between gap-4">
          <div>
            <div className="text-[12px] uppercase tracking-[0.06em] font-bold text-[#045E48] dark:text-[#00E5FF]">
              Health Score
            </div>
            <div className="mt-1 font-mono-tabular font-extrabold text-3xl text-[#12091E] dark:text-[#F6F0FF]">
              {animatedHealth}
              <span className="text-base font-medium text-[#2E1D47]/70 dark:text-[#D6C8F0]">/100</span>
            </div>
            <div className="mt-1 text-[13px] font-medium text-[#045E48] dark:text-[#C8FF2E]">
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
              className="text-[#B6EBDA] dark:text-[#2E1D47]"
              strokeWidth="6"
            />
            <circle
              cx="32"
              cy="32"
              r="26"
              fill="none"
              stroke={
                snapshot.healthScore >= 85
                  ? '#00A882'
                  : snapshot.healthScore >= 60
                    ? '#FF9422'
                    : '#FF3D7F'
              }
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={healthStrokeDash}
              strokeDashoffset={healthOffset}
              style={{ transition: 'stroke-dashoffset 0.4s ease' }}
            />
          </svg>
        </div>

        {/* KPI 2: Warm Butter-Apricot Card */}
        <div className="rounded-2xl bg-[#FAF0D7] dark:bg-[#160D24] border-2 border-[#FF9422]/65 dark:border-[#FF3D7F]/45 p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[12px] uppercase tracking-[0.06em] font-bold text-[#9E4E00] dark:text-[#FF9422]">
              Active Incidents
            </span>
            <Activity className={`w-4 h-4 ${hasIncident ? 'text-[#FF3D7F]' : 'text-[#00A882]'}`} />
          </div>
          <div className="mt-2 font-mono-tabular font-extrabold text-3xl text-[#12091E] dark:text-[#F6F0FF]">
            {snapshot.activeIncidentCount}
          </div>
          <div className="mt-1 text-[13px] font-medium text-[#2E1D47] dark:text-[#D6C8F0]">
            {hasIncident ? activeIncident?.urgency + ' · ' + activeIncident?.id : 'No active alerts'}
          </div>
        </div>

        {/* KPI 3: Orchid Blush Card */}
        <div className="rounded-2xl bg-[#F6E4F6] dark:bg-[#160D24] border-2 border-[#DF87E8]/75 dark:border-[#C8FF2E]/40 p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[12px] uppercase tracking-[0.06em] font-bold text-[#7D1A85] dark:text-[#FF85AE]">
              Mean Time to Recover
            </span>
            <span className="text-[12px] font-bold text-[#4328D9] dark:text-[#C8FF2E]">AI-assisted</span>
          </div>
          <div className="mt-2 font-mono-tabular font-extrabold text-3xl text-[#12091E] dark:text-[#F6F0FF]">
            {animatedMttr}s
          </div>
          <div className="mt-1 text-[13px] font-medium text-[#2E1D47] dark:text-[#D6C8F0]">
            Across {snapshot.incidentHistoryCount} recorded demos
          </div>
        </div>

        {/* KPI 4: Periwinkle Ice Card */}
        <div className="rounded-2xl bg-[#E4ECFF] dark:bg-[#160D24] border-2 border-[#7D8CFF]/75 dark:border-[#6246FF]/55 p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[12px] uppercase tracking-[0.06em] font-bold text-[#3426B8] dark:text-[#00E5FF]">
              Simulated Uptime
            </span>
            <span className="text-[12px] font-bold text-[#045E48] dark:text-[#C8FF2E]">30d window</span>
          </div>
          <div className="mt-2 font-mono-tabular font-extrabold text-3xl text-[#12091E] dark:text-[#F6F0FF]">
            {snapshot.uptimePercent.toFixed(2)}%
          </div>
          <div className="mt-1 text-[13px] font-medium text-[#2E1D47] dark:text-[#D6C8F0]">
            6/6 simulated services monitored
          </div>
        </div>
      </section>

      {/* NEW: Recent Trends (Last 30 Days Incident Frequency by Type) */}
      <section
        aria-label="Recent Trends 30-Day Incident Frequency"
        className="rounded-3xl bg-[#160C24] text-[#F6F0FF] border-2 border-[#00E5FF]/55 p-5 sm:p-6 shadow-lg space-y-5"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#C8FF2E]/15 border border-[#C8FF2E]/60 flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5 text-[#C8FF2E]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display font-bold text-xl text-[#F6F0FF]">
                  Recent Trends · 30-Day Incident Frequency by Type
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FF3D7F]/20 border border-[#FF3D7F]/60 text-[#FF85AE] text-[11px] font-bold">
                  {trendStats.totals.total} total events
                </span>
              </div>
              <p className="text-[13px] text-[#D6C8F0]">
                Visualizes recurring infrastructure weaknesses over the last 30 days. Top recurring fault:{' '}
                <strong className="text-[#C8FF2E]">
                  {trendStats.topCulprit.label} ({trendStats.topCulprit.count} incidents)
                </strong>
                .
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#0D0617] border border-[#332052] w-fit shrink-0">
            <button
              type="button"
              onClick={() => setTrendLayout('stacked')}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-bold transition-colors ${
                trendLayout === 'stacked'
                  ? 'bg-[#C8FF2E] text-[#12091E]'
                  : 'text-[#D6C8F0] hover:text-[#00E5FF]'
              }`}
            >
              Stacked View
            </button>
            <button
              type="button"
              onClick={() => setTrendLayout('grouped')}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-bold transition-colors ${
                trendLayout === 'grouped'
                  ? 'bg-[#00E5FF] text-[#12091E]'
                  : 'text-[#D6C8F0] hover:text-[#C8FF2E]'
              }`}
            >
              Grouped View
            </button>
          </div>
        </div>

        {/* Recurring Weakness Breakdown Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {trendStats.ranked.map((item) => (
            <div
              key={item.label}
              className="rounded-xl bg-[#1E1233] border border-[#332052] px-3 py-2.5 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-[11px] text-[#D6C8F0] truncate">{item.label}</div>
                <div className="font-mono-tabular font-extrabold text-lg" style={{ color: item.color }}>
                  {item.count}
                </div>
              </div>
              <span
                className="w-2.5 h-8 rounded-full shrink-0"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
            </div>
          ))}
        </div>

        {/* 30-Day Recharts BarChart */}
        <div className="h-[270px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={snapshot.recentTrends} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid stroke="rgba(214, 200, 240, 0.12)" strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                stroke="#9E88C9"
                tick={{ fontSize: 11, fill: '#D6C8F0' }}
                minTickGap={16}
              />
              <YAxis
                allowDecimals={false}
                stroke="#9E88C9"
                tick={{ fontSize: 11, fill: '#D6C8F0' }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#12091E',
                  borderColor: '#C8FF2E',
                  borderRadius: '12px',
                  color: '#F6F0FF',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
              <Bar
                dataKey="dbDelay"
                name="Database Delay"
                stackId={trendLayout === 'stacked' ? 'inc' : undefined}
                fill="#FF3D7F"
                radius={[3, 3, 0, 0]}
              />
              <Bar
                dataKey="highCpu"
                name="High CPU"
                stackId={trendLayout === 'stacked' ? 'inc' : undefined}
                fill="#FF9422"
                radius={[3, 3, 0, 0]}
              />
              <Bar
                dataKey="memoryLeak"
                name="Memory Leak"
                stackId={trendLayout === 'stacked' ? 'inc' : undefined}
                fill="#C8FF2E"
                radius={[3, 3, 0, 0]}
              />
              <Bar
                dataKey="networkFailure"
                name="Network Failure"
                stackId={trendLayout === 'stacked' ? 'inc' : undefined}
                fill="#00E5FF"
                radius={[3, 3, 0, 0]}
              />
              <Bar
                dataKey="unknownAnomaly"
                name="Unknown Anomaly"
                stackId={trendLayout === 'stacked' ? 'inc' : undefined}
                fill="#A99BFF"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Dependency Map + Live Telemetry Chart */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Interactive Dependency Topology */}
        <div className="xl:col-span-6 rounded-2xl bg-[#160C24] text-[#F6F0FF] border-2 border-[#6246FF]/60 p-5 sm:p-6 shadow-md flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display font-bold text-lg text-[#F6F0FF]">
                Service Dependency Map
              </h2>
              <p className="text-[13px] text-[#D6C8F0]">
                Live call graph showing upstream faults cascading downstream
              </p>
            </div>
            <button
              type="button"
              onClick={onOpen3dTwin}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C8FF2E] hover:bg-[#d8ff66] text-[#12091E] text-[12px] font-extrabold"
            >
              <Box className="w-3.5 h-3.5" />
              <span>View in 3D</span>
            </button>
          </div>

          <div className="relative rounded-xl bg-[#0D0617] border border-[#332052] p-4 overflow-x-auto">
            <svg
              viewBox="0 0 640 310"
              className="w-full min-w-[460px] h-auto"
              role="img"
              aria-label="Simulated hospital IT service dependency graph"
            >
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
                    ? '#FF3D7F'
                    : isBroken
                      ? '#FF9422'
                      : '#00E5FF';

                return (
                  <line
                    key={`${edge.from}-${edge.to}`}
                    x1={edge.x1}
                    y1={edge.y1}
                    x2={edge.x2}
                    y2={edge.y2}
                    stroke={strokeColor}
                    strokeWidth={isBroken ? 2.6 : 1.8}
                    strokeOpacity={isBroken ? 0.95 : 0.72}
                    className="topology-flow-line"
                  />
                );
              })}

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
                    ? '#FF3D7F'
                    : status === 'degraded'
                      ? '#FF9422'
                      : '#C8FF2E';
                const fillColor = status === 'critical' ? '#360F24' : '#1B102B';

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
                        stroke="#FF3D7F"
                        strokeOpacity="0.55"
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
                      strokeWidth={status === 'healthy' ? 1.4 : 2.2}
                    />
                    <text
                      x={node.x + 12}
                      y={node.y + 19}
                      fill="#F6F0FF"
                      fontSize="12"
                      fontWeight="700"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {svc?.shortName ?? node.id}
                    </text>
                    <text
                      x={node.x + 12}
                      y={node.y + 35}
                      fill={status === 'critical' ? '#FF85AE' : status === 'degraded' ? '#FF9422' : '#C8FF2E'}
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
        <div className="xl:col-span-6 rounded-2xl bg-[#160C24] text-[#F6F0FF] border-2 border-[#FF9422]/55 p-5 sm:p-6 shadow-md flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display font-bold text-lg text-[#F6F0FF]">
                Live Latency Telemetry
              </h2>
              <p className="text-[13px] text-[#D6C8F0]">
                Real-time response time (ms) updated every 1.5s
              </p>
            </div>
            <div className="flex items-center gap-3 text-[12px] font-bold">
              <span className="text-[#00E5FF]">Web App</span>
              <span className="text-[#C8FF2E]">API</span>
              <span className="text-[#FF9422]">Database</span>
              <span className="text-[#FF3D7F]">Network</span>
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={combinedChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="cyanFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00E5FF" stopOpacity={0.42} />
                    <stop offset="95%" stopColor="#00E5FF" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="orangeFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FF9422" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#FF9422" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(214, 200, 240, 0.12)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="time"
                  stroke="#9E88C9"
                  tick={{ fontSize: 11, fill: '#D6C8F0' }}
                  minTickGap={24}
                />
                <YAxis
                  stroke="#9E88C9"
                  tick={{ fontSize: 11, fill: '#D6C8F0' }}
                  unit="ms"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#12091E',
                    borderColor: '#00E5FF',
                    borderRadius: '12px',
                    color: '#F6F0FF',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="webApp"
                  name="Web App (ms)"
                  stroke="#00E5FF"
                  strokeWidth={2}
                  fill="url(#cyanFill)"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="api"
                  name="Appointment API (ms)"
                  stroke="#C8FF2E"
                  strokeWidth={2}
                  fillOpacity={0}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="database"
                  name="Database (ms)"
                  stroke="#FF9422"
                  strokeWidth={2}
                  fill="url(#orangeFill)"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="network"
                  name="Network Gateway (ms)"
                  stroke="#FF3D7F"
                  strokeWidth={2}
                  fillOpacity={0}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* 6 Simulated Services Grid (Mixed Pastel-Pop Surfaces in Light Mode) */}
      <section aria-label="Simulated Hospital IT Services" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-[22px] text-[#12091E] dark:text-[#F6F0FF]">
              Simulated Hospital IT Services
            </h2>
            <p className="text-[14px] text-[#2E1D47]/85 dark:text-[#D6C8F0]">
              Live synthetic metrics across 6 dependent services
            </p>
          </div>
          <span className="text-[13px] font-mono-tabular font-bold text-[#6246FF] dark:text-[#C8FF2E]">
            Polling every 1.5s
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {snapshot.services.map((svc, idx) => {
            const Icon = SERVICE_ICONS[svc.id];
            const st = getStatusStyles(svc.status);
            const StatusIcon = st.Icon;
            const lightTones = [
              'bg-[#DFF7EE] border-[#00C49A]/55',
              'bg-[#FAF0D7] border-[#FF9422]/60',
              'bg-[#F6E4F6] border-[#DF87E8]/65',
              'bg-[#E4ECFF] border-[#7D8CFF]/65',
              'bg-[#FFF0E5] border-[#FF7A59]/55',
              'bg-[#EBFCE6] border-[#6FD346]/55',
            ];
            const cardTone = lightTones[idx % lightTones.length];

            return (
              <motion.article
                key={svc.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.04 }}
                className={`rounded-2xl p-5 border-2 transition-all hover:-translate-y-0.5 dark:bg-[#160D24] ${
                  svc.status === 'critical'
                    ? 'bg-[#FFE6EE] border-[#FF3D7F] dark:border-[#FF3D7F] shadow-[0_0_24px_rgba(255,61,127,0.22)]'
                    : svc.status === 'degraded'
                      ? `${cardTone} border-[#FF9422] dark:border-[#FF9422]`
                      : `${cardTone} dark:border-[#332052] hover:border-[#6246FF]`
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#160C24] text-[#C8FF2E] border border-[#C8FF2E]/40 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-base text-[#12091E] dark:text-[#F6F0FF] truncate">
                        {svc.name}
                      </h3>
                      <p className="text-[13px] text-[#2E1D47]/80 dark:text-[#D6C8F0] truncate">
                        {svc.role}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-bold border shrink-0 ${st.bgClass} ${st.textClass}`}
                  >
                    <StatusIcon className="w-3.5 h-3.5" />
                    <span>{st.label}</span>
                  </span>
                </div>

                {svc.affectedByCascade && svc.cascadeSource && (
                  <div className="mt-3 px-3 py-1.5 rounded-lg bg-[#FF3D7F]/15 border border-[#FF3D7F]/50 text-[12px] font-bold text-[#9C0B3B] dark:text-[#FF85AE]">
                    Cascading impact from {serviceById.get(svc.cascadeSource)?.name ?? svc.cascadeSource}
                  </div>
                )}

                <div className="mt-4 grid grid-cols-3 gap-2 text-center bg-white/70 dark:bg-[#1E1233] rounded-xl p-2.5 border border-[#2E1D47]/10 dark:border-[#332052]">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#2E1D47]/70 dark:text-[#D6C8F0]/75">
                      Latency
                    </div>
                    <div className="font-mono-tabular font-bold text-[15px] text-[#12091E] dark:text-[#F6F0FF]">
                      {svc.responseTimeMs}ms
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#2E1D47]/70 dark:text-[#D6C8F0]/75">
                      Errors
                    </div>
                    <div className="font-mono-tabular font-bold text-[15px] text-[#12091E] dark:text-[#F6F0FF]">
                      {svc.errorRate.toFixed(1)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#2E1D47]/70 dark:text-[#D6C8F0]/75">
                      Replicas
                    </div>
                    <div className="font-mono-tabular font-bold text-[15px] text-[#6246FF] dark:text-[#00E5FF]">
                      {svc.replicas}x
                    </div>
                  </div>
                </div>

                <div className="mt-3.5 space-y-2.5">
                  <div>
                    <div className="flex justify-between text-[12px] mb-1">
                      <span className="text-[#2E1D47]/85 dark:text-[#D6C8F0]">CPU Usage</span>
                      <span className="font-mono-tabular font-bold">{svc.cpuPercent}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#2E1D47]/15 dark:bg-[#2E1D47] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          svc.cpuPercent > 85
                            ? 'bg-[#FF3D7F]'
                            : svc.cpuPercent > 65
                              ? 'bg-[#FF9422]'
                              : 'bg-[#6246FF]'
                        }`}
                        style={{ width: `${svc.cpuPercent}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[12px] mb-1">
                      <span className="text-[#2E1D47]/85 dark:text-[#D6C8F0]">Memory Usage</span>
                      <span className="font-mono-tabular font-bold">{svc.memoryPercent}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#2E1D47]/15 dark:bg-[#2E1D47] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          svc.memoryPercent > 85
                            ? 'bg-[#FF3D7F]'
                            : svc.memoryPercent > 70
                              ? 'bg-[#FF9422]'
                              : 'bg-[#00C49A]'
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
        className="rounded-3xl bg-[#160C24] text-[#F6F0FF] border-2 border-[#FF3D7F]/55 p-6 sm:p-7 shadow-lg space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FF3D7F]/20 border border-[#FF3D7F]/60 flex items-center justify-center">
              <Flame className="w-5 h-5 text-[#FF3D7F]" />
            </div>
            <div>
              <h2 className="font-display font-bold text-xl text-[#F6F0FF]">
                Chaos Lab · Simulated Failure Scenarios
              </h2>
              <p className="text-[13px] text-[#D6C8F0]">
                Inject repeatable infrastructure faults to observe detection, AI diagnosis, and human-approved recovery.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onResetHealthy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#221438] hover:bg-[#2E1D47] border border-[#C8FF2E]/50 text-sm font-bold text-[#C8FF2E]"
          >
            <RotateCcw className="w-4 h-4" />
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
                ? 'bg-[#FF3D7F]/20 text-[#FF85AE] border-[#FF3D7F]/60'
                : card.severity === 'High'
                  ? 'bg-[#FF9422]/20 text-[#FF9422] border-[#FF9422]/60'
                  : 'bg-[#00E5FF]/15 text-[#00E5FF] border-[#00E5FF]/50';

            return (
              <div
                key={card.id}
                className={`rounded-2xl p-4 bg-[#1E1233] border-2 flex flex-col justify-between gap-4 transition-colors ${
                  isActiveThis ? 'border-[#FF3D7F]' : 'border-[#332052] hover:border-[#C8FF2E]/70'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-9 h-9 rounded-lg bg-[#12091E] border border-[#00E5FF]/40 flex items-center justify-center text-[#00E5FF]">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${sevStyles}`}>
                      {card.severity}
                    </span>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#FF9422] font-bold">
                      {card.badge}
                    </div>
                    <h3 className="font-display font-bold text-[15px] text-[#F6F0FF] mt-0.5">
                      {card.title}
                    </h3>
                  </div>
                  <p className="text-[13px] text-[#D6C8F0] leading-relaxed">
                    {card.description}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="text-[12px] text-[#FAF0D7]/75">
                    Target fix: <span className="text-[#C8FF2E] font-semibold">{card.expectedFix}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTriggerScenario(card.id)}
                    disabled={loadingScenario !== null}
                    className={`w-full py-2 px-3 rounded-xl text-[13px] font-extrabold transition-colors ${
                      isActiveThis
                        ? 'bg-[#FF3D7F] text-white'
                        : 'bg-[#C8FF2E] hover:bg-[#d8ff66] text-[#12091E] disabled:opacity-50'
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
