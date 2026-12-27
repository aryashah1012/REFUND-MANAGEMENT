import { useMemo, useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import type { RefundRecord } from '../../types/refund';
import {
  formatCurrency,
  formatDate,
  getEffectiveCreditStatus,
} from '../../services/refundRepository';
import { getPaymentCompanyById } from '../../data/entities';
import { BankReviewBadge } from '../common/BankReviewBadge';
import { CreditStatusBadge } from '../common/CreditStatusBadge';

interface BankQueueViewProps {
  title: string;
  description: string;
  records: RefundRecord[];
  emptyMessage: string;
  onSelectCase: (record: RefundRecord) => void;
}

export function BankQueueView({
  title,
  description,
  records,
  emptyMessage,
  onSelectCase,
}: BankQueueViewProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.caseId.toLowerCase().includes(q) ||
        r.transactionId.toLowerCase().includes(q) ||
        r.storeBranchId.toLowerCase().includes(q) ||
        (r.paymentCompanyId ?? '').toLowerCase().includes(q) ||
        (getPaymentCompanyById(r.paymentCompanyId)?.name ?? '').toLowerCase().includes(q) ||
        (r.bankTracking?.bankResponseCode ?? '').toLowerCase().includes(q)
    );
  }, [records, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h2>
          <p className="text-sm text-slate-500 mt-1">{description}</p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Case ID, TXN, or code..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
          />
        </div>
      </div>

      <div className="fintech-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-6">Case ID</th>
                <th className="py-3 px-4">Transaction ID</th>
                <th className="py-3 px-4">Store</th>
                <th className="py-3 px-4">Payment Company</th>
                <th className="py-3 px-4">Refund (INR)</th>
                <th className="py-3 px-4">Bank Decision</th>
                <th className="py-3 px-4">Response Code</th>
                <th className="py-3 px-4">Credit Stage</th>
                <th className="py-3 px-4">Updated</th>
                <th className="py-3 px-6 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((rec) => (
                <tr
                  key={rec.caseId}
                  onClick={() => onSelectCase(rec)}
                  className="hover:bg-teal-50/30 cursor-pointer transition-colors"
                >
                  <td className="py-3.5 px-6 font-mono font-semibold text-teal-700 whitespace-nowrap">
                    {rec.caseId}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                    {rec.transactionId}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap font-mono">
                    {rec.storeBranchId}
                  </td>
                  <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                    <p className="font-medium text-slate-800">
                      {getPaymentCompanyById(rec.paymentCompanyId)?.shortName ?? rec.paymentCompanyId ?? '—'}
                    </p>
                    <p className="font-mono text-[10px] text-indigo-700">{rec.paymentCompanyId}</p>
                  </td>
                  <td className="py-3.5 px-4 font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                    {formatCurrency(rec.refundAmount)}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <BankReviewBadge status={rec.bankTracking?.bankReviewStatus ?? 'not_forwarded'} />
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                    {rec.bankTracking?.bankResponseCode ?? '—'}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <CreditStatusBadge status={getEffectiveCreditStatus(rec)} />
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                    {formatDate(rec.lastUpdated)}
                  </td>
                  <td className="py-3.5 px-6 text-right whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
                      Review <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={10} className="py-12 px-6 text-center text-sm text-slate-500">
                    {emptyMessage}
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
