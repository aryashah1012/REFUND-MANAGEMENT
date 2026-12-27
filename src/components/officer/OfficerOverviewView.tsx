import {
  AlertCircle,
  ArrowRight,
  Building2,
  ClipboardCheck,
  Clock,
  FileSearch,
  FolderKanban,
  Hourglass,
} from 'lucide-react';
import type { OfficerNavKey, RefundRecord, SupportOfficer } from '../../types/refund';
import {
  deriveOverallRefundStatus,
  formatCurrency,
  formatDate,
  isBankRejected,
} from '../../services/refundRepository';
import { StatusIndicator } from '../common/StatusIndicator';
import { BankReviewBadge } from '../common/BankReviewBadge';
import { CreditStatusBadge } from '../common/CreditStatusBadge';

interface OfficerOverviewViewProps {
  records: RefundRecord[];
  activeOfficer: SupportOfficer;
  onSelectCase: (record: RefundRecord) => void;
  onNavigate: (nav: OfficerNavKey) => void;
}

export function OfficerOverviewView({
  records,
  activeOfficer,
  onSelectCase,
  onNavigate,
}: OfficerOverviewViewProps) {
  const pendingReview = records.filter((r) => {
    const key = deriveOverallRefundStatus(r).key;
    return key === 'pending_review' || key === 'under_bank_review';
  }).length;
  const docsToVerify = records.reduce((count, r) => {
    const all = [
      ...(r.supportingDocuments ?? []),
      ...(r.infoResponses ?? []).flatMap((ir) => ir.documents),
    ];
    return (
      count +
      all.filter((d) => {
        const s = d.verificationStatus ?? (d.verifiedBySupport ? 'verified' : 'pending');
        return s !== 'verified';
      }).length
    );
  }, 0);
  const awaitingBank = records.filter((r) => {
    if (isBankRejected(r)) return false;
    const s = r.bankTracking?.bankReviewStatus;
    return s === 'awaiting_acknowledgement' || s === 'under_review';
  }).length;
  const infoRequired = records.filter(
    (r) => !isBankRejected(r) && deriveOverallRefundStatus(r).key === 'action_required'
  ).length;
  const awaitingCredit = records.filter((r) => {
    if (isBankRejected(r)) return false;
    const c = r.creditTracking?.status;
    return c === 'refund_initiated' || c === 'awaiting_credit_confirmation';
  }).length;
  const submittedForVerification = records.filter(
    (r) => r.managerVerification?.status === 'pending_verification'
  ).length;

  const metrics: {
    label: string;
    value: number;
    icon: typeof FolderKanban;
    tone: string;
    targetNav: OfficerNavKey;
  }[] = [
    {
      label: 'My Assigned Cases',
      value: records.length,
      icon: FolderKanban,
      tone: 'bg-violet-50 text-violet-700 border-violet-200/80',
      targetNav: 'assigned_cases',
    },
    {
      label: 'Pending Review',
      value: pendingReview,
      icon: Clock,
      tone: 'bg-amber-50 text-amber-700 border-amber-200/80',
      targetNav: 'assigned_cases',
    },
    {
      label: 'Documents to Verify',
      value: docsToVerify,
      icon: FileSearch,
      tone: 'bg-purple-50 text-purple-700 border-purple-200/80',
      targetNav: 'documents',
    },
    {
      label: 'Awaiting Bank Response',
      value: awaitingBank,
      icon: Building2,
      tone: 'bg-teal-50 text-teal-700 border-teal-200/80',
      targetNav: 'bank_coordination',
    },
    {
      label: 'Additional Info Required',
      value: infoRequired,
      icon: AlertCircle,
      tone: 'bg-rose-50 text-rose-700 border-rose-200/80',
      targetNav: 'assigned_cases',
    },
    {
      label: 'Awaiting Credit Confirmation',
      value: awaitingCredit,
      icon: Hourglass,
      tone: 'bg-sky-50 text-sky-700 border-sky-200/80',
      targetNav: 'refund_tracking',
    },
    {
      label: 'Submitted for Manager Verification',
      value: submittedForVerification,
      icon: ClipboardCheck,
      tone: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
      targetNav: 'submit_verification',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-violet-600">
            {activeOfficer.desk} · {activeOfficer.id}
          </p>
          <h2
            className="mt-1 text-2xl font-bold text-slate-900 tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Welcome, {activeOfficer.name}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Cases shown below are strictly scoped to refunds assigned to your officer ID.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('assigned_cases')}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-sm"
        >
          <span>Open My Assigned Cases</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map(({ label, value, icon: Icon, tone, targetNav }) => (
          <button
            key={label}
            type="button"
            onClick={() => onNavigate(targetNav)}
            className="fintech-card rounded-2xl p-5 text-left hover:border-violet-300 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`w-9 h-9 rounded-xl inline-flex items-center justify-center border ${tone}`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                {value}
              </span>
            </div>
            <p className="mt-3 text-xs font-semibold text-slate-600">{label}</p>
          </button>
        ))}
      </div>

      <section className="fintech-card rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/80 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Assigned Queue Snapshot</h3>
            <p className="text-xs text-slate-500">Click any case to inspect evidence and coordinate updates.</p>
          </div>
          <span className="text-xs font-mono text-slate-500">{records.length} assigned</span>
        </div>

        {records.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No refund cases are currently assigned to {activeOfficer.name} ({activeOfficer.id}). Ask the Manager Portal to assign a case.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-5">Case ID</th>
                  <th className="py-3 px-4">Store</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Submitted</th>
                  <th className="py-3 px-4">Bank Decision</th>
                  <th className="py-3 px-4">Overall Refund Status</th>
                  <th className="py-3 px-5">Credit Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {records.slice(0, 8).map((r) => (
                  <tr
                    key={r.caseId}
                    onClick={() => onSelectCase(r)}
                    className="hover:bg-violet-50/40 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-5 font-mono font-semibold text-violet-700 whitespace-nowrap">
                      {r.caseId}
                    </td>
                    <td className="py-3.5 px-4 text-slate-800 whitespace-nowrap">
                      {r.storeBranchName}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatCurrency(r.refundAmount, r.currency)}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDate(r.submissionDate)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <BankReviewBadge record={r} />
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusIndicator record={r} />
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <CreditStatusBadge record={r} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
