import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  Lock,
  Send,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  FinalOutcomeStatus,
  PlatformRole,
  RefundDocumentRef,
  RefundRecord,
} from '../../types/refund';
import { SUPPORT_OFFICERS } from '../../data/stores';
import { getBankById, getPaymentCompanyById } from '../../data/entities';
import {
  DOCUMENT_CATEGORY_LABELS,
  PAYMENT_RAIL_LABELS,
  REASON_LABELS,
  downloadDocumentFile,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatFileSize,
  getBankResponseTimestamp,
  isBankRejected,
  isCreditConfirmed,
} from '../../services/refundRepository';
import { StatusIndicator } from '../common/StatusIndicator';
import { BankReviewBadge } from '../common/BankReviewBadge';
import { CreditStatusBadge } from '../common/CreditStatusBadge';
import { DocumentVerificationBadge } from '../common/DocumentVerificationBadge';
import { DocumentPreviewModal } from '../common/DocumentPreviewModal';

interface ManagerCaseDrawerProps {
  record: RefundRecord | null;
  allRecords: RefundRecord[];
  onAssignOfficer: (
    caseId: string,
    officerName: string,
    officerId: string
  ) => Promise<{ ok: boolean; message?: string }>;
  onAddNote: (caseId: string, content: string) => Promise<{ ok: boolean; message?: string }>;
  onVerifyOutcome: (
    caseId: string,
    outcome: FinalOutcomeStatus,
    notes: string
  ) => Promise<{ ok: boolean; message?: string }>;
  onCommunicateFinal: (
    caseId: string,
    outcomeStatus: FinalOutcomeStatus,
    message: string
  ) => Promise<{ ok: boolean; message?: string }>;
  onClose: () => void;
}

type TabKey = 'overview' | 'officer_activity' | 'verification' | 'timeline';

const ROLE_DOT_COLORS: Record<PlatformRole, string> = {
  store_staff: 'bg-blue-500 ring-blue-100',
  support_agent: 'bg-indigo-500 ring-indigo-100',
  bank_ops: 'bg-teal-500 ring-teal-100',
};

export function ManagerCaseDrawer({
  record,
  allRecords,
  onAssignOfficer,
  onAddNote,
  onVerifyOutcome,
  onCommunicateFinal,
  onClose,
}: ManagerCaseDrawerProps) {
  const [tab, setTab] = useState<TabKey>('overview');
  const [selectedOfficerId, setSelectedOfficerId] = useState('');
  const [managerNote, setManagerNote] = useState('');
  const [verifyOutcome, setVerifyOutcome] = useState<FinalOutcomeStatus>('delayed');
  const [verifyNotes, setVerifyNotes] = useState('');
  const [commOutcome, setCommOutcome] = useState<FinalOutcomeStatus>('delayed');
  const [commMessage, setCommMessage] = useState('');
  const [previewDoc, setPreviewDoc] = useState<RefundDocumentRef | null>(null);
  const [downloadingDocId, setDownloadingDocId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!record) return;
    setFeedback(null);
    setSelectedOfficerId(record.assignedOfficerId ?? '');
    setManagerNote('');
    setVerifyNotes('');
    setCommMessage('');
    setPreviewDoc(null);

    const creditConfirmed =
      record.creditTracking?.status === 'credited' &&
      Boolean(record.creditTracking?.paymentProviderConfirmationRef);
    const defaultOutcome: FinalOutcomeStatus = creditConfirmed
      ? 'completed'
      : isBankRejected(record)
        ? 'rejected'
        : record.bankTracking?.decisionStatus === 'approved'
          ? 'approved'
          : 'delayed';
    setVerifyOutcome(record.managerVerification?.verificationOutcome ?? defaultOutcome);
    setCommOutcome(record.managerVerification?.verificationOutcome ?? defaultOutcome);
  }, [record?.caseId]);

  useEffect(() => {
    if (!record || previewDoc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [record, previewDoc, onClose]);

  if (!record) return null;

  const docs = record.supportingDocuments ?? [];
  const officerUpdates = record.officerUpdates ?? [];
  const internalNotes = record.internalNotes ?? [];
  const bt = record.bankTracking;
  const init = record.initiationTracking;
  const credit = record.creditTracking;
  const mv = record.managerVerification;
  const commHistory = record.storeCommunicationHistory ?? [];

  const creditConfirmed =
    credit?.status === 'credited' && Boolean(credit?.paymentProviderConfirmationRef?.trim());
  const bankApproved = bt?.decisionStatus === 'approved';
  const bankRejected = isBankRejected(record);
  const bankResponseTimestamp = getBankResponseTimestamp(record);

  const getWorkload = (officerId: string, officerName: string) =>
    allRecords.filter(
      (r) =>
        !isCreditConfirmed(r) &&
        !isBankRejected(r) &&
        (r.assignedOfficerId === officerId ||
          (!r.assignedOfficerId && r.assignedSupportOfficer === officerName))
    ).length;

  const handleDownload = async (doc: RefundDocumentRef) => {
    setDownloadingDocId(doc.id);
    const res = await downloadDocumentFile(record.caseId, doc.id, doc.fileName);
    setDownloadingDocId(null);
    if (!res.ok) setFeedback({ type: 'error', text: res.message });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-900/25" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="manager-drawer-title"
        className="relative w-full max-w-2xl bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col"
      >
        <div className="h-1 w-full bg-gradient-to-r from-slate-800 via-indigo-600 to-blue-600 shrink-0" />

        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-bold text-slate-900">{record.caseId}</span>
              <StatusIndicator record={record} />
              <BankReviewBadge record={record} />
              <CreditStatusBadge record={record} />
              {mv?.status === 'pending_verification' && (
                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                  Awaiting Manager Verification
                </span>
              )}
              {mv?.status === 'verified' && (
                <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-semibold">
                  Outcome Verified
                </span>
              )}
            </div>
            <h2
              id="manager-drawer-title"
              className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums"
            >
              {formatCurrency(record.refundAmount, record.currency)}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {record.storeBranchName} (
              <span className="font-mono text-indigo-700">{record.storeBranchId}</span>) · Submitted{' '}
              {formatDateTime(record.submissionDate)}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close case details"
            className="p-2 -mr-2 text-slate-400 hover:text-slate-700 hover:bg-white rounded-xl border border-transparent hover:border-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 border-b border-slate-200 flex items-center gap-1 overflow-x-auto bg-white shrink-0">
          {(
            [
              { key: 'overview', label: 'Case & Assignment' },
              {
                key: 'officer_activity',
                label: `Officer Updates (${officerUpdates.length + internalNotes.length})`,
              },
              { key: 'verification', label: 'Verify & Communicate' },
              { key: 'timeline', label: `Timeline (${record.timeline.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setTab(item.key);
                setFeedback(null);
              }}
              className={`px-3.5 py-3 text-xs font-semibold border-b-2 whitespace-nowrap shrink-0 transition-colors ${
                tab === item.key
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {feedback && (
            <p
              role={feedback.type === 'error' ? 'alert' : 'status'}
              className={`text-xs font-medium px-3.5 py-2.5 rounded-xl border ${
                feedback.type === 'ok'
                  ? 'bg-teal-50 text-teal-800 border-teal-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              {feedback.text}
            </p>
          )}

          {tab === 'overview' && (
            <div className="space-y-6">
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                  <dt className="text-slate-500">Transaction ID</dt>
                  <dd className="mt-1 font-mono font-medium text-slate-900">{record.transactionId}</dd>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                  <dt className="text-slate-500">Order Reference</dt>
                  <dd className="mt-1 font-mono font-medium text-slate-900">{record.orderReference}</dd>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                  <dt className="text-slate-500">Purchase Date</dt>
                  <dd className="mt-1 font-mono font-medium text-slate-900">
                    {record.purchaseDate ? formatDate(`${record.purchaseDate}T00:00:00`) : '—'}
                  </dd>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                  <dt className="text-slate-500">Payment Channel</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {PAYMENT_RAIL_LABELS[record.paymentRail]}
                  </dd>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                  <dt className="text-slate-500">Reason</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {REASON_LABELS[record.reasonCategory]}
                  </dd>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                  <dt className="text-slate-500">Original Payment Bank</dt>
                  <dd className="mt-1 font-medium text-teal-900">
                    {getBankById(record.bankId)?.shortName ?? record.bankId ?? '—'}
                  </dd>
                </div>
                <div className="rounded-xl bg-indigo-50/60 border border-indigo-100 p-3 sm:col-span-3">
                  <dt className="text-indigo-700">Payment Company</dt>
                  <dd className="mt-1 font-medium text-indigo-950">
                    {getPaymentCompanyById(record.paymentCompanyId)?.name ??
                      record.paymentCompanyId ??
                      '—'}
                  </dd>
                </div>
              </dl>

              <div className="text-xs space-y-1">
                <p className="font-semibold text-slate-500">Store Case Notes</p>
                <p className="text-sm text-slate-700 leading-relaxed">{record.reasonSummary}</p>
              </div>

              <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div
                  className={`rounded-xl border p-3.5 space-y-1.5 ${
                    bankRejected
                      ? 'bg-rose-50/70 border-rose-200'
                      : 'bg-slate-50 border-slate-200/80'
                  }`}
                >
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
                    Bank Decision
                  </span>
                  <BankReviewBadge record={record} />
                  {bankResponseTimestamp && (
                    <p className="font-mono text-[11px] text-slate-600">
                      Response: {formatDateTime(bankResponseTimestamp)}
                    </p>
                  )}
                  {bt?.rejectionReason && (
                    <p className="text-[11px] text-rose-700">Reason: {bt.rejectionReason}</p>
                  )}
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
                    Overall Refund Status
                  </span>
                  <StatusIndicator record={record} />
                  {bt?.bankRequestedInformation && !bankRejected && (
                    <p className="text-[11px] text-violet-700">
                      Request: {bt.bankRequestedInformation}
                    </p>
                  )}
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
                    Credit Stage
                  </span>
                  <CreditStatusBadge record={record} />
                  {bankRejected ? (
                    <p className="text-[11px] text-slate-600">
                      Not applicable because the bank rejected this refund.
                    </p>
                  ) : (
                    <>
                      {init?.refundTransactionReference && (
                        <p className="font-mono text-[11px] text-slate-600">
                          Init Ref: {init.refundTransactionReference}
                        </p>
                      )}
                      {credit?.paymentProviderConfirmationRef && (
                        <p className="font-mono text-[11px] text-teal-800">
                          Confirm Ref: {credit.paymentProviderConfirmationRef}
                        </p>
                      )}
                    </>
                  )}
                </div>
              </section>

              {/* Assign / Reassign Supporting Officer */}
              <section className="rounded-2xl bg-indigo-50/50 border border-indigo-200/80 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-950">
                    <UserCheck className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                    <span>Assign / Reassign Supporting Officer</span>
                  </h3>
                  {record.assignedSupportOfficer && (
                    <span className="text-[11px] font-mono text-indigo-700">
                      Current: {record.assignedSupportOfficer} ({record.assignedOfficerId ?? '—'})
                    </span>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <select
                    aria-label="Select supporting officer"
                    value={selectedOfficerId}
                    onChange={(e) => setSelectedOfficerId(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs font-medium bg-white border border-indigo-200 rounded-xl text-slate-900 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">Select Supporting Officer...</option>
                    {SUPPORT_OFFICERS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name} ({o.id}) · {getWorkload(o.id, o.name)} active case
                        {getWorkload(o.id, o.name) === 1 ? '' : 's'}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedOfficerId}
                    onClick={async () => {
                      const officer = SUPPORT_OFFICERS.find((o) => o.id === selectedOfficerId);
                      if (!officer) return;
                      const res = await onAssignOfficer(record.caseId, officer.name, officer.id);
                      if (!res.ok) {
                        setFeedback({ type: 'error', text: res.message ?? 'Assignment failed.' });
                        return;
                      }
                      setFeedback({
                        type: 'ok',
                        text: `Case ${record.caseId} assigned to ${officer.name} (${officer.id}).`,
                      });
                    }}
                    className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl disabled:opacity-50 whitespace-nowrap"
                  >
                    {record.assignedSupportOfficer ? 'Reassign Officer' : 'Assign Officer'}
                  </button>
                </div>
                {record.assignedAt && record.assignedByManager && (
                  <p className="text-[11px] text-slate-600">
                    Last assigned {formatDateTime(record.assignedAt)} by {record.assignedByManager}
                  </p>
                )}
              </section>

              {/* Read-only Documents Overview */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Supporting Documents ({docs.length})
                </h3>
                {docs.length === 0 ? (
                  <p className="text-xs text-slate-500">No supporting documents attached yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {docs.map((doc) => {
                      const isPdf = doc.mimeType === 'application/pdf';
                      return (
                        <li
                          key={doc.id}
                          className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0 ${
                                isPdf ? 'bg-violet-50 text-violet-600' : 'bg-blue-50 text-blue-600'
                              }`}
                            >
                              {isPdf ? <FileText className="w-3.5 h-3.5" /> : <ImageIcon className="w-3.5 h-3.5" />}
                            </span>
                            <div className="min-w-0">
                              <p className="font-medium text-slate-900 truncate">{doc.fileName}</p>
                              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                <span className="text-[11px] text-slate-500 font-mono">
                                  {DOCUMENT_CATEGORY_LABELS[doc.category ?? 'additional_supporting_document']} ·{' '}
                                  {formatFileSize(doc.fileSizeBytes)}
                                </span>
                                <DocumentVerificationBadge
                                  status={doc.verificationStatus}
                                  verifiedBySupport={doc.verifiedBySupport}
                                />
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(doc)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 bg-white border border-indigo-200 rounded-lg hover:bg-indigo-50"
                            >
                              <Eye className="w-3 h-3" />
                              <span>View</span>
                            </button>
                            <button
                              type="button"
                              disabled={downloadingDocId === doc.id || doc.hasStoredFile === false}
                              onClick={() => void handleDownload(doc)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50"
                            >
                              <Download className="w-3 h-3" />
                              <span>Download</span>
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <div className="bg-slate-100 border border-slate-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-slate-600">
                <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
                <p>
                  <strong>Manager Restriction:</strong> Managers cannot submit cases to banks, initiate refunds, or perform bank-only actions. Bank coordination belongs exclusively to Supporting Officers and Bank Operations.
                </p>
              </div>
            </div>
          )}

          {tab === 'officer_activity' && (
            <div className="space-y-6">
              <section className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Officer &amp; Bank Updates ({officerUpdates.length})
                </h3>
                {officerUpdates.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No officer updates or bank responses logged yet for this case.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {officerUpdates
                      .slice()
                      .reverse()
                      .map((u) => (
                        <li
                          key={u.id}
                          className={`rounded-xl border p-3.5 text-xs space-y-1 ${
                            u.kind === 'bank_response'
                              ? 'bg-teal-50/60 border-teal-200/80'
                              : u.kind === 'manager_verification_submission'
                                ? 'bg-amber-50/70 border-amber-200/80'
                                : 'bg-slate-50 border-slate-200/80'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">
                              {u.officerName}{' '}
                              <span className="font-mono text-[10px] font-medium text-slate-500">
                                ({u.kind.replace(/_/g, ' ')})
                              </span>
                            </span>
                            <span className="font-mono text-[11px] text-slate-500">
                              {formatDateTime(u.createdAt)}
                            </span>
                          </div>
                          <p className="text-slate-700 leading-relaxed">{u.summary}</p>
                        </li>
                      ))}
                  </ul>
                )}
              </section>

              <section className="space-y-3 pt-4 border-t border-slate-100">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Internal Notes ({internalNotes.length})
                </h3>
                {internalNotes.length > 0 && (
                  <ul className="space-y-2">
                    {internalNotes
                      .slice()
                      .reverse()
                      .map((n) => (
                        <li
                          key={n.id}
                          className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex justify-between gap-2 text-slate-500">
                            <span className="font-semibold text-slate-900">
                              {n.authorName}{' '}
                              {n.authorRole && (
                                <span className="font-mono text-[10px] uppercase text-indigo-600">
                                  ({n.authorRole})
                                </span>
                              )}
                            </span>
                            <span className="font-mono text-[11px]">{formatDateTime(n.createdAt)}</span>
                          </div>
                          <p className="mt-1 text-slate-700">{n.content}</p>
                        </li>
                      ))}
                  </ul>
                )}

                <textarea
                  rows={2}
                  value={managerNote}
                  onChange={(e) => setManagerNote(e.target.value)}
                  placeholder="Add a supervisory note for the assigned officer..."
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const res = await onAddNote(record.caseId, managerNote);
                    if (!res.ok) {
                      setFeedback({ type: 'error', text: res.message ?? 'Could not save note.' });
                      return;
                    }
                    setManagerNote('');
                    setFeedback({ type: 'ok', text: 'Supervisory note saved to shared case history.' });
                  }}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
                >
                  Save Manager Note
                </button>
              </section>
            </div>
          )}

          {tab === 'verification' && (
            <div className="space-y-6">
              <div className="rounded-xl bg-blue-50/70 border border-blue-200 px-3.5 py-2.5 text-[11px] text-blue-900">
                <strong>Simulated Test Data Notice:</strong> Bank responses, initiation references, and credit confirmations come from the Bank Operations Portal. Managers cannot override bank decisions or mark a refund Completed without valid bank credit confirmation.
              </div>

              {/* Evidence Summary */}
              <section className="rounded-2xl border border-slate-200 p-4 space-y-3 bg-slate-50/50">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Evidence Snapshot
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="bg-white rounded-xl border border-slate-200/80 p-3 space-y-1.5">
                    <span className="text-slate-500 block">Bank Decision</span>
                    <BankReviewBadge record={record} />
                    {bt?.bankResponseCode && (
                      <p className="font-mono text-[11px] text-slate-600">Code: {bt.bankResponseCode}</p>
                    )}
                    {bankResponseTimestamp && (
                      <p className="font-mono text-[11px] text-slate-500">
                        {formatDateTime(bankResponseTimestamp)}
                      </p>
                    )}
                    {bt?.rejectionReason && (
                      <p className="text-[11px] text-rose-700">{bt.rejectionReason}</p>
                    )}
                  </div>
                  <div className="bg-white rounded-xl border border-slate-200/80 p-3 space-y-1.5">
                    <span className="text-slate-500 block">Overall Refund Status</span>
                    <StatusIndicator record={record} />
                  </div>
                  <div className="bg-white rounded-xl border border-slate-200/80 p-3 space-y-1.5">
                    <span className="text-slate-500 block">Credit Stage</span>
                    <CreditStatusBadge record={record} />
                    {bankRejected ? (
                      <p className="text-[11px] text-slate-500">
                        Not applicable — refund initiation is blocked after bank rejection.
                      </p>
                    ) : (
                      <>
                        <p className="font-mono text-[11px] text-slate-600">
                          Init Ref: {init?.refundTransactionReference ?? 'Awaiting initiation'}
                        </p>
                        <p className="font-mono text-[11px] text-slate-600">
                          Confirm Ref: {credit?.paymentProviderConfirmationRef ?? 'Not confirmed'}
                        </p>
                        {credit?.creditedAmount !== undefined && (
                          <p className="font-mono text-[11px] font-semibold text-teal-800">
                            Credited: {formatCurrency(credit.creditedAmount, record.currency)}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </div>
                {mv && (
                  <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3 text-xs space-y-1">
                    <p className="font-semibold text-amber-900">
                      Officer Verification Submission · {mv.officerName} ({formatDateTime(mv.submittedAt)})
                    </p>
                    <p className="text-amber-950/90 leading-relaxed">{mv.summaryOfWork}</p>
                  </div>
                )}
              </section>

              {/* Step 1: Manager Verify Evidence */}
              <section className="rounded-2xl border border-indigo-200 bg-indigo-50/30 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-950">
                    <ClipboardCheck className="w-4 h-4 text-indigo-600" />
                    <span>Step 1 · Verify Available Outcome Evidence</span>
                  </h3>
                  {mv?.status === 'verified' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Verified</span>
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="mgr-verify-outcome" className="block text-[11px] font-semibold text-slate-700">
                    Verified Outcome Classification
                  </label>
                  <select
                    id="mgr-verify-outcome"
                    value={verifyOutcome}
                    onChange={(e) => setVerifyOutcome(e.target.value as FinalOutcomeStatus)}
                    className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-xl"
                  >
                    <option value="approved" disabled={!bankApproved}>
                      Approved (Bank Approved — awaiting payout/credit){!bankApproved ? ' [No bank approval]' : ''}
                    </option>
                    <option value="rejected" disabled={!bankRejected}>
                      Rejected (Bank Rejected){!bankRejected ? ' [No bank rejection]' : ''}
                    </option>
                    <option value="delayed" disabled={creditConfirmed || bankRejected}>
                      Delayed / Pending Confirmation
                      {creditConfirmed
                        ? ' [Already credited]'
                        : bankRejected
                          ? ' [Bank rejected]'
                          : ''}
                    </option>
                    <option value="completed" disabled={!creditConfirmed}>
                      Completed (Credit Confirmed){!creditConfirmed ? ' [Missing bank credit confirmation]' : ''}
                    </option>
                  </select>
                </div>

                <textarea
                  rows={2}
                  value={verifyNotes}
                  onChange={(e) => setVerifyNotes(e.target.value)}
                  placeholder="Optional manager verification notes..."
                  className="w-full px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500"
                />

                <button
                  type="button"
                  onClick={async () => {
                    const res = await onVerifyOutcome(record.caseId, verifyOutcome, verifyNotes);
                    if (!res.ok) {
                      setFeedback({ type: 'error', text: res.message ?? 'Verification failed.' });
                      return;
                    }
                    setVerifyNotes('');
                    setCommOutcome(verifyOutcome);
                    setFeedback({
                      type: 'ok',
                      text: `Outcome evidence verified as "${verifyOutcome.toUpperCase()}". You may now send the final store update.`,
                    });
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl"
                >
                  Verify Outcome Evidence
                </button>
              </section>

              {/* Step 2: Send Final Update to Store */}
              <section className="rounded-2xl border border-slate-200 p-4 space-y-3">
                <h3 className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900">
                  <Send className="w-4 h-4 text-blue-600" />
                  <span>Step 2 · Send Final Update to Store Staff Portal</span>
                </h3>
                {mv?.status !== 'verified' ? (
                  <p className="text-xs text-slate-500">
                    Complete Step 1 (Verify Outcome Evidence) before sending the final update to {record.storeBranchId}.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    <select
                      aria-label="Final communicated status"
                      value={commOutcome}
                      onChange={(e) => setCommOutcome(e.target.value as FinalOutcomeStatus)}
                      className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl"
                    >
                      <option value="approved" disabled={!bankApproved}>Approved</option>
                      <option value="rejected" disabled={!bankRejected}>Rejected</option>
                      <option value="delayed" disabled={creditConfirmed || bankRejected}>Delayed</option>
                      <option value="completed" disabled={!creditConfirmed}>Completed (Credit Confirmed)</option>
                    </select>
                    <textarea
                      rows={3}
                      value={commMessage}
                      onChange={(e) => setCommMessage(e.target.value)}
                      placeholder={`Write the accurate ${commOutcome.toUpperCase()} update for ${record.storeBranchName}...`}
                      className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await onCommunicateFinal(
                          record.caseId,
                          commOutcome,
                          commMessage
                        );
                        if (!res.ok) {
                          setFeedback({ type: 'error', text: res.message ?? 'Could not send update.' });
                          return;
                        }
                        setCommMessage('');
                        setFeedback({
                          type: 'ok',
                          text: `Final ${commOutcome.toUpperCase()} update sent to ${record.storeBranchId} and logged in Store Staff Portal.`,
                        });
                      }}
                      className="fintech-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-xl"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Final Update to Store</span>
                    </button>
                  </div>
                )}

                {commHistory.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <p className="text-[11px] font-semibold text-slate-500 uppercase">
                      Store Communication History ({commHistory.length})
                    </p>
                    <ul className="space-y-2">
                      {commHistory
                        .slice()
                        .reverse()
                        .map((c) => (
                          <li
                            key={c.id}
                            className="rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-2 text-xs"
                          >
                            <div className="flex justify-between gap-2">
                              <span className="font-semibold text-slate-900">
                                {c.outcomeStatus.toUpperCase()} · {c.sentByManager}
                              </span>
                              <span className="font-mono text-[10px] text-slate-500">
                                {formatDateTime(c.sentAt)}
                              </span>
                            </div>
                            <p className="mt-1 text-slate-700">{c.message}</p>
                          </li>
                        ))}
                    </ul>
                  </div>
                )}
              </section>
            </div>
          )}

          {tab === 'timeline' && (
            <ol className="space-y-4">
              {record.timeline
                .slice()
                .reverse()
                .map((event) => (
                  <li key={event.id} className="flex items-start gap-3 text-xs">
                    <span
                      aria-hidden="true"
                      className={`w-2.5 h-2.5 mt-1 rounded-full ring-4 shrink-0 ${ROLE_DOT_COLORS[event.actorRole]}`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {event.action ? `${event.action} · ` : ''}
                          {event.actorLabel}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400 whitespace-nowrap">
                          {formatDateTime(event.timestamp)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-slate-600 leading-relaxed">{event.summary}</p>
                      {event.reference && (
                        <p className="mt-0.5 font-mono text-[11px] text-indigo-600">
                          Ref: {event.reference}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
            </ol>
          )}
        </div>
      </aside>

      <DocumentPreviewModal
        caseId={record.caseId}
        doc={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />
    </div>
  );
}
