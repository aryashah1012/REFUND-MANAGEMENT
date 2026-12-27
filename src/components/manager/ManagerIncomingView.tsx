import { useMemo, useState } from 'react';
import { ArrowUpDown, Search } from 'lucide-react';
import type { RefundRecord } from '../../types/refund';
import {
  type OverallRefundStatusKey,
  deriveOverallRefundStatus,
  formatCurrency,
  formatDate,
} from '../../services/refundRepository';
import { StatusIndicator } from '../common/StatusIndicator';
import { BankReviewBadge } from '../common/BankReviewBadge';
import { CreditStatusBadge } from '../common/CreditStatusBadge';

interface ManagerIncomingViewProps {
  records: RefundRecord[];
  onSelectCase: (record: RefundRecord) => void;
}

type SortKey = 'newest' | 'oldest' | 'amount_desc' | 'amount_asc';
type IncomingFilterKey = 'all' | 'unassigned' | OverallRefundStatusKey;

export function ManagerIncomingView({ records, onSelectCase }: ManagerIncomingViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<IncomingFilterKey>('all');
  const [sortBy, setSortBy] = useState<SortKey>('newest');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = records.filter((r) => {
      const overallKey = deriveOverallRefundStatus(r).key;
      if (statusFilter === 'unassigned') {
        if (r.assignedOfficerId || r.assignedSupportOfficer) return false;
      } else if (statusFilter !== 'all') {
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
        r.storeBranchName.toLowerCase().includes(q) ||
        r.storeBranchId.toLowerCase().includes(q) ||
        (r.assignedSupportOfficer ?? '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.submissionDate).getTime() - new Date(b.submissionDate).getTime();
      }
      if (sortBy === 'amount_desc') return b.refundAmount - a.refundAmount;
      if (sortBy === 'amount_asc') return a.refundAmount - b.refundAmount;
      return new Date(b.submissionDate).getTime() - new Date(a.submissionDate).getTime();
    });
  }, [records, search, statusFilter, sortBy]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Incoming Refund Requests</h2>
        <p className="text-sm text-slate-500 mt-1">
          Every refund request submitted by stores linked to your Payment Company. Click any row to inspect details, assign officers, or review verification evidence.
        </p>
      </div>

      <div className="fintech-card rounded-2xl p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Case ID, Store, Transaction ID, Order Ref, or Officer..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-indigo-500"
          />
        </div>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as IncomingFilterKey)}
          className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl"
        >
          <option value="all">All Statuses ({records.length})</option>
          <option value="unassigned">Unassigned Only</option>
          <option value="under_bank_review">Processing / Under Bank Review</option>
          <option value="action_required">Action Required / Awaiting Information</option>
          <option value="approved_awaiting_initiation">Approved / Awaiting Initiation</option>
          <option value="processing">Processing (Initiated)</option>
          <option value="delayed">Delayed</option>
          <option value="failed">Failed</option>
          <option value="rejected">Rejected</option>
          <option value="completed">Completed</option>
        </select>
        <div className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl">
          <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <select
            aria-label="Sort refund cases"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="text-xs font-medium bg-transparent focus:outline-none"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="amount_desc">Amount: High to Low</option>
            <option value="amount_asc">Amount: Low to High</option>
          </select>
        </div>
      </div>

      <div className="fintech-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Case ID</th>
                <th className="py-3 px-4">Store</th>
                <th className="py-3 px-4">Transaction ID</th>
                <th className="py-3 px-4">Order Ref</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Submitted</th>
                <th className="py-3 px-4">Officer</th>
                <th className="py-3 px-4">Bank Decision</th>
                <th className="py-3 px-4">Overall Refund Status</th>
                <th className="py-3 px-4">Credit Stage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-500">
                    No refund requests match your search and filters.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr
                    key={r.caseId}
                    onClick={() => onSelectCase(r)}
                    className="hover:bg-indigo-50/40 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-indigo-700 whitespace-nowrap">
                      {r.caseId}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 whitespace-nowrap">{r.storeBranchName}</p>
                      <p className="text-[11px] font-mono text-slate-500">{r.storeBranchId}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                      {r.transactionId}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                      {r.orderReference}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {formatCurrency(r.refundAmount, r.currency)}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                      {formatDate(r.submissionDate)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {r.assignedSupportOfficer ? (
                        <span className="font-medium text-slate-800">{r.assignedSupportOfficer}</span>
                      ) : (
                        <span className="text-amber-700 font-semibold">Unassigned</span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <BankReviewBadge record={r} />
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusIndicator record={r} />
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <CreditStatusBadge record={r} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
