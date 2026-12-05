import {
  generateDiagnosis,
  generateLocalizedAlertMessage,
  generateOpsChatReply,
} from './ai.ts';
import {
  appendAuditLogInStore,
  getIncidentTrends30d,
  loadStore,
  saveIncidentRecord,
  updateIncidentFeedbackInStore,
} from './store.ts';
import type {
  AuditLogEntry,
  ConversationTurn,
  ExecutedActionRecord,
  FixActionType,
  GroupedAlert,
  IncidentFeedback,
  IncidentRecord,
  LanguageCode,
  LogEntry,
  MetricPoint,
  ScenarioId,
  ServiceId,
  ServiceStatus,
  SimulatedService,
  SystemSnapshot,
  TimelineStageId,
  TimelineStep,
  UrgencyLevel,
} from '../src/types/sentinel.ts';

interface ServiceBaseline {
  id: ServiceId;
  name: string;
  shortName: string;
  role: string;
  baseLatency: number;
  baseCpu: number;
  baseMem: number;
  dependencies: ServiceId[];
}

const SERVICE_DEFS: ServiceBaseline[] = [
  {
    id: 'web-app',
    name: 'Appointment Web App',
    shortName: 'Web App',
    role: 'Outpatient scheduling portal UI',
    baseLatency: 42,
    baseCpu: 22,
    baseMem: 36,
    dependencies: ['api', 'network'],
  },
  {
    id: 'api',
    name: 'Appointment API',
    shortName: 'App API',
    role: 'Slot reservation & workflow orchestration',
    baseLatency: 34,
    baseCpu: 28,
    baseMem: 41,
    dependencies: ['database', 'auth', 'notification', 'network'],
  },
  {
    id: 'database',
    name: 'Database Service',
    shortName: 'Database',
    role: 'Simulated schedule & slot state store',
    baseLatency: 21,
    baseCpu: 31,
    baseMem: 52,
    dependencies: ['network'],
  },
  {
    id: 'auth',
    name: 'Authentication Service',
    shortName: 'Auth',
    role: 'Staff SSO & role verification',
    baseLatency: 19,
    baseCpu: 18,
    baseMem: 29,
    dependencies: ['network'],
  },
  {
    id: 'notification',
    name: 'Notification Service',
    shortName: 'Notify',
    role: 'Simulated SMS & email appointment reminders',
    baseLatency: 28,
    baseCpu: 20,
    baseMem: 34,
    dependencies: ['network'],
  },
  {
    id: 'network',
    name: 'Hospital Network Gateway',
    shortName: 'Gateway',
    role: 'Campus ingress router & internal mesh',
    baseLatency: 9,
    baseCpu: 16,
    baseMem: 24,
    dependencies: [],
  },
];

function jitter(base: number, spread: number, min = 1, max = 10000): number {
  const val = base + (Math.random() * 2 - 1) * spread;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function nowIso(): string {
  return new Date().toISOString();
}

function makeInitialHistory(def: ServiceBaseline): MetricPoint[] {
  const points: MetricPoint[] = [];
  const now = Date.now();
  for (let i = 19; i >= 0; i--) {
    const ts = new Date(now - i * 2000).toISOString();
    points.push({
      timestamp: ts,
      responseTimeMs: jitter(def.baseLatency, 5, 5),
      cpuPercent: jitter(def.baseCpu, 4, 5, 99),
      memoryPercent: jitter(def.baseMem, 3, 10, 99),
      errorRate: 0,
    });
  }
  return points;
}

function buildInitialServices(): SimulatedService[] {
  const ts = nowIso();
  return SERVICE_DEFS.map((def) => ({
    id: def.id,
    name: def.name,
    shortName: def.shortName,
    role: def.role,
    status: 'healthy',
    responseTimeMs: def.baseLatency,
    cpuPercent: def.baseCpu,
    memoryPercent: def.baseMem,
    errorRate: 0,
    replicas: def.id === 'api' ? 2 : 1,
    dependencies: def.dependencies,
    affectedByCascade: false,
    cascadeSource: null,
    lastUpdated: ts,
    history: makeInitialHistory(def),
  }));
}

function buildTimeline(stage: TimelineStageId, failedStage?: TimelineStageId): TimelineStep[] {
  const order: Array<{ id: TimelineStageId; label: string; detail: string }> = [
    { id: 'problem_introduced', label: 'Problem Introduced', detail: 'Fault condition active on simulated cluster' },
    { id: 'detected', label: 'Anomaly Detected', detail: 'Telemetry threshold breach & alert correlation' },
    { id: 'evidence_collected', label: 'Evidence Collected', detail: 'Logs, metrics, and dependency traces gathered' },
    { id: 'ai_diagnosed', label: 'AI Diagnosis Complete', detail: 'Root cause, urgency, and confidence scored' },
    { id: 'fixes_compared', label: 'Fix Options Compared', detail: 'Benefit, risk, recovery time, and cost evaluated' },
    { id: 'human_approval', label: 'Human Approval', detail: 'Waiting for operator approval or rejection' },
    { id: 'fix_executed', label: 'Remediation Executed', detail: 'Approved change applied to simulated service' },
    { id: 'recovery_verified', label: 'Recovery Verified', detail: 'Post-fix telemetry confirmed stable' },
    { id: 'record_saved', label: 'Incident Record Saved', detail: 'Outcome persisted for future AI learning' },
  ];

  const targetIdx = order.findIndex((s) => s.id === stage);
  const ts = nowIso();

  return order.map((item, idx) => {
    if (failedStage && item.id === failedStage) {
      return { ...item, status: 'failed', timestamp: ts };
    }
    if (idx < targetIdx) {
      return { ...item, status: 'completed', timestamp: ts };
    }
    if (idx === targetIdx) {
      return {
        ...item,
        status: stage === 'record_saved' ? 'completed' : 'active',
        timestamp: ts,
      };
    }
    return { ...item, status: 'pending', timestamp: null };
  });
}

class SentinelSimulator {
  private services: SimulatedService[] = buildInitialServices();
  private activeScenario: ScenarioId | null = null;
  private activeIncident: IncidentRecord | null = null;
  private recentLogs: LogEntry[] = [];
  private demoMode = true;
  private simulateAiFailure = process.env.SIMULATE_AI_FAILURE === 'true';
  private mttrSeconds = 79;
  private uptimePercent = 99.94;
  private tickInterval: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.seedHealthyLogs();
  }

  public start(): void {
    if (this.tickInterval) return;
    this.tickInterval = setInterval(() => {
      this.tick();
    }, 1500);
  }

  private seedHealthyLogs(): void {
    const ts = nowIso();
    this.recentLogs = [
      {
        id: `LOG-${Date.now()}-1`,
        timestamp: ts,
        serviceId: 'web-app',
        serviceName: 'Appointment Web App',
        level: 'INFO',
        message: 'Simulated outpatient portal health check passed (42ms).',
      },
      {
        id: `LOG-${Date.now()}-2`,
        timestamp: ts,
        serviceId: 'database',
        serviceName: 'Database Service',
        level: 'INFO',
        message: 'Read/write replica sync lag 1.2ms — nominal.',
      },
      {
        id: `LOG-${Date.now()}-3`,
        timestamp: ts,
        serviceId: 'network',
        serviceName: 'Hospital Network Gateway',
        level: 'INFO',
        message: 'Campus ingress mesh throughput nominal; 0% packet loss.',
      },
    ];
  }

  private pushLog(serviceId: ServiceId, level: LogEntry['level'], message: string): void {
    const def = SERVICE_DEFS.find((d) => d.id === serviceId);
    const entry: LogEntry = {
      id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowIso(),
      serviceId,
      serviceName: def?.name ?? serviceId,
      level,
      message,
    };
    this.recentLogs.unshift(entry);
    this.recentLogs = this.recentLogs.slice(0, 45);
  }

  private tick(): void {
    const ts = nowIso();
    const scenario = this.activeScenario;

    for (const svc of this.services) {
      const def = SERVICE_DEFS.find((d) => d.id === svc.id)!;
      let latency = jitter(def.baseLatency, 5, 6);
      let cpu = jitter(def.baseCpu, 4, 8, 95);
      let mem = jitter(def.baseMem, 3, 12, 95);
      let errRate = 0;
      let status: ServiceStatus = 'healthy';
      let affectedByCascade = false;
      let cascadeSource: ServiceId | null = null;

      if (scenario === 'db-delay') {
        if (svc.id === 'database') {
          latency = jitter(1920, 220, 1500, 2600);
          cpu = jitter(76, 6, 65, 92);
          mem = jitter(68, 4, 55, 82);
          errRate = Number((2.4 + Math.random() * 1.4).toFixed(1));
          status = 'critical';
        } else if (svc.id === 'api') {
          latency = jitter(1680, 190, 1250, 2300);
          cpu = jitter(62, 6, 48, 78);
          errRate = Number((3.8 + Math.random() * 1.5).toFixed(1));
          status = 'critical';
          affectedByCascade = true;
          cascadeSource = 'database';
        } else if (svc.id === 'web-app') {
          latency = jitter(1840, 210, 1400, 2500);
          errRate = Number((4.1 + Math.random() * 1.4).toFixed(1));
          status = 'degraded';
          affectedByCascade = true;
          cascadeSource = 'database';
        }
      } else if (scenario === 'high-cpu') {
        if (svc.id === 'api') {
          cpu = jitter(96, 2, 92, 99);
          latency = jitter(740, 95, 560, 1050);
          errRate = Number((2.1 + Math.random() * 1.1).toFixed(1));
          status = 'critical';
        } else if (svc.id === 'web-app') {
          latency = jitter(810, 105, 620, 1120);
          errRate = Number((1.8 + Math.random() * 0.9).toFixed(1));
          status = 'degraded';
          affectedByCascade = true;
          cascadeSource = 'api';
        }
      } else if (scenario === 'memory-leak') {
        if (svc.id === 'notification') {
          mem = jitter(95, 2, 92, 99);
          cpu = jitter(58, 7, 45, 76);
          latency = jitter(520, 75, 380, 780);
          errRate = Number((3.2 + Math.random() * 1.2).toFixed(1));
          status = 'degraded';
        } else if (svc.id === 'api') {
          latency = jitter(110, 18, 75, 160);
          status = 'degraded';
          affectedByCascade = true;
          cascadeSource = 'notification';
        }
      } else if (scenario === 'network-failure') {
        if (svc.id === 'network') {
          latency = jitter(940, 140, 720, 1300);
          cpu = jitter(84, 5, 74, 94);
          errRate = Number((14.5 + Math.random() * 4.5).toFixed(1));
          status = 'critical';
        } else {
          latency = jitter(1180, 240, 820, 1800);
          errRate = Number((9.2 + Math.random() * 4.0).toFixed(1));
          status = svc.id === 'web-app' || svc.id === 'api' || svc.id === 'database' ? 'critical' : 'degraded';
          affectedByCascade = true;
          cascadeSource = 'network';
        }
      } else if (scenario === 'unknown-anomaly') {
        if (svc.id === 'api' || svc.id === 'database' || svc.id === 'network') {
          latency = jitter(def.baseLatency + 95, 65, 35, 260);
          cpu = jitter(def.baseCpu + 16, 12, 20, 68);
          errRate = Number((Math.random() * 0.8).toFixed(1));
          status = Math.random() > 0.45 ? 'degraded' : 'healthy';
        }
      }

      if (svc.id === 'api' && svc.replicas > 2 && !scenario) {
        cpu = Math.max(8, Math.round(cpu * 0.75));
      }

      svc.status = status;
      svc.responseTimeMs = latency;
      svc.cpuPercent = cpu;
      svc.memoryPercent = mem;
      svc.errorRate = errRate;
      svc.affectedByCascade = affectedByCascade;
      svc.cascadeSource = cascadeSource;
      svc.lastUpdated = ts;

      svc.history.push({
        timestamp: ts,
        responseTimeMs: latency,
        cpuPercent: cpu,
        memoryPercent: mem,
        errorRate: errRate,
      });
      if (svc.history.length > 24) {
        svc.history.shift();
      }
    }

    if (scenario && Math.random() > 0.5) {
      if (scenario === 'db-delay') {
        this.pushLog('database', 'ERROR', 'Query lock wait exceeded 1800ms on table schedule_slots_sim.');
      } else if (scenario === 'high-cpu') {
        this.pushLog('api', 'WARN', 'Worker event loop lag > 420ms; CPU saturation at 96%.');
      } else if (scenario === 'memory-leak') {
        this.pushLog('notification', 'ERROR', 'Heap allocation at 95%; SMS reminder worker GC thrashing.');
      } else if (scenario === 'network-failure') {
        this.pushLog('network', 'FATAL', 'BGP/mesh packet drop 14.8% across simulated VLAN-12.');
      } else if (scenario === 'unknown-anomaly') {
        this.pushLog('api', 'WARN', 'Intermittent micro-jitter observed; correlation confidence low.');
      }
    }
  }

  public getHealthScore(): number {
    let score = 100;
    for (const s of this.services) {
      if (s.status === 'critical') score -= 18;
      else if (s.status === 'degraded') score -= 8;
    }
    return Math.max(12, Math.min(100, score));
  }

  public getSnapshot(): SystemSnapshot {
    const store = loadStore();
    const resolved = store.incidents.filter((i) => typeof i.mttrSeconds === 'number');
    const avgMttr =
      resolved.length > 0
        ? Math.round(resolved.reduce((acc, i) => acc + (i.mttrSeconds ?? 75), 0) / resolved.length)
        : this.mttrSeconds;

    return {
      services: this.services,
      activeIncident: this.activeIncident,
      demoMode: this.demoMode,
      simulateAiFailure: this.simulateAiFailure,
      healthScore: this.getHealthScore(),
      activeIncidentCount: this.activeIncident && this.activeIncident.status !== 'resolved' ? 1 : 0,
      mttrSeconds: avgMttr,
      uptimePercent: this.activeScenario ? 99.82 : this.uptimePercent,
      recentLogs: this.recentLogs,
      auditLogs: store.auditLogs.slice(0, 40),
      incidentHistoryCount: store.incidents.length,
      recentTrends: getIncidentTrends30d(),
      timestamp: nowIso(),
    };
  }

  public async triggerScenario(scenarioId: ScenarioId, language: LanguageCode): Promise<IncidentRecord> {
    this.activeScenario = scenarioId;

    // Immediate tick so telemetry reflects the fault right away
    this.tick();

    const scenarioMeta: Record<
      ScenarioId,
      {
        title: string;
        urgency: UrgencyLevel;
        urgencyReason: string;
        rootCauseServiceId: ServiceId | 'unknown';
        affected: ServiceId[];
        alerts: GroupedAlert[];
        logs: LogEntry[];
      }
    > = {
      'db-delay': {
        title: 'Database Service High Latency Delaying Appointment Portal',
        urgency: 'Critical',
        urgencyReason: 'Outpatient appointment slots timing out (>1.8s) across API and Web App.',
        rootCauseServiceId: 'database',
        affected: ['database', 'api', 'web-app'],
        alerts: [
          {
            id: `ALT-${Date.now()}-1`,
            serviceId: 'database',
            serviceName: 'Database Service',
            title: 'Primary DB Query Latency > 1800ms',
            severity: 'Critical',
            metricSummary: '1920ms avg · I/O lock contention',
            timestamp: nowIso(),
          },
          {
            id: `ALT-${Date.now()}-2`,
            serviceId: 'api',
            serviceName: 'Appointment API',
            title: 'Connection Pool Exhaustion',
            severity: 'Critical',
            metricSummary: '1680ms · 3.8% errors',
            timestamp: nowIso(),
          },
          {
            id: `ALT-${Date.now()}-3`,
            serviceId: 'web-app',
            serviceName: 'Appointment Web App',
            title: 'Page Render Slowdown',
            severity: 'High',
            metricSummary: '1840ms · upstream API wait',
            timestamp: nowIso(),
          },
        ],
        logs: [
          {
            id: `EV-${Date.now()}-1`,
            timestamp: nowIso(),
            serviceId: 'database',
            serviceName: 'Database Service',
            level: 'FATAL',
            message: 'Simulated storage I/O queue depth = 148; lock wait 1920ms on appointments_idx.',
          },
          {
            id: `EV-${Date.now()}-2`,
            timestamp: nowIso(),
            serviceId: 'api',
            serviceName: 'Appointment API',
            level: 'ERROR',
            message: 'GET /api/sim/slots timed out waiting for primary DB pool (32/32 active).',
          },
          {
            id: `EV-${Date.now()}-3`,
            timestamp: nowIso(),
            serviceId: 'web-app',
            serviceName: 'Appointment Web App',
            level: 'WARN',
            message: 'Booking form submit exceeded 1500ms SLA threshold.',
          },
        ],
      },
      'high-cpu': {
        title: 'Appointment API CPU Saturation Under Burst Load',
        urgency: 'High',
        urgencyReason: 'API worker pods at 96% CPU causing degraded response times on Web App.',
        rootCauseServiceId: 'api',
        affected: ['api', 'web-app'],
        alerts: [
          {
            id: `ALT-${Date.now()}-1`,
            serviceId: 'api',
            serviceName: 'Appointment API',
            title: 'CPU Utilization > 94%',
            severity: 'High',
            metricSummary: '96% CPU · 740ms response',
            timestamp: nowIso(),
          },
          {
            id: `ALT-${Date.now()}-2`,
            serviceId: 'web-app',
            serviceName: 'Appointment Web App',
            title: 'Increased API Wait Time',
            severity: 'Medium',
            metricSummary: '810ms · 1.8% retries',
            timestamp: nowIso(),
          },
        ],
        logs: [
          {
            id: `EV-${Date.now()}-1`,
            timestamp: nowIso(),
            serviceId: 'api',
            serviceName: 'Appointment API',
            level: 'ERROR',
            message: 'CPU throttling detected on 2/2 Appointment API replicas (96% sustained).',
          },
          {
            id: `EV-${Date.now()}-2`,
            timestamp: nowIso(),
            serviceId: 'web-app',
            serviceName: 'Appointment Web App',
            level: 'WARN',
            message: 'HTTP 503 retry triggered for simulated check-in burst.',
          },
        ],
      },
      'memory-leak': {
        title: 'Notification Service Memory Leak Stalling Reminders',
        urgency: 'Medium',
        urgencyReason: 'SMS/email reminder delivery delayed due to 95% heap utilization.',
        rootCauseServiceId: 'notification',
        affected: ['notification', 'api'],
        alerts: [
          {
            id: `ALT-${Date.now()}-1`,
            serviceId: 'notification',
            serviceName: 'Notification Service',
            title: 'Memory Usage Critical (95%)',
            severity: 'Medium',
            metricSummary: '95% RAM · 520ms queue delay',
            timestamp: nowIso(),
          },
        ],
        logs: [
          {
            id: `EV-${Date.now()}-1`,
            timestamp: nowIso(),
            serviceId: 'notification',
            serviceName: 'Notification Service',
            level: 'ERROR',
            message: 'Unbounded template buffer cache retained 1.84GB / 1.92GB heap limit.',
          },
          {
            id: `EV-${Date.now()}-2`,
            timestamp: nowIso(),
            serviceId: 'api',
            serviceName: 'Appointment API',
            level: 'WARN',
            message: 'Async reminder dispatch ack delayed 520ms.',
          },
        ],
      },
      'network-failure': {
        title: 'Hospital Network Gateway Failure Causing Multi-Service Outage',
        urgency: 'Critical',
        urgencyReason: '5 services alerting simultaneously due to shared Network Gateway packet loss.',
        rootCauseServiceId: 'network',
        affected: ['network', 'web-app', 'api', 'database', 'auth', 'notification'],
        alerts: [
          {
            id: `ALT-${Date.now()}-1`,
            serviceId: 'network',
            serviceName: 'Hospital Network Gateway',
            title: 'Core Gateway Packet Drop (14.8%)',
            severity: 'Critical',
            metricSummary: '940ms jitter · 14.8% loss',
            timestamp: nowIso(),
          },
          {
            id: `ALT-${Date.now()}-2`,
            serviceId: 'web-app',
            serviceName: 'Appointment Web App',
            title: 'Ingress Timeout Cascade',
            severity: 'Critical',
            metricSummary: '1180ms · grouped to Gateway',
            timestamp: nowIso(),
          },
          {
            id: `ALT-${Date.now()}-3`,
            serviceId: 'api',
            serviceName: 'Appointment API',
            title: 'Upstream Mesh Unreachable',
            severity: 'Critical',
            metricSummary: '9.2% error rate · grouped',
            timestamp: nowIso(),
          },
          {
            id: `ALT-${Date.now()}-4`,
            serviceId: 'auth',
            serviceName: 'Authentication Service',
            title: 'Token Verification Timeout',
            severity: 'High',
            metricSummary: '1120ms · grouped to Gateway',
            timestamp: nowIso(),
          },
          {
            id: `ALT-${Date.now()}-5`,
            serviceId: 'database',
            serviceName: 'Database Service',
            title: 'Replica Heartbeat Jitter',
            severity: 'High',
            metricSummary: '1140ms · grouped to Gateway',
            timestamp: nowIso(),
          },
        ],
        logs: [
          {
            id: `EV-${Date.now()}-1`,
            timestamp: nowIso(),
            serviceId: 'network',
            serviceName: 'Hospital Network Gateway',
            level: 'FATAL',
            message: 'Interface eth0 RX drops 14.8%; campus mesh latency 940ms.',
          },
          {
            id: `EV-${Date.now()}-2`,
            timestamp: nowIso(),
            serviceId: 'auth',
            serviceName: 'Authentication Service',
            level: 'ERROR',
            message: 'Staff SSO handshake stalled on gateway route.',
          },
          {
            id: `EV-${Date.now()}-3`,
            timestamp: nowIso(),
            serviceId: 'api',
            serviceName: 'Appointment API',
            level: 'ERROR',
            message: 'Alert Grouping: 5 downstream alerts share root cause Hospital Network Gateway.',
          },
        ],
      },
      'unknown-anomaly': {
        title: 'Unknown Telemetry Anomaly (Weak / Ambiguous Evidence)',
        urgency: 'Medium',
        urgencyReason: 'Minor fluctuating latency across multiple nodes without a clear root cause.',
        rootCauseServiceId: 'unknown',
        affected: ['api', 'database'],
        alerts: [
          {
            id: `ALT-${Date.now()}-1`,
            serviceId: 'api',
            serviceName: 'Appointment API',
            title: 'Minor Intermittent Jitter',
            severity: 'Medium',
            metricSummary: '140ms transient · <0.8% errors',
            timestamp: nowIso(),
          },
        ],
        logs: [
          {
            id: `EV-${Date.now()}-1`,
            timestamp: nowIso(),
            serviceId: 'api',
            serviceName: 'Appointment API',
            level: 'WARN',
            message: 'Brief 180ms jitter spike; no error pattern identified.',
          },
          {
            id: `EV-${Date.now()}-2`,
            timestamp: nowIso(),
            serviceId: 'database',
            serviceName: 'Database Service',
            level: 'INFO',
            message: 'Query latency fluctuated briefly (22ms -> 115ms -> 28ms).',
          },
        ],
      },
    };

    const meta = scenarioMeta[scenarioId];
    for (const log of meta.logs) {
      this.recentLogs.unshift(log);
    }
    this.recentLogs = this.recentLogs.slice(0, 45);

    const store = loadStore();
    const diagnosis = await generateDiagnosis({
      scenarioId,
      services: this.services,
      logs: meta.logs,
      pastIncidents: store.incidents,
      language,
      simulateAiFailure: this.simulateAiFailure,
    });

    const incidentId = `INC-2026-${String(Math.floor(1000 + Math.random() * 8999))}`;
    const record: IncidentRecord = {
      id: incidentId,
      scenarioId,
      title: meta.title,
      status: diagnosis.uncertain ? 'investigating' : 'active',
      urgency: diagnosis.urgency || meta.urgency,
      urgencyReason: diagnosis.urgencyReason || meta.urgencyReason,
      startedAt: nowIso(),
      resolvedAt: null,
      mttrSeconds: null,
      rootCauseServiceId: diagnosis.rootCauseServiceId,
      affectedServices: meta.affected,
      groupedAlerts: meta.alerts,
      evidenceLogs: meta.logs,
      diagnosis,
      timeline: buildTimeline('human_approval'),
      executedActions: [],
      approvedFixTitle: null,
      approver: null,
      outcome: null,
      feedback: {
        diagnosisVote: null,
        fixVote: null,
        submittedAt: nowIso(),
      },
      lastFailedFixMessage: null,
      similarIncidentIds: diagnosis.similarIncidentIds || [],
    };

    this.activeIncident = record;
    saveIncidentRecord(record);

    appendAuditLogInStore({
      id: `AUD-${Date.now()}`,
      timestamp: nowIso(),
      actor: 'SENTINEL Detector',
      action: 'Incident Detected & Diagnosed',
      target: `${incidentId} (${scenarioId})`,
      result: 'Info',
      details: `${meta.alerts.length} alerts grouped · AI confidence ${diagnosis.confidence}% (${diagnosis.source})`,
    });

    return record;
  }

  public async retranslateActiveIncident(language: LanguageCode): Promise<IncidentRecord | null> {
    if (!this.activeIncident) return null;
    const store = loadStore();
    const diagnosis = await generateDiagnosis({
      scenarioId: this.activeIncident.scenarioId,
      services: this.services,
      logs: this.activeIncident.evidenceLogs,
      pastIncidents: store.incidents,
      language,
      simulateAiFailure: this.simulateAiFailure,
    });
    this.activeIncident = {
      ...this.activeIncident,
      diagnosis,
      urgencyReason: diagnosis.urgencyReason,
    };
    return this.activeIncident;
  }

  public acknowledgeIncident(actor = 'Sarah Jenkins (SRE)'): IncidentRecord | null {
    if (!this.activeIncident) return null;
    if (this.activeIncident.status === 'active') {
      this.activeIncident.status = 'acknowledged';
    }
    appendAuditLogInStore({
      id: `AUD-${Date.now()}`,
      timestamp: nowIso(),
      actor,
      action: 'Acknowledged Critical Alert',
      target: this.activeIncident.id,
      result: 'Info',
      details: 'Emergency siren muted and incident acknowledged by operator.',
    });
    return this.activeIncident;
  }

  public executeFix(
    fixOptionId: string,
    actor = 'Sarah Jenkins (SRE)'
  ): { incident: IncidentRecord; succeeded: boolean; message: string } | null {
    if (!this.activeIncident || !this.activeIncident.diagnosis) return null;

    const incident = this.activeIncident;
    const chosen = incident.diagnosis!.fixOptions.find((f) => f.id === fixOptionId);
    if (!chosen) return null;

    const scenario = incident.scenarioId;
    const actionType: FixActionType = chosen.actionType;

    // Determine whether this fix resolves the root cause realistically
    const successfulActionsByScenario: Record<ScenarioId, FixActionType[]> = {
      'db-delay': ['failover_replica'],
      'high-cpu': ['scale_up', 'rollback'],
      'memory-leak': ['restart'],
      'network-failure': ['restart'],
      'unknown-anomaly': [],
    };

    const succeeded = successfulActionsByScenario[scenario].includes(actionType);

    if (actionType === 'scale_up') {
      const apiSvc = this.services.find((s) => s.id === 'api');
      if (apiSvc) apiSvc.replicas = 4;
    }

    if (succeeded) {
      this.activeScenario = null;
      this.tick();

      const durationSec = Math.max(
        18,
        Math.round((Date.now() - new Date(incident.startedAt).getTime()) / 1000)
      );

      const actionRecord: ExecutedActionRecord = {
        id: `ACT-${Date.now()}`,
        fixOptionId: chosen.id,
        actionType: chosen.actionType,
        title: chosen.title,
        executedBy: actor,
        executedAt: nowIso(),
        succeeded: true,
        verificationMessage: `Recovery verified: all 6 services nominal within ${chosen.estimatedRecoverySec}s.`,
        undone: false,
      };

      incident.executedActions.push(actionRecord);
      incident.status = 'resolved';
      incident.resolvedAt = nowIso();
      incident.mttrSeconds = durationSec;
      incident.approvedFixTitle = chosen.title;
      incident.approver = actor;
      incident.outcome = `Recovered in ${durationSec}s · ${chosen.title}`;
      incident.lastFailedFixMessage = null;
      incident.timeline = buildTimeline('record_saved');

      this.pushLog(
        incident.rootCauseServiceId === 'unknown' ? 'api' : incident.rootCauseServiceId,
        'INFO',
        `Remediation verified: "${chosen.title}" restored healthy metrics.`
      );

      saveIncidentRecord(incident);
      appendAuditLogInStore({
        id: `AUD-${Date.now()}`,
        timestamp: nowIso(),
        actor,
        action: `Approved & Executed: ${chosen.title}`,
        target: incident.id,
        result: 'Success',
        details: actionRecord.verificationMessage,
      });

      return {
        incident,
        succeeded: true,
        message: actionRecord.verificationMessage,
      };
    }

    // Fix executed, but verifier detects problem persists!
    const recommended = incident.diagnosis!.fixOptions.find((f) => f.recommended);
    const nextHint = recommended
      ? `Suggested next option: "${recommended.title}".`
      : 'Manual engineering inspection recommended.';
    const failMsg = `Fix "${chosen.title}" completed, but health verifier detected metrics remain elevated. ${nextHint}`;

    const failRecord: ExecutedActionRecord = {
      id: `ACT-${Date.now()}`,
      fixOptionId: chosen.id,
      actionType: chosen.actionType,
      title: chosen.title,
      executedBy: actor,
      executedAt: nowIso(),
      succeeded: false,
      verificationMessage: failMsg,
      undone: false,
    };

    incident.executedActions.push(failRecord);
    incident.lastFailedFixMessage = failMsg;
    incident.timeline = buildTimeline('human_approval', 'recovery_verified');

    this.pushLog(
      incident.rootCauseServiceId === 'unknown' ? 'api' : incident.rootCauseServiceId,
      'WARN',
      failMsg
    );

    appendAuditLogInStore({
      id: `AUD-${Date.now()}`,
      timestamp: nowIso(),
      actor,
      action: `Executed Fix (Verification Failed): ${chosen.title}`,
      target: incident.id,
      result: 'Failed',
      details: failMsg,
    });

    return {
      incident,
      succeeded: false,
      message: failMsg,
    };
  }

  public undoAction(actionId: string, actor = 'Sarah Jenkins (SRE)'): IncidentRecord | null {
    if (!this.activeIncident) return null;
    const action = this.activeIncident.executedActions.find((a) => a.id === actionId);
    if (!action || action.undone) return null;

    action.undone = true;
    action.undoneAt = nowIso();

    if (action.actionType === 'scale_up') {
      const apiSvc = this.services.find((s) => s.id === 'api');
      if (apiSvc) apiSvc.replicas = 2;
    }

    if (action.succeeded) {
      // Re-open the simulated fault so undo genuinely reverts the fix
      this.activeScenario = this.activeIncident.scenarioId;
      this.activeIncident.status = 'acknowledged';
      this.activeIncident.resolvedAt = null;
      this.activeIncident.outcome = `Action "${action.title}" undone by ${actor}`;
      this.activeIncident.timeline = buildTimeline('human_approval');
      this.tick();
    }

    appendAuditLogInStore({
      id: `AUD-${Date.now()}`,
      timestamp: nowIso(),
      actor,
      action: `Undid Action: ${action.title}`,
      target: this.activeIncident.id,
      result: 'Info',
      details: 'Reverted remediation change and restored prior simulation state.',
    });

    return this.activeIncident;
  }

  public rejectFix(reason: string, actor = 'Sarah Jenkins (SRE)'): IncidentRecord | null {
    if (!this.activeIncident) return null;
    this.activeIncident.status = 'investigating';
    this.activeIncident.approver = actor;
    this.activeIncident.outcome = `Automated remediation rejected by ${actor}: ${reason || 'Manual investigation chosen'}`;

    appendAuditLogInStore({
      id: `AUD-${Date.now()}`,
      timestamp: nowIso(),
      actor,
      action: 'Rejected Automated Fix',
      target: this.activeIncident.id,
      result: 'Rejected',
      details: reason || 'Operator opted for manual review.',
    });

    saveIncidentRecord(this.activeIncident);
    return this.activeIncident;
  }

  public submitFeedback(incidentId: string, feedback: Partial<IncidentFeedback>): IncidentRecord | null {
    if (this.activeIncident && this.activeIncident.id === incidentId) {
      this.activeIncident = {
        ...this.activeIncident,
        feedback: {
          ...this.activeIncident.feedback,
          ...feedback,
          submittedAt: nowIso(),
        },
      };
      saveIncidentRecord(this.activeIncident);
    }
    const updated = updateIncidentFeedbackInStore(incidentId, feedback);
    appendAuditLogInStore({
      id: `AUD-${Date.now()}`,
      timestamp: nowIso(),
      actor: 'Sarah Jenkins (SRE)',
      action: 'Submitted AI Learning Feedback',
      target: incidentId,
      result: 'Info',
      details: `Diagnosis vote: ${feedback.diagnosisVote ?? 'unchanged'} · Fix vote: ${feedback.fixVote ?? 'unchanged'}`,
    });
    return updated ?? this.activeIncident;
  }

  public resetToHealthy(actor = 'Sarah Jenkins (SRE)'): SystemSnapshot {
    this.activeScenario = null;
    this.activeIncident = null;
    for (const s of this.services) {
      s.replicas = s.id === 'api' ? 2 : 1;
    }
    this.tick();
    this.pushLog('web-app', 'INFO', 'System reset to healthy simulated baseline.');
    appendAuditLogInStore({
      id: `AUD-${Date.now()}`,
      timestamp: nowIso(),
      actor,
      action: 'Reset Simulation to Healthy',
      target: 'All 6 Simulated Services',
      result: 'Success',
      details: 'Cleared active fault injection and restored nominal metrics.',
    });
    return this.getSnapshot();
  }

  public setDemoMode(enabled: boolean): boolean {
    this.demoMode = enabled;
    appendAuditLogInStore({
      id: `AUD-${Date.now()}`,
      timestamp: nowIso(),
      actor: 'Sarah Jenkins (SRE)',
      action: enabled ? 'Enabled Demo Sandbox Mode' : 'Toggled Simulation Safeguard Notice',
      target: 'Global Console',
      result: 'Info',
      details: enabled
        ? 'Simulation: no real hospital systems are touched.'
        : 'Demo safeguard verified active (simulation environment only).',
    });
    return this.demoMode;
  }

  public setSimulateAiFailure(enabled: boolean): boolean {
    this.simulateAiFailure = enabled;
    appendAuditLogInStore({
      id: `AUD-${Date.now()}`,
      timestamp: nowIso(),
      actor: 'Sarah Jenkins (SRE)',
      action: enabled ? 'Enabled AI Failure Simulation' : 'Restored Live Gemini AI Mode',
      target: 'AI Diagnosis Engine',
      result: 'Info',
      details: enabled
        ? 'Rule-based fallback active for resilience testing.'
        : 'Gemini API diagnosis active (falls back automatically if key unavailable).',
    });
    return this.simulateAiFailure;
  }

  public async chat(
    question: string,
    language: LanguageCode,
    history: ConversationTurn[] = []
  ): Promise<{ reply: string; source: 'gemini' | 'rule-based-fallback' }> {
    return generateOpsChatReply({
      question,
      language,
      services: this.services,
      activeIncident: this.activeIncident,
      recentLogs: this.recentLogs,
      recentTrends: getIncidentTrends30d(),
      history,
      simulateAiFailure: this.simulateAiFailure,
    });
  }

  public getLiveVoiceContextString(): string {
    const snap = this.getSnapshot();
    return JSON.stringify({
      services: snap.services.map((s) => ({
        name: s.name,
        status: s.status,
        responseTimeMs: s.responseTimeMs,
        cpuPercent: s.cpuPercent,
        memoryPercent: s.memoryPercent,
        errorRate: s.errorRate,
      })),
      activeIncident: snap.activeIncident
        ? {
            id: snap.activeIncident.id,
            title: snap.activeIncident.title,
            urgency: snap.activeIncident.urgency,
            status: snap.activeIncident.status,
            cause: snap.activeIncident.diagnosis?.plainLanguageCause,
            recommendedFix: snap.activeIncident.diagnosis?.fixOptions.find((f) => f.recommended)?.title,
          }
        : null,
      healthScore: snap.healthScore,
    });
  }

  public async localizeAlert(language: LanguageCode): Promise<{ text: string }> {
    if (!this.activeIncident) {
      return { text: '' };
    }
    const text = await generateLocalizedAlertMessage({
      title: this.activeIncident.title,
      urgency: this.activeIncident.urgency,
      cause: this.activeIncident.diagnosis?.plainLanguageCause || this.activeIncident.urgencyReason,
      language,
      simulateAiFailure: this.simulateAiFailure,
    });
    return { text };
  }
}

export const simulator = new SentinelSimulator();
