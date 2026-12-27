import { BANK_REVIEW_LABELS } from '../../services/refundRepository';
import type { BankReviewStatus } from '../../types/refund';

interface BankReviewBadgeProps {
  status: BankReviewStatus;
}

const BANK_BADGE_STYLES: Record<
  BankReviewStatus,
  { container: string; dot: string }
> = {
  not_forwarded: {
    container: 'bg-slate-50 text-slate-600 border-slate-200',
    dot: 'bg-slate-400',
  },
  awaiting_acknowledgement: {
    container: 'bg-blue-50 text-blue-700 border-blue-200/90',
    dot: 'bg-blue-500',
  },
  under_review: {
    container: 'bg-indigo-50 text-indigo-700 border-indigo-200/90',
    dot: 'bg-indigo-500',
  },
  additional_info_requested: {
    container: 'bg-violet-50 text-violet-700 border-violet-200/90',
    dot: 'bg-violet-500',
  },
  approved: {
    container: 'bg-teal-50 text-teal-800 border-teal-200/90',
    dot: 'bg-teal-500',
  },
  rejected: {
    container: 'bg-rose-50 text-rose-700 border-rose-200/90',
    dot: 'bg-rose-500',
  },
};

export function BankReviewBadge({ status }: BankReviewBadgeProps) {
  const style = BANK_BADGE_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium whitespace-nowrap ${style.container}`}
    >
      <span
        aria-hidden="true"
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`}
      />
      <span>{BANK_REVIEW_LABELS[status]}</span>
    </span>
  );
}
