import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Flag,
  Layers,
  ShieldAlert,
} from 'lucide-react';
import type {
  CreditTrackingStatus,
  RefundRecord,
  SupportNavKey,
} from '../../types/refund';
import {
  CREDIT_STATUS_LABELS,
  formatCurrency,
  formatDate,
  getEffectiveCreditStatus,
} from '../../services/refundRepository';
import { StatusIndicator } from '../common/StatusIndicator';
import { CreditStatusBadge } from '../common/CreditStatusBadge';

interface SupportOverviewViewProps {
  records: RefundRecord[];
  onSelectCase: (record: RefundRecord) => void;
  onNavigate: (nav: SupportNavKey) => void;
}

const CREDIT_ORDER: CreditTrackingStatus[] = [
  'not_applicable',
  'awaiting_initiation',
  'refund_initiated',
  'awaiting_credit_confirmation',
  'credited',
  'credit_failed',
];

const CREDIT_BAR_COLORS: Record<CreditTrackingStatus, string> = {
  not_applicable: 'bg-rose-300',
  awaiting_initiation: 'bg-slate-400',
  refund_initiated: 'bg-blue-500',
  awaiting_credit_confirmation: 'bg-indigo-600',
  credited: 'bg-teal-500',
  credit_failed: 'bg-rose-500',
};

export function SupportOverviewView({
  records,
  onSelectCase,
  onNavigate,
}: SupportOverviewViewProps) {
  const totalCases = records.length;
  const needsSupportReview = records.filter(
    (r) => r.status === 'pending_review' || r.status === 'pending_info'
  ).length;
  const forwardedToBank = records.filter(
    (r) => r.bankTracking && r.bankTracking.bankReviewStatus !== 'not_forwarded'
  ).length;
  const creditedCount = records.filter(
    (r) => r.creditTracking?.status === 'credited'
  ).length;
  const flaggedCount = records.filter((r) => r.flagged).length;

  const statCards = [
    {
      label: 'All store refund cases',
      value: totalCases,
      sublabel: 'Shared across every registered store',
      icon: Layers,
      topAccent: 'from-blue-500 to-blue-600',
      iconWrap: 'bg-blue-50 text-blue-600 ring-1 ring-blue-100',
      valueColor: 'text-slate-900',
    },
    {
      label: 'Awaiting support action',
      value: needsSupportReview,
      sublabel: 'Pending review or store info',
      icon: ShieldAlert,
      topAccent: 'from-violet-500 to-purple-600',
      iconWrap: 'bg-violet-50 text-violet-600 ring-1 ring-violet-100',
      valueColor: 'text-violet-950',
    },
    {
      label: 'Forwarded to Bank Ops',
      value: forwardedToBank,
      sublabel: `${flaggedCount} flagged for exception check`,
      icon: Building2,
      topAccent: 'from-indigo-500 to-blue-600',
      iconWrap: 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100',
      valueColor: 'text-indigo-950',
    },
    {
      label: 'Credited to original source',
      value: creditedCount,
      sublabel: 'Confirmed in illustrative test data',
      icon: CheckCircle2,
      topAccent: 'from-teal-500 to-emerald-500',
      iconWrap: 'bg-teal-50 text-teal-600 ring-1 ring-teal-100',
      valueColor: 'text-teal-950',
    },
  ];

  const recentCases = records.slice(0, 6);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900">
          Central Coordination Overview
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">
          Monitor every refund from store registration through bank review, initiation, and confirmed credit to the original payment source.
        </p>
      </div>

      <section
        aria-label="Support overview metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5"
      >
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <article
              key={card.label}
              className="fintech-card rounded-2xl overflow-hidden flex flex-col justify-between"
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
                  <p className={`text-3xl font-bold tracking-tight font-mono tabular-nums ${card.valueColor}`}>
                    {card.value}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">{card.sublabel}</p>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-5 fintech-card rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Original Source Credit Lifecycle
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Approval, initiation, and credit are tracked separately
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('credit_tracking')}
              className="text-xs font-semibold text-indigo-700 hover:text-indigo-800 whitespace-nowrap"
            >
              Open view
            </button>
          </div>

          <div className="mt-5 space-y-4 flex-1">
            {CREDIT_ORDER.map((status) => {
              const count = records.filter(
                (r) => getEffectiveCreditStatus(r) === status
              ).length;
              const pct = totalCases > 0 ? (count / totalCases) * 100 : 0;
              return (
                <div key={status}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-700">
                      {CREDIT_STATUS_LABELS[status]}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {count} ({Math.round(pct)}%)
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${CREDIT_BAR_COLORS[status]}`}
                      style={{ width: `${Math.max(pct, count > 0 ? 6 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-7 fintech-card rounded-2xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Recent Cross-Store Activity
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Latest refund records from all stores
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('cases')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors whitespace-nowrap"
            >
              <span>All cases</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-5">Case / Store</th>
                  <th className="py-3 px-3 text-right">Amount</th>
                  <th className="py-3 px-3">Refund Status</th>
                  <th className="py-3 px-5">Credit Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {recentCases.map((record) => (
                  <tr
                    key={record.caseId}
                    onClick={() => onSelectCase(record)}
                    className="hover:bg-indigo-50/35 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-mono font-semibold text-slate-900">
                        <span>{record.caseId}</span>
                        {record.flagged && (
                          <Flag className="w-3 h-3 text-rose-600 shrink-0" aria-label="Flagged case" />
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {record.storeBranchId} · {formatDate(record.submissionDate)}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatCurrency(record.refundAmount, record.currency)}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <StatusIndicator status={record.status} />
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <CreditStatusBadge
                        status={getEffectiveCreditStatus(record)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
