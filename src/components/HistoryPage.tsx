import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Link2,
  RefreshCw,
  Search,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import type { AuditLogEntry, IncidentRecord } from '../types/sentinel';

interface HistoryPageProps {
  onSubmitFeedback: (
    incidentId: string,
    vote: { diagnosisVote?: 'up' | 'down'; fixVote?: 'up' | 'down' }
  ) => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({ onSubmitFeedback }) => {
  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'resolved' | 'other'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const loadHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/history');
      if (!res.ok) throw new Error('Failed to load history');
      const data = (await res.json()) as {
        incidents: IncidentRecord[];
        auditLogs: AuditLogEntry[];
      };
      setIncidents(data.incidents || []);
      setAuditLogs(data.auditLogs || []);
    } catch {
      setError('Could not load incident history. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const filteredIncidents = useMemo(() => {
    return incidents.filter((inc) => {
      if (filter === 'resolved' && inc.status !== 'resolved') return false;
      if (filter === 'other' && inc.status === 'resolved') return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        inc.id.toLowerCase().includes(q) ||
        inc.title.toLowerCase().includes(q) ||
        (inc.diagnosis?.plainLanguageCause ?? '').toLowerCase().includes(q) ||
        (inc.approvedFixTitle ?? '').toLowerCase().includes(q)
      );
    });
  }, [incidents, filter, query]);

  const findSimilarCases = (inc: IncidentRecord) =>
    incidents.filter((other) => other.id !== inc.id && other.scenarioId === inc.scenarioId).slice(0, 2);

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-3xl text-[#12091E] dark:text-[#F6F0FF]">
            Incident History & Audit Log
          </h1>
          <p className="text-[15px] text-[#2E1D47]/85 dark:text-[#D6C8F0]">
            Recorded simulated incidents, operator feedback used by AI learning, and full safety audit trail.
          </p>
        </div>
        <button
          type="button"
          onClick={loadHistory}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#160C24] text-[#C8FF2E] border-2 border-[#C8FF2E]/60 hover:bg-[#221438] text-sm font-bold shrink-0"
        >
          <RefreshCw className="w-4 h-4 text-[#00E5FF]" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#6246FF] dark:text-[#00E5FF] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search incident ID, cause, or fix..."
            aria-label="Search incidents"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF0D7] dark:bg-[#160D24] border-2 border-[#FF9422]/60 dark:border-[#332052] text-sm text-[#12091E] dark:text-[#F6F0FF] focus:outline-none focus:border-[#6246FF]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#160C24] border border-[#332052] w-fit">
          {(['all', 'resolved', 'other'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-1.5 rounded-lg text-[13px] font-bold capitalize transition-colors ${
                filter === tab
                  ? 'bg-[#C8FF2E] text-[#12091E]'
                  : 'text-[#D6C8F0] hover:text-[#00E5FF]'
              }`}
            >
              {tab === 'other' ? 'Investigating / Rejected' : tab}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-[#FF3D7F]/15 border-2 border-[#FF3D7F]/50 p-4 text-sm font-semibold text-[#B9124E] dark:text-[#FF85AE]">
          {error}
        </div>
      )}

      {/* Incident List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-28 rounded-2xl bg-[#DFF7EE]/70 dark:bg-[#160D24]/70 animate-pulse border border-[#00C49A]/40 dark:border-[#332052]"
            />
          ))}
        </div>
      ) : filteredIncidents.length === 0 ? (
        <div className="rounded-2xl bg-[#F6E4F6] dark:bg-[#160D24] border-2 border-[#DF87E8]/60 dark:border-[#332052] p-8 text-center text-[15px] text-[#2E1D47] dark:text-[#D6C8F0]">
          No recorded incidents match your filter yet. Run a scenario in Chaos Lab to log new records.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredIncidents.map((inc, idx) => {
            const similar = findSimilarCases(inc);
            const isHighlighted = selectedId === inc.id;
            const paletteCard =
              idx % 3 === 0
                ? 'bg-[#FAF0D7] border-[#FF9422]/60'
                : idx % 3 === 1
                  ? 'bg-[#DFF7EE] border-[#00C49A]/60'
                  : 'bg-[#F6E4F6] border-[#DF87E8]/70';
            return (
              <article
                key={inc.id}
                id={`hist-${inc.id}`}
                className={`rounded-2xl ${paletteCard} dark:bg-[#160D24] dark:border-[#332052] border-2 p-5 shadow-sm space-y-3 transition-all ${
                  isHighlighted ? 'ring-2 ring-[#FF3D7F]' : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[13px]">
                      <span className="font-mono-tabular font-extrabold text-[#4328D9] dark:text-[#00E5FF]">
                        {inc.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-bold text-[#12091E] dark:text-[#F6F0FF]">
                        {inc.urgency}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#2E1D47]/80 dark:text-[#D6C8F0]">
                        {new Date(inc.startedAt).toLocaleString()}
                      </span>
                    </div>
                    <h2 className="font-display font-bold text-lg text-[#12091E] dark:text-[#F6F0FF]">
                      {inc.title}
                    </h2>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-bold border ${
                      inc.status === 'resolved'
                        ? 'bg-[#12091E] border-[#C8FF2E] text-[#C8FF2E]'
                        : 'bg-[#FF3D7F]/20 border-[#FF3D7F] text-[#B9124E] dark:text-[#FF85AE]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span className="capitalize">{inc.status}</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 bg-white/65 dark:bg-[#1E1233] rounded-xl p-3.5 text-[13px] border border-[#2E1D47]/10 dark:border-[#332052]">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#6246FF] dark:text-[#00E5FF] font-bold">
                      AI Diagnosis
                    </div>
                    <div className="mt-0.5 text-[#12091E] dark:text-[#F6F0FF]">
                      {inc.diagnosis?.plainLanguageCause || inc.urgencyReason}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#6246FF] dark:text-[#00E5FF] font-bold">
                      Approved Fix
                    </div>
                    <div className="mt-0.5 font-semibold text-[#12091E] dark:text-[#F6F0FF]">
                      {inc.approvedFixTitle || 'Manual / Pending'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#6246FF] dark:text-[#00E5FF] font-bold">
                      Approver
                    </div>
                    <div className="mt-0.5 text-[#12091E] dark:text-[#F6F0FF]">
                      {inc.approver || 'Human Operator'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#6246FF] dark:text-[#00E5FF] font-bold">
                      Outcome
                    </div>
                    <div className="mt-0.5 text-[#12091E] dark:text-[#F6F0FF]">
                      {inc.outcome || 'Recorded'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2 text-[13px]">
                    <Link2 className="w-4 h-4 text-[#6246FF] dark:text-[#C8FF2E]" />
                    <span className="text-[#2E1D47]/85 dark:text-[#D6C8F0]">Similar cases:</span>
                    {similar.length === 0 ? (
                      <span className="text-[#2E1D47]/65 dark:text-[#D6C8F0]/60">None recorded</span>
                    ) : (
                      similar.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setSelectedId(s.id);
                            document.getElementById(`hist-${s.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }}
                          className="font-mono-tabular font-bold text-[#4328D9] dark:text-[#00E5FF] hover:underline"
                        >
                          {s.id}
                        </button>
                      ))
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-[13px]">
                    <span className="text-[#2E1D47]/80 dark:text-[#D6C8F0]">AI Accuracy:</span>
                    <button
                      type="button"
                      onClick={() => {
                        onSubmitFeedback(inc.id, { diagnosisVote: 'up' });
                        setIncidents((prev) =>
                          prev.map((x) =>
                            x.id === inc.id
                              ? { ...x, feedback: { ...x.feedback, diagnosisVote: 'up' } }
                              : x
                          )
                        );
                      }}
                      className={`p-1.5 rounded-lg border ${
                        inc.feedback?.diagnosisVote === 'up'
                          ? 'bg-[#12091E] border-[#C8FF2E] text-[#C8FF2E]'
                          : 'border-[#2E1D47]/25 dark:border-[#332052]'
                      }`}
                      aria-label={`Mark ${inc.id} diagnosis helpful`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSubmitFeedback(inc.id, { diagnosisVote: 'down' });
                        setIncidents((prev) =>
                          prev.map((x) =>
                            x.id === inc.id
                              ? { ...x, feedback: { ...x.feedback, diagnosisVote: 'down' } }
                              : x
                          )
                        );
                      }}
                      className={`p-1.5 rounded-lg border ${
                        inc.feedback?.diagnosisVote === 'down'
                          ? 'bg-[#FF3D7F]/20 border-[#FF3D7F] text-[#FF3D7F]'
                          : 'border-[#2E1D47]/25 dark:border-[#332052]'
                      }`}
                      aria-label={`Mark ${inc.id} diagnosis inaccurate`}
                    >
                      <ThumbsDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Safety Audit Log Table */}
      <section className="rounded-2xl bg-[#160C24] text-[#F6F0FF] border-2 border-[#6246FF]/55 p-5 sm:p-6 shadow-md space-y-4">
        <div className="flex items-center gap-2.5">
          <ClipboardList className="w-5 h-5 text-[#C8FF2E]" />
          <div>
            <h2 className="font-display font-bold text-lg">Action & Approval Audit Log</h2>
            <p className="text-[13px] text-[#D6C8F0]">
              Immutable ledger recording every simulation trigger, human approval, rejection, and undo.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#332052] text-[#FF9422] text-[12px] uppercase tracking-wider">
                <th className="py-2.5 pr-4">When</th>
                <th className="py-2.5 pr-4">Who</th>
                <th className="py-2.5 pr-4">Action</th>
                <th className="py-2.5 pr-4">Target</th>
                <th className="py-2.5 pr-4">Result</th>
                <th className="py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2E1D47]">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-[#221438]/75">
                  <td className="py-2.5 pr-4 font-mono-tabular whitespace-nowrap text-[#D6C8F0]">
                    {new Date(log.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </td>
                  <td className="py-2.5 pr-4 font-medium whitespace-nowrap">{log.actor}</td>
                  <td className="py-2.5 pr-4">{log.action}</td>
                  <td className="py-2.5 pr-4 font-mono-tabular text-[#00E5FF] whitespace-nowrap">
                    {log.target}
                  </td>
                  <td className="py-2.5 pr-4 whitespace-nowrap">
                    <span
                      className={`font-bold ${
                        log.result === 'Success'
                          ? 'text-[#C8FF2E]'
                          : log.result === 'Failed' || log.result === 'Rejected'
                            ? 'text-[#FF3D7F]'
                            : 'text-[#00E5FF]'
                      }`}
                    >
                      {log.result}
                    </span>
                  </td>
                  <td className="py-2.5 text-[#FAF0D7]/90">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
