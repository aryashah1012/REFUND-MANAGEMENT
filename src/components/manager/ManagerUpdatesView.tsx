import { useMemo, useState } from 'react';
import { Building2, ClipboardCheck, FileCheck2, MessageSquareText, StickyNote } from 'lucide-react';
import type { OfficerUpdateKind, RefundRecord } from '../../types/refund';
import { formatDateTime } from '../../services/refundRepository';
import { BankReviewBadge } from '../common/BankReviewBadge';
import { StatusIndicator } from '../common/StatusIndicator';
import { CreditStatusBadge } from '../common/CreditStatusBadge';

interface ManagerUpdatesViewProps {
  records: RefundRecord[];
  onSelectCase: (record: RefundRecord) => void;
}

interface UnifiedUpdateItem {
  id: string;
  caseId: string;
  storeBranchName: string;
  timestamp: string;
  actorName: string;
  actorId?: string;
  kind: OfficerUpdateKind | 'internal_note';
  summary: string;
  reference?: string;
  record: RefundRecord;
}

const KIND_META: Record<
  UnifiedUpdateItem['kind'],
  { label: string; badge: string; icon: typeof StickyNote }
> = {
  note: { label: 'Officer Note', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200', icon: StickyNote },
  internal_note: { label: 'Internal Note', badge: 'bg-slate-100 text-slate-700 border-slate-200', icon: StickyNote },
  document_verification: { label: 'Document Verification', badge: 'bg-violet-50 text-violet-700 border-violet-200', icon: FileCheck2 },
  info_request: { label: 'Info Requested', badge: 'bg-amber-50 text-amber-800 border-amber-200', icon: MessageSquareText },
  bank_submission: { label: 'Submitted to Bank', badge: 'bg-blue-50 text-blue-700 border-blue-200', icon: Building2 },
  bank_response: { label: 'Bank Response (Test)', badge: 'bg-teal-50 text-teal-800 border-teal-200', icon: Building2 },
  tracking_note: { label: 'Tracking Note', badge: 'bg-orange-50 text-orange-800 border-orange-200', icon: MessageSquareText },
  manager_verification_submission: {
    label: 'Submitted for Verification',
    badge: 'bg-amber-50 text-amber-900 border-amber-300',
    icon: ClipboardCheck,
  },
};

export function ManagerUpdatesView({ records, onSelectCase }: ManagerUpdatesViewProps) {
  const [filterKind, setFilterKind] = useState<'all' | UnifiedUpdateItem['kind']>('all');

  const updates = useMemo(() => {
    const items: UnifiedUpdateItem[] = [];
    for (const r of records) {
      for (const u of r.officerUpdates ?? []) {
        items.push({
          id: u.id,
          caseId: r.caseId,
          storeBranchName: r.storeBranchName,
          timestamp: u.createdAt,
          actorName: u.officerName,
          actorId: u.officerId,
          kind: u.kind,
          summary: u.summary,
          reference: u.reference,
          record: r,
        });
      }
      // Include any legacy internalNotes not already mirrored in officerUpdates
      const existingRefs = new Set((r.officerUpdates ?? []).map((u) => u.reference));
      for (const n of r.internalNotes ?? []) {
        if (!existingRefs.has(n.id.toUpperCase())) {
          items.push({
            id: n.id,
            caseId: r.caseId,
            storeBranchName: r.storeBranchName,
            timestamp: n.createdAt,
            actorName: n.authorName,
            actorId: n.authorId,
            kind: 'internal_note',
            summary: n.content,
            reference: n.id.toUpperCase(),
            record: r,
          });
        }
      }
    }
    return items
      .filter((i) => filterKind === 'all' || i.kind === filterKind)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [records, filterKind]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Officer Updates</h2>
          <p className="text-sm text-slate-500 mt-1">
            Live feed of Supporting Officer notes, document verification results, bank submissions, and simulated bank responses linked to the shared refund database.
          </p>
        </div>
        <select
          aria-label="Filter updates by type"
          value={filterKind}
          onChange={(e) => setFilterKind(e.target.value as 'all' | UnifiedUpdateItem['kind'])}
          className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-xl"
        >
          <option value="all">All Update Types</option>
          <option value="note">Officer Notes</option>
          <option value="document_verification">Document Verifications</option>
          <option value="info_request">Info Requests</option>
          <option value="bank_submission">Bank Submissions</option>
          <option value="bank_response">Bank Responses (Test)</option>
          <option value="tracking_note">Tracking Notes</option>
          <option value="manager_verification_submission">Verification Submissions</option>
        </select>
      </div>

      {updates.length === 0 ? (
        <div className="fintech-card rounded-2xl p-10 text-center text-sm text-slate-500">
          No officer updates match the selected filter yet. Actions performed in the Supporting Officer or Bank Operations portals appear here immediately.
        </div>
      ) : (
        <ul className="space-y-3">
          {updates.map((u) => {
            const meta = KIND_META[u.kind] ?? KIND_META.note;
            const Icon = meta.icon;
            return (
              <li
                key={u.id}
                className="fintech-card rounded-2xl p-4 hover:border-indigo-200 transition-colors"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${meta.badge}`}>
                      <Icon className="w-3 h-3" aria-hidden="true" />
                      <span>{meta.label}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectCase(u.record)}
                      className="font-mono text-xs font-bold text-indigo-700 hover:underline"
                    >
                      {u.caseId}
                    </button>
                    <span className="text-xs text-slate-500">{u.storeBranchName}</span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">
                    {formatDateTime(u.timestamp)}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-800 leading-relaxed">{u.summary}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <BankReviewBadge record={u.record} />
                  <StatusIndicator record={u.record} />
                  <CreditStatusBadge record={u.record} />
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>
                    By <strong className="text-slate-800">{u.actorName}</strong>
                    {u.actorId ? ` (${u.actorId})` : ''}
                  </span>
                  {u.reference && <span className="font-mono text-indigo-600">Ref: {u.reference}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
