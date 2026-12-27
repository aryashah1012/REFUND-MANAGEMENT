import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Flag,
  Image as ImageIcon,
  Lock,
  Send,
  X,
} from 'lucide-react';
import type {
  PlatformRole,
  RefundDocumentRef,
  RefundRecord,
  SupportOfficer,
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
  getEffectiveCreditStatus,
  isBankRejected,
} from '../../services/refundRepository';
import { StatusIndicator } from '../common/StatusIndicator';
import { BankReviewBadge } from '../common/BankReviewBadge';
import { CreditStatusBadge } from '../common/CreditStatusBadge';
import { DocumentPreviewModal } from '../common/DocumentPreviewModal';

interface SupportCaseDrawerProps {
  record: RefundRecord | null;
  activeOfficer: SupportOfficer;
  onAssignOfficer: (caseId: string, officerName: string) => void;
  onAddInternalNote: (caseId: string, content: string) => Promise<{ ok: boolean; message?: string }>;
  onToggleFlag: (caseId: string, flagged: boolean, reason: string) => Promise<{ ok: boolean; message?: string }>;
  onRequestInfo: (caseId: string, message: string) => Promise<{ ok: boolean; message?: string }>;
  onVerifyDocument: (caseId: string, documentId: string, verified: boolean) => void;
  onForwardToBank: (caseId: string, docIds: string[]) => Promise<{ ok: boolean; message?: string }>;
  onCommunicateDecision: (caseId: string, message: string) => Promise<{ ok: boolean; message?: string }>;
  onClose: () => void;
}

type DrawerTab = 'review' | 'documents' | 'bank_credit' | 'timeline';

const ROLE_DOT_COLORS: Record<PlatformRole, string> = {
  store_staff: 'bg-blue-500 ring-blue-100',
  support_agent: 'bg-violet-500 ring-violet-100',
  bank_ops: 'bg-teal-500 ring-teal-100',
};

export function SupportCaseDrawer({
  record,
  activeOfficer,
  onAssignOfficer,
  onAddInternalNote,
  onToggleFlag,
  onRequestInfo,
  onVerifyDocument,
  onForwardToBank,
  onCommunicateDecision,
  onClose,
}: SupportCaseDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>('review');
  const [noteInput, setNoteInput] = useState('');
  const [flagReason, setFlagReason] = useState('');
  const [infoRequestInput, setInfoRequestInput] = useState('');
  const [decisionMessage, setDecisionMessage] = useState('');
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [previewDoc, setPreviewDoc] = useState<RefundDocumentRef | null>(null);
  const [downloadingDocId, setDownloadingDocId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!record) return;
    setFeedback(null);
    setNoteInput('');
    setFlagReason(record.flagReason ?? '');
    setInfoRequestInput('');
    setDecisionMessage('');
    setPreviewDoc(null);
    const preselected = (record.supportingDocuments ?? [])
      .filter((d) => d.forwardedToBank || d.verifiedBySupport)
      .map((d) => d.id);
    setSelectedDocIds(preselected);
  }, [record?.caseId]);

  useEffect(() => {
    if (!record || previewDoc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [record, previewDoc, onClose]);

  const handleDownloadDoc = async (doc: RefundDocumentRef) => {
    if (!record) return;
    setDownloadingDocId(doc.id);
    setFeedback(null);
    const res = await downloadDocumentFile(record.caseId, doc.id, doc.fileName);
    setDownloadingDocId(null);
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.message });
    }
  };

  if (!record) return null;

  const docs = record.supportingDocuments ?? [];
  const internalNotes = record.internalNotes ?? [];
  const responses = record.infoResponses ?? [];
  const bt = record.bankTracking;
  const init = record.initiationTracking;
  const credit = record.creditTracking;
  const rejected = isBankRejected(record);
  const creditStatus = getEffectiveCreditStatus(record);
  const bankResponseTimestamp = getBankResponseTimestamp(record);

  const toggleDocSelection = (docId: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/20"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="support-drawer-heading"
        className="relative w-full max-w-2xl bg-white h-full border-l border-slate-200/80 shadow-2xl flex flex-col"
      >
        <div
          aria-hidden="true"
          className="h-1 w-full bg-gradient-to-r from-violet-600 via-indigo-600 to-teal-500 shrink-0"
        />

        <div className="px-6 py-4 bg-gradient-to-br from-violet-50/50 via-indigo-50/35 to-white border-b border-slate-200/80 flex items-start justify-between gap-4 shrink-0">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-bold text-slate-900">{record.caseId}</span>
              <StatusIndicator status={record.status} />
              {record.flagged && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold">
                  <Flag className="w-3 h-3" aria-hidden="true" />
                  <span>Flagged</span>
                </span>
              )}
            </div>
            <h2
              id="support-drawer-heading"
              className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums tracking-tight"
            >
              {formatCurrency(record.refundAmount, record.currency)}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {record.storeBranchName} (
              <span className="font-mono text-indigo-700">{record.storeBranchId}</span>) ·{' '}
              Submitted {formatDateTime(record.submissionDate)}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close case workspace"
            className="p-2 -mr-2 text-slate-400 hover:text-slate-700 hover:bg-white rounded-xl border border-transparent hover:border-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 border-b border-slate-200/80 flex items-center gap-1 overflow-x-auto shrink-0 bg-white">
          {(
            [
              { key: 'review', label: 'Review & Actions' },
              { key: 'documents', label: `Documents (${docs.length})` },
              { key: 'bank_credit', label: 'Bank & Credit' },
              { key: 'timeline', label: `Timeline (${record.timeline.length})` },
            ] as const
          ).map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setTab(item.key);
                  setFeedback(null);
                }}
                className={`px-3.5 py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {item.label}
              </button>
            );
          })}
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

          {tab === 'review' && (
            <div className="space-y-6">
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                  <dt className="text-slate-500">Transaction ID</dt>
                  <dd className="mt-1 font-mono font-medium text-slate-900">
                    {record.transactionId}
                  </dd>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                  <dt className="text-slate-500">Order Reference</dt>
                  <dd className="mt-1 font-mono font-medium text-slate-900">
                    {record.orderReference}
                  </dd>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                  <dt className="text-slate-500">Purchase Date</dt>
                  <dd className="mt-1 font-mono font-medium text-slate-900">
                    {record.purchaseDate
                      ? formatDate(`${record.purchaseDate}T00:00:00`)
                      : '—'}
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
                  <dt className="text-slate-500">Store Submitter</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {record.submittedByStaffName}
                  </dd>
                </div>
                {record.bankId && (
                  <div className="rounded-xl bg-teal-50/70 border border-teal-100 p-3 sm:col-span-2">
                    <dt className="text-teal-700">Original Payment Bank (Locked Routing)</dt>
                    <dd className="mt-1 font-semibold text-teal-950">
                      {getBankById(record.bankId)?.name ?? record.bankId}{' '}
                      <span className="font-mono text-[11px] font-medium text-teal-700">({record.bankId})</span>
                    </dd>
                  </div>
                )}
                {record.paymentCompanyId && (
                  <div className="rounded-xl bg-indigo-50/60 border border-indigo-100 p-3">
                    <dt className="text-indigo-700">Payment Company</dt>
                    <dd className="mt-1 font-medium text-indigo-950">
                      {getPaymentCompanyById(record.paymentCompanyId)?.shortName ?? record.paymentCompanyId}
                      <span className="block font-mono text-[10px] text-indigo-700">{record.paymentCompanyId}</span>
                    </dd>
                  </div>
                )}
              </dl>

              <div className="text-xs space-y-1">
                <p className="font-semibold text-slate-500">Store Case Notes</p>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {record.reasonSummary}
                </p>
              </div>

              {responses.length > 0 && (
                <div className="space-y-2 pb-4 border-b border-slate-100">
                  <p className="text-xs font-semibold text-slate-700">
                    Latest Store Response ({responses.length})
                  </p>
                  <div className="rounded-xl bg-blue-50/50 border border-blue-100 p-3.5 text-xs space-y-1">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {responses[responses.length - 1].submittedByStaffName}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {formatDateTime(responses[responses.length - 1].submittedAt)}
                      </span>
                    </div>
                    <p className="text-slate-700">
                      {responses[responses.length - 1].note || 'Uploaded documents only.'}
                    </p>
                    {responses[responses.length - 1].documents.length > 0 && (
                      <div className="pt-2 flex flex-wrap gap-2">
                        {responses[responses.length - 1].documents.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => setPreviewDoc(d)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-indigo-700 bg-white border border-indigo-200 rounded-lg hover:bg-indigo-50 transition-colors"
                          >
                            <Eye className="w-3 h-3" aria-hidden="true" />
                            <span className="truncate max-w-[180px]">{d.fileName}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <section className="space-y-3 pt-2 border-t border-slate-100">
                <label
                  htmlFor="drawer-assign-officer"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Assigned Support Officer
                </label>
                <select
                  id="drawer-assign-officer"
                  value={record.assignedSupportOfficer ?? ''}
                  onChange={(e) => {
                    onAssignOfficer(record.caseId, e.target.value);
                    setFeedback({
                      type: 'ok',
                      text: e.target.value
                        ? `Assigned to ${e.target.value}.`
                        : 'Assignment cleared.',
                    });
                  }}
                  className="w-full sm:w-72 px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-indigo-500"
                >
                  <option value="">Unassigned</option>
                  {SUPPORT_OFFICERS.map((o) => (
                    <option key={o.id} value={o.name}>
                      {o.name} · {o.desk}
                    </option>
                  ))}
                </select>
              </section>

              {!rejected && (
                <section className="space-y-2.5 pt-4 border-t border-slate-100">
                  <h3 className="text-xs font-semibold text-slate-800">
                    Request Additional Information from Store
                  </h3>
                  <textarea
                    rows={2}
                    value={infoRequestInput}
                    onChange={(e) => setInfoRequestInput(e.target.value)}
                    placeholder="Describe the missing receipt, code, or inspection details needed..."
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-violet-500"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await onRequestInfo(record.caseId, infoRequestInput);
                      if (!res.ok) {
                        setFeedback({ type: 'error', text: res.message ?? 'Failed to send.' });
                        return;
                      }
                      setInfoRequestInput('');
                      setFeedback({
                        type: 'ok',
                        text: `Information request sent to ${record.storeBranchId} (now visible in Store Staff → Pending Information).`,
                      });
                    }}
                    className="px-4 py-2 text-xs font-semibold text-violet-800 bg-violet-50 border border-violet-200 rounded-xl hover:bg-violet-100 transition-colors"
                  >
                    Send Request to Store
                  </button>
                </section>
              )}

              <section className="space-y-2.5 pt-4 border-t border-slate-100">
                <h3 className="text-xs font-semibold text-slate-800">
                  Internal Support Notes ({internalNotes.length})
                </h3>
                {internalNotes.length > 0 && (
                  <ul className="space-y-2">
                    {internalNotes
                      .slice()
                      .reverse()
                      .map((n) => (
                        <li
                          key={n.id}
                          className="rounded-xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex justify-between gap-2 text-slate-500">
                            <span className="font-semibold text-slate-800">
                              {n.authorName}
                            </span>
                            <span className="font-mono tabular-nums text-[11px]">
                              {formatDateTime(n.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-slate-700">{n.content}</p>
                        </li>
                      ))}
                  </ul>
                )}
                <textarea
                  rows={2}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder={`Add internal note as ${activeOfficer.name}...`}
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const res = await onAddInternalNote(record.caseId, noteInput);
                    if (!res.ok) {
                      setFeedback({ type: 'error', text: res.message ?? 'Could not save note.' });
                      return;
                    }
                    setNoteInput('');
                    setFeedback({ type: 'ok', text: 'Internal note recorded.' });
                  }}
                  className="px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
                >
                  Save Internal Note
                </button>
              </section>

              <section className="space-y-2.5 pt-4 border-t border-slate-100">
                <h3 className="text-xs font-semibold text-slate-800">
                  Flag Suspicious or Duplicate Request
                </h3>
                <input
                  type="text"
                  value={flagReason}
                  onChange={(e) => setFlagReason(e.target.value)}
                  placeholder="Reason for flagging (required to set flag)"
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-rose-400"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await onToggleFlag(record.caseId, true, flagReason);
                      if (!res.ok) {
                        setFeedback({ type: 'error', text: res.message ?? 'Unable to flag.' });
                        return;
                      }
                      setFeedback({ type: 'ok', text: 'Case flagged for review.' });
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl hover:bg-rose-100"
                  >
                    <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{record.flagged ? 'Update Flag' : 'Flag Case'}</span>
                  </button>
                  {record.flagged && (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await onToggleFlag(record.caseId, false, '');
                        if (res.ok) {
                          setFlagReason('');
                          setFeedback({ type: 'ok', text: 'Review flag cleared.' });
                        }
                      }}
                      className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
                    >
                      Clear Flag
                    </button>
                  )}
                </div>
              </section>
            </div>
          )}

          {tab === 'documents' && (
            <div className="space-y-5">
              <p className="text-xs text-slate-500 leading-relaxed">
                Verify documents uploaded by Store Staff and check the boxes for evidence to forward to Bank Operations. Original document references stay permanently linked to <span className="font-mono font-semibold text-slate-800">{record.caseId}</span>.
              </p>

              {docs.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  No supporting documents have been uploaded for this case yet.
                </p>
              ) : (
                <ul className="space-y-3">
                  {docs.map((doc) => {
                    const isPdf = doc.mimeType === 'application/pdf';
                    const checked = selectedDocIds.includes(doc.id);
                    return (
                      <li
                        key={doc.id}
                        className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-4 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <label className="flex items-start gap-3 min-w-0 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleDocSelection(doc.id)}
                              className="mt-1 w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 ${
                                  isPdf
                                    ? 'bg-violet-50 text-violet-600'
                                    : 'bg-blue-50 text-blue-600'
                                }`}
                              >
                                {isPdf ? (
                                  <FileText className="w-4 h-4" aria-hidden="true" />
                                ) : (
                                  <ImageIcon className="w-4 h-4" aria-hidden="true" />
                                )}
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-900 truncate">
                                  {doc.fileName}
                                </p>
                                <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                                  {DOCUMENT_CATEGORY_LABELS[doc.category ?? 'additional_supporting_document']} ·{' '}
                                  {formatFileSize(doc.fileSizeBytes)}
                                </p>
                              </div>
                            </div>
                          </label>

                          <button
                            type="button"
                            onClick={() =>
                              onVerifyDocument(record.caseId, doc.id, !doc.verifiedBySupport)
                            }
                            className={`px-3 py-1.5 text-[11px] font-semibold rounded-lg border whitespace-nowrap shrink-0 ${
                              doc.verifiedBySupport
                                ? 'bg-teal-50 text-teal-800 border-teal-200'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {doc.verifiedBySupport ? 'Verified' : 'Verify'}
                          </button>
                        </div>

                        <div className="pl-7 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                            <span>Uploaded by {doc.uploadedByStaffName}</span>
                            {doc.hasStoredFile === false && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-medium">
                                Metadata only (no file stored)
                              </span>
                            )}
                            {doc.verifiedBySupport && doc.verifiedAt && (
                              <span className="inline-flex items-center gap-1 text-teal-700">
                                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                <span>
                                  Verified {formatDateTime(doc.verifiedAt)}
                                </span>
                              </span>
                            )}
                            {doc.forwardedToBank && doc.forwardedToBankAt && (
                              <span className="inline-flex items-center gap-1 text-indigo-700 font-medium">
                                <Send className="w-3 h-3" aria-hidden="true" />
                                <span>
                                  Forwarded {formatDateTime(doc.forwardedToBankAt)}
                                </span>
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(doc)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 bg-white border border-indigo-200 rounded-lg hover:bg-indigo-50 transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>View</span>
                            </button>
                            <button
                              type="button"
                              disabled={downloadingDocId === doc.id || doc.hasStoredFile === false}
                              onClick={() => {
                                void handleDownloadDoc(doc);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                              <Download className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{downloadingDocId === doc.id ? 'Downloading…' : 'Download'}</span>
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs text-slate-500">
                  {selectedDocIds.length} document{selectedDocIds.length === 1 ? '' : 's'} selected · Target bank:{' '}
                  <strong className="text-teal-700 font-mono">
                    {record.bankId ?? '—'}
                  </strong>{' '}
                  ({getBankById(record.bankId)?.shortName ?? 'Unassigned'})
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await onForwardToBank(record.caseId, selectedDocIds);
                    if (!res.ok) {
                      setFeedback({ type: 'error', text: res.message ?? 'Forward failed.' });
                      return;
                    }
                    const bankName = getBankById(record.bankId)?.shortName ?? record.bankId ?? 'Bank Operations';
                    setFeedback({
                      type: 'ok',
                      text: `Case forwarded directly to ${bankName} (${record.bankId}) with ${selectedDocIds.length} selected document(s) (no duplicate record created).`,
                    });
                  }}
                  className="fintech-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white rounded-xl whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Forward to {getBankById(record.bankId)?.shortName ?? 'Bank'}</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'bank_credit' && (
            <div className="space-y-6">
              <div className="rounded-xl bg-blue-50/70 border border-blue-200 px-3.5 py-2.5 text-[11px] text-blue-900">
                <strong>Illustrative Test Data:</strong> Bank decisions, response codes, initiation references, and credit confirmations are simulated for prototype demonstration.
              </div>

              <section className="space-y-3 pb-5 border-b border-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Stage 1 · Bank Approval &amp; Rejection Tracking
                  </h3>
                  <BankReviewBadge status={bt?.bankReviewStatus ?? 'not_forwarded'} />
                </div>
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-slate-500">Bank Submission</dt>
                    <dd className="mt-1 font-mono text-slate-900">
                      {bt?.bankSubmissionTimestamp
                        ? formatDateTime(bt.bankSubmissionTimestamp)
                        : 'Not forwarded'}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-slate-500">Bank Acknowledgement</dt>
                    <dd className="mt-1 font-mono text-slate-900">
                      {bt?.bankAcknowledgementTimestamp
                        ? formatDateTime(bt.bankAcknowledgementTimestamp)
                        : 'Pending'}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-slate-500">Response Code (Test)</dt>
                    <dd className="mt-1 font-mono font-medium text-slate-900">
                      {bt?.bankResponseCode ?? '—'}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-slate-500">
                      {rejected ? 'Rejection Timestamp' : 'Approval Timestamp'}
                    </dt>
                    <dd className="mt-1 font-mono text-slate-900">
                      {rejected
                        ? bankResponseTimestamp
                          ? formatDateTime(bankResponseTimestamp)
                          : '—'
                        : bt?.approvalTimestamp
                          ? formatDateTime(bt.approvalTimestamp)
                          : '—'}
                    </dd>
                  </div>
                </dl>
                {bt?.rejectionReason && (
                  <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                    <strong>Rejection Reason (Test):</strong> {bt.rejectionReason}
                  </p>
                )}
                {bt?.bankRequestedInformation && (
                  <p className="text-xs text-violet-800 bg-violet-50 border border-violet-200 rounded-xl px-3 py-2">
                    <strong>Bank Info Requested:</strong> {bt.bankRequestedInformation}
                  </p>
                )}

                <div className="pt-2 space-y-2">
                  <label htmlFor="comm-store-msg" className="block text-xs font-semibold text-slate-700">
                    Communicate Bank Decision to Store Staff
                  </label>
                  <textarea
                    id="comm-store-msg"
                    rows={2}
                    value={decisionMessage}
                    onChange={(e) => setDecisionMessage(e.target.value)}
                    placeholder="Share bank decision or next steps with the store branch..."
                    className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-indigo-500"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">
                      {bt?.decisionCommunicatedToStoreAt
                        ? `Last sent ${formatDateTime(bt.decisionCommunicatedToStoreAt)}`
                        : 'Not yet communicated'}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await onCommunicateDecision(record.caseId, decisionMessage);
                        if (!res.ok) {
                          setFeedback({ type: 'error', text: res.message ?? 'Could not send update.' });
                          return;
                        }
                        setDecisionMessage('');
                        setFeedback({ type: 'ok', text: `Bank decision update shared with ${record.storeBranchId}.` });
                      }}
                      className="px-3.5 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100"
                    >
                      Notify Store
                    </button>
                  </div>
                </div>
              </section>

              <section className="space-y-3 pb-5 border-b border-slate-100">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Stage 2 · Refund Initiation Tracking
                </h3>
                {rejected ? (
                  <p className="text-xs text-rose-800 bg-rose-50/70 border border-rose-200 rounded-xl px-3.5 py-2.5">
                    <strong>Not Applicable:</strong> Refund payout initiation is blocked because Bank Operations rejected this refund.
                  </p>
                ) : (
                  <dl className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <dt className="text-slate-500">Initiation Status</dt>
                      <dd className="mt-1 font-medium text-slate-900 capitalize">
                        {(init?.initiationStatus ?? 'awaiting_initiation').replace('_', ' ')}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <dt className="text-slate-500">Initiation Timestamp</dt>
                      <dd className="mt-1 font-mono text-slate-900">
                        {init?.initiationTimestamp
                          ? formatDateTime(init.initiationTimestamp)
                          : 'Not initiated'}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <dt className="text-slate-500">Initiating Institution</dt>
                      <dd className="mt-1 text-slate-900">
                        {init?.initiatingInstitution ?? 'Pending Bank Ops'}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <dt className="text-slate-500">Refund Txn Reference</dt>
                      <dd className="mt-1 font-mono text-slate-900">
                        {init?.refundTransactionReference ?? '—'}
                      </dd>
                    </div>
                  </dl>
                )}
              </section>

              <section className="space-y-3 pb-5 border-b border-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Stage 3 · Original Payment Source Credit
                  </h3>
                  <CreditStatusBadge status={creditStatus} />
                </div>
                {rejected ? (
                  <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                    Credit Stage is <strong>Not Applicable</strong> for a bank-rejected refund.
                  </p>
                ) : (
                  <>
                    <dl className="grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-slate-500">Credited Amount</dt>
                        <dd className="mt-1 font-mono font-semibold text-slate-900">
                          {credit?.creditedAmount !== undefined
                            ? formatCurrency(credit.creditedAmount, record.currency)
                            : 'Not confirmed'}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-slate-500">Credit Confirmation Time</dt>
                        <dd className="mt-1 font-mono text-slate-900">
                          {credit?.creditConfirmationTimestamp
                            ? formatDateTime(credit.creditConfirmationTimestamp)
                            : 'Awaiting confirmation'}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-slate-500">Refund Reference</dt>
                        <dd className="mt-1 font-mono text-slate-900">
                          {credit?.refundReferenceNumber ?? '—'}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-slate-500">Provider Confirmation Ref</dt>
                        <dd className="mt-1 font-mono text-slate-900">
                          {credit?.paymentProviderConfirmationRef ?? '—'}
                        </dd>
                      </div>
                    </dl>
                    {credit?.delayOrFailureNote && (
                      <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                        {credit.delayOrFailureNote}
                      </p>
                    )}
                  </>
                )}
              </section>

              <div className="bg-indigo-50/50 border border-indigo-100 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-slate-600">
                <Lock className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" aria-hidden="true" />
                <p>
                  PaySorter Support cannot approve/reject bank requests, initiate bank refunds, or mark money as Credited to Original Source. Those actions are restricted to Bank Operations.
                </p>
              </div>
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
                        <span className="font-mono tabular-nums text-[11px] text-slate-400 whitespace-nowrap">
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
