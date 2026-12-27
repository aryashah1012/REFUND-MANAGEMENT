import {
  CREDIT_STATUS_LABELS,
  deriveCreditStageDisplay,
} from '../../services/refundRepository';
import type { CreditTrackingStatus, RefundRecord } from '../../types/refund';

interface CreditStatusBadgeProps {
  status?: CreditTrackingStatus;
  record?: RefundRecord;
}

const CREDIT_BADGE_STYLES: Record<
  CreditTrackingStatus,
  { container: string; dot: string }
> = {
  not_applicable: {
    container: 'bg-slate-100 text-slate-600 border-slate-300/80',
    dot: 'bg-slate-400',
  },
  awaiting_initiation: {
    container: 'bg-slate-50 text-slate-700 border-slate-200',
    dot: 'bg-slate-400',
  },
  refund_initiated: {
    container: 'bg-blue-50 text-blue-700 border-blue-200/90',
    dot: 'bg-blue-500',
  },
  awaiting_credit_confirmation: {
    container: 'bg-indigo-50 text-indigo-700 border-indigo-200/90',
    dot: 'bg-indigo-500',
  },
  credited: {
    container: 'bg-teal-50 text-teal-800 border-teal-200/90',
    dot: 'bg-teal-500',
  },
  credit_failed: {
    container: 'bg-rose-50 text-rose-700 border-rose-200/90',
    dot: 'bg-rose-500',
  },
};

export function CreditStatusBadge({ status, record }: CreditStatusBadgeProps) {
  if (record) {
    const derived = deriveCreditStageDisplay(record);
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium whitespace-nowrap ${derived.container}`}
      >
        <span
          aria-hidden="true"
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${derived.dot}`}
        />
        <span>{derived.label}</span>
      </span>
    );
  }
  const safeStatus = status ?? 'awaiting_initiation';
  const style = CREDIT_BADGE_STYLES[safeStatus];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium whitespace-nowrap ${style.container}`}
    >
      <span
        aria-hidden="true"
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`}
      />
      <span>{CREDIT_STATUS_LABELS[safeStatus]}</span>
    </span>
  );
}
