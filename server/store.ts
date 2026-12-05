import fs from 'node:fs';
import path from 'node:path';
import type {
  AuditLogEntry,
  IncidentFeedback,
  IncidentRecord,
  TrendDayBucket,
} from '../src/types/sentinel.ts';

interface SentinelStoreData {
  incidents: IncidentRecord[];
  auditLogs: AuditLogEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'sentinel-store.json');

const SEED_INCIDENTS: IncidentRecord[] = [
  {
    id: 'INC-2026-0841',
    scenarioId: 'db-delay',
    title: 'Primary Appointment Database Read Latency Spike',
    status: 'resolved',
    urgency: 'Critical',
    urgencyReason: 'Outpatient scheduling queue latency exceeded 2.1s across registration desks.',
    startedAt: new Date(Date.now() - 1000 * 60 * 60 * 28).toISOString(),
    resolvedAt: new Date(Date.now() - 1000 * 60 * 60 * 28 + 1000 * 95).toISOString(),
    mttrSeconds: 95,
    rootCauseServiceId: 'database',
    affectedServices: ['database', 'api', 'web-app'],
    groupedAlerts: [
      {
        id: 'ALT-841-1',
        serviceId: 'database',
        serviceName: 'Database Service',
        title: 'Query p99 latency > 1800ms',
        severity: 'Critical',
        metricSummary: '1940ms avg · I/O lock contention',
        timestamp: new Date(Date.now() - 1000 * 60 * 60 * 28).toISOString(),
      },
      {
        id: 'ALT-841-2',
        serviceId: 'api',
        serviceName: 'Appointment API',
        title: 'Upstream DB pool saturation',
        severity: 'High',
        metricSummary: '1420ms · 4.8% HTTP 504',
        timestamp: new Date(Date.now() - 1000 * 60 * 60 * 28).toISOString(),
      },
    ],
    evidenceLogs: [],
    diagnosis: {
      summary: 'Appointment booking became slow because the primary Database Service experienced disk I/O contention.',
      plainLanguageCause:
        'The appointment system slowed down because the main Database Service took nearly 2 seconds to answer each schedule lookup.',
      simplerExplanation:
        'Think of the database like the hospital central filing room. Too many heavy searches queued at the window, making every reception screen wait.',
      confidence: 94,
      urgency: 'Critical',
      urgencyReason: 'Simulated outpatient scheduling portal timed out for new slot reservations.',
      rootCauseServiceId: 'database',
      rootCauseServiceName: 'Database Service',
      uncertain: false,
      investigationSteps: [],
      evidenceSummary: [
        'Database Service response time jumped from 24ms to 1940ms.',
        'Appointment API logged connection pool wait timeouts.',
      ],
      similarIncidentIds: [],
      fixOptions: [],
      source: 'rule-based-fallback',
      language: 'en',
    },
    timeline: [],
    executedActions: [
      {
        id: 'ACT-841-1',
        fixOptionId: 'fix-failover',
        actionType: 'failover_replica',
        title: 'Failover to Standby Read Replica',
        executedBy: 'Sarah Jenkins (SRE)',
        executedAt: new Date(Date.now() - 1000 * 60 * 60 * 28 + 1000 * 70).toISOString(),
        succeeded: true,
        verificationMessage: 'Database response time stabilized at 26ms with zero errors.',
        undone: false,
      },
    ],
    approvedFixTitle: 'Failover to Standby Read Replica',
    approver: 'Sarah Jenkins (SRE)',
    outcome: 'Recovered in 95s · Zero dropped simulated bookings',
    feedback: {
      diagnosisVote: 'up',
      fixVote: 'up',
      comment: 'Replica failover restored latency immediately.',
      submittedAt: new Date(Date.now() - 1000 * 60 * 60 * 27).toISOString(),
    },
    lastFailedFixMessage: null,
    similarIncidentIds: [],
  },
  {
    id: 'INC-2026-0836',
    scenarioId: 'high-cpu',
    title: 'Appointment API Compute Saturation During Morning Check-In Burst',
    status: 'resolved',
    urgency: 'High',
    urgencyReason: 'API CPU reached 96% under simulated morning check-in traffic.',
    startedAt: new Date(Date.now() - 1000 * 60 * 60 * 74).toISOString(),
    resolvedAt: new Date(Date.now() - 1000 * 60 * 60 * 74 + 1000 * 78).toISOString(),
    mttrSeconds: 78,
    rootCauseServiceId: 'api',
    affectedServices: ['api', 'web-app'],
    groupedAlerts: [],
    evidenceLogs: [],
    diagnosis: {
      summary: 'Appointment API pods reached CPU saturation (96%) causing elevated queue times.',
      plainLanguageCause:
        'The Appointment API server ran out of processor headroom while handling concurrent booking requests.',
      simplerExplanation:
        'Only two servers were doing all the work for incoming requests, so adding extra servers immediately cleared the line.',
      confidence: 91,
      urgency: 'High',
      urgencyReason: 'API latency rose to 720ms with occasional 503 retries.',
      rootCauseServiceId: 'api',
      rootCauseServiceName: 'Appointment API',
      uncertain: false,
      investigationSteps: [],
      evidenceSummary: ['Appointment API CPU held above 95% for 3 intervals.'],
      similarIncidentIds: [],
      fixOptions: [],
      source: 'rule-based-fallback',
      language: 'en',
    },
    timeline: [],
    executedActions: [],
    approvedFixTitle: 'Scale Appointment API (+2 Replicas)',
    approver: 'Dr. Aarav Mehta (IT Ops Lead)',
    outcome: 'Recovered in 78s · CPU dropped to 38%',
    feedback: {
      diagnosisVote: 'up',
      fixVote: 'up',
      submittedAt: new Date(Date.now() - 1000 * 60 * 60 * 73).toISOString(),
    },
    lastFailedFixMessage: null,
    similarIncidentIds: [],
  },
  {
    id: 'INC-2026-0829',
    scenarioId: 'memory-leak',
    title: 'Notification Worker Heap Exhaustion',
    status: 'resolved',
    urgency: 'Medium',
    urgencyReason: 'SMS/email reminder delivery delayed due to memory pressure.',
    startedAt: new Date(Date.now() - 1000 * 60 * 60 * 120).toISOString(),
    resolvedAt: new Date(Date.now() - 1000 * 60 * 60 * 120 + 1000 * 64).toISOString(),
    mttrSeconds: 64,
    rootCauseServiceId: 'notification',
    affectedServices: ['notification'],
    groupedAlerts: [],
    evidenceLogs: [],
    diagnosis: {
      summary: 'Notification Service retained uncollected template buffers, driving memory usage to 96%.',
      plainLanguageCause:
        'The reminder messaging service slowly filled up its memory and stalled before sending simulated SMS/email reminders.',
      simplerExplanation:
        'The reminder service kept holding old message drafts in memory until it ran out of space. A clean restart cleared the slate.',
      confidence: 89,
      urgency: 'Medium',
      urgencyReason: 'Booking confirmations succeeded, but reminder messages queued.',
      rootCauseServiceId: 'notification',
      rootCauseServiceName: 'Notification Service',
      uncertain: false,
      investigationSteps: [],
      evidenceSummary: ['Notification Service memory climbed steadily to 96%.'],
      similarIncidentIds: [],
      fixOptions: [],
      source: 'rule-based-fallback',
      language: 'en',
    },
    timeline: [],
    executedActions: [],
    approvedFixTitle: 'Rolling Restart of Notification Service',
    approver: 'Sarah Jenkins (SRE)',
    outcome: 'Recovered in 64s · Memory normalized to 34%',
    feedback: {
      diagnosisVote: 'up',
      fixVote: 'up',
      submittedAt: new Date(Date.now() - 1000 * 60 * 60 * 119).toISOString(),
    },
    lastFailedFixMessage: null,
    similarIncidentIds: [],
  },
];

const SEED_AUDIT: AuditLogEntry[] = [
  {
    id: 'AUD-SEED-1',
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 28 + 1000 * 95).toISOString(),
    actor: 'Sarah Jenkins (SRE)',
    action: 'Approved & Executed Fix',
    target: 'Database Service (INC-2026-0841)',
    result: 'Success',
    details: 'Failover to Standby Read Replica verified healthy at 26ms.',
  },
  {
    id: 'AUD-SEED-2',
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 74 + 1000 * 78).toISOString(),
    actor: 'Dr. Aarav Mehta (IT Ops Lead)',
    action: 'Approved & Executed Fix',
    target: 'Appointment API (INC-2026-0836)',
    result: 'Success',
    details: 'Scaled API replicas from 2 to 4; CPU stabilized at 38%.',
  },
];

function ensureStoreFile(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_FILE)) {
    const initial: SentinelStoreData = {
      incidents: SEED_INCIDENTS,
      auditLogs: SEED_AUDIT,
    };
    fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), 'utf-8');
  }
}

export function loadStore(): SentinelStoreData {
  try {
    ensureStoreFile();
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<SentinelStoreData>;
    return {
      incidents: Array.isArray(parsed.incidents) ? parsed.incidents : [...SEED_INCIDENTS],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [...SEED_AUDIT],
    };
  } catch {
    return {
      incidents: [...SEED_INCIDENTS],
      auditLogs: [...SEED_AUDIT],
    };
  }
}

export function saveStore(data: SentinelStoreData): void {
  try {
    ensureStoreFile();
    const tmpFile = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tmpFile, STORE_FILE);
  } catch (err) {
    console.error('Failed to persist store:', err);
  }
}

export function saveIncidentRecord(record: IncidentRecord): IncidentRecord[] {
  const store = loadStore();
  const idx = store.incidents.findIndex((item) => item.id === record.id);
  if (idx >= 0) {
    store.incidents[idx] = record;
  } else {
    store.incidents.unshift(record);
  }
  store.incidents = store.incidents.slice(0, 60);
  saveStore(store);
  return store.incidents;
}

export function updateIncidentFeedbackInStore(
  incidentId: string,
  feedback: Partial<IncidentFeedback>
): IncidentRecord | null {
  const store = loadStore();
  const idx = store.incidents.findIndex((item) => item.id === incidentId);
  if (idx < 0) return null;
  store.incidents[idx] = {
    ...store.incidents[idx],
    feedback: {
      ...store.incidents[idx].feedback,
      ...feedback,
      submittedAt: new Date().toISOString(),
    },
  };
  saveStore(store);
  return store.incidents[idx];
}

export function appendAuditLogInStore(entry: AuditLogEntry): AuditLogEntry[] {
  const store = loadStore();
  store.auditLogs.unshift(entry);
  store.auditLogs = store.auditLogs.slice(0, 120);
  saveStore(store);
  return store.auditLogs;
}

// Deterministic 30-day simulated historical baseline merged with live persisted incidents
export function getIncidentTrends30d(): TrendDayBucket[] {
  const store = loadStore();
  const buckets: TrendDayBucket[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Baseline synthetic pattern across 30 days highlighting recurring DB & CPU bottlenecks
  const baselinePattern: Array<[number, number, number, number, number]> = [
    [1, 0, 0, 0, 0],
    [0, 1, 0, 0, 0],
    [1, 1, 0, 0, 0],
    [0, 0, 1, 0, 0],
    [2, 1, 0, 0, 0],
    [0, 0, 0, 1, 0],
    [1, 0, 1, 0, 0],
    [0, 2, 0, 0, 0],
    [1, 1, 0, 0, 1],
    [0, 0, 0, 0, 0],
    [2, 0, 1, 0, 0],
    [1, 1, 0, 0, 0],
    [0, 1, 1, 0, 0],
    [1, 0, 0, 1, 0],
    [2, 2, 0, 0, 0],
    [0, 1, 0, 0, 1],
    [1, 0, 1, 0, 0],
    [0, 0, 0, 0, 0],
    [2, 1, 0, 0, 0],
    [1, 1, 1, 0, 0],
    [0, 2, 0, 0, 0],
    [1, 0, 0, 1, 0],
    [0, 1, 1, 0, 0],
    [2, 1, 0, 0, 0],
    [1, 0, 0, 0, 1],
    [0, 1, 1, 0, 0],
    [1, 2, 0, 0, 0],
    [1, 1, 0, 0, 0],
    [1, 0, 1, 0, 0],
    [0, 0, 0, 0, 0],
  ];

  const byIso = new Map<string, TrendDayBucket>();

  for (let i = 29; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400000);
    const isoDate = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
    const [dbDelay, highCpu, memoryLeak, networkFailure, unknownAnomaly] =
      baselinePattern[29 - i] || [0, 0, 0, 0, 0];

    const bucket: TrendDayBucket = {
      date: label,
      isoDate,
      dbDelay,
      highCpu,
      memoryLeak,
      networkFailure,
      unknownAnomaly,
      total: dbDelay + highCpu + memoryLeak + networkFailure + unknownAnomaly,
    };
    buckets.push(bucket);
    byIso.set(isoDate, bucket);
  }

  // Merge actual persisted incidents from store (excluding the 3 seed records already echoed in baseline)
  const seedIds = new Set(['INC-2026-0841', 'INC-2026-0836', 'INC-2026-0829']);
  for (const inc of store.incidents) {
    if (seedIds.has(inc.id)) continue;
    const iso = inc.startedAt.slice(0, 10);
    const target = byIso.get(iso);
    if (!target) continue;
    if (inc.scenarioId === 'db-delay') target.dbDelay += 1;
    else if (inc.scenarioId === 'high-cpu') target.highCpu += 1;
    else if (inc.scenarioId === 'memory-leak') target.memoryLeak += 1;
    else if (inc.scenarioId === 'network-failure') target.networkFailure += 1;
    else target.unknownAnomaly += 1;
    target.total =
      target.dbDelay +
      target.highCpu +
      target.memoryLeak +
      target.networkFailure +
      target.unknownAnomaly;
  }

  return buckets;
}
