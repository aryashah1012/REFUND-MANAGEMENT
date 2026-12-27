import { ArrowRight, Building2, Lock } from 'lucide-react';
import type { RefundRecord } from '../../types/refund';
import { getBankById } from '../../data/entities';
import {
  formatCurrency,
  formatDateTime,
  isBankRejected,
} from '../../services/refundRepository';
import { BankReviewBadge } from '../common/BankReviewBadge';
import { CreditStatusBadge } from '../common/CreditStatusBadge';
import { StatusIndicator } from '../common/StatusIndicator';

interface OfficerBankCoordinationViewProps {
  records: RefundRecord[];
  onOpenBankTab: (record: RefundRecord) => void;
}

export function OfficerBankCoordinationView({
  records,
  onOpenBankTab,
}: OfficerBankCoordinationViewProps) {
  return (
    <div className="space-y-5">
      <div>
        <h2
          className="text-xl font-bold text-slate-900 tracking-tight"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Bank Coordination
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Submit verified cases to the original transaction bank and monitor simulated bank acknowledgements, information requests, and decisions.
        </p>
      </div>

      <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 flex items-center gap-2">
        <Lock className="w-4 h-4 shrink-0 text-amber-700" aria-hidden="true" />
        <span>
          <strong>Locked Routing (DEVELOPMENT / DEMO):</strong> Refunds can only be submitted to the original transaction bank recorded on the case.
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
                  <th className="py-3 px-4">Original Bank</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Submission Ref</th>
                  <th className="py-3 px-4">Bank Decision</th>
                  <th className="py-3 px-4">Overall Refund Status</th>
                  <th className="py-3 px-4">Credit Stage</th>
                  <th className="py-3 px-4">Response Code</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {records.map((r) => {
                  const bank = getBankById(r.bankId);
                  const bankStatus = r.bankTracking?.bankReviewStatus ?? 'not_forwarded';
                  const rejected = isBankRejected(r);
                  return (
                    <tr key={r.caseId} className="hover:bg-teal-50/35 transition-colors">
                      <td className="py-3.5 px-5 font-mono font-semibold text-violet-700 whitespace-nowrap">
                        {r.caseId}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                          <Building2 className="w-3.5 h-3.5 text-teal-600" aria-hidden="true" />
                          <span>{bank?.shortName ?? r.bankId ?? '—'}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatCurrency(r.refundAmount, r.currency)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                        {r.bankTracking?.bankSubmissionReference ?? 'Not submitted'}
                        {r.bankTracking?.bankSubmissionTimestamp && (
                          <span className="block text-[10px] text-slate-400">
                            {formatDateTime(r.bankTracking.bankSubmissionTimestamp)}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <BankReviewBadge record={r} />
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusIndicator record={r} />
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <CreditStatusBadge record={r} />
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                        {r.bankTracking?.bankResponseCode ?? '—'}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenBankTab(r)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-white text-[11px] font-semibold ${
                            rejected
                              ? 'bg-rose-600 hover:bg-rose-700'
                              : 'bg-teal-600 hover:bg-teal-700'
                          }`}
                        >
                          <span>
                            {rejected
                              ? 'View Rejection'
                              : bankStatus === 'not_forwarded'
                                ? 'Submit to Bank'
                                : 'Inspect'}
                          </span>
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
