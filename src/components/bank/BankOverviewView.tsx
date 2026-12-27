import { ArrowRight, CheckCircle2, ClipboardCheck, Clock, WalletCards } from 'lucide-react';
import type { RefundRecord } from '../../types/refund';
import {
  formatCurrency,
  formatDate,
  getEffectiveCreditStatus,
} from '../../services/refundRepository';
import { getCompaniesForBank, getPaymentCompanyById } from '../../data/entities';
import { BankReviewBadge } from '../common/BankReviewBadge';
import { CreditStatusBadge } from '../common/CreditStatusBadge';
import type { BankNavKey } from './BankSidebar';

interface BankOverviewViewProps {
  records: RefundRecord[];
  bankId?: string;
  bankName?: string;
  onSelectCase: (record: RefundRecord) => void;
  onNavigate: (nav: BankNavKey) => void;
}

export function BankOverviewView({
  records,
  bankId,
  bankName,
  onSelectCase,
  onNavigate,
}: BankOverviewViewProps) {
  const partnerCompanies = getCompaniesForBank(bankId);
  const forwarded = records.filter(
    (r) => r.bankTracking && r.bankTracking.bankReviewStatus !== 'not_forwarded'
  );
  const awaitingReview = forwarded.filter(
    (r) =>
      r.bankTracking?.bankReviewStatus === 'awaiting_acknowledgement' ||
      r.bankTracking?.bankReviewStatus === 'under_review'
  ).length;
  const approvedAwaitingInit = forwarded.filter(
    (r) => r.bankTracking?.decisionStatus === 'approved' && !r.initiationTracking?.initiated
  ).length;
  const initiatedPendingCredit = forwarded.filter(
    (r) =>
      r.creditTracking?.status === 'refund_initiated' ||
      r.creditTracking?.status === 'awaiting_credit_confirmation'
  ).length;
  const creditedCount = forwarded.filter((r) => r.creditTracking?.status === 'credited').length;

  const stats = [
    {
      label: 'Forwarded Submissions',
      value: forwarded.length,
      sub: `${awaitingReview} awaiting review`,
      icon: ClipboardCheck,
      iconClass: 'bg-teal-50 text-teal-600',
    },
    {
      label: 'Approved · Awaiting Initiation',
      value: approvedAwaitingInit,
      sub: 'Separate initiation stage',
      icon: Clock,
      iconClass: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Initiated · Pending Credit',
      value: initiatedPendingCredit,
      sub: 'Awaiting provider ref',
      icon: WalletCards,
      iconClass: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Credited to Original Source',
      value: creditedCount,
      sub: 'Test settlement confirmed',
      icon: CheckCircle2,
      iconClass: 'bg-emerald-50 text-emerald-600',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            {bankName ?? 'Bank Operations Overview'}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {bankId ? (
              <>
                Showing only refunds assigned to <span className="font-mono font-semibold text-teal-700">{bankId}</span>
                {partnerCompanies.length > 0 && (
                  <> · Partnered with {partnerCompanies.map((c) => c.shortName).join(', ')}</>
                )}
                .
              </>
            ) : (
              'Review forwarded PaySorter refund submissions, record decisions, initiate payouts, and confirm original source credits.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('submissions')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap"
        >
          <span>Open Submissions Queue</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map(({ label, value, sub, icon: Icon, iconClass }) => (
          <div key={label} className="fintech-card rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs font-semibold text-slate-500">{label}</p>
              <span className={`w-9 h-9 rounded-xl ${iconClass} inline-flex items-center justify-center shrink-0`}>
                <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
            </div>
            <div>
              <p className="text-3xl font-bold text-slate-900 tabular-nums">{value}</p>
              <p className="text-xs text-slate-500 mt-1">{sub}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="fintech-card rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Recent Forwarded Cases</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Select any case to review forwarded documents and perform bank actions.
            </p>
          </div>
          <span className="text-[11px] font-medium text-teal-700 bg-teal-50 px-2.5 py-1 rounded-lg">
            Test Data Only
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-6">Case ID</th>
                <th className="py-3 px-4">Store</th>
                <th className="py-3 px-4">Payment Company</th>
                <th className="py-3 px-4">Amount (INR)</th>
                <th className="py-3 px-4">Forwarded</th>
                <th className="py-3 px-4">Bank Decision</th>
                <th className="py-3 px-6">Credit Stage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {forwarded.slice(0, 8).map((rec) => (
                <tr
                  key={rec.caseId}
                  onClick={() => onSelectCase(rec)}
                  className="hover:bg-teal-50/30 cursor-pointer transition-colors"
                >
                  <td className="py-3.5 px-6 font-mono font-semibold text-teal-700">
                    {rec.caseId}
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    <span className="font-mono font-medium text-slate-800">{rec.storeBranchId}</span>
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    <p className="font-medium text-slate-800">
                      {getPaymentCompanyById(rec.paymentCompanyId)?.shortName ?? rec.paymentCompanyId ?? '—'}
                    </p>
                    <p className="font-mono text-[10px] text-indigo-700">{rec.paymentCompanyId}</p>
                  </td>
                  <td className="py-3.5 px-4 font-mono font-medium text-slate-900 tabular-nums">
                    {formatCurrency(rec.refundAmount)}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                    {rec.bankTracking?.bankSubmissionTimestamp
                      ? formatDate(rec.bankTracking.bankSubmissionTimestamp)
                      : '—'}
                  </td>
                  <td className="py-3.5 px-4">
                    <BankReviewBadge status={rec.bankTracking?.bankReviewStatus ?? 'not_forwarded'} />
                  </td>
                  <td className="py-3.5 px-6">
                    <CreditStatusBadge status={getEffectiveCreditStatus(rec)} />
                  </td>
                </tr>
              ))}
              {forwarded.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 px-6 text-center text-sm text-slate-500">
                    No refund cases have been forwarded to this bank yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
