import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Headphones,
  Image as ImageIcon,
  Lock,
  X,
} from 'lucide-react';
import type { PlatformRole, RefundDocumentRef, RefundRecord } from '../../types/refund';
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
} from '../../services/refundRepository';
import { getBankById, getPaymentCompanyById } from '../../data/entities';
import { StatusIndicator } from './StatusIndicator';
import { BankReviewBadge } from './BankReviewBadge';
import { CreditStatusBadge } from './CreditStatusBadge';
import { InfoResponseForm } from './InfoResponseForm';
import { DocumentPreviewModal } from './DocumentPreviewModal';

interface CaseDetailDrawerProps {
  record: RefundRecord | null;
  activeStaffName: string;
  onRecordUpdated: (updated: RefundRecord) => void;
  onClose: () => void;
}

const ROLE_DOT_COLORS: Record<PlatformRole, string> = {
  store_staff: 'bg-blue-500 ring-blue-100',
  support_agent: 'bg-violet-500 ring-violet-100',
  bank_ops: 'bg-teal-500 ring-teal-100',
};

export function CaseDetailDrawer({
  record,
  activeStaffName,
  onRecordUpdated,
  onClose,
}: CaseDetailDrawerProps) {
  const [previewDoc, setPreviewDoc] = useState<RefundDocumentRef | null>(null);
  const [downloadingDocId, setDownloadingDocId] = useState<string | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

  useEffect(() => {
    setPreviewDoc(null);
    setDocError(null);
  }, [record?.caseId]);

  useEffect(() => {
    if (!record || previewDoc) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [record, previewDoc, onClose]);

  const handleDownloadDoc = async (doc: RefundDocumentRef) => {
    if (!record) return;
    setDownloadingDocId(doc.id);
    setDocError(null);
    const res = await downloadDocumentFile(record.caseId, doc.id, doc.fileName);
    setDownloadingDocId(null);
    if (!res.ok) setDocError(res.message);
  };

  if (!record) return null;

  const supportUpdates = record.timeline.filter(
    (event) => event.actorRole === 'support_agent'
  );
  const responses = record.infoResponses ?? [];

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
        aria-labelledby="case-detail-heading"
        className="relative w-full max-w-xl bg-white h-full border-l border-slate-200/80 shadow-2xl flex flex-col"
      >
        <div
          aria-hidden="true"
          className="h-1 w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-500 shrink-0"
        />

        <div className="px-6 py-5 bg-gradient-to-br from-slate-50/80 via-indigo-50/40 to-white border-b border-slate-200/80 flex items-start justify-between gap-4 shrink-0">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="font-mono font-semibold text-slate-900">{record.caseId}</span>
              <StatusIndicator record={record} />
            </div>
            <h2
              id="case-detail-heading"
              className="mt-2.5 text-2xl font-bold text-slate-900 font-mono tabular-nums tracking-tight"
            >
              {formatCurrency(record.refundAmount, record.currency)}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Submitted <span className="font-mono text-slate-700 tabular-nums">{formatDateTime(record.submissionDate)}</span>
              {' · '}
              {record.storeBranchName} (
              <span className="font-mono text-indigo-700">{record.storeBranchId}</span>)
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

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          <section className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Refund Status Overview
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-white border border-slate-200/80 p-3 space-y-1.5">
                <span className="text-slate-500 block">Bank Decision</span>
                <BankReviewBadge record={record} />
                {getBankResponseTimestamp(record) && (
                  <p className="font-mono text-[11px] text-slate-500">
                    Responded: {formatDateTime(getBankResponseTimestamp(record)!)}
                  </p>
                )}
                {record.bankTracking?.bankResponseCode && (
                  <p className="font-mono text-[11px] text-slate-600">
                    Code: {record.bankTracking.bankResponseCode}
                  </p>
                )}
                {isBankRejected(record) && record.bankTracking?.rejectionReason && (
                  <p className="text-[11px] text-rose-700 leading-relaxed pt-1">
                    <strong>Reason:</strong> {record.bankTracking.rejectionReason}
                  </p>
                )}
              </div>
              <div className="rounded-xl bg-white border border-slate-200/80 p-3 space-y-1.5">
                <span className="text-slate-500 block">Overall Refund Status</span>
                <StatusIndicator record={record} />
                {isBankRejected(record) && (
                  <p className="text-[11px] text-rose-700">
                    Refund rejected by the bank.
                  </p>
                )}
              </div>
              <div className="rounded-xl bg-white border border-slate-200/80 p-3 space-y-1.5">
                <span className="text-slate-500 block">Credit Stage</span>
                <CreditStatusBadge record={record} />
                {isBankRejected(record) ? (
                  <p className="text-[11px] text-slate-500">
                    Initiation and credit processing are not applicable for rejected refunds.
                  </p>
                ) : (
                  <>
                    {record.initiationTracking?.initiated && (
                      <p className="font-mono text-[11px] text-slate-600">
                        Init Ref: {record.initiationTracking.refundTransactionReference ?? '—'}
                        {record.initiationTracking.initiationTimestamp && (
                          <span className="block text-[10px] text-slate-400">
                            {formatDateTime(record.initiationTracking.initiationTimestamp)}
                          </span>
                        )}
                      </p>
                    )}
                    {record.creditTracking?.status === 'credited' && (
                      <p className="font-mono text-[11px] text-teal-800">
                        {record.creditTracking.creditedAmount != null &&
                          `${formatCurrency(record.creditTracking.creditedAmount, record.currency)} · `}
                        Ref: {record.creditTracking.paymentProviderConfirmationRef ?? '—'}
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>
          </section>

          {record.finalStoreCommunication && (
            <section
              className={`rounded-2xl border p-4 space-y-1.5 ${
                record.finalStoreCommunication.outcomeStatus === 'completed'
                  ? 'bg-teal-50/90 border-teal-200 text-teal-950'
                  : record.finalStoreCommunication.outcomeStatus === 'rejected'
                    ? 'bg-rose-50/90 border-rose-200 text-rose-950'
                    : record.finalStoreCommunication.outcomeStatus === 'delayed'
                      ? 'bg-amber-50/90 border-amber-200 text-amber-950'
                      : 'bg-indigo-50/90 border-indigo-200 text-indigo-950'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Final Outcome Update ({record.finalStoreCommunication.outcomeStatus.toUpperCase()})
                  </span>
                </span>
                <span className="font-mono text-[11px] font-normal opacity-80">
                  {formatDateTime(record.finalStoreCommunication.sentAt)}
                </span>
              </div>
              <p className="text-sm leading-relaxed">{record.finalStoreCommunication.message}</p>
              <p className="text-[11px] opacity-80">
                Communicated by {record.finalStoreCommunication.sentByManager}
              </p>
            </section>
          )}

          {!isBankRejected(record) && record.status === 'pending_info' && record.requestedInformation && (
            <section className="bg-gradient-to-br from-violet-50 to-indigo-50/60 border border-violet-200/90 rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-violet-900">
                <Headphones className="w-3.5 h-3.5 text-violet-600 shrink-0" aria-hidden="true" />
                <span>
                  {record.requestedInfoFrom === 'bank_ops'
                    ? 'Additional Information Requested (via PaySorter Support)'
                    : 'Information Requested by PaySorter Support'}
                </span>
              </div>
              <p className="text-sm text-violet-950/90 leading-relaxed">
                {record.requestedInformation}
              </p>
            </section>
          )}

          {!isBankRejected(record) && record.bankRequestedInformation && (
            <section className="bg-gradient-to-br from-teal-50/90 to-sky-50/60 border border-teal-200/90 rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-teal-900">
                <Building2 className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                <span>Information Requested by Bank Operations</span>
              </div>
              <p className="text-sm text-teal-950/90 leading-relaxed">
                {record.bankRequestedInformation}
              </p>
            </section>
          )}

          <section className="space-y-3.5 pb-6 border-b border-slate-100">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Submitted Refund Information
            </h3>
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50/90 border border-slate-100 p-3">
                <dt className="text-slate-500">Transaction ID</dt>
                <dd className="mt-1 font-mono font-medium text-slate-900 tabular-nums">
                  {record.transactionId}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50/90 border border-slate-100 p-3">
                <dt className="text-slate-500">Order Reference</dt>
                <dd className="mt-1 font-mono font-medium text-slate-900 tabular-nums">
                  {record.orderReference}
                </dd>
              </div>
              {record.purchaseDate && (
                <div className="rounded-xl bg-slate-50/90 border border-slate-100 p-3">
                  <dt className="text-slate-500">Purchase Date</dt>
                  <dd className="mt-1 font-mono font-medium text-slate-900 tabular-nums">
                    {formatDate(`${record.purchaseDate}T00:00:00`)}
                  </dd>
                </div>
              )}
              <div className="rounded-xl bg-slate-50/90 border border-slate-100 p-3">
                <dt className="text-slate-500">Submission Timestamp</dt>
                <dd className="mt-1 font-mono font-medium text-slate-900 tabular-nums">
                  {formatDateTime(record.submissionDate)}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50/90 border border-slate-100 p-3">
                <dt className="text-slate-500">Store ID</dt>
                <dd className="mt-1 font-mono font-medium text-indigo-700 tabular-nums">
                  {record.storeBranchId}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50/90 border border-slate-100 p-3">
                <dt className="text-slate-500">Store Branch</dt>
                <dd className="mt-1 font-medium text-slate-900">{record.storeBranchName}</dd>
              </div>
              <div className="rounded-xl bg-slate-50/90 border border-slate-100 p-3">
                <dt className="text-slate-500">Payment Channel</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {PAYMENT_RAIL_LABELS[record.paymentRail]}
                </dd>
              </div>
              {record.bankId && (
                <div className="rounded-xl bg-teal-50/60 border border-teal-100 p-3">
                  <dt className="text-teal-700">Original Payment Bank</dt>
                  <dd className="mt-1 font-medium text-teal-950">
                    {getBankById(record.bankId)?.shortName ?? record.bankId}
                    <span className="block font-mono text-[10px] text-teal-700">{record.bankId}</span>
                  </dd>
                </div>
              )}
              {record.paymentCompanyId && (
                <div className="rounded-xl bg-indigo-50/50 border border-indigo-100 p-3">
                  <dt className="text-indigo-700">Payment Company</dt>
                  <dd className="mt-1 font-medium text-indigo-950">
                    {getPaymentCompanyById(record.paymentCompanyId)?.shortName ?? record.paymentCompanyId}
                    <span className="block font-mono text-[10px] text-indigo-700">{record.paymentCompanyId}</span>
                  </dd>
                </div>
              )}
              <div className="rounded-xl bg-slate-50/90 border border-slate-100 p-3">
                <dt className="text-slate-500">Submitted By</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {record.submittedByStaffName}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50/90 border border-slate-100 p-3">
                <dt className="text-slate-500">Reason</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {REASON_LABELS[record.reasonCategory]}
                </dd>
              </div>
              {record.settlementReference && (
                <div className="rounded-xl bg-teal-50/80 border border-teal-100 p-3">
                  <dt className="text-teal-700">Settlement Reference</dt>
                  <dd className="mt-1 font-mono font-semibold text-teal-800 tabular-nums">
                    {record.settlementReference}
                  </dd>
                </div>
              )}
            </dl>

            <div className="pt-1">
              <p className="text-xs font-medium text-slate-500">Case Notes</p>
              <p className="mt-1 text-sm text-slate-700 leading-relaxed">
                {record.reasonSummary}
              </p>
            </div>
          </section>

          <section className="space-y-3 pb-6 border-b border-slate-100">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Updates from PaySorter Support
            </h3>
            {supportUpdates.length > 0 ? (
              <ul className="space-y-2.5">
                {supportUpdates
                  .slice()
                  .reverse()
                  .map((update) => (
                    <li
                      key={update.id}
                      className="rounded-xl bg-violet-50/45 border border-violet-100 px-3.5 py-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-violet-900">
                          {update.actorLabel}
                        </span>
                        <span className="font-mono tabular-nums text-[11px] text-violet-700/80 whitespace-nowrap">
                          {formatDateTime(update.timestamp)}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-700 leading-relaxed">{update.summary}</p>
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">
                No updates posted by PaySorter Support yet.
              </p>
            )}
          </section>

          {record.supportingDocuments && record.supportingDocuments.length > 0 && (
            <section className="space-y-3 pb-6 border-b border-slate-100">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Supporting Documents ({record.supportingDocuments.length})
              </h3>
              {docError && (
                <p
                  role="alert"
                  className="flex items-center gap-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{docError}</span>
                </p>
              )}
              <ul className="space-y-2">
                {record.supportingDocuments.map((doc) => {
                  const isPdf = doc.mimeType === 'application/pdf';
                  return (
                    <li
                      key={doc.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 bg-slate-50/90 border border-slate-100 rounded-xl text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span
                          className={`w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0 ${
                            isPdf
                              ? 'bg-violet-50 text-violet-600'
                              : 'bg-blue-50 text-blue-600'
                          }`}
                        >
                          {isPdf ? (
                            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-slate-900 truncate">{doc.fileName}</p>
                          <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                            {DOCUMENT_CATEGORY_LABELS[doc.category ?? 'additional_supporting_document']} ·{' '}
                            {formatFileSize(doc.fileSizeBytes)}
                            {doc.hasStoredFile === false && (
                              <span className="ml-1.5 font-sans text-amber-700 font-medium">
                                · Metadata only
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(doc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 bg-white border border-indigo-200 rounded-lg hover:bg-indigo-50 transition-colors"
                        >
                          <Eye className="w-3 h-3" aria-hidden="true" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          disabled={downloadingDocId === doc.id || doc.hasStoredFile === false}
                          onClick={() => {
                            void handleDownloadDoc(doc);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          <Download className="w-3 h-3" aria-hidden="true" />
                          <span>Download</span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {responses.length > 0 && (
            <section className="space-y-3 pb-6 border-b border-slate-100">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Store Responses Submitted ({responses.length})
              </h3>
              <ul className="space-y-2.5">
                {responses
                  .slice()
                  .reverse()
                  .map((resp) => (
                    <li
                      key={resp.id}
                      className="rounded-xl bg-teal-50/50 border border-teal-100 px-3.5 py-3 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-teal-900">
                          <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" aria-hidden="true" />
                          <span>{resp.submittedByStaffName}</span>
                        </span>
                        <span className="font-mono tabular-nums text-[11px] text-teal-800/80 whitespace-nowrap">
                          {formatDateTime(resp.submittedAt)}
                        </span>
                      </div>
                      {resp.note && (
                        <p className="text-slate-700 leading-relaxed">{resp.note}</p>
                      )}
                      {resp.documents.length > 0 && (
                        <div className="pt-1 flex flex-wrap gap-1.5">
                          {resp.documents.map((d) => (
                            <button
                              key={d.id}
                              type="button"
                              onClick={() => setPreviewDoc(d)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-teal-800 bg-white border border-teal-200 rounded-lg hover:bg-teal-50 transition-colors"
                            >
                              <Eye className="w-3 h-3" aria-hidden="true" />
                              <span className="truncate max-w-[200px]">{d.fileName}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </li>
                  ))}
              </ul>
            </section>
          )}

          {!isBankRejected(record) && record.status === 'pending_info' && (
            <section className="space-y-3 pb-6 border-b border-slate-100">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Respond with Requested Information
              </h3>
              <InfoResponseForm
                caseId={record.caseId}
                storeId={record.storeBranchId}
                defaultStaffName={activeStaffName}
                onSubmitted={onRecordUpdated}
                compact
              />
            </section>
          )}

          <section className="space-y-4 pb-6 border-b border-slate-100">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Complete Status History &amp; Timeline
            </h3>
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
          </section>

          <div className="bg-indigo-50/50 border border-indigo-100 rounded-2xl p-4 flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
            <Lock className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              Store Staff cannot approve, reject, initiate, or mark refunds as completed.
              Only PaySorter Support and Bank Operations perform those actions in their
              respective dashboards. No card numbers or CVVs are stored.
            </p>
          </div>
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
