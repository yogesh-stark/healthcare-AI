export type ServiceId =
  | 'web-app'
  | 'api'
  | 'database'
  | 'auth'
  | 'notification'
  | 'network';

export type ServiceStatus = 'healthy' | 'degraded' | 'critical';

export type UrgencyLevel = 'Critical' | 'High' | 'Medium' | 'Low';

export type ScenarioId =
  | 'db-delay'
  | 'high-cpu'
  | 'memory-leak'
  | 'network-failure'
  | 'unknown-anomaly';

export type FixActionType =
  | 'failover_replica'
  | 'scale_up'
  | 'restart'
  | 'clear_cache'
  | 'rollback';

export type LanguageCode = 'en' | 'ta' | 'hi' | 'te' | 'ml' | 'kn';

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  nativeLabel: string;
  locale: string;
  fontClass: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', locale: 'en-IN', fontClass: 'lang-en' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', locale: 'ta-IN', fontClass: 'lang-ta' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', locale: 'hi-IN', fontClass: 'lang-hi' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', locale: 'te-IN', fontClass: 'lang-te' },
  { code: 'ml', label: 'Malayalam', nativeLabel: 'മലയാളം', locale: 'ml-IN', fontClass: 'lang-ml' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', locale: 'kn-IN', fontClass: 'lang-kn' },
];

export interface MetricPoint {
  timestamp: string;
  responseTimeMs: number;
  cpuPercent: number;
  memoryPercent: number;
  errorRate: number;
}

export interface SimulatedService {
  id: ServiceId;
  name: string;
  shortName: string;
  role: string;
  status: ServiceStatus;
  responseTimeMs: number;
  cpuPercent: number;
  memoryPercent: number;
  errorRate: number;
  replicas: number;
  dependencies: ServiceId[];
  affectedByCascade: boolean;
  cascadeSource: ServiceId | null;
  lastUpdated: string;
  history: MetricPoint[];
}

export interface LogEntry {
  id: string;
  timestamp: string;
  serviceId: ServiceId;
  serviceName: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'FATAL';
  message: string;
}

export interface GroupedAlert {
  id: string;
  serviceId: ServiceId;
  serviceName: string;
  title: string;
  severity: UrgencyLevel;
  metricSummary: string;
  timestamp: string;
}

export interface FixOption {
  id: string;
  actionType: FixActionType;
  title: string;
  description: string;
  benefit: string;
  risk: string;
  benefitScore: number;
  riskScore: number;
  estimatedRecoverySec: number;
  extraCostPerHourUsd: number;
  recommended: boolean;
  risky: boolean;
  predictedOutcome: string;
  changeSummary: string;
}

export interface DiagnosisResult {
  summary: string;
  plainLanguageCause: string;
  simplerExplanation: string;
  confidence: number;
  urgency: UrgencyLevel;
  urgencyReason: string;
  rootCauseServiceId: ServiceId | 'unknown';
  rootCauseServiceName: string;
  uncertain: boolean;
  investigationSteps: string[];
  evidenceSummary: string[];
  similarIncidentIds: string[];
  fixOptions: FixOption[];
  source: 'gemini' | 'rule-based-fallback';
  language: LanguageCode;
  fallbackNotice?: string;
}

export type TimelineStageId =
  | 'problem_introduced'
  | 'detected'
  | 'evidence_collected'
  | 'ai_diagnosed'
  | 'fixes_compared'
  | 'human_approval'
  | 'fix_executed'
  | 'recovery_verified'
  | 'record_saved';

export interface TimelineStep {
  id: TimelineStageId;
  label: string;
  detail: string;
  status: 'completed' | 'active' | 'pending' | 'failed';
  timestamp: string | null;
}

export interface ExecutedActionRecord {
  id: string;
  fixOptionId: string;
  actionType: FixActionType;
  title: string;
  executedBy: string;
  executedAt: string;
  succeeded: boolean;
  verificationMessage: string;
  undone: boolean;
  undoneAt?: string;
}

export interface IncidentFeedback {
  diagnosisVote: 'up' | 'down' | null;
  fixVote: 'up' | 'down' | null;
  comment?: string;
  submittedAt: string;
}

export interface IncidentRecord {
  id: string;
  scenarioId: ScenarioId;
  title: string;
  status: 'active' | 'acknowledged' | 'resolving' | 'resolved' | 'rejected' | 'investigating';
  urgency: UrgencyLevel;
  urgencyReason: string;
  startedAt: string;
  resolvedAt: string | null;
  mttrSeconds: number | null;
  rootCauseServiceId: ServiceId | 'unknown';
  affectedServices: ServiceId[];
  groupedAlerts: GroupedAlert[];
  evidenceLogs: LogEntry[];
  diagnosis: DiagnosisResult | null;
  timeline: TimelineStep[];
  executedActions: ExecutedActionRecord[];
  approvedFixTitle: string | null;
  approver: string | null;
  outcome: string | null;
  feedback: IncidentFeedback;
  lastFailedFixMessage: string | null;
  similarIncidentIds: string[];
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  result: 'Success' | 'Failed' | 'Rejected' | 'Info';
  details: string;
}

export interface TrendDayBucket {
  date: string;
  isoDate: string;
  dbDelay: number;
  highCpu: number;
  memoryLeak: number;
  networkFailure: number;
  unknownAnomaly: number;
  total: number;
}

export interface ConversationTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface SystemSnapshot {
  services: SimulatedService[];
  activeIncident: IncidentRecord | null;
  demoMode: boolean;
  simulateAiFailure: boolean;
  healthScore: number;
  activeIncidentCount: number;
  mttrSeconds: number;
  uptimePercent: number;
  recentLogs: LogEntry[];
  auditLogs: AuditLogEntry[];
  incidentHistoryCount: number;
  recentTrends: TrendDayBucket[];
  timestamp: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  language: LanguageCode;
  timestamp: string;
  source?: 'gemini' | 'rule-based-fallback';
}
