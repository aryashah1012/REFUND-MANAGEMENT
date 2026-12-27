import type { DocumentVerificationStatus } from '../../types/refund';

interface DocumentVerificationBadgeProps {
  status?: DocumentVerificationStatus;
  verifiedBySupport?: boolean;
}

const STYLES: Record<DocumentVerificationStatus, { label: string; container: string; dot: string }> = {
  pending: {
    label: 'Pending Review',
    container: 'bg-slate-50 text-slate-600 border-slate-200',
    dot: 'bg-slate-400',
  },
  verified: {
    label: 'Verified',
    container: 'bg-teal-50 text-teal-800 border-teal-200/90',
    dot: 'bg-teal-500',
  },
  missing: {
    label: 'Missing',
    container: 'bg-rose-50 text-rose-700 border-rose-200/90',
    dot: 'bg-rose-500',
  },
  unclear: {
    label: 'Unclear',
    container: 'bg-amber-50 text-amber-800 border-amber-200/90',
    dot: 'bg-amber-500',
  },
  inconsistent: {
    label: 'Inconsistent',
    container: 'bg-orange-50 text-orange-800 border-orange-200/90',
    dot: 'bg-orange-500',
  },
};

export function DocumentVerificationBadge({
  status,
  verifiedBySupport,
}: DocumentVerificationBadgeProps) {
  const effective: DocumentVerificationStatus =
    status ?? (verifiedBySupport ? 'verified' : 'pending');
  const style = STYLES[effective] ?? STYLES.pending;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-medium whitespace-nowrap ${style.container}`}
    >
      <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} />
      <span>{style.label}</span>
    </span>
  );
}
