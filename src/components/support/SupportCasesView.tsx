import { useMemo, useState } from 'react';
import { Calendar, ChevronRight, Flag, Search, X } from 'lucide-react';
import type {
  CreditTrackingStatus,
  RefundRecord,
  RefundStatus,
} from '../../types/refund';
import { SUPPORT_OFFICERS } from '../../data/stores';
import { getBankById, getBanksForCompany } from '../../data/entities';
import {
  CREDIT_STATUS_LABELS,
  STATUS_LABELS,
  formatCurrency,
  formatDate,
  formatDateTime,
  getEffectiveCreditStatus,
} from '../../services/refundRepository';
import { StatusIndicator } from '../common/StatusIndicator';
import { BankReviewBadge } from '../common/BankReviewBadge';
import { CreditStatusBadge } from '../common/CreditStatusBadge';

interface SupportCasesViewProps {
  records: RefundRecord[];
  paymentCompanyId?: string;
  paymentCompanyName?: string;
  onSelectCase: (record: RefundRecord) => void;
}

type SortKey = 'newest' | 'oldest' | 'amount_desc' | 'amount_asc';

function extractDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function SupportCasesView({
  records,
  paymentCompanyId,
  paymentCompanyName,
  onSelectCase,
}: SupportCasesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [storeFilter, setStoreFilter] = useState<string>('all');
  const [bankFilter, setBankFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<RefundStatus | 'all'>('all');
  const [creditFilter, setCreditFilter] = useState<CreditTrackingStatus | 'all'>('all');
  const [officerFilter, setOfficerFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>('newest');

  const partnerBanks = useMemo(
    () => getBanksForCompany(paymentCompanyId),
    [paymentCompanyId]
  );

  const visibleStores = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of records) {
      if (!map.has(r.storeBranchId)) map.set(r.storeBranchId, r.storeBranchName);
    }
    return Array.from(map.entries()).map(([storeId, storeName]) => ({ storeId, storeName }));
  }, [records]);

  const hasFilters =
    searchQuery.trim().length > 0 ||
    storeFilter !== 'all' ||
    bankFilter !== 'all' ||
    statusFilter !== 'all' ||
    creditFilter !== 'all' ||
    officerFilter !== 'all' ||
    dateFilter.length > 0 ||
    flaggedOnly;

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records
      .filter((r) => {
        if (storeFilter !== 'all' && r.storeBranchId !== storeFilter) return false;
        if (bankFilter !== 'all' && r.bankId !== bankFilter) return false;
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        if (
          creditFilter !== 'all' &&
          getEffectiveCreditStatus(r) !== creditFilter
        ) {
          return false;
        }
        if (officerFilter === 'unassigned' && r.assignedSupportOfficer) return false;
        if (
          officerFilter !== 'all' &&
          officerFilter !== 'unassigned' &&
          r.assignedSupportOfficer !== officerFilter
        ) {
          return false;
        }
        if (flaggedOnly && !r.flagged) return false;
        if (dateFilter) {
          const local = extractDateKey(r.submissionDate);
          const utc = r.submissionDate.slice(0, 10);
          if (local !== dateFilter && utc !== dateFilter) return false;
        }
        if (!q) return true;
        const bankName = getBankById(r.bankId)?.name ?? '';
        return (
          r.caseId.toLowerCase().includes(q) ||
          r.transactionId.toLowerCase().includes(q) ||
          r.orderReference.toLowerCase().includes(q) ||
          r.storeBranchId.toLowerCase().includes(q) ||
          r.storeBranchName.toLowerCase().includes(q) ||
          (r.bankId ?? '').toLowerCase().includes(q) ||
          bankName.toLowerCase().includes(q) ||
          (r.assignedSupportOfficer ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'oldest') {
          return (
            new Date(a.submissionDate).getTime() -
            new Date(b.submissionDate).getTime()
          );
        }
        if (sortBy === 'amount_desc') return b.refundAmount - a.refundAmount;
        if (sortBy === 'amount_asc') return a.refundAmount - b.refundAmount;
        return (
          new Date(b.submissionDate).getTime() -
          new Date(a.submissionDate).getTime()
        );
      });
  }, [
    records,
    searchQuery,
    storeFilter,
    bankFilter,
    statusFilter,
    creditFilter,
    officerFilter,
    dateFilter,
    flaggedOnly,
    sortBy,
  ]);

  const clearFilters = () => {
    setSearchQuery('');
    setStoreFilter('all');
    setBankFilter('all');
    setStatusFilter('all');
    setCreditFilter('all');
    setOfficerFilter('all');
    setDateFilter('');
    setFlaggedOnly(false);
    setSortBy('newest');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900">
          All Refund Cases
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">
          Refund requests strictly scoped to{' '}
          <strong className="text-slate-800">{paymentCompanyName ?? paymentCompanyId ?? 'your Payment Company'}</strong>
          {paymentCompanyId && (
            <> (<span className="font-mono text-indigo-700">{paymentCompanyId}</span>)</>
          )}
          . Each case routes to its original payment bank.
        </p>
      </div>

      <section className="fintech-card rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-100 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Case ID, Transaction ID, Order Ref, or Store"
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-colors"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by store"
                value={storeFilter}
                onChange={(e) => setStoreFilter(e.target.value)}
                className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-indigo-500"
              >
                <option value="all">All stores</option>
                {visibleStores.map((store) => (
                  <option key={store.storeId} value={store.storeId}>
                    {store.storeId} · {store.storeName}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by original payment bank"
                value={bankFilter}
                onChange={(e) => setBankFilter(e.target.value)}
                className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-indigo-500"
              >
                <option value="all">All partner banks</option>
                {partnerBanks.map((bank) => (
                  <option key={bank.bankId} value={bank.bankId}>
                    {bank.bankId} · {bank.shortName}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by refund status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as RefundStatus | 'all')}
                className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-indigo-500"
              >
                <option value="all">All statuses</option>
                {(Object.keys(STATUS_LABELS) as RefundStatus[]).map((key) => (
                  <option key={key} value={key}>
                    {STATUS_LABELS[key]}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by credit status"
                value={creditFilter}
                onChange={(e) =>
                  setCreditFilter(e.target.value as CreditTrackingStatus | 'all')
                }
                className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-indigo-500"
              >
                <option value="all">All credit stages</option>
                {(Object.keys(CREDIT_STATUS_LABELS) as CreditTrackingStatus[]).map((key) => (
                  <option key={key} value={key}>
                    {CREDIT_STATUS_LABELS[key]}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by support officer"
                value={officerFilter}
                onChange={(e) => setOfficerFilter(e.target.value)}
                className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-indigo-500"
              >
                <option value="all">All officers</option>
                <option value="unassigned">Unassigned</option>
                {SUPPORT_OFFICERS.map((o) => (
                  <option key={o.id} value={o.name}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Calendar
                  className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="date"
                  aria-label="Filter by submission date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <select
                aria-label="Sort cases"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-indigo-500"
              >
                <option value="newest">Newest submitted</option>
                <option value="oldest">Oldest submitted</option>
                <option value="amount_desc">Highest amount</option>
                <option value="amount_asc">Lowest amount</option>
              </select>

              <button
                type="button"
                onClick={() => setFlaggedOnly((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors ${
                  flaggedOnly
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Flagged only</span>
              </button>

              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear filters</span>
                </button>
              )}
            </div>

            <span className="text-xs font-mono tabular-nums text-slate-500">
              {filtered.length} of {records.length} cases
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-5 whitespace-nowrap">Refund Case ID</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Store ID &amp; Branch</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Original Bank</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Transaction ID</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Order Reference</th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap">Refund Amount (INR)</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Purchase Date</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Submission Timestamp</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Latest Store Response</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Bank Decision</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Credit Stage</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Current Refund Status</th>
                <th className="py-3.5 pr-5 pl-2 w-8">
                  <span className="sr-only">Open</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((record) => {
                const latestResp =
                  record.infoResponses && record.infoResponses.length > 0
                    ? record.infoResponses[record.infoResponses.length - 1]
                    : undefined;
                return (
                  <tr
                    key={record.caseId}
                    onClick={() => onSelectCase(record)}
                    className="group hover:bg-indigo-50/35 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-mono font-semibold text-slate-900 group-hover:text-indigo-700">
                        <span>{record.caseId}</span>
                        {record.flagged && (
                          <Flag className="w-3 h-3 text-rose-600 shrink-0" aria-label="Flagged" />
                        )}
                      </div>
                      {record.assignedSupportOfficer && (
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {record.assignedSupportOfficer}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="font-mono font-medium text-indigo-700">
                        {record.storeBranchId}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {record.storeBranchName}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="font-mono font-medium text-teal-700">
                        {record.bankId ?? '—'}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {getBankById(record.bankId)?.shortName ?? 'Unassigned'}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap font-mono text-slate-600 tabular-nums">
                      {record.transactionId}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap font-mono text-slate-600 tabular-nums">
                      {record.orderReference}
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap font-mono font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(record.refundAmount, record.currency)}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap font-mono text-slate-600 tabular-nums">
                      {record.purchaseDate
                        ? formatDate(`${record.purchaseDate}T00:00:00`)
                        : '—'}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap font-mono text-slate-500 tabular-nums">
                      {formatDateTime(record.submissionDate)}
                    </td>
                    <td className="py-3.5 px-3 max-w-[180px]">
                      {latestResp ? (
                        <div>
                          <p className="text-slate-700 truncate">
                            {latestResp.note || `${latestResp.documents.length} doc(s)`}
                          </p>
                          <p className="text-[10px] font-mono text-slate-400 tabular-nums">
                            {formatDateTime(latestResp.submittedAt)}
                          </p>
                        </div>
                      ) : (
                        <span className="text-slate-400">No response yet</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <BankReviewBadge status={record.bankTracking?.bankReviewStatus ?? 'not_forwarded'} />
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <CreditStatusBadge status={getEffectiveCreditStatus(record)} />
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <StatusIndicator status={record.status} />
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
                  <td colSpan={13} className="py-12 px-6 text-center text-sm text-slate-500">
                    No refund cases match the active filters.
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
