import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { RefundRecord, SupportOfficer } from '../../types/refund';
import {
  type OverallRefundStatusKey,
  deriveOverallRefundStatus,
  formatCurrency,
  formatDate,
} from '../../services/refundRepository';
import { StatusIndicator } from '../common/StatusIndicator';
import { BankReviewBadge } from '../common/BankReviewBadge';
import { CreditStatusBadge } from '../common/CreditStatusBadge';

interface OfficerAssignedCasesViewProps {
  records: RefundRecord[];
  activeOfficer: SupportOfficer;
  onSelectCase: (record: RefundRecord) => void;
}

type OfficerFilterKey = 'all' | OverallRefundStatusKey;

export function OfficerAssignedCasesView({
  records,
  activeOfficer,
  onSelectCase,
}: OfficerAssignedCasesViewProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<OfficerFilterKey>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      const overallKey = deriveOverallRefundStatus(r).key;
      if (statusFilter !== 'all') {
        if (statusFilter === 'under_bank_review') {
          if (overallKey !== 'under_bank_review' && overallKey !== 'pending_review') return false;
        } else if (overallKey !== statusFilter) {
          return false;
        }
      }
      if (!q) return true;
      return (
        r.caseId.toLowerCase().includes(q) ||
        r.transactionId.toLowerCase().includes(q) ||
        r.orderReference.toLowerCase().includes(q) ||
        r.storeBranchName.toLowerCase().includes(q)
      );
    });
  }, [records, query, statusFilter]);

  return (
    <div className="space-y-5">
      <div>
        <h2
          className="text-xl font-bold text-slate-900 tracking-tight"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          My Assigned Cases
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Showing only refund requests assigned to <strong>{activeOfficer.name}</strong> ({activeOfficer.id}).
        </p>
      </div>

      <div className="fintech-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Case ID, Transaction ID, Store..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-violet-500"
          />
        </div>

        <select
          aria-label="Filter assigned cases by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as OfficerFilterKey)}
          className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-violet-500"
        >
          <option value="all">All Statuses ({records.length})</option>
          <option value="under_bank_review">Processing / Under Bank Review</option>
          <option value="action_required">Action Required / Awaiting Information</option>
          <option value="approved_awaiting_initiation">Approved / Awaiting Initiation</option>
          <option value="processing">Processing (Initiated)</option>
          <option value="delayed">Delayed</option>
          <option value="failed">Failed</option>
          <option value="rejected">Rejected</option>
          <option value="completed">Completed</option>
        </select>
      </div>

      <div className="fintech-card rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No assigned cases match your current search or filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-5">Case ID</th>
                  <th className="py-3 px-4">Store</th>
                  <th className="py-3 px-4">Transaction ID</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Submission Date</th>
                  <th className="py-3 px-4">Bank Decision</th>
                  <th className="py-3 px-4">Overall Refund Status</th>
                  <th className="py-3 px-5">Credit Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((r) => (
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
                    <td className="py-3.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                      {r.transactionId}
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
      </div>
    </div>
  );
}
