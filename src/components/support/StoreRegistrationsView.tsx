import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Search,
  Store,
  X,
  XCircle,
} from 'lucide-react';
import type { StoreRegistration, StoreRegistrationStatus } from '../../types/refund';
import { formatDate, formatDateTime } from '../../services/refundRepository';

interface StoreRegistrationsViewProps {
  registrations: StoreRegistration[];
  loading: boolean;
  onApprove: (userId: string) => Promise<{ ok: boolean; message?: string }>;
  onReject: (userId: string, reason: string) => Promise<{ ok: boolean; message?: string }>;
  onAddNote: (userId: string, content: string) => Promise<{ ok: boolean; message?: string }>;
}

const STATUS_BADGE: Record<StoreRegistrationStatus, { label: string; className: string }> = {
  pending_verification: {
    label: 'Pending Verification',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  approved: {
    label: 'Approved',
    className: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  rejected: {
    label: 'Rejected',
    className: 'bg-rose-50 text-rose-800 border-rose-200',
  },
};

export function StoreRegistrationsView({
  registrations,
  loading,
  onApprove,
  onReject,
  onAddNote,
}: StoreRegistrationsViewProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StoreRegistrationStatus | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const selected = useMemo(
    () => registrations.find((r) => r.userId === selectedId) ?? null,
    [registrations, selectedId]
  );

  const counts = useMemo(
    () => ({
      total: registrations.length,
      pending: registrations.filter((r) => r.registrationStatus === 'pending_verification').length,
      approved: registrations.filter((r) => r.registrationStatus === 'approved').length,
      rejected: registrations.filter((r) => r.registrationStatus === 'rejected').length,
    }),
    [registrations]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return registrations.filter((r) => {
      if (statusFilter !== 'all' && r.registrationStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        r.storeName.toLowerCase().includes(q) ||
        r.storeId.toLowerCase().includes(q) ||
        r.businessEmail.toLowerCase().includes(q) ||
        r.contactPerson.toLowerCase().includes(q)
      );
    });
  }, [registrations, query, statusFilter]);

  const openDrawer = (userId: string) => {
    setSelectedId(userId);
    setRejectReason('');
    setNoteInput('');
    setFeedback(null);
  };

  const handleApprove = async () => {
    if (!selected) return;
    setBusy(true);
    setFeedback(null);
    const res = await onApprove(selected.userId);
    setBusy(false);
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: `${selected.storeName} (${selected.storeId}) is now approved and active for login.`,
      });
    } else {
      setFeedback({ type: 'error', text: res.message ?? 'Could not approve registration.' });
    }
  };

  const handleReject = async () => {
    if (!selected) return;
    if (!rejectReason.trim()) {
      setFeedback({ type: 'error', text: 'Enter a clear rejection reason before rejecting.' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    const res = await onReject(selected.userId, rejectReason.trim());
    setBusy(false);
    if (res.ok) {
      setRejectReason('');
      setFeedback({
        type: 'ok',
        text: `Registration rejected and Store Dashboard access blocked.`,
      });
    } else {
      setFeedback({ type: 'error', text: res.message ?? 'Could not reject registration.' });
    }
  };

  const handleAddNote = async () => {
    if (!selected) return;
    if (!noteInput.trim()) {
      setFeedback({ type: 'error', text: 'Enter a review note first.' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    const res = await onAddNote(selected.userId, noteInput.trim());
    setBusy(false);
    if (res.ok) {
      setNoteInput('');
      setFeedback({ type: 'ok', text: 'Internal review note saved.' });
    } else {
      setFeedback({ type: 'error', text: res.message ?? 'Could not save review note.' });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          Store Registrations
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Verify new merchant store registrations before activating their Store Portal access.
          Passwords are never displayed or exposed in registration records.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Stores', value: counts.total, tone: 'text-slate-900' },
          { label: 'Pending Verification', value: counts.pending, tone: 'text-amber-700' },
          { label: 'Approved', value: counts.approved, tone: 'text-teal-700' },
          { label: 'Rejected', value: counts.rejected, tone: 'text-rose-700' },
        ].map((item) => (
          <div key={item.label} className="fintech-card rounded-2xl p-4 sm:p-5">
            <p className="text-xs font-semibold text-slate-500">{item.label}</p>
            <p className={`text-2xl sm:text-3xl font-bold tabular-nums mt-2 ${item.tone}`}>
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div className="fintech-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search store name, Store ID, email, or contact..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'pending_verification', 'approved', 'rejected'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                statusFilter === status
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {status === 'all' ? 'All' : STATUS_BADGE[status].label}
            </button>
          ))}
        </div>
      </div>

      <div className="fintech-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-6">Store Name</th>
                <th className="py-3 px-4">Store ID</th>
                <th className="py-3 px-4">Business Email</th>
                <th className="py-3 px-4">Contact Person</th>
                <th className="py-3 px-4">Registration Date</th>
                <th className="py-3 px-4">Registration Status</th>
                <th className="py-3 px-6 text-right">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading && registrations.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-6 text-center text-sm text-slate-500">
                    Loading store registrations...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-6 text-center text-sm text-slate-500">
                    No store registrations match the current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((reg) => {
                  const badge = STATUS_BADGE[reg.registrationStatus];
                  return (
                    <tr
                      key={reg.userId}
                      onClick={() => openDrawer(reg.userId)}
                      className="hover:bg-indigo-50/30 cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-6 font-semibold text-slate-900 whitespace-nowrap">
                        <span className="inline-flex items-center gap-2">
                          <Store className="w-4 h-4 text-indigo-500 shrink-0" aria-hidden="true" />
                          <span>{reg.storeName}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-blue-700 whitespace-nowrap">
                        {reg.storeId}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono text-slate-600 whitespace-nowrap">
                        {reg.businessEmail}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {reg.contactPerson}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(reg.registeredAt)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700">
                          Details <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Registration Review Slide-Over Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/25"
            onClick={() => setSelectedId(null)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-full max-w-xl bg-white h-full shadow-2xl flex flex-col">
            <div className="h-1 w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 shrink-0" />
            <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4 shrink-0">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-blue-700">
                    {selected.storeId}
                  </span>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                      STATUS_BADGE[selected.registrationStatus].className
                    }`}
                  >
                    {STATUS_BADGE[selected.registrationStatus].label}
                  </span>
                </div>
                <h3
                  className="text-xl font-bold text-slate-900 mt-1"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {selected.storeName}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Registered {formatDateTime(selected.registeredAt)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close registration drawer"
                className="p-2 text-slate-400 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {feedback && (
                <div
                  className={`flex items-start gap-2 rounded-xl px-4 py-3 text-xs border ${
                    feedback.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {feedback.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl bg-slate-50 border border-slate-200/80 p-4 text-xs">
                <div>
                  <p className="text-slate-500">Business Email</p>
                  <p className="font-mono font-semibold text-slate-900 mt-0.5 break-all">
                    {selected.businessEmail}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Contact Person</p>
                  <p className="font-semibold text-slate-900 mt-0.5">{selected.contactPerson}</p>
                </div>
                <div>
                  <p className="text-slate-500">Phone Number</p>
                  <p className="font-mono text-slate-800 mt-0.5">{selected.phoneNumber}</p>
                </div>
                <div>
                  <p className="text-slate-500">Last Reviewed By</p>
                  <p className="text-slate-800 mt-0.5">
                    {selected.reviewedBy
                      ? `${selected.reviewedBy} · ${selected.reviewedAt ? formatDate(selected.reviewedAt) : ''}`
                      : selected.isPreApprovedSeed
                        ? 'Pre-seeded test branch'
                        : 'Awaiting review'}
                  </p>
                </div>
              </div>

              {selected.rejectionReason && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-xs text-rose-900">
                  <p className="font-semibold">Recorded Rejection Reason</p>
                  <p className="mt-1">{selected.rejectionReason}</p>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 p-4 space-y-4">
                <h4 className="text-sm font-bold text-slate-900">Verification Decision</h4>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy || selected.registrationStatus === 'approved'}
                    onClick={handleApprove}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Approve Registration</span>
                  </button>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <label
                    htmlFor="reg-reject-reason"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Reject Registration (Reason Required)
                  </label>
                  <textarea
                    id="reg-reject-reason"
                    rows={2}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Explain why this store registration cannot be approved..."
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-rose-400"
                  />
                  <button
                    type="button"
                    disabled={busy || !rejectReason.trim()}
                    onClick={handleReject}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reject Registration</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-sm font-bold text-slate-900">
                  Internal Review Notes ({selected.internalReviewNotes.length})
                </h4>
                {selected.internalReviewNotes.length > 0 && (
                  <ul className="space-y-2">
                    {selected.internalReviewNotes
                      .slice()
                      .reverse()
                      .map((note) => (
                        <li
                          key={note.id}
                          className="rounded-xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex justify-between gap-2 text-slate-500">
                            <span className="font-semibold text-slate-800">{note.authorName}</span>
                            <span className="font-mono text-[11px]">
                              {formatDateTime(note.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-slate-700">{note.content}</p>
                        </li>
                      ))}
                  </ul>
                )}
                <textarea
                  rows={2}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Add an internal verification note (never visible to unapproved stores)..."
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-indigo-500"
                />
                <button
                  type="button"
                  disabled={busy || !noteInput.trim()}
                  onClick={handleAddNote}
                  className="px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-50"
                >
                  Save Internal Note
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
