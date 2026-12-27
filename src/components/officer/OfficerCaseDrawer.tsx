import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  Lock,
  MessageSquarePlus,
  Send,
  X,
} from 'lucide-react';
import type {
  DocumentVerificationStatus,
  PlatformRole,
  RefundDocumentRef,
  RefundRecord,
  SupportOfficer,
} from '../../types/refund';
import {
  DOCUMENT_CATEGORY_LABELS,
  PAYMENT_RAIL_LABELS,
  REASON_LABELS,
  deriveBankDecisionDisplay,
  deriveCreditStageDisplay,
  deriveOverallRefundStatus,
  downloadDocumentFile,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatFileSize,
  getBankResponseTimestamp,
  isBankRejected,
} from '../../services/refundRepository';
import { getBankById, getPaymentCompanyById } from '../../data/entities';
import { StatusIndicator } from '../common/StatusIndicator';
import { BankReviewBadge } from '../common/BankReviewBadge';
import { CreditStatusBadge } from '../common/CreditStatusBadge';
import { DocumentVerificationBadge } from '../common/DocumentVerificationBadge';
import { DocumentPreviewModal } from '../common/DocumentPreviewModal';

export type OfficerDrawerTab =
  | 'review'
  | 'documents'
  | 'bank'
  | 'tracking'
  | 'submit_verification'
  | 'timeline';

interface OfficerCaseDrawerProps {
  record: RefundRecord | null;
  initialTab?: OfficerDrawerTab;
  activeOfficer: SupportOfficer;
  onAddInternalNote: (caseId: string, content: string) => Promise<{ ok: boolean; message?: string }>;
  onRequestInfo: (caseId: string, message: string) => Promise<{ ok: boolean; message?: string }>;
  onVerifyDocument: (
    caseId: string,
    documentId: string,
    verified: boolean,
    status: DocumentVerificationStatus,
    note: string
  ) => Promise<{ ok: boolean; message?: string }>;
  onForwardToBank: (
    caseId: string,
    docIds: string[],
    bankId?: string
  ) => Promise<{ ok: boolean; message?: string }>;
  onAddTrackingNote: (caseId: string, note: string) => Promise<{ ok: boolean; message?: string }>;
  onSubmitForVerification: (
    caseId: string,
    summaryOfWork: string
  ) => Promise<{ ok: boolean; message?: string }>;
  onClose: () => void;
}

const ROLE_DOT_COLORS: Record<PlatformRole, string> = {
  store_staff: 'bg-blue-500 ring-blue-100',
  support_agent: 'bg-violet-500 ring-violet-100',
  bank_ops: 'bg-teal-500 ring-teal-100',
};

const VERIFICATION_OPTIONS: { value: DocumentVerificationStatus; label: string }[] = [
  { value: 'pending', label: 'Pending Review' },
  { value: 'verified', label: 'Verified' },
  { value: 'missing', label: 'Missing' },
  { value: 'unclear', label: 'Unclear' },
  { value: 'inconsistent', label: 'Inconsistent' },
];

export function OfficerCaseDrawer({
  record,
  initialTab = 'review',
  activeOfficer,
  onAddInternalNote,
  onRequestInfo,
  onVerifyDocument,
  onForwardToBank,
  onAddTrackingNote,
  onSubmitForVerification,
  onClose,
}: OfficerCaseDrawerProps) {
  const [tab, setTab] = useState<OfficerDrawerTab>(initialTab);
  const [noteInput, setNoteInput] = useState('');
  const [infoRequestInput, setInfoRequestInput] = useState('');
  const [trackingNoteInput, setTrackingNoteInput] = useState('');
  const [verificationSummary, setVerificationSummary] = useState('');
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [docStatusDrafts, setDocStatusDrafts] = useState<Record<string, DocumentVerificationStatus>>({});
  const [docNoteDrafts, setDocNoteDrafts] = useState<Record<string, string>>({});
  const [savingDocId, setSavingDocId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [previewDoc, setPreviewDoc] = useState<RefundDocumentRef | null>(null);
  const [downloadingDocId, setDownloadingDocId] = useState<string | null>(null);

  const allDocs = useMemo(() => {
    if (!record) return [];
    const primary = record.supportingDocuments ?? [];
    const responseDocs = (record.infoResponses ?? []).flatMap((r) => r.documents);
    return [...primary, ...responseDocs];
  }, [record]);

  useEffect(() => {
    if (!record) return;
    setTab(initialTab);
    setFeedback(null);
    setPreviewDoc(null);
    setNoteInput('');
    setInfoRequestInput('');
    setTrackingNoteInput('');
    setVerificationSummary(record.managerVerification?.summaryOfWork ?? '');
    const initialSelected = allDocs
      .filter((d) => d.forwardedToBank || d.verifiedBySupport || d.verificationStatus === 'verified')
      .map((d) => d.id);
    setSelectedDocIds(initialSelected.length > 0 ? initialSelected : allDocs.map((d) => d.id));
    const statuses: Record<string, DocumentVerificationStatus> = {};
    const notes: Record<string, string> = {};
    for (const d of allDocs) {
      statuses[d.id] = d.verificationStatus ?? (d.verifiedBySupport ? 'verified' : 'pending');
      notes[d.id] = d.verificationNote ?? '';
    }
    setDocStatusDrafts(statuses);
    setDocNoteDrafts(notes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record?.caseId, initialTab]);

  useEffect(() => {
    if (!record || previewDoc) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [record, previewDoc, onClose]);

  if (!record) return null;

  const originalBank = getBankById(record.bankId);
  const paymentCompany = getPaymentCompanyById(record.paymentCompanyId);
  const bankStatus = record.bankTracking?.bankReviewStatus ?? 'not_forwarded';
  const rejected = isBankRejected(record);
  const bankDecisionDisplay = deriveBankDecisionDisplay(record);
  const overallStatusDisplay = deriveOverallRefundStatus(record);
  const creditStageDisplay = deriveCreditStageDisplay(record);
  const bankResponseTimestamp = getBankResponseTimestamp(record);
  const alreadySubmittedToBank = bankStatus !== 'not_forwarded';
  const canSubmitToBank =
    !rejected &&
    Boolean(record.bankId) &&
    (!alreadySubmittedToBank || bankStatus === 'additional_info_requested');
  const bankEvents = record.timeline.filter((e) => e.actorRole === 'bank_ops');
  const notesList = record.internalNotes ?? [];
  const responsesList = record.infoResponses ?? [];

  const handleSaveDocVerification = async (doc: RefundDocumentRef) => {
    const nextStatus = docStatusDrafts[doc.id] ?? 'pending';
    const nextNote = (docNoteDrafts[doc.id] ?? '').trim();
    setSavingDocId(doc.id);
    setFeedback(null);
    const res = await onVerifyDocument(
      record.caseId,
      doc.id,
      nextStatus === 'verified',
      nextStatus,
      nextNote
    );
    setSavingDocId(null);
    if (res.ok) {
      setFeedback({
        kind: 'success',
        text: `Saved verification status "${nextStatus}" for ${doc.fileName}.`,
      });
    } else {
      setFeedback({ kind: 'error', text: res.message ?? 'Could not save document verification.' });
    }
  };

  const handleAddNote = async () => {
    const trimmed = noteInput.trim();
    if (!trimmed) return;
    setBusy(true);
    setFeedback(null);
    const res = await onAddInternalNote(record.caseId, trimmed);
    setBusy(false);
    if (res.ok) {
      setNoteInput('');
      setFeedback({ kind: 'success', text: 'Internal note added and visible to the Manager.' });
    } else {
      setFeedback({ kind: 'error', text: res.message ?? 'Failed to add internal note.' });
    }
  };

  const handleRequestStoreInfo = async () => {
    const trimmed = infoRequestInput.trim();
    if (!trimmed) return;
    setBusy(true);
    setFeedback(null);
    const res = await onRequestInfo(record.caseId, trimmed);
    setBusy(false);
    if (res.ok) {
      setInfoRequestInput('');
      setFeedback({ kind: 'success', text: 'Additional information requested from Store Staff.' });
    } else {
      setFeedback({ kind: 'error', text: res.message ?? 'Could not send info request.' });
    }
  };

  const handleSubmitToBank = async () => {
    if (!record.bankId) {
      setFeedback({ kind: 'error', text: 'Original transaction bank is missing on this case.' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    const res = await onForwardToBank(record.caseId, selectedDocIds, record.bankId);
    setBusy(false);
    if (res.ok) {
      setFeedback({
        kind: 'success',
        text: `Submitted to original bank ${originalBank?.shortName ?? record.bankId} (simulated test handoff).`,
      });
    } else {
      setFeedback({ kind: 'error', text: res.message ?? 'Could not submit case to bank.' });
    }
  };

  const handleSaveTrackingNote = async () => {
    const trimmed = trackingNoteInput.trim();
    if (!trimmed) return;
    setBusy(true);
    setFeedback(null);
    const res = await onAddTrackingNote(record.caseId, trimmed);
    setBusy(false);
    if (res.ok) {
      setTrackingNoteInput('');
      setFeedback({ kind: 'success', text: 'Tracking note saved and shared with Manager.' });
    } else {
      setFeedback({ kind: 'error', text: res.message ?? 'Could not save tracking note.' });
    }
  };

  const handleSubmitVerification = async () => {
    const trimmed = verificationSummary.trim();
    if (!trimmed) {
      setFeedback({ kind: 'error', text: 'Please summarize your completed work before submitting.' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    const res = await onSubmitForVerification(record.caseId, trimmed);
    setBusy(false);
    if (res.ok) {
      setFeedback({
        kind: 'success',
        text: 'Case submitted for Manager Verification with bank and credit evidence snapshots.',
      });
    } else {
      setFeedback({ kind: 'error', text: res.message ?? 'Could not submit for Manager Verification.' });
    }
  };

  const handleDownloadDoc = async (doc: RefundDocumentRef) => {
    setDownloadingDocId(doc.id);
    setFeedback(null);
    const res = await downloadDocumentFile(record.caseId, doc.id, doc.fileName);
    setDownloadingDocId(null);
    if (!res.ok) setFeedback({ kind: 'error', text: res.message });
  };

  const toggleDocSelection = (docId: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const tabs: { key: OfficerDrawerTab; label: string }[] = [
    { key: 'review', label: 'Case Review' },
    { key: 'documents', label: `Docs (${allDocs.length})` },
    { key: 'bank', label: 'Bank Coordination' },
    { key: 'tracking', label: 'Processing' },
    { key: 'submit_verification', label: 'Submit Verification' },
    { key: 'timeline', label: 'Timeline' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-900/25" onClick={onClose} aria-hidden="true" />

      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="officer-drawer-heading"
        className="relative w-full max-w-2xl bg-white h-full border-l border-slate-200/80 shadow-2xl flex flex-col"
      >
        <div
          aria-hidden="true"
          className="h-1 w-full bg-gradient-to-r from-violet-600 via-purple-500 to-teal-500 shrink-0"
        />

        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-br from-violet-50/60 via-white to-teal-50/40 border-b border-slate-200/80 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-semibold text-slate-900">{record.caseId}</span>
              <StatusIndicator record={record} />
              <BankReviewBadge record={record} />
              <CreditStatusBadge record={record} />
            </div>
            <h2
              id="officer-drawer-heading"
              className="mt-2.5 text-2xl font-bold text-slate-900 font-mono tabular-nums tracking-tight"
            >
              {formatCurrency(record.refundAmount, record.currency)}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {record.storeBranchName} (
              <span className="font-mono text-violet-700">{record.storeBranchId}</span>) · Assigned
              to <strong className="text-slate-800">{record.assignedSupportOfficer ?? activeOfficer.name}</strong>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close case details"
            className="p-2 -mr-2 text-slate-400 hover:text-slate-700 hover:bg-white rounded-xl border border-transparent hover:border-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab bar */}
        <div className="px-4 sm:px-6 border-b border-slate-200/80 bg-white flex items-center gap-1 overflow-x-auto shrink-0">
          {tabs.map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setTab(item.key);
                  setFeedback(null);
                }}
                className={`px-3 py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-violet-600 text-violet-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {feedback && (
            <div
              role="alert"
              className={`rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-start gap-2 border ${
                feedback.kind === 'success'
                  ? 'bg-teal-50 text-teal-800 border-teal-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              {feedback.kind === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* TAB 1: CASE REVIEW */}
          {tab === 'review' && (
            <div className="space-y-6">
              <section className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Store-Submitted Refund Details
                </h3>
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                    <dt className="text-slate-500">Transaction ID</dt>
                    <dd className="mt-1 font-mono font-semibold text-slate-900">
                      {record.transactionId}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                    <dt className="text-slate-500">Order Reference</dt>
                    <dd className="mt-1 font-mono font-semibold text-slate-900">
                      {record.orderReference}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                    <dt className="text-slate-500">Submitted By</dt>
                    <dd className="mt-1 font-medium text-slate-900">{record.submittedByStaffName}</dd>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                    <dt className="text-slate-500">Submission Date</dt>
                    <dd className="mt-1 font-mono text-slate-900 tabular-nums">
                      {formatDateTime(record.submissionDate)}
                    </dd>
                  </div>
                  {record.purchaseDate && (
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                      <dt className="text-slate-500">Purchase Date</dt>
                      <dd className="mt-1 font-mono text-slate-900 tabular-nums">
                        {formatDate(`${record.purchaseDate}T00:00:00`)}
                      </dd>
                    </div>
                  )}
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                    <dt className="text-slate-500">Payment Channel</dt>
                    <dd className="mt-1 font-medium text-slate-900">
                      {PAYMENT_RAIL_LABELS[record.paymentRail]}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-teal-50/70 border border-teal-100 p-3">
                    <dt className="text-teal-700">Original Transaction Bank (Locked)</dt>
                    <dd className="mt-1 font-semibold text-teal-950">
                      {originalBank?.shortName ?? record.bankId ?? 'Unassigned'}
                      {record.bankId && (
                        <span className="block font-mono text-[10px] text-teal-700">
                          {record.bankId}
                        </span>
                      )}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-violet-50/60 border border-violet-100 p-3">
                    <dt className="text-violet-700">Reason</dt>
                    <dd className="mt-1 font-medium text-violet-950">
                      {REASON_LABELS[record.reasonCategory]}
                    </dd>
                  </div>
                </dl>

                <div className="rounded-xl bg-slate-50/80 border border-slate-100 p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Store Notes
                  </p>
                  <p className="mt-1 text-sm text-slate-700 leading-relaxed">
                    {record.reasonSummary}
                  </p>
                </div>

                {paymentCompany && (
                  <p className="text-[11px] text-slate-500">
                    Payment Company: <strong className="text-slate-700">{paymentCompany.name}</strong>{' '}
                    ({paymentCompany.paymentCompanyId})
                  </p>
                )}
              </section>

              {/* Request Additional Info from Store */}
              {!rejected && (
                <section className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 space-y-2.5">
                  <h3 className="text-xs font-semibold text-amber-900">
                    Request Additional Information from Store
                  </h3>
                <textarea
                  rows={2}
                  value={infoRequestInput}
                  onChange={(e) => setInfoRequestInput(e.target.value)}
                  placeholder="Specify which missing invoice, clearer receipt, or inspection details are needed..."
                  className="w-full px-3 py-2 text-xs bg-white border border-amber-200 rounded-xl focus:outline-none focus:border-amber-500"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={busy || !infoRequestInput.trim()}
                    onClick={() => void handleRequestStoreInfo()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Request Info from Store</span>
                  </button>
                  </div>
                </section>
              )}

              {/* Store Responses */}
              {responsesList.length > 0 && (
                <section className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Store Communications &amp; Responses ({responsesList.length})
                  </h3>
                  <ul className="space-y-2">
                    {responsesList
                      .slice()
                      .reverse()
                      .map((resp) => (
                        <li
                          key={resp.id}
                          className="rounded-xl bg-blue-50/50 border border-blue-100 p-3 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-blue-900">
                              {resp.submittedByStaffName}
                            </span>
                            <span className="font-mono text-[11px] text-slate-500">
                              {formatDateTime(resp.submittedAt)}
                            </span>
                          </div>
                          <p className="text-slate-700 leading-relaxed">{resp.note}</p>
                        </li>
                      ))}
                  </ul>
                </section>
              )}

              {/* Internal Notes */}
              <section className="space-y-3 pt-4 border-t border-slate-100">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Internal Officer Notes (Shared with Manager)
                </h3>
                <div className="space-y-2">
                  <textarea
                    rows={3}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Record review findings, discrepancies checked, or handoff notes for the Manager..."
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={busy || !noteInput.trim()}
                      onClick={() => void handleAddNote()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white disabled:opacity-50"
                    >
                      <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add Internal Note</span>
                    </button>
                  </div>
                </div>

                {notesList.length > 0 ? (
                  <ul className="space-y-2">
                    {notesList
                      .slice()
                      .reverse()
                      .map((note) => (
                        <li
                          key={note.id}
                          className="rounded-xl bg-violet-50/45 border border-violet-100 p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-violet-900">{note.authorName}</span>
                            <span className="font-mono text-[11px] text-slate-500">
                              {formatDateTime(note.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-slate-700 leading-relaxed">{note.content}</p>
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500">No internal notes recorded yet.</p>
                )}
              </section>
            </div>
          )}

          {/* TAB 2: DOCUMENT VERIFICATION */}
          {tab === 'documents' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Documents are loaded from persistent server storage. Inspect each file and record whether it is verified, missing, unclear, or inconsistent.
              </p>

              {allDocs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  No documents uploaded for this case yet.
                </div>
              ) : (
                <ul className="space-y-3">
                  {allDocs.map((doc) => {
                    const isPdf = doc.mimeType === 'application/pdf';
                    const draftStatus =
                      docStatusDrafts[doc.id] ??
                      doc.verificationStatus ??
                      (doc.verifiedBySupport ? 'verified' : 'pending');
                    const draftNote = docNoteDrafts[doc.id] ?? doc.verificationNote ?? '';

                    return (
                      <li
                        key={doc.id}
                        className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3 text-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span
                              className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 ${
                                isPdf ? 'bg-violet-100 text-violet-700' : 'bg-blue-100 text-blue-700'
                              }`}
                            >
                              {isPdf ? (
                                <FileText className="w-4 h-4" aria-hidden="true" />
                              ) : (
                                <ImageIcon className="w-4 h-4" aria-hidden="true" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 truncate">{doc.fileName}</p>
                              <p className="text-[11px] text-slate-500">
                                {DOCUMENT_CATEGORY_LABELS[doc.category ?? 'additional_supporting_document']} ·{' '}
                                <span className="font-mono tabular-nums">
                                  {formatFileSize(doc.fileSizeBytes)}
                                </span>
                                {doc.hasStoredFile === false && (
                                  <span className="ml-1.5 text-amber-700 font-medium">
                                    · Metadata only
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>
                          <DocumentVerificationBadge
                            status={doc.verificationStatus}
                            verifiedBySupport={doc.verifiedBySupport}
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-violet-700 bg-white border border-violet-200 rounded-lg hover:bg-violet-50"
                          >
                            <Eye className="w-3 h-3" aria-hidden="true" />
                            <span>View</span>
                          </button>
                          <button
                            type="button"
                            disabled={downloadingDocId === doc.id || doc.hasStoredFile === false}
                            onClick={() => void handleDownloadDoc(doc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50"
                          >
                            <Download className="w-3 h-3" aria-hidden="true" />
                            <span>Download</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-200/80">
                          <div>
                            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                              Verification Status
                            </label>
                            <select
                              value={draftStatus}
                              onChange={(e) =>
                                setDocStatusDrafts((prev) => ({
                                  ...prev,
                                  [doc.id]: e.target.value as DocumentVerificationStatus,
                                }))
                              }
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-violet-500"
                            >
                              {VERIFICATION_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                              Inspection Note
                            </label>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={draftNote}
                                onChange={(e) =>
                                  setDocNoteDrafts((prev) => ({
                                    ...prev,
                                    [doc.id]: e.target.value,
                                  }))
                                }
                                placeholder="e.g. Stamp readable, amount matches invoice"
                                className="flex-1 min-w-0 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-violet-500"
                              />
                              <button
                                type="button"
                                disabled={savingDocId === doc.id}
                                onClick={() => void handleSaveDocVerification(doc)}
                                className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-semibold whitespace-nowrap disabled:opacity-50"
                              >
                                {savingDocId === doc.id ? 'Saving…' : 'Save'}
                              </button>
                            </div>
                          </div>
                        </div>

                        {doc.verifiedByName && doc.verifiedAt && (
                          <p className="text-[11px] text-slate-500">
                            Last reviewed by <strong>{doc.verifiedByName}</strong> on{' '}
                            <span className="font-mono">{formatDateTime(doc.verifiedAt)}</span>
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {/* TAB 3: BANK COORDINATION */}
          {tab === 'bank' && (
            <div className="space-y-5">
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-[11px] text-amber-900">
                <strong>Simulated Bank Handoff (DEVELOPMENT / DEMO):</strong> Bank submission and responses use the shared simulated Bank Operations portal.
              </div>

              <section className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-900">
                    <Lock className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                    <span>Original Transaction Bank (Locked)</span>
                  </span>
                  <BankReviewBadge record={record} />
                </div>
                <p className="text-sm font-bold text-slate-900">
                  {originalBank?.name ?? record.bankId ?? 'Bank not recorded'}
                </p>
                <p className="text-[11px] text-slate-600">
                  Bank ID: <span className="font-mono font-semibold">{record.bankId ?? '—'}</span> ·
                  Supporting Officers cannot reroute refunds to a different bank.
                </p>
              </section>

              {/* Current Bank Tracking Info */}
              {record.bankTracking && (
                <section className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                    <p className="text-slate-500">Submission Reference</p>
                    <p className="mt-1 font-mono font-semibold text-slate-900">
                      {record.bankTracking.bankSubmissionReference ?? 'Not submitted'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                    <p className="text-slate-500">Bank Decision</p>
                    <p className="mt-1 font-medium text-slate-900">
                      {bankDecisionDisplay.label}
                    </p>
                  </div>
                  {record.bankTracking.bankAcknowledgementTimestamp && (
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                      <p className="text-slate-500">Acknowledged At</p>
                      <p className="mt-1 font-mono text-slate-900">
                        {formatDateTime(record.bankTracking.bankAcknowledgementTimestamp)}
                      </p>
                    </div>
                  )}
                  {record.bankTracking.bankResponseCode && (
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                      <p className="text-slate-500">Bank Response Code (Test)</p>
                      <p className="mt-1 font-mono font-semibold text-slate-900">
                        {record.bankTracking.bankResponseCode}
                      </p>
                    </div>
                  )}
                  {record.bankTracking.decisionStatus &&
                    record.bankTracking.decisionStatus !== 'pending' && (
                      <div
                        className={`col-span-2 rounded-xl border p-3 ${
                          rejected
                            ? 'bg-rose-50 border-rose-200'
                            : 'bg-teal-50/60 border-teal-200'
                        }`}
                      >
                        <p className={rejected ? 'text-rose-700 font-semibold' : 'text-teal-800 font-semibold'}>
                          Bank Decision
                        </p>
                        <p className={`mt-1 font-bold uppercase ${rejected ? 'text-rose-900' : 'text-teal-950'}`}>
                          {record.bankTracking.decisionStatus}
                        </p>
                        {bankResponseTimestamp && (
                          <p className="mt-1 font-mono text-[11px] text-slate-600">
                            Response Timestamp: {formatDateTime(bankResponseTimestamp)}
                          </p>
                        )}
                        {record.bankTracking.rejectionReason && (
                          <p className="mt-1 text-rose-800">
                            Reason: {record.bankTracking.rejectionReason}
                          </p>
                        )}
                      </div>
                    )}
                  {record.bankTracking.bankRequestedInformation && (
                    <div className="col-span-2 rounded-xl bg-amber-50 border border-amber-200 p-3">
                      <p className="font-semibold text-amber-900">Bank Requested Information</p>
                      <p className="mt-1 text-amber-950">
                        {record.bankTracking.bankRequestedInformation}
                      </p>
                    </div>
                  )}
                </section>
              )}

              {/* Submit to Bank */}
              {canSubmitToBank && (
                <section className="rounded-2xl border border-violet-200 bg-violet-50/40 p-4 space-y-3">
                  <h3 className="text-xs font-semibold text-violet-900">
                    {bankStatus === 'additional_info_requested'
                      ? 'Resubmit Updated Evidence to Bank'
                      : 'Submit Case to Original Transaction Bank'}
                  </h3>

                  {allDocs.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-medium text-slate-600">
                        Select evidence documents to attach:
                      </p>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto">
                        {allDocs.map((doc) => {
                          const checked = selectedDocIds.includes(doc.id);
                          return (
                            <label
                              key={doc.id}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs cursor-pointer"
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleDocSelection(doc.id)}
                                  className="rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                                />
                                <span className="truncate font-medium text-slate-800">
                                  {doc.fileName}
                                </span>
                              </span>
                              <DocumentVerificationBadge
                                status={doc.verificationStatus}
                                verifiedBySupport={doc.verifiedBySupport}
                              />
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSubmitToBank()}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-50"
                  >
                    <Building2 className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {busy
                        ? 'Submitting…'
                        : `Submit to ${originalBank?.shortName ?? record.bankId}`}
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </section>
              )}

              {/* Bank Communication History */}
              <section className="space-y-2.5 pt-2 border-t border-slate-100">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Bank Communication History ({bankEvents.length})
                </h3>
                {bankEvents.length > 0 ? (
                  <ul className="space-y-2">
                    {bankEvents
                      .slice()
                      .reverse()
                      .map((ev) => (
                        <li
                          key={ev.id}
                          className="rounded-xl bg-teal-50/45 border border-teal-100 p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-teal-900">{ev.actorLabel}</span>
                            <span className="font-mono text-[11px] text-slate-500">
                              {formatDateTime(ev.timestamp)}
                            </span>
                          </div>
                          <p className="mt-1 text-slate-700 leading-relaxed">{ev.summary}</p>
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500">No bank responses recorded yet.</p>
                )}
              </section>
            </div>
          )}

          {/* TAB 4: REFUND PROCESSING TRACKING */}
          {tab === 'tracking' && (
            <div className="space-y-5">
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-[11px] text-slate-600 flex items-start gap-2">
                <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Refund initiation and credit confirmation are performed exclusively by Bank Operations. Officers may track progress and record delayed, failed, or partial tracking notes here without fabricating credit confirmation.
                </span>
              </div>

              <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 text-xs">
                <h3 className="font-semibold text-slate-900">Initiation Tracking</h3>
                {rejected ? (
                  <div className="rounded-xl bg-rose-50/60 border border-rose-200 p-3 space-y-1 text-rose-900">
                    <p className="font-semibold">Not Applicable — Refund Rejected by Bank</p>
                    <p className="text-[11px] text-rose-800">
                      Refund initiation is locked and cannot proceed for a rejected case.
                    </p>
                    {record.bankTracking?.rejectionReason && (
                      <p className="text-[11px]">
                        Reason: <strong>{record.bankTracking.rejectionReason}</strong>
                      </p>
                    )}
                    {bankResponseTimestamp && (
                      <p className="font-mono text-[11px] text-rose-700">
                        Bank Response: {formatDateTime(bankResponseTimestamp)}
                      </p>
                    )}
                  </div>
                ) : (
                  <dl className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <dt className="text-slate-500">Status</dt>
                      <dd className="mt-1 font-semibold text-slate-900">
                        {record.initiationTracking?.initiated ? 'Initiated' : 'Awaiting Initiation'}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <dt className="text-slate-500">Refund Txn Reference</dt>
                      <dd className="mt-1 font-mono text-slate-900">
                        {record.initiationTracking?.refundTransactionReference ?? '—'}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <dt className="text-slate-500">Initiated At</dt>
                      <dd className="mt-1 font-mono text-slate-900">
                        {record.initiationTracking?.initiationTimestamp
                          ? formatDateTime(record.initiationTracking.initiationTimestamp)
                          : '—'}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <dt className="text-slate-500">Institution</dt>
                      <dd className="mt-1 text-slate-900">
                        {record.initiationTracking?.initiatingInstitution ?? '—'}
                      </dd>
                    </div>
                  </dl>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-slate-900">Credit Stage &amp; Confirmation</h3>
                  <CreditStatusBadge record={record} />
                </div>
                <dl className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-slate-500">Credit Stage</dt>
                    <dd className="mt-1 font-medium text-slate-900">
                      {creditStageDisplay.label}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-slate-500">Confirmed Amount</dt>
                    <dd className="mt-1 font-mono font-semibold text-slate-900">
                      {!rejected && record.creditTracking?.creditedAmount != null
                        ? formatCurrency(record.creditTracking.creditedAmount, record.currency)
                        : '—'}
                    </dd>
                  </div>
                  <div className="col-span-2 rounded-xl bg-slate-50 p-3">
                    <dt className="text-slate-500">Provider Confirmation Ref</dt>
                    <dd className="mt-1 font-mono text-slate-900">
                      {rejected ? '—' : record.creditTracking?.paymentProviderConfirmationRef ?? '—'}
                    </dd>
                  </div>
                </dl>
                {record.creditTracking?.delayOrFailureNote && !rejected && (
                  <p className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-amber-900">
                    Latest tracking note: {record.creditTracking.delayOrFailureNote}
                  </p>
                )}
              </section>

              <section className="rounded-2xl border border-violet-200 bg-violet-50/40 p-4 space-y-2.5">
                <h3 className="text-xs font-semibold text-violet-900">
                  Add Delayed / Failed / Partial Refund Tracking Note
                </h3>
                <textarea
                  rows={3}
                  value={trackingNoteInput}
                  onChange={(e) => setTrackingNoteInput(e.target.value)}
                  placeholder="Record bank settlement delay, partial refund detail, or follow-up tracking update..."
                  className="w-full px-3 py-2 text-xs bg-white border border-violet-200 rounded-xl focus:outline-none focus:border-violet-500"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={busy || !trackingNoteInput.trim()}
                    onClick={() => void handleSaveTrackingNote()}
                    className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    Save Tracking Note
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* TAB 5: SUBMIT FOR MANAGER VERIFICATION */}
          {tab === 'submit_verification' && (
            <div className="space-y-5">
              {record.managerVerification && (
                <section
                  className={`rounded-2xl border p-4 text-xs space-y-1.5 ${
                    record.managerVerification.status === 'verified'
                      ? 'bg-teal-50 border-teal-200 text-teal-900'
                      : 'bg-indigo-50 border-indigo-200 text-indigo-900'
                  }`}
                >
                  <p className="font-semibold">
                    {record.managerVerification.status === 'verified'
                      ? `Verified by Manager (${record.managerVerification.verifiedByManager ?? 'Manager'})`
                      : 'Currently Awaiting Manager Verification'}
                  </p>
                  <p className="text-slate-700">{record.managerVerification.summaryOfWork}</p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    Submitted {formatDateTime(record.managerVerification.submittedAt)} by{' '}
                    {record.managerVerification.officerName}
                  </p>
                </section>
              )}

              <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5 text-xs">
                <h3 className="font-semibold text-slate-900">Evidence Snapshot Included</h3>
                <ul className="space-y-1.5 text-slate-700">
                  <li>
                    Bank Decision: <strong>{bankDecisionDisplay.label}</strong>
                    {record.bankTracking?.bankResponseCode &&
                      ` (${record.bankTracking.bankResponseCode})`}
                    {bankResponseTimestamp && ` · ${formatDateTime(bankResponseTimestamp)}`}
                  </li>
                  <li>
                    Overall Refund Status: <strong>{overallStatusDisplay.label}</strong>
                  </li>
                  <li>
                    Initiation:{' '}
                    <strong>
                      {rejected
                        ? 'Not Applicable – Bank Rejected'
                        : record.initiationTracking?.initiated
                          ? 'Initiated'
                          : 'Awaiting Initiation'}
                    </strong>
                    {!rejected &&
                      record.initiationTracking?.refundTransactionReference &&
                      ` · ${record.initiationTracking.refundTransactionReference}`}
                  </li>
                  <li>
                    Credit Stage:{' '}
                    <strong>{creditStageDisplay.label}</strong>
                    {!rejected &&
                      record.creditTracking?.paymentProviderConfirmationRef &&
                      ` · ${record.creditTracking.paymentProviderConfirmationRef}`}
                  </li>
                </ul>
              </section>

              <section className="space-y-2.5">
                <label
                  htmlFor="officer-verification-summary"
                  className="block text-xs font-semibold text-slate-900"
                >
                  Summary of Completed Officer Work
                </label>
                <textarea
                  id="officer-verification-summary"
                  rows={4}
                  value={verificationSummary}
                  onChange={(e) => setVerificationSummary(e.target.value)}
                  placeholder="Summarize document verification, bank submission/response, and refund/credit evidence ready for Manager review..."
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                />
                <button
                  type="button"
                  disabled={busy || !verificationSummary.trim()}
                  onClick={() => void handleSubmitVerification()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {record.managerVerification
                      ? 'Resubmit Updated Verification Package'
                      : 'Submit for Manager Verification'}
                  </span>
                </button>
              </section>
            </div>
          )}

          {/* TAB 6: TIMELINE */}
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
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{event.actorLabel}</span>
                        <span className="font-mono tabular-nums text-[11px] text-slate-400 whitespace-nowrap">
                          {formatDateTime(event.timestamp)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-slate-600 leading-relaxed">{event.summary}</p>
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
