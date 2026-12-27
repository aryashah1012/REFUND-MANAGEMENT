import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Layers,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import type {
  RefundRecord,
  RefundSummaryMetrics,
  StoreProfile,
  StoreStaffNavKey,
} from '../../types/refund';
import { RefundTable } from '../common/RefundTable';

interface OverviewViewProps {
  activeStore: StoreProfile;
  metrics: RefundSummaryMetrics;
  recentRecords: RefundRecord[];
  onSelectCase: (record: RefundRecord) => void;
  onNavigate: (nav: StoreStaffNavKey) => void;
}

export function OverviewView({
  activeStore,
  metrics,
  recentRecords,
  onSelectCase,
  onNavigate,
}: OverviewViewProps) {
  const statCards = [
    {
      label: 'Total refund requests',
      value: metrics.totalRequests,
      sublabel: `Registered under ${activeStore.storeId}`,
      icon: Layers,
      topAccent: 'from-blue-500 to-blue-600',
      iconWrap: 'bg-blue-50 text-blue-600 ring-1 ring-blue-100',
      valueColor: 'text-slate-900',
    },
    {
      label: 'Pending requests',
      value: metrics.pendingRequests,
      sublabel: 'Awaiting review or information',
      icon: Clock,
      topAccent: 'from-violet-500 to-purple-600',
      iconWrap: 'bg-violet-50 text-violet-600 ring-1 ring-violet-100',
      valueColor: 'text-violet-950',
    },
    {
      label: 'Requests currently processing',
      value: metrics.processingRequests,
      sublabel: 'In clearing with Bank Operations',
      icon: RefreshCw,
      topAccent: 'from-indigo-500 to-blue-600',
      iconWrap: 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100',
      valueColor: 'text-indigo-950',
    },
    {
      label: 'Completed refunds',
      value: metrics.completedRefunds,
      sublabel: 'Credited and closed cases',
      icon: CheckCircle2,
      topAccent: 'from-teal-500 to-emerald-500',
      iconWrap: 'bg-teal-50 text-teal-600 ring-1 ring-teal-100',
      valueColor: 'text-teal-950',
    },
    {
      label: 'Rejected refunds',
      value: metrics.rejectedRefunds,
      sublabel: 'Rejected by Bank Operations',
      icon: XCircle,
      topAccent: 'from-rose-500 to-red-600',
      iconWrap: 'bg-rose-50 text-rose-600 ring-1 ring-rose-100',
      valueColor: 'text-rose-950',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900">
            Refund Overview
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            {activeStore.storeName}
            <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
            <span className="font-mono font-medium text-indigo-700">{activeStore.storeId}</span>
            <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
            <span>{activeStore.city}</span>
          </p>
        </div>
      </div>

      <section
        aria-label="Refund statistics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5"
      >
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <article
              key={card.label}
              className="fintech-card rounded-2xl overflow-hidden flex flex-col justify-between hover:border-indigo-200/80 transition-colors duration-150"
            >
              <div className={`h-1 w-full bg-gradient-to-r ${card.topAccent}`} aria-hidden="true" />
              <div className="p-6 flex flex-col gap-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[13px] font-medium text-slate-500 leading-snug">
                    {card.label}
                  </p>
                  <span
                    className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${card.iconWrap}`}
                  >
                    <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                  </span>
                </div>

                <div>
                  <p
                    className={`text-3xl font-bold tracking-tight font-mono tabular-nums ${card.valueColor}`}
                  >
                    {card.value}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">{card.sublabel}</p>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <section className="fintech-card rounded-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 tracking-tight">
              Recent Refund Requests
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Latest submissions for {activeStore.storeName} ({activeStore.storeId})
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('all_requests')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50/80 hover:bg-indigo-100/80 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <span>View all requests</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <RefundTable
          records={recentRecords}
          onSelectCase={onSelectCase}
          emptyMessage={`No refund requests have been registered for ${activeStore.storeName} yet.`}
          emptyActionLabel="Register New Refund"
          onEmptyAction={() => onNavigate('register')}
        />
      </section>
    </div>
  );
}
