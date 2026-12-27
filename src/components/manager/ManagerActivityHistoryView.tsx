import { useMemo } from 'react';
import { Activity, ClipboardCheck, Send, UserCheck } from 'lucide-react';
import type { ManagerActivityEvent, RefundRecord } from '../../types/refund';
import { formatDateTime } from '../../services/refundRepository';
import { StatusIndicator } from '../common/StatusIndicator';

interface ManagerActivityHistoryViewProps {
  records: RefundRecord[];
  onSelectCase: (record: RefundRecord) => void;
}

const ACTION_META: Record<
  ManagerActivityEvent['action'],
  { label: string; badge: string; icon: typeof Activity }
> = {
  assigned: { label: 'Assigned Officer', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200', icon: UserCheck },
  reassigned: { label: 'Reassigned Officer', badge: 'bg-violet-50 text-violet-700 border-violet-200', icon: UserCheck },
  outcome_verified: { label: 'Outcome Verified', badge: 'bg-teal-50 text-teal-800 border-teal-200', icon: ClipboardCheck },
  final_store_communication: {
    label: 'Store Update Sent',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: Send,
  },
};

export function ManagerActivityHistoryView({
  records,
  onSelectCase,
}: ManagerActivityHistoryViewProps) {
  const events = useMemo(
    () =>
      records
        .flatMap((r) =>
          (r.managerActivityHistory ?? []).map((e) => ({
            ...e,
            caseId: r.caseId,
            storeBranchName: r.storeBranchName,
            record: r,
          }))
        )
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()),
    [records]
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
          Manager Activity History
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Complete audit log of officer assignments, reassignments, outcome verifications, and final communications sent to stores.
        </p>
      </div>

      {events.length === 0 ? (
        <div className="fintech-card rounded-2xl p-10 text-center text-sm text-slate-500">
          No manager actions have been recorded yet. Assign an officer, verify an outcome, or send a final store update to begin the audit trail.
        </div>
      ) : (
        <ul className="space-y-3">
          {events.map((ev) => {
            const meta = ACTION_META[ev.action];
            const Icon = meta.icon;
            return (
              <li key={ev.id} className="fintech-card rounded-2xl p-4 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${meta.badge}`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{meta.label}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectCase(ev.record)}
                      className="font-mono font-bold text-indigo-700 hover:underline"
                    >
                      {ev.caseId}
                    </button>
                    <span className="text-slate-500">{ev.storeBranchName}</span>
                    <StatusIndicator record={ev.record} />
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">
                    {formatDateTime(ev.timestamp)}
                  </span>
                </div>
                <p className="text-sm text-slate-800">{ev.summary}</p>
                <p className="text-[11px] text-slate-500">
                  Performed by <strong className="text-slate-800">{ev.managerName}</strong>
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
