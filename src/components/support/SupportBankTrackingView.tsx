import { ChevronRight, Info } from 'lucide-react';
import type { RefundRecord } from '../../types/refund';
import { formatCurrency, formatDateTime } from '../../services/refundRepository';
import { getBankById, getBanksForCompany } from '../../data/entities';
import { BankReviewBadge } from '../common/BankReviewBadge';

interface SupportBankTrackingViewProps {
  records: RefundRecord[];
  paymentCompanyId?: string;
  paymentCompanyName?: string;
  onSelectCase: (record: RefundRecord) => void;
}

export function SupportBankTrackingView({
  records,
  paymentCompanyId,
  paymentCompanyName,
  onSelectCase,
}: SupportBankTrackingViewProps) {
  const partnerBanks = getBanksForCompany(paymentCompanyId);
  const forwarded = records.filter(
    (r) => r.bankTracking && r.bankTracking.bankReviewStatus !== 'not_forwarded'
  );
  const approvedCount = forwarded.filter(
    (r) => r.bankTracking?.decisionStatus === 'approved'
  ).length;
  const rejectedCount = forwarded.filter(
    (r) => r.bankTracking?.decisionStatus === 'rejected'
  ).length;
  const infoReqCount = forwarded.filter(
    (r) => r.bankTracking?.bankReviewStatus === 'additional_info_requested'
  ).length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900">
          Bank Coordination &amp; Response Tracking
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">
          Monitor bank submissions, acknowledgements, approvals, rejections, and bank-requested details separately from refund initiation and credit confirmation.
        </p>
      </div>

      <div className="bg-blue-50/70 border border-blue-200/90 rounded-2xl px-4 py-3.5 flex items-start gap-3">
        <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-xs text-blue-950/90 leading-relaxed space-y-1">
          <p>
            <strong>Illustrative Test Data:</strong> Bank acknowledgement timestamps, response codes (e.g. <span className="font-mono">TEST-APR-000</span>, <span className="font-mono">TEST-REJ-412</span>, <span className="font-mono">TEST-INF-302</span>), and decisions shown below are simulated prototype examples. Support staff cannot act as the bank or override a refund’s original payment bank.
          </p>
          {partnerBanks.length > 0 && (
            <p className="text-[11px] text-blue-900">
              <strong>{paymentCompanyName ?? paymentCompanyId} partner banks:</strong>{' '}
              {partnerBanks.map((b) => `${b.shortName} (${b.bankId})`).join(' · ')}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="fintech-card rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Forwarded to Bank</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {forwarded.length}
          </p>
        </div>
        <div className="fintech-card rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Bank Approved (Test)</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-teal-700">
            {approvedCount}
          </p>
        </div>
        <div className="fintech-card rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Bank Rejected (Test)</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-rose-700">
            {rejectedCount}
          </p>
        </div>
        <div className="fintech-card rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Bank Info Requested</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-violet-700">
            {infoReqCount}
          </p>
        </div>
      </div>

      <section className="fintech-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-5 whitespace-nowrap">Case / Store</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Assigned Bank</th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap">Amount</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Bank Submission</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Acknowledgement</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Review Status</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Response Code (Test)</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Store Notification</th>
                <th className="py-3.5 pr-5 pl-2 w-8">
                  <span className="sr-only">Inspect</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {forwarded.map((record) => {
                const bt = record.bankTracking!;
                return (
                  <tr
                    key={record.caseId}
                    onClick={() => onSelectCase(record)}
                    className="group hover:bg-indigo-50/35 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <p className="font-mono font-semibold text-slate-900 group-hover:text-indigo-700">
                        {record.caseId}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500">
                        {record.storeBranchId} · {bt.forwardedDocumentIds.length} doc(s)
                      </p>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <p className="font-mono font-medium text-teal-700">{record.bankId ?? '—'}</p>
                      <p className="text-[11px] text-slate-500">
                        {getBankById(record.bankId)?.shortName ?? 'Unassigned'}
                      </p>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatCurrency(record.refundAmount, record.currency)}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap font-mono text-slate-600 tabular-nums">
                      {bt.bankSubmissionTimestamp
                        ? formatDateTime(bt.bankSubmissionTimestamp)
                        : '—'}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap font-mono text-slate-600 tabular-nums">
                      {bt.bankAcknowledgementTimestamp
                        ? formatDateTime(bt.bankAcknowledgementTimestamp)
                        : 'Pending'}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <BankReviewBadge status={bt.bankReviewStatus} />
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap font-mono text-slate-700">
                      {bt.bankResponseCode ?? '—'}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      {bt.decisionCommunicatedToStoreAt ? (
                        <span className="text-teal-700 font-medium">
                          Sent {formatDateTime(bt.decisionCommunicatedToStoreAt)}
                        </span>
                      ) : (
                        <span className="text-slate-400">Not sent</span>
                      )}
                    </td>
                    <td className="py-3.5 pr-5 pl-2 text-right">
                      <ChevronRight
                        className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 inline"
                        aria-hidden="true"
                      />
                    </td>
                  </tr>
                );
              })}

              {forwarded.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-12 px-6 text-center text-sm text-slate-500">
                    No refund cases have been forwarded to partner banks yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
