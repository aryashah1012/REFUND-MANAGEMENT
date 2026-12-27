import { ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import type { RefundRecord } from '../../types/refund';
import {
  formatCurrency,
  formatDateTime,
} from '../../services/refundRepository';
import { BankReviewBadge } from '../common/BankReviewBadge';
import { CreditStatusBadge } from '../common/CreditStatusBadge';
import { StatusIndicator } from '../common/StatusIndicator';

interface OfficerSubmitVerificationViewProps {
  records: RefundRecord[];
  onOpenSubmitTab: (record: RefundRecord) => void;
}

export function OfficerSubmitVerificationView({
  records,
  onOpenSubmitTab,
}: OfficerSubmitVerificationViewProps) {
  const readyCases = records.filter((r) => !r.managerVerification);
  const submittedCases = records.filter(
    (r) => r.managerVerification?.status === 'pending_verification'
  );
  const verifiedCases = records.filter(
    (r) => r.managerVerification?.status === 'verified'
  );

  return (
    <div className="space-y-6">
      <div>
        <h2
          className="text-xl font-bold text-slate-900 tracking-tight"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Submit for Manager Verification
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Package your completed case review alongside bank response, initiation, and credit evidence snapshots for final Manager verification.
        </p>
      </div>

      <section className="fintech-card rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/80 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Ready to Submit ({readyCases.length})</h3>
        </div>
        {readyCases.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            All assigned cases have already been submitted for Manager Verification.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-5">Case ID</th>
                  <th className="py-3 px-4">Store</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Bank Decision</th>
                  <th className="py-3 px-4">Overall Refund Status</th>
                  <th className="py-3 px-4">Credit Stage</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {readyCases.map((r) => (
                  <tr key={r.caseId} className="hover:bg-violet-50/35">
                    <td className="py-3.5 px-5 font-mono font-semibold text-violet-700 whitespace-nowrap">
                      {r.caseId}
                    </td>
                    <td className="py-3.5 px-4 text-slate-800 whitespace-nowrap">
                      {r.storeBranchName}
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
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <CreditStatusBadge record={r} />
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenSubmitTab(r)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-semibold"
                      >
                        <span>Submit Package</span>
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="fintech-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Clock className="w-4 h-4 text-indigo-600" aria-hidden="true" />
            <span>Awaiting Manager Verification ({submittedCases.length})</span>
          </div>
          {submittedCases.length === 0 ? (
            <p className="text-xs text-slate-500">None currently pending Manager verification.</p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {submittedCases.map((r) => (
                <li
                  key={r.caseId}
                  onClick={() => onOpenSubmitTab(r)}
                  className="rounded-xl bg-indigo-50/50 border border-indigo-100 p-3 cursor-pointer hover:border-indigo-300"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-indigo-800">{r.caseId}</span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {r.managerVerification?.submittedAt
                        ? formatDateTime(r.managerVerification.submittedAt)
                        : ''}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-700 line-clamp-2">
                    {r.managerVerification?.summaryOfWork}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="fintech-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <CheckCircle2 className="w-4 h-4 text-teal-600" aria-hidden="true" />
            <span>Verified by Manager ({verifiedCases.length})</span>
          </div>
          {verifiedCases.length === 0 ? (
            <p className="text-xs text-slate-500">No cases verified by Manager yet.</p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {verifiedCases.map((r) => (
                <li
                  key={r.caseId}
                  onClick={() => onOpenSubmitTab(r)}
                  className="rounded-xl bg-teal-50/50 border border-teal-100 p-3 cursor-pointer hover:border-teal-300"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-teal-800">{r.caseId}</span>
                    <span className="uppercase text-[10px] font-bold text-teal-700">
                      {r.managerVerification?.verificationOutcome ?? 'verified'}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-700">
                    Verified by {r.managerVerification?.verifiedByManager ?? 'Manager'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
