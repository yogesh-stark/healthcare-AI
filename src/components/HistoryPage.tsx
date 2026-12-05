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
          <h1 className="font-display font-bold text-3xl text-[#0E1013] dark:text-[#FAF6EE]">
            Incident History & Audit Log
          </h1>
          <p className="text-[15px] text-[#262B34]/80 dark:text-[#D9C7A3]/85">
            Recorded simulated incidents, operator feedback used by AI learning, and full safety audit trail.
          </p>
        </div>
        <button
          type="button"
          onClick={loadHistory}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#14171C] text-[#FAF6EE] border border-[#262B34] hover:border-[#3D8BFF] text-sm font-medium shrink-0"
        >
          <RefreshCw className="w-4 h-4 text-[#3D8BFF]" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#262B34]/60 dark:text-[#D9C7A3]/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search incident ID, cause, or fix..."
            aria-label="Search incidents"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF6EE] dark:bg-[#14171C] border border-[#D9C7A3]/80 dark:border-[#262B34] text-sm text-[#0E1013] dark:text-[#FAF6EE] focus:outline-none focus:border-[#1F6FFF]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#E8DCC4] dark:bg-[#14171C] border border-[#D9C7A3]/60 dark:border-[#262B34] w-fit">
          {(['all', 'resolved', 'other'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-1.5 rounded-lg text-[13px] font-semibold capitalize transition-colors ${
                filter === tab
                  ? 'bg-[#14171C] dark:bg-[#1F6FFF] text-[#FAF6EE]'
                  : 'text-[#262B34] dark:text-[#D9C7A3]'
              }`}
            >
              {tab === 'other' ? 'Investigating / Rejected' : tab}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-[#FF4D5E]/15 border border-[#FF4D5E]/40 p-4 text-sm text-[#FF4D5E]">
          {error}
        </div>
      )}

      {/* Incident List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-28 rounded-2xl bg-[#FAF6EE]/70 dark:bg-[#14171C]/70 animate-pulse border border-[#D9C7A3]/40 dark:border-[#262B34]"
            />
          ))}
        </div>
      ) : filteredIncidents.length === 0 ? (
        <div className="rounded-2xl bg-[#FAF6EE] dark:bg-[#14171C] border border-[#D9C7A3]/70 dark:border-[#262B34] p-8 text-center text-[15px] text-[#262B34]/80 dark:text-[#D9C7A3]">
          No recorded incidents match your filter yet. Run a scenario in Chaos Lab to log new records.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredIncidents.map((inc) => {
            const similar = findSimilarCases(inc);
            const isHighlighted = selectedId === inc.id;
            return (
              <article
                key={inc.id}
                id={`hist-${inc.id}`}
                className={`rounded-2xl bg-[#FAF6EE] dark:bg-[#14171C] border p-5 shadow-sm space-y-3 transition-all ${
                  isHighlighted
                    ? 'border-[#1F6FFF] ring-2 ring-[#1F6FFF]/30'
                    : 'border-[#D9C7A3]/70 dark:border-[#262B34]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[13px]">
                      <span className="font-mono-tabular font-bold text-[#1F6FFF] dark:text-[#3D8BFF]">
                        {inc.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#0E1013] dark:text-[#FAF6EE]">
                        {inc.urgency}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#262B34]/75 dark:text-[#D9C7A3]/80">
                        {new Date(inc.startedAt).toLocaleString()}
                      </span>
                    </div>
                    <h2 className="font-display font-bold text-lg text-[#0E1013] dark:text-[#FAF6EE]">
                      {inc.title}
                    </h2>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-bold border ${
                      inc.status === 'resolved'
                        ? 'bg-[#2FD38C]/15 border-[#2FD38C]/40 text-[#0D8A57] dark:text-[#2FD38C]'
                        : 'bg-[#F5B544]/15 border-[#F5B544]/40 text-[#B45309] dark:text-[#F5B544]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span className="capitalize">{inc.status}</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 bg-[#F3EBDC] dark:bg-[#1B1F26] rounded-xl p-3.5 text-[13px]">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#262B34]/70 dark:text-[#D9C7A3]/70 font-semibold">
                      AI Diagnosis
                    </div>
                    <div className="mt-0.5 text-[#0E1013] dark:text-[#FAF6EE]">
                      {inc.diagnosis?.plainLanguageCause || inc.urgencyReason}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#262B34]/70 dark:text-[#D9C7A3]/70 font-semibold">
                      Approved Fix
                    </div>
                    <div className="mt-0.5 font-medium text-[#0E1013] dark:text-[#FAF6EE]">
                      {inc.approvedFixTitle || 'Manual / Pending'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#262B34]/70 dark:text-[#D9C7A3]/70 font-semibold">
                      Approver
                    </div>
                    <div className="mt-0.5 text-[#0E1013] dark:text-[#FAF6EE]">
                      {inc.approver || 'Human Operator'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#262B34]/70 dark:text-[#D9C7A3]/70 font-semibold">
                      Outcome
                    </div>
                    <div className="mt-0.5 text-[#0E1013] dark:text-[#FAF6EE]">
                      {inc.outcome || 'Recorded'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  {/* Similar Case Links */}
                  <div className="flex flex-wrap items-center gap-2 text-[13px]">
                    <Link2 className="w-4 h-4 text-[#1F6FFF] dark:text-[#3D8BFF]" />
                    <span className="text-[#262B34]/80 dark:text-[#D9C7A3]/80">Similar cases:</span>
                    {similar.length === 0 ? (
                      <span className="text-[#262B34]/60 dark:text-[#D9C7A3]/60">None recorded</span>
                    ) : (
                      similar.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setSelectedId(s.id);
                            document.getElementById(`hist-${s.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }}
                          className="font-mono-tabular font-semibold text-[#1F6FFF] dark:text-[#3D8BFF] hover:underline"
                        >
                          {s.id}
                        </button>
                      ))
                    )}
                  </div>

                  {/* Operator Learning Feedback */}
                  <div className="flex items-center gap-2 text-[13px]">
                    <span className="text-[#262B34]/75 dark:text-[#D9C7A3]/80">AI Accuracy:</span>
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
                          ? 'bg-[#2FD38C]/20 border-[#2FD38C] text-[#0D8A57] dark:text-[#2FD38C]'
                          : 'border-[#D9C7A3] dark:border-[#262B34]'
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
                          ? 'bg-[#FF4D5E]/20 border-[#FF4D5E] text-[#FF4D5E]'
                          : 'border-[#D9C7A3] dark:border-[#262B34]'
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
      <section className="rounded-2xl bg-[#14171C] text-[#FAF6EE] border border-[#262B34] p-5 sm:p-6 shadow-md space-y-4">
        <div className="flex items-center gap-2.5">
          <ClipboardList className="w-5 h-5 text-[#3D8BFF]" />
          <div>
            <h2 className="font-display font-bold text-lg">Action & Approval Audit Log</h2>
            <p className="text-[13px] text-[#D9C7A3]/80">
              Immutable ledger recording every simulation trigger, human approval, rejection, and undo.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#262B34] text-[#C4AB7E] text-[12px] uppercase tracking-wider">
                <th className="py-2.5 pr-4">When</th>
                <th className="py-2.5 pr-4">Who</th>
                <th className="py-2.5 pr-4">Action</th>
                <th className="py-2.5 pr-4">Target</th>
                <th className="py-2.5 pr-4">Result</th>
                <th className="py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262B34]">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-[#1B1F26]/70">
                  <td className="py-2.5 pr-4 font-mono-tabular whitespace-nowrap text-[#D9C7A3]">
                    {new Date(log.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </td>
                  <td className="py-2.5 pr-4 font-medium whitespace-nowrap">{log.actor}</td>
                  <td className="py-2.5 pr-4">{log.action}</td>
                  <td className="py-2.5 pr-4 font-mono-tabular text-[#3D8BFF] whitespace-nowrap">
                    {log.target}
                  </td>
                  <td className="py-2.5 pr-4 whitespace-nowrap">
                    <span
                      className={`font-semibold ${
                        log.result === 'Success'
                          ? 'text-[#2FD38C]'
                          : log.result === 'Failed' || log.result === 'Rejected'
                            ? 'text-[#FF4D5E]'
                            : 'text-[#3D8BFF]'
                      }`}
                    >
                      {log.result}
                    </span>
                  </td>
                  <td className="py-2.5 text-[#E8DCC4]/85">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
