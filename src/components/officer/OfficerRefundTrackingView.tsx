import { ArrowRight, Lock } from 'lucide-react';
import type { RefundRecord } from '../../types/refund';
import {
  formatCurrency,
  formatDateTime,
  isBankRejected,
} from '../../services/refundRepository';
import { BankReviewBadge } from '../common/BankReviewBadge';
import { CreditStatusBadge } from '../common/CreditStatusBadge';
import { StatusIndicator } from '../common/StatusIndicator';

interface OfficerRefundTrackingViewProps {
  records: RefundRecord[];
  onOpenTrackingTab: (record: RefundRecord) => void;
}

export function OfficerRefundTrackingView({
  records,
  onOpenTrackingTab,
}: OfficerRefundTrackingViewProps) {
  return (
    <div className="space-y-5">
      <div>
        <h2
          className="text-xl font-bold text-slate-900 tracking-tight"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Refund Processing Tracking
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Monitor bank refund initiation references and final credit confirmation status. Record delayed, failed, or partial tracking notes without fabricating credit confirmation.
        </p>
      </div>

      <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-600 flex items-center gap-2">
        <Lock className="w-4 h-4 shrink-0 text-slate-500" aria-hidden="true" />
        <span>
          Only Bank Operations can initiate payouts or confirm credit to the original source.
        </span>
      </div>

      <div className="fintech-card rounded-2xl overflow-hidden">
        {records.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No cases assigned to you yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-5">Case ID</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Bank Decision</th>
                  <th className="py-3 px-4">Overall Refund Status</th>
                  <th className="py-3 px-4">Initiation Ref</th>
                  <th className="py-3 px-4">Credit Stage</th>
                  <th className="py-3 px-4">Confirmation Ref</th>
                  <th className="py-3 px-4">Tracking Note</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {records.map((r) => {
                  const rejected = isBankRejected(r);
                  return (
                    <tr key={r.caseId} className="hover:bg-violet-50/35 transition-colors">
                      <td className="py-3.5 px-5 font-mono font-semibold text-violet-700 whitespace-nowrap">
                        {r.caseId}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatCurrency(r.refundAmount, r.currency)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <BankReviewBadge record={r} />
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusIndicator record={r} />
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                        {rejected ? (
                          <span className="font-sans text-slate-500">Not Applicable</span>
                        ) : (
                          <>
                            {r.initiationTracking?.refundTransactionReference ?? 'Awaiting initiation'}
                            {r.initiationTracking?.initiationTimestamp && (
                              <span className="block text-[10px] text-slate-400">
                                {formatDateTime(r.initiationTracking.initiationTimestamp)}
                              </span>
                            )}
                          </>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <CreditStatusBadge record={r} />
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                        {rejected ? '—' : r.creditTracking?.paymentProviderConfirmationRef ?? '—'}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 max-w-[220px] truncate">
                        {rejected
                          ? r.bankTracking?.rejectionReason ?? '—'
                          : r.creditTracking?.delayOrFailureNote ?? '—'}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenTrackingTab(r)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-semibold"
                        >
                          <span>{rejected ? 'View Details' : 'Track / Note'}</span>
                          <ArrowRight className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
