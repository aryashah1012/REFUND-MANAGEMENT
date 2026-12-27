import { STATUS_LABELS } from '../../services/refundRepository';
import type { RefundStatus } from '../../types/refund';

interface StatusIndicatorProps {
  status: RefundStatus;
}

const BADGE_STYLES: Record<RefundStatus, { container: string; dot: string }> = {
  pending_review: {
    container: 'bg-amber-50 text-amber-800 border-amber-200/90',
    dot: 'bg-amber-500',
  },
  pending_info: {
    container: 'bg-violet-50 text-violet-700 border-violet-200/90',
    dot: 'bg-violet-500',
  },
  processing: {
    container: 'bg-indigo-50 text-indigo-700 border-indigo-200/90',
    dot: 'bg-indigo-500',
  },
  completed: {
    container: 'bg-teal-50 text-teal-800 border-teal-200/90',
    dot: 'bg-teal-500',
  },
};

export function StatusIndicator({ status }: StatusIndicatorProps) {
  const style = BADGE_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium whitespace-nowrap ${style.container}`}
    >
      <span
        aria-hidden="true"
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`}
      />
      <span>{STATUS_LABELS[status]}</span>
    </span>
  );
}
