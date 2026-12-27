import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import type {
  CreditTrackingStatus,
  PlatformRole,
  RefundDocumentRef,
  RefundRecord,
} from '../../types/refund';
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
import { getBankById, getPaymentCompanyById } from '../../data/entities';
import { BankReviewBadge } from '../common/BankReviewBadge';
import { CreditStatusBadge } from '../common/CreditStatusBadge';
import { DocumentPreviewModal } from '../common/DocumentPreviewModal';

interface BankCaseDrawerProps {
  record: RefundRecord | null;
  onAcknowledge: (caseId: string) => Promise<{ ok: boolean; message?: string }>;
  onRequestInfo: (caseId: string, message: string) => Promise<{ ok: boolean; message?: string }>;
  onDecision: (
    caseId: string,
    decision: 'approved' | 'rejected',
    reason: string,
    responseCode: string
  ) => Promise<{ ok: boolean; message?: string }>;
  onInitiate: (
    caseId: string,
    refundTransactionReference: string
  ) => Promise<{ ok: boolean; message?: string }>;
  onUpdateCreditStatus: (
    caseId: string,
    status: Extract<CreditTrackingStatus, 'awaiting_credit_confirmation' | 'credited' | 'credit_failed'>,
    confirmationRef: string,
    note: string
  ) => Promise<{ ok: boolean; message?: string }>;
  onClose: () => void;
}

const ROLE_DOT: Record<PlatformRole, string> = {
  store_staff: 'bg-blue-500',
  support_agent: 'bg-violet-500',
  bank_ops: 'bg-teal-500',
};

export function BankCaseDrawer({
  record,
  onAcknowledge,
  onRequestInfo,
  onDecision,
  onInitiate,
  onUpdateCreditStatus,
  onClose,
}: BankCaseDrawerProps) {
  const [infoMessage, setInfoMessage] = useState('');
  const [decisionReason, setDecisionReason] = useState('');
  const [responseCode, setResponseCode] = useState('');
  const [initiationRef, setInitiationRef] = useState('');
  const [creditRef, setCreditRef] = useState('');
  const [creditNote, setCreditNote] = useState('');
  const [creditChoice, setCreditChoice] = useState<
    'awaiting_credit_confirmation' | 'credited' | 'credit_failed'
  >('credited');
  const [busy, setBusy] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<RefundDocumentRef | null>(null);
  const [downloadingDocId, setDownloadingDocId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    setInfoMessage('');
    setDecisionReason('');
    setResponseCode('');
    setInitiationRef('');
    setCreditRef('');
    setCreditNote('');
    setPreviewDoc(null);
    setFeedback(null);
  }, [record?.caseId]);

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

  const bank = record.bankTracking;
  const init = record.initiationTracking;
  const credit = record.creditTracking;
  const rejected = isBankRejected(record);
  const credited = credit?.status === 'credited';
  const effectiveCreditStatus = getEffectiveCreditStatus(record);
  const responseTimestamp = getBankResponseTimestamp(record);
  const forwardedDocs = (record.supportingDocuments ?? []).filter((d) => d.forwardedToBank);

  const runAction = async (
    fn: () => Promise<{ ok: boolean; message?: string }>,
    successMsg: string
  ) => {
    setBusy(true);
    setFeedback(null);
    const result = await fn();
    setBusy(false);
    if (result.ok) {
      setFeedback({ type: 'ok', text: successMsg });
    } else {
      setFeedback({ type: 'error', text: result.message ?? 'Action could not be completed.' });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-900/25" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col">
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4 shrink-0">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-teal-700">{record.caseId}</span>
              <span className="text-[11px] font-medium text-slate-500">Bank Decision:</span>
              <BankReviewBadge status={bank?.bankReviewStatus ?? 'not_forwarded'} />
              <span className="text-[11px] font-medium text-slate-500">Credit Stage:</span>
              <CreditStatusBadge status={effectiveCreditStatus} />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Store: {record.storeBranchName} ({record.storeBranchId}) · Company:{' '}
              {getPaymentCompanyById(record.paymentCompanyId)?.shortName ?? record.paymentCompanyId ?? '—'} · TXN{' '}
              {record.transactionId}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close case drawer"
            className="p-2 text-slate-400 hover:text-slate-900 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="rounded-xl bg-teal-50/70 border border-teal-100 px-4 py-3 text-xs text-teal-900">
            <strong>Illustrative Test Processing:</strong> All bank decisions, response codes,
            initiation references, and credit confirmations recorded here are test coordination events.
          </div>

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

          {/* Core Case Details */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 rounded-xl bg-slate-50 border border-slate-200/80 p-4 text-xs">
            <div>
              <p className="text-slate-500">Refund Amount</p>
              <p className="font-mono font-bold text-slate-900 text-sm mt-0.5">
                {formatCurrency(record.refundAmount)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Order Reference</p>
              <p className="font-mono font-semibold text-slate-800 mt-0.5">{record.orderReference}</p>
            </div>
            <div>
              <p className="text-slate-500">Purchase Date</p>
              <p className="font-medium text-slate-800 mt-0.5">
                {record.purchaseDate ? formatDate(record.purchaseDate) : '—'}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Payment Rail</p>
              <p className="font-medium text-slate-800 mt-0.5">
                {PAYMENT_RAIL_LABELS[record.paymentRail]}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Reason</p>
              <p className="font-medium text-slate-800 mt-0.5">
                {REASON_LABELS[record.reasonCategory]}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Bank Sub. Ref</p>
              <p className="font-mono font-medium text-slate-800 mt-0.5">
                {bank?.bankSubmissionReference ?? '—'}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Payment Company</p>
              <p className="font-medium text-indigo-800 mt-0.5">
                {getPaymentCompanyById(record.paymentCompanyId)?.name ?? record.paymentCompanyId ?? '—'}
                <span className="block font-mono text-[10px] text-indigo-600">{record.paymentCompanyId}</span>
              </p>
            </div>
            <div>
              <p className="text-slate-500">Originating Store</p>
              <p className="font-medium text-slate-800 mt-0.5">
                {record.storeBranchName}
                <span className="block font-mono text-[10px] text-slate-500">{record.storeBranchId}</span>
              </p>
            </div>
            <div>
              <p className="text-slate-500">Assigned Bank</p>
              <p className="font-medium text-teal-800 mt-0.5">
                {getBankById(record.bankId)?.shortName ?? record.bankId ?? '—'}
                <span className="block font-mono text-[10px] text-teal-700">{record.bankId}</span>
              </p>
            </div>
          </div>

          {/* Forwarded Documents */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900">
              Forwarded Supporting Documents ({forwardedDocs.length})
            </h3>
            {forwardedDocs.length > 0 ? (
              <div className="space-y-2">
                {forwardedDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {doc.mimeType === 'application/pdf' ? (
                        <FileText className="w-4 h-4 text-rose-500 shrink-0" />
                      ) : (
                        <ImageIcon className="w-4 h-4 text-indigo-500 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="font-medium text-slate-800 truncate">{doc.fileName}</p>
                        <p className="text-[11px] text-slate-500">
                          {DOCUMENT_CATEGORY_LABELS[doc.category ?? 'additional_supporting_document']} ·{' '}
                          {formatFileSize(doc.fileSizeBytes)}
                          {doc.hasStoredFile === false && (
                            <span className="ml-1.5 text-amber-700 font-medium">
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
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-teal-700 bg-white border border-teal-200 rounded-lg hover:bg-teal-50 transition-colors"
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
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3">
                No documents were explicitly forwarded with this case.
              </p>
            )}
          </div>

          {/* Stage 1: Acknowledge & Decision */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Stage 1: Bank Review &amp; Decision</h3>
              {!rejected && !bank?.bankAcknowledgementTimestamp && bank?.bankReviewStatus === 'awaiting_acknowledgement' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      () => onAcknowledge(record.caseId),
                      'Submission acknowledged and moved to Under Bank Review.'
                    )
                  }
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg disabled:opacity-50"
                >
                  Acknowledge Submission
                </button>
              )}
            </div>

            {rejected ? (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-900 space-y-1">
                <p className="font-semibold">
                  Bank Decision: Rejected {bank?.bankResponseCode ? `· ${bank.bankResponseCode}` : ''}
                </p>
                <p>
                  <strong>Rejection Reason:</strong> {bank?.rejectionReason ?? 'Not recorded'}
                </p>
                {responseTimestamp && (
                  <p className="font-mono text-[11px] text-rose-700">
                    Response Timestamp: {formatDateTime(responseTimestamp)}
                  </p>
                )}
                <p className="text-[11px] text-rose-800/90 pt-1">
                  This decision is final. The refund cannot be moved to Processing, Initiated, or Credited.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={responseCode}
                    onChange={(e) => setResponseCode(e.target.value)}
                    disabled={credited}
                    placeholder="Illustrative code (e.g. TEST-APR-000)"
                    className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-teal-500 disabled:opacity-50"
                  />
                  <input
                    type="text"
                    value={decisionReason}
                    onChange={(e) => setDecisionReason(e.target.value)}
                    disabled={credited}
                    placeholder="Reason (required for rejection)"
                    className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-teal-500 disabled:opacity-50"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy || credited || bank?.decisionStatus === 'approved'}
                    onClick={() =>
                      runAction(
                        () =>
                          onDecision(
                            record.caseId,
                            'approved',
                            decisionReason,
                            responseCode || 'TEST-APR-000'
                          ),
                        'Bank approval recorded. Credit Stage is Awaiting Initiation until Stage 2 is executed.'
                      )
                    }
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl disabled:opacity-50"
                  >
                    Approve Refund (Test)
                  </button>
                  <button
                    type="button"
                    disabled={busy || credited || Boolean(init?.initiated)}
                    onClick={() =>
                      runAction(
                        () =>
                          onDecision(
                            record.caseId,
                            'rejected',
                            decisionReason,
                            responseCode || 'TEST-REJ-412'
                          ),
                        'Bank rejection recorded. Credit Stage set to Not Applicable.'
                      )
                    }
                    className="px-3.5 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl disabled:opacity-50"
                  >
                    Reject Refund (Test)
                  </button>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={infoMessage}
                    onChange={(e) => setInfoMessage(e.target.value)}
                    disabled={credited}
                    placeholder="Request additional info from store/support..."
                    className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-teal-500 disabled:opacity-50"
                  />
                  <button
                    type="button"
                    disabled={busy || credited || !infoMessage.trim()}
                    onClick={() =>
                      runAction(async () => {
                        const res = await onRequestInfo(record.caseId, infoMessage);
                        if (res.ok) setInfoMessage('');
                        return res;
                      }, 'Additional information request sent to Store Staff & Support.')
                    }
                    className="px-3.5 py-2 text-xs font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 border border-violet-200 rounded-xl disabled:opacity-50 whitespace-nowrap"
                  >
                    Request Info
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Stage 2: Separate Refund Initiation */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Stage 2: Refund Initiation (Separate from Approval)
            </h3>
            {rejected ? (
              <p className="text-xs text-slate-600 bg-slate-100 border border-slate-200 rounded-xl p-3">
                Not Applicable — refund was rejected by the bank. Refund initiation is disabled.
              </p>
            ) : init?.initiated ? (
              <div className="text-xs text-slate-700 bg-blue-50/60 border border-blue-100 rounded-xl p-3 space-y-1">
                <p>
                  <strong>Initiated:</strong> {init.initiationTimestamp ? formatDateTime(init.initiationTimestamp) : 'Yes'}
                </p>
                <p>
                  <strong>Refund Ref:</strong> <span className="font-mono">{init.refundTransactionReference}</span>
                </p>
                <p>
                  <strong>Operator:</strong> {init.authorizedOperator ?? '—'}
                </p>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={initiationRef}
                  onChange={(e) => setInitiationRef(e.target.value)}
                  disabled={bank?.decisionStatus !== 'approved'}
                  placeholder={`Refund txn ref (default TEST-RFD-${record.caseId.split('-').pop()})`}
                  className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-teal-500 disabled:opacity-50"
                />
                <button
                  type="button"
                  disabled={busy || bank?.decisionStatus !== 'approved'}
                  onClick={() =>
                    runAction(
                      () => onInitiate(record.caseId, initiationRef),
                      'Refund initiated. Credit Stage is now Processing until credit is confirmed.'
                    )
                  }
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl disabled:opacity-50 whitespace-nowrap"
                >
                  Initiate Refund Payout
                </button>
              </div>
            )}
            {!rejected && bank?.decisionStatus !== 'approved' && !init?.initiated && (
              <p className="text-[11px] text-slate-500">
                Requires Stage 1 bank approval before initiation is enabled.
              </p>
            )}
          </div>

          {/* Stage 3: Original Payment Source Credit Confirmation */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Stage 3: Credit Stage &amp; Confirmation
            </h3>
            {rejected ? (
              <p className="text-xs text-slate-600 bg-slate-100 border border-slate-200 rounded-xl p-3">
                Credit Stage: <strong>Not Applicable</strong>. Rejected refunds cannot be processed or marked Credited.
              </p>
            ) : (
              <>
                {credited && (
                  <div className="text-xs text-teal-900 bg-teal-50 border border-teal-200 rounded-xl p-3 space-y-1">
                    <p>
                      <strong>Credit Stage:</strong> Credited
                    </p>
                    <p>
                      <strong>Credited Amount:</strong>{' '}
                      <span className="font-mono font-semibold">
                        {formatCurrency(credit?.creditedAmount ?? record.refundAmount, record.currency)}
                      </span>
                    </p>
                    <p>
                      <strong>Confirmation Ref:</strong>{' '}
                      <span className="font-mono">{credit?.paymentProviderConfirmationRef ?? '—'}</span>
                    </p>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={creditChoice}
                    onChange={(e) =>
                      setCreditChoice(
                        e.target.value as 'awaiting_credit_confirmation' | 'credited' | 'credit_failed'
                      )
                    }
                    className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-teal-500"
                  >
                    <option value="awaiting_credit_confirmation">Awaiting Credit Confirmation</option>
                    <option value="credited">Credited</option>
                    <option value="credit_failed">Credit Failed</option>
                  </select>
                  <input
                    type="text"
                    value={creditRef}
                    onChange={(e) => setCreditRef(e.target.value)}
                    placeholder="Provider confirmation ref (e.g. TEST-CRD-9001)"
                    className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-teal-500"
                  />
                </div>
                <input
                  type="text"
                  value={creditNote}
                  onChange={(e) => setCreditNote(e.target.value)}
                  placeholder="Optional delay / failure note (required for Credit Failed)"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-teal-500"
                />
                <button
                  type="button"
                  disabled={busy || !init?.initiated}
                  onClick={() =>
                    runAction(
                      () => onUpdateCreditStatus(record.caseId, creditChoice, creditRef, creditNote),
                      'Credit stage updated.'
                    )
                  }
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl disabled:opacity-50"
                >
                  Update Credit Status
                </button>
              </>
            )}
          </div>

          {/* Audit Timeline */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Complete Chronological Timeline</h3>
            <div className="space-y-3 border-l-2 border-slate-200 ml-2 pl-4">
              {[...record.timeline].reverse().map((evt) => (
                <div key={evt.id} className="relative">
                  <span
                    className={`w-2.5 h-2.5 rounded-full absolute -left-[21px] top-1.5 ring-4 ring-white ${
                      ROLE_DOT[evt.actorRole]
                    }`}
                  />
                  <p className="text-xs font-semibold text-slate-800">
                    {evt.action ? `${evt.action} · ` : ''}
                    {evt.actorLabel}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{evt.summary}</p>
                  <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                    {formatDateTime(evt.timestamp)}
                    {evt.reference ? ` · Ref: ${evt.reference}` : ''}
                  </p>
                </div>
              ))}
            </div>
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
