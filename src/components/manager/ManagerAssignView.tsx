import { useState } from 'react';
import { UserCheck } from 'lucide-react';
import type { RefundRecord } from '../../types/refund';
import { SUPPORT_OFFICERS } from '../../data/stores';
import {
  formatCurrency,
  formatDateTime,
  isBankRejected,
  isCreditConfirmed,
} from '../../services/refundRepository';
import { StatusIndicator } from '../common/StatusIndicator';

interface ManagerAssignViewProps {
  records: RefundRecord[];
  onAssignOfficer: (
    caseId: string,
    officerName: string,
    officerId: string
  ) => Promise<{ ok: boolean; message?: string }>;
  onSelectCase: (record: RefundRecord) => void;
}

export function ManagerAssignView({
  records,
  onAssignOfficer,
  onSelectCase,
}: ManagerAssignViewProps) {
  const [draftAssignments, setDraftAssignments] = useState<Record<string, string>>({});
  const [busyCaseId, setBusyCaseId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const getOfficerWorkload = (officerId: string, officerName: string) => {
    const all = records.filter(
      (r) =>
        r.assignedOfficerId === officerId ||
        (!r.assignedOfficerId && r.assignedSupportOfficer === officerName)
    );
    const active = all.filter((r) => !isCreditConfirmed(r) && !isBankRejected(r));
    const awaitingVer = all.filter(
      (r) => r.managerVerification?.status === 'pending_verification'
    );
    return { total: all.length, active: active.length, awaitingVer: awaitingVer.length };
  };

  const sortedCases = [...records].sort((a, b) => {
    const aUnassigned = !a.assignedOfficerId && !a.assignedSupportOfficer ? 0 : 1;
    const bUnassigned = !b.assignedOfficerId && !b.assignedSupportOfficer ? 0 : 1;
    if (aUnassigned !== bUnassigned) return aUnassigned - bUnassigned;
    return new Date(b.submissionDate).getTime() - new Date(a.submissionDate).getTime();
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Assign Supporting Officer</h2>
        <p className="text-sm text-slate-500 mt-1">
          Assign incoming refund requests or reassign cases based on officer workload. Duplicate assignments to the same officer are automatically blocked.
        </p>
      </div>

      {/* Officer Workload Roster */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {SUPPORT_OFFICERS.map((officer) => {
          const wl = getOfficerWorkload(officer.id, officer.name);
          return (
            <div key={officer.id} className="fintech-card rounded-2xl p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">{officer.name}</p>
                  <p className="text-[11px] text-slate-500">{officer.desk}</p>
                </div>
                <span className="font-mono text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                  {officer.id}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                <span className="text-slate-500">Active workload</span>
                <span className="font-mono font-bold text-slate-900">{wl.active} cases</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>Total assigned: {wl.total}</span>
                <span>Pending ver: {wl.awaitingVer}</span>
              </div>
            </div>
          );
        })}
      </div>

      {feedback && (
        <p
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`text-xs font-medium px-4 py-3 rounded-xl border ${
            feedback.type === 'ok'
              ? 'bg-teal-50 text-teal-800 border-teal-200'
              : 'bg-rose-50 text-rose-700 border-rose-200'
          }`}
        >
          {feedback.text}
        </p>
      )}

      {/* Case Assignment Table */}
      <div className="fintech-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Case</th>
                <th className="py-3 px-4">Store</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Current Assignment</th>
                <th className="py-3 px-4">Assign / Reassign</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedCases.map((r) => {
                const selectedId = draftAssignments[r.caseId] ?? r.assignedOfficerId ?? '';
                const sameAsCurrent =
                  Boolean(selectedId) &&
                  (selectedId === r.assignedOfficerId ||
                    SUPPORT_OFFICERS.find((o) => o.id === selectedId)?.name ===
                      r.assignedSupportOfficer);

                return (
                  <tr key={r.caseId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectCase(r)}
                        className="font-mono font-semibold text-indigo-700 hover:underline"
                      >
                        {r.caseId}
                      </button>
                      <p className="font-mono text-[11px] text-slate-500">{r.transactionId}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{r.storeBranchName}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {formatCurrency(r.refundAmount, r.currency)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusIndicator record={r} />
                    </td>
                    <td className="py-3 px-4">
                      {r.assignedSupportOfficer ? (
                        <div>
                          <p className="font-semibold text-slate-900">
                            {r.assignedSupportOfficer}{' '}
                            <span className="font-mono text-[10px] text-indigo-600">
                              ({r.assignedOfficerId ?? '—'})
                            </span>
                          </p>
                          {r.assignedAt && (
                            <p className="text-[10px] text-slate-500">
                              {formatDateTime(r.assignedAt)}
                              {r.assignedByManager ? ` · ${r.assignedByManager}` : ''}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="font-semibold text-amber-700">Unassigned</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`Select officer for ${r.caseId}`}
                          value={selectedId}
                          onChange={(e) =>
                            setDraftAssignments((prev) => ({
                              ...prev,
                              [r.caseId]: e.target.value,
                            }))
                          }
                          className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg min-w-[175px]"
                        >
                          <option value="">Select officer...</option>
                          {SUPPORT_OFFICERS.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.name} ({o.id})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!selectedId || sameAsCurrent || busyCaseId === r.caseId}
                          onClick={async () => {
                            const officer = SUPPORT_OFFICERS.find((o) => o.id === selectedId);
                            if (!officer) return;
                            setBusyCaseId(r.caseId);
                            setFeedback(null);
                            const res = await onAssignOfficer(r.caseId, officer.name, officer.id);
                            setBusyCaseId(null);
                            if (!res.ok) {
                              setFeedback({
                                type: 'error',
                                text: res.message ?? 'Could not assign officer.',
                              });
                              return;
                            }
                            setFeedback({
                              type: 'ok',
                              text: `${r.caseId} ${r.assignedSupportOfficer ? 'reassigned' : 'assigned'} to ${officer.name} (${officer.id}).`,
                            });
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg disabled:opacity-45 whitespace-nowrap"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>{r.assignedSupportOfficer ? 'Reassign' : 'Assign'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
