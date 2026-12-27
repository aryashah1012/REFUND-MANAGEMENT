import { useMemo, useState } from 'react';
import { ChevronRight, Info } from 'lucide-react';
import type { CreditTrackingStatus, RefundRecord } from '../../types/refund';
import {
  CREDIT_STATUS_LABELS,
  formatCurrency,
  formatDateTime,
  getEffectiveCreditStatus,
  isBankRejected,
} from '../../services/refundRepository';
import { CreditStatusBadge } from '../common/CreditStatusBadge';

interface SupportCreditTrackingViewProps {
  records: RefundRecord[];
  onSelectCase: (record: RefundRecord) => void;
}

const CREDIT_TABS: (CreditTrackingStatus | 'all')[] = [
  'all',
  'not_applicable',
  'awaiting_initiation',
  'refund_initiated',
  'awaiting_credit_confirmation',
  'credited',
  'credit_failed',
];

export function SupportCreditTrackingView({
  records,
  onSelectCase,
}: SupportCreditTrackingViewProps) {
  const [filter, setFilter] = useState<CreditTrackingStatus | 'all'>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return records;
    return records.filter(
      (r) => getEffectiveCreditStatus(r) === filter
    );
  }, [records, filter]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900">
          Initiation &amp; Original Payment Source Credit Tracking
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">
          Approval, refund initiation, and final credit to the original payment source are strictly separate stages. Cases are marked Credited only after authoritative confirmation.
        </p>
      </div>

      <div className="bg-indigo-50/60 border border-indigo-200/80 rounded-2xl px-4 py-3.5 flex items-start gap-3">
        <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-xs text-indigo-950/90 leading-relaxed">
          <strong>Simulated Prototype Confirmations:</strong> Initiation references and provider credit confirmations shown here are clearly labelled test data. PaySorter Support cannot initiate refunds or confirm money was credited.
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Filter by original payment source credit status"
        className="inline-flex items-center gap-1 p-1.5 bg-slate-200/60 rounded-xl overflow-x-auto max-w-full"
      >
        {CREDIT_TABS.map((key) => {
          const active = filter === key;
          const count =
            key === 'all'
              ? records.length
              : records.filter(
                  (r) => getEffectiveCreditStatus(r) === key
                ).length;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {key === 'all' ? 'All' : CREDIT_STATUS_LABELS[key]}
              <span className="ml-1.5 font-mono tabular-nums text-[11px] opacity-75">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <section className="fintech-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-5 whitespace-nowrap">Case / Store</th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap">Refund Amount</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Initiation Status</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Initiation Ref / Time</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Credit Status</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Provider Ref / Confirmed</th>
                <th className="py-3.5 pr-5 pl-2 w-8">
                  <span className="sr-only">Inspect</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((record) => {
                const init = record.initiationTracking;
                const credit = record.creditTracking;
                const rejected = isBankRejected(record);
                const creditStatus = getEffectiveCreditStatus(record);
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
                        {record.storeBranchId} · {record.transactionId}
                      </p>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatCurrency(record.refundAmount, record.currency)}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      {rejected ? (
                        <span className="text-slate-500 font-medium">Not Applicable</span>
                      ) : init?.initiated ? (
                        <span className="text-blue-700 font-medium">Initiated (Test)</span>
                      ) : init?.initiationStatus === 'failed' ? (
                        <span className="text-rose-700 font-medium">Failed (Test)</span>
                      ) : (
                        <span className="text-slate-500">Awaiting Initiation</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      {rejected ? (
                        <span className="text-slate-400">Not Applicable</span>
                      ) : init?.initiated ? (
                        <div>
                          <p className="font-mono text-slate-800">
                            {init.refundTransactionReference ?? '—'}
                          </p>
                          <p className="text-[10px] font-mono text-slate-500 tabular-nums">
                            {init.initiationTimestamp
                              ? formatDateTime(init.initiationTimestamp)
                              : '—'}
                          </p>
                        </div>
                      ) : (
                        <span className="text-slate-400">Not initiated</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <CreditStatusBadge status={creditStatus} />
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      {rejected ? (
                        <span className="text-slate-400">Not Applicable</span>
                      ) : credit?.status === 'credited' ? (
                        <div>
                          <p className="font-mono font-medium text-teal-800">
                            {credit.paymentProviderConfirmationRef ?? '—'}
                          </p>
                          <p className="text-[10px] font-mono text-slate-500 tabular-nums">
                            {credit.creditConfirmationTimestamp
                              ? formatDateTime(credit.creditConfirmationTimestamp)
                              : '—'}
                          </p>
                        </div>
                      ) : credit?.delayOrFailureNote ? (
                        <p className="text-[11px] text-rose-700 max-w-[200px] truncate">
                          {credit.delayOrFailureNote}
                        </p>
                      ) : (
                        <span className="text-slate-400">Unconfirmed</span>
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

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 px-6 text-center text-sm text-slate-500">
                    No refund cases are currently in this credit stage.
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
