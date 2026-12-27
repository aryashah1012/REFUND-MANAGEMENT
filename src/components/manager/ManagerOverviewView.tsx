import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Inbox,
  UserCheck,
  UserX,
  XCircle,
} from 'lucide-react';
import type { ManagerNavKey, RefundRecord } from '../../types/refund';
import {
  deriveOverallRefundStatus,
  formatCurrency,
  formatDate,
  isBankRejected,
  isCreditConfirmed,
  isDelayedRefund,
  isInitiationOrCreditFailed,
} from '../../services/refundRepository';
import { StatusIndicator } from '../common/StatusIndicator';

interface ManagerOverviewViewProps {
  records: RefundRecord[];
  onSelectCase: (record: RefundRecord) => void;
  onNavigate: (nav: ManagerNavKey) => void;
}

export function isDelayedRecord(r: RefundRecord): boolean {
  if (isCreditConfirmed(r) || isBankRejected(r)) return false;
  if (isDelayedRefund(r) || isInitiationOrCreditFailed(r)) return true;
  if (r.bankTracking?.bankReviewStatus === 'additional_info_requested') return true;
  return false;
}

export function ManagerOverviewView({
  records,
  onSelectCase,
  onNavigate,
}: ManagerOverviewViewProps) {
  const total = records.length;
  const unassigned = records.filter((r) => !r.assignedOfficerId && !r.assignedSupportOfficer);
  const assigned = records.filter((r) => Boolean(r.assignedOfficerId || r.assignedSupportOfficer));
  const beingHandled = assigned.filter((r) => {
    const overall = deriveOverallRefundStatus(r).key;
    return overall !== 'completed' && overall !== 'rejected';
  });
  const awaitingVerification = records.filter(
    (r) => r.managerVerification?.status === 'pending_verification'
  );
  const completed = records.filter((r) => deriveOverallRefundStatus(r).key === 'completed');
  const rejected = records.filter((r) => deriveOverallRefundStatus(r).key === 'rejected');
  const delayed = records.filter(isDelayedRecord);

  const cards: {
    label: string;
    value: number;
    icon: typeof Inbox;
    color: string;
    nav?: ManagerNavKey;
  }[] = [
    { label: 'Total Refund Cases', value: total, icon: Inbox, color: 'text-slate-700 bg-slate-100', nav: 'incoming' },
    { label: 'Unassigned Cases', value: unassigned.length, icon: UserX, color: 'text-amber-700 bg-amber-50', nav: 'assign' },
    { label: 'Assigned Cases', value: assigned.length, icon: UserCheck, color: 'text-indigo-700 bg-indigo-50', nav: 'assign' },
    { label: 'Being Handled', value: beingHandled.length, icon: Clock, color: 'text-blue-700 bg-blue-50', nav: 'officer_updates' },
    {
      label: 'Awaiting Verification',
      value: awaitingVerification.length,
      icon: ClipboardCheck,
      color: 'text-violet-700 bg-violet-50',
      nav: 'verification',
    },
    { label: 'Completed Cases', value: completed.length, icon: CheckCircle2, color: 'text-teal-700 bg-teal-50', nav: 'incoming' },
    { label: 'Rejected Cases', value: rejected.length, icon: XCircle, color: 'text-rose-700 bg-rose-50', nav: 'verification' },
    { label: 'Delayed Cases', value: delayed.length, icon: AlertTriangle, color: 'text-orange-700 bg-orange-50', nav: 'communications' },
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Manager Overview</h2>
          <p className="text-sm text-slate-500 mt-1">
            Supervise incoming store refund cases, Supporting Officer assignments, verification outcomes, and final store communications.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('assign')}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl whitespace-nowrap"
        >
          <span>Assign Cases ({unassigned.length})</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => card.nav && onNavigate(card.nav)}
              className="fintech-card rounded-2xl p-5 text-left hover:border-indigo-300 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">{card.label}</span>
                <span className={`w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0 ${card.color}`}>
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-bold font-mono tabular-nums text-slate-900">
                {card.value}
              </p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Needs Assignment */}
        <section className="fintech-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Unassigned Incoming Requests</h3>
            <button
              type="button"
              onClick={() => onNavigate('assign')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              Manage all
            </button>
          </div>
          {unassigned.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">Every refund request is currently assigned to a Supporting Officer.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {unassigned.slice(0, 5).map((r) => (
                <li key={r.caseId}>
                  <button
                    type="button"
                    onClick={() => onSelectCase(r)}
                    className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 -mx-2 px-2 rounded-xl"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-mono font-semibold text-slate-900">{r.caseId}</p>
                      <p className="text-xs text-slate-500 truncate">{r.storeBranchName}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-mono font-semibold text-slate-900">
                        {formatCurrency(r.refundAmount, r.currency)}
                      </p>
                      <p className="text-[11px] text-amber-700 font-medium">Unassigned</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Awaiting Manager Verification */}
        <section className="fintech-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Awaiting Manager Verification</h3>
            <button
              type="button"
              onClick={() => onNavigate('verification')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              Review queue
            </button>
          </div>
          {awaitingVerification.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No cases have been submitted for final Manager Verification yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {awaitingVerification.slice(0, 5).map((r) => (
                <li key={r.caseId}>
                  <button
                    type="button"
                    onClick={() => onSelectCase(r)}
                    className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 -mx-2 px-2 rounded-xl"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-mono font-semibold text-slate-900">{r.caseId}</p>
                      <p className="text-xs text-slate-500 truncate">
                        Submitted by {r.managerVerification?.officerName} · {formatDate(r.managerVerification?.submittedAt ?? r.lastUpdated)}
                      </p>
                    </div>
                    <StatusIndicator record={r} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
