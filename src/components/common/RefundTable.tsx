import { ChevronRight, Inbox } from 'lucide-react';
import type { RefundRecord } from '../../types/refund';
import {
  formatCurrency,
  formatDate,
} from '../../services/refundRepository';
import { StatusIndicator } from './StatusIndicator';
import { BankReviewBadge } from './BankReviewBadge';
import { CreditStatusBadge } from './CreditStatusBadge';

interface RefundTableProps {
  records: RefundRecord[];
  onSelectCase: (record: RefundRecord) => void;
  emptyMessage?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
}

export function RefundTable({
  records,
  onSelectCase,
  emptyMessage = 'No refund requests match your current view.',
  emptyActionLabel,
  onEmptyAction,
}: RefundTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <th scope="col" className="py-3.5 px-6 whitespace-nowrap">
              Refund Case ID
            </th>
            <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
              Transaction ID
            </th>
            <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
              Order Reference
            </th>
            <th scope="col" className="py-3.5 px-4 text-right whitespace-nowrap">
              Refund Amount (INR)
            </th>
            <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
              Submission Date
            </th>
            <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
              Bank Decision
            </th>
            <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
              Overall Refund Status
            </th>
            <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
              Credit Stage
            </th>
            <th scope="col" className="py-3.5 pr-6 pl-2 w-10">
              <span className="sr-only">Inspect</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm">
          {records.map((record) => (
            <tr
              key={record.caseId}
              onClick={() => onSelectCase(record)}
              className="group hover:bg-indigo-50/35 cursor-pointer transition-colors duration-150"
            >
              <td className="py-4 px-6 whitespace-nowrap">
                <span className="font-mono text-[13px] font-semibold text-slate-900 group-hover:text-indigo-700 transition-colors">
                  {record.caseId}
                </span>
              </td>
              <td className="py-4 px-4 whitespace-nowrap font-mono text-[13px] text-slate-600 tabular-nums">
                {record.transactionId}
              </td>
              <td className="py-4 px-4 whitespace-nowrap font-mono text-[13px] text-slate-600 tabular-nums">
                {record.orderReference}
              </td>
              <td className="py-4 px-4 text-right whitespace-nowrap font-mono text-[13px] font-semibold text-slate-900 tabular-nums">
                {formatCurrency(record.refundAmount, record.currency)}
              </td>
              <td className="py-4 px-4 whitespace-nowrap text-[13px] text-slate-500 tabular-nums">
                {formatDate(record.submissionDate)}
              </td>
              <td className="py-4 px-4 whitespace-nowrap">
                <BankReviewBadge record={record} />
              </td>
              <td className="py-4 px-4 whitespace-nowrap">
                <StatusIndicator record={record} />
              </td>
              <td className="py-4 px-4 whitespace-nowrap">
                <CreditStatusBadge record={record} />
              </td>
              <td className="py-4 pr-6 pl-2 text-right whitespace-nowrap">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectCase(record);
                  }}
                  aria-label={`Inspect case ${record.caseId}`}
                  className="inline-flex items-center justify-center w-7 h-7 text-slate-400 group-hover:text-indigo-600 group-hover:bg-indigo-50 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </td>
            </tr>
          ))}

          {records.length === 0 && (
            <tr>
              <td colSpan={9} className="py-14 px-6 text-center">
                <div className="w-11 h-11 mx-auto rounded-2xl bg-indigo-50 text-indigo-600 inline-flex items-center justify-center mb-3">
                  <Inbox className="w-5 h-5" aria-hidden="true" />
                </div>
                <p className="text-sm font-medium text-slate-700">{emptyMessage}</p>
                {emptyActionLabel && onEmptyAction && (
                  <button
                    type="button"
                    onClick={onEmptyAction}
                    className="mt-4 px-4 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors"
                  >
                    {emptyActionLabel}
                  </button>
                )}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
