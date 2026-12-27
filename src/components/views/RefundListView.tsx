import { useMemo, useState } from 'react';
import { Calendar, Search, X } from 'lucide-react';
import type { RefundRecord } from '../../types/refund';
import { deriveOverallRefundStatus } from '../../services/refundRepository';
import { RefundTable } from '../common/RefundTable';

interface RefundListViewProps {
  title: string;
  description: string;
  records: RefundRecord[];
  showStatusTabs?: boolean;
  emptyMessage: string;
  onSelectCase: (record: RefundRecord) => void;
}

type StoreTabKey =
  | 'all'
  | 'under_bank_review'
  | 'action_required'
  | 'processing'
  | 'failed'
  | 'completed'
  | 'rejected';

const STATUS_TABS: { key: StoreTabKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'under_bank_review', label: 'Under Bank Review' },
  { key: 'action_required', label: 'Action Required' },
  { key: 'processing', label: 'Processing' },
  { key: 'failed', label: 'Failed' },
  { key: 'completed', label: 'Completed' },
  { key: 'rejected', label: 'Rejected' },
];

function mapRecordToStoreTab(record: RefundRecord): StoreTabKey {
  const key = deriveOverallRefundStatus(record).key;
  if (key === 'rejected') return 'rejected';
  if (key === 'completed') return 'completed';
  if (key === 'failed') return 'failed';
  if (key === 'action_required') return 'action_required';
  if (key === 'pending_review' || key === 'under_bank_review') return 'under_bank_review';
  return 'processing'; // approved_awaiting_initiation | processing | delayed
}

function extractDateKey(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString.slice(0, 10);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function RefundListView({
  title,
  description,
  records,
  showStatusTabs = false,
  emptyMessage,
  onSelectCase,
}: RefundListViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StoreTabKey>('all');
  const [submissionDateFilter, setSubmissionDateFilter] = useState('');

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    (showStatusTabs && statusFilter !== 'all') ||
    submissionDateFilter.length > 0;

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: records.length };
    for (const r of records) {
      const tab = mapRecordToStoreTab(r);
      map[tab] = (map[tab] ?? 0) + 1;
    }
    return map;
  }, [records]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (showStatusTabs && statusFilter !== 'all' && mapRecordToStoreTab(r) !== statusFilter) {
        return false;
      }
      if (submissionDateFilter) {
        const localDate = extractDateKey(r.submissionDate);
        const utcDate = r.submissionDate.slice(0, 10);
        if (localDate !== submissionDateFilter && utcDate !== submissionDateFilter) {
          return false;
        }
      }
      if (!q) return true;
      return (
        r.caseId.toLowerCase().includes(q) ||
        r.transactionId.toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery, showStatusTabs, statusFilter, submissionDateFilter]);

  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setSubmissionDateFilter('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900">
          {title}
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">{description}</p>
      </div>

      {showStatusTabs && (
        <div
          role="tablist"
          aria-label="Filter by refund status"
          className="inline-flex items-center gap-1 p-1.5 bg-slate-200/60 rounded-xl overflow-x-auto max-w-full"
        >
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  active
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
                <span
                  className={`ml-2 px-1.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums ${
                    active ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500'
                  }`}
                >
                  {counts[tab.key] ?? 0}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <section className="fintech-card rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Refund Case ID or Transaction ID"
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-colors"
              />
            </div>

            <div className="relative shrink-0">
              <label htmlFor="filter-submission-date" className="sr-only">
                Filter by submission date
              </label>
              <Calendar
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="filter-submission-date"
                type="date"
                value={submissionDateFilter}
                onChange={(e) => setSubmissionDateFilter(e.target.value)}
                className="w-full sm:w-auto pl-10 pr-3.5 py-2.5 text-xs font-mono tabular-nums bg-slate-50/80 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-colors"
              />
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear filters</span>
              </button>
            )}
          </div>

          <span className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200/70 text-xs font-medium text-slate-600 whitespace-nowrap font-mono tabular-nums self-start lg:self-auto">
            {filtered.length} {filtered.length === 1 ? 'case' : 'cases'}
          </span>
        </div>

        <RefundTable
          records={filtered}
          onSelectCase={onSelectCase}
          emptyMessage={emptyMessage}
          emptyActionLabel={hasActiveFilters ? 'Clear filters' : undefined}
          onEmptyAction={hasActiveFilters ? clearFilters : undefined}
        />
      </section>
    </div>
  );
}
