import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Eye, FileText, Image as ImageIcon } from 'lucide-react';
import type { DocumentVerificationStatus, RefundDocumentRef, RefundRecord } from '../../types/refund';
import {
  DOCUMENT_CATEGORY_LABELS,
  downloadDocumentFile,
  formatFileSize,
} from '../../services/refundRepository';
import { DocumentVerificationBadge } from '../common/DocumentVerificationBadge';
import { DocumentPreviewModal } from '../common/DocumentPreviewModal';

interface OfficerDocumentsViewProps {
  records: RefundRecord[];
  onVerifyDocument: (
    caseId: string,
    documentId: string,
    verified: boolean,
    status: DocumentVerificationStatus,
    note: string
  ) => Promise<{ ok: boolean; message?: string }>;
  onSelectCase: (record: RefundRecord) => void;
}

export function OfficerDocumentsView({
  records,
  onVerifyDocument,
  onSelectCase,
}: OfficerDocumentsViewProps) {
  const [filter, setFilter] = useState<'all' | DocumentVerificationStatus>('all');
  const [statusDrafts, setStatusDrafts] = useState<Record<string, DocumentVerificationStatus>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [previewTarget, setPreviewTarget] = useState<{
    caseId: string;
    doc: RefundDocumentRef;
  } | null>(null);

  const items = useMemo(() => {
    const rows: { record: RefundRecord; doc: RefundDocumentRef; status: DocumentVerificationStatus }[] = [];
    for (const r of records) {
      const docs = [
        ...(r.supportingDocuments ?? []),
        ...(r.infoResponses ?? []).flatMap((ir) => ir.documents),
      ];
      for (const doc of docs) {
        const status = doc.verificationStatus ?? (doc.verifiedBySupport ? 'verified' : 'pending');
        if (filter !== 'all' && status !== filter) continue;
        rows.push({ record: r, doc, status });
      }
    }
    return rows;
  }, [records, filter]);

  const handleSave = async (caseId: string, doc: RefundDocumentRef, current: DocumentVerificationStatus) => {
    const key = `${caseId}:${doc.id}`;
    const status = statusDrafts[key] ?? current;
    const note = (noteDrafts[key] ?? doc.verificationNote ?? '').trim();
    setSavingKey(key);
    setFeedback(null);
    const res = await onVerifyDocument(caseId, doc.id, status === 'verified', status, note);
    setSavingKey(null);
    if (res.ok) {
      setFeedback({ kind: 'success', text: `Updated "${doc.fileName}" to ${status}.` });
    } else {
      setFeedback({ kind: 'error', text: res.message ?? 'Could not save verification status.' });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2
            className="text-xl font-bold text-slate-900 tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Document Verification
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Inspect persistent evidence files across your assigned cases and flag missing, unclear, or inconsistent uploads.
          </p>
        </div>

        <select
          aria-label="Filter documents by verification status"
          value={filter}
          onChange={(e) => setFilter(e.target.value as 'all' | DocumentVerificationStatus)}
          className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-violet-500"
        >
          <option value="all">All Documents</option>
          <option value="pending">Pending Review</option>
          <option value="verified">Verified</option>
          <option value="missing">Missing</option>
          <option value="unclear">Unclear</option>
          <option value="inconsistent">Inconsistent</option>
        </select>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`rounded-xl px-4 py-2.5 text-xs font-medium flex items-center gap-2 border ${
            feedback.kind === 'success'
              ? 'bg-teal-50 text-teal-800 border-teal-200'
              : 'bg-rose-50 text-rose-700 border-rose-200'
          }`}
        >
          {feedback.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {items.length === 0 ? (
        <div className="fintech-card rounded-2xl p-10 text-center text-sm text-slate-500">
          No documents match the selected verification filter in your assigned cases.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map(({ record, doc, status }) => {
            const key = `${record.caseId}:${doc.id}`;
            const isPdf = doc.mimeType === 'application/pdf';
            const draftStatus = statusDrafts[key] ?? status;
            const draftNote = noteDrafts[key] ?? doc.verificationNote ?? '';

            return (
              <div key={key} className="fintech-card rounded-2xl p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${
                        isPdf ? 'bg-violet-50 text-violet-700' : 'bg-blue-50 text-blue-700'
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
                        <button
                          type="button"
                          onClick={() => onSelectCase(record)}
                          className="font-mono font-semibold text-violet-700 hover:underline"
                        >
                          {record.caseId}
                        </button>
                        {' · '}
                        {DOCUMENT_CATEGORY_LABELS[doc.category ?? 'additional_supporting_document']} ·{' '}
                        <span className="font-mono">{formatFileSize(doc.fileSizeBytes)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <DocumentVerificationBadge
                      status={doc.verificationStatus}
                      verifiedBySupport={doc.verifiedBySupport}
                    />
                    <button
                      type="button"
                      onClick={() => setPreviewTarget({ caseId: record.caseId, doc })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-violet-200 text-violet-700 font-semibold hover:bg-violet-50"
                    >
                      <Eye className="w-3 h-3" aria-hidden="true" />
                      <span>View</span>
                    </button>
                    <button
                      type="button"
                      disabled={doc.hasStoredFile === false}
                      onClick={() => void downloadDocumentFile(record.caseId, doc.id, doc.fileName)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Download className="w-3 h-3" aria-hidden="true" />
                      <span>Download</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100">
                  <select
                    aria-label={`Verification status for ${doc.fileName}`}
                    value={draftStatus}
                    onChange={(e) =>
                      setStatusDrafts((prev) => ({
                        ...prev,
                        [key]: e.target.value as DocumentVerificationStatus,
                      }))
                    }
                    className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800"
                  >
                    <option value="pending">Pending Review</option>
                    <option value="verified">Verified</option>
                    <option value="missing">Missing</option>
                    <option value="unclear">Unclear</option>
                    <option value="inconsistent">Inconsistent</option>
                  </select>
                  <input
                    type="text"
                    value={draftNote}
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    placeholder="Inspection note..."
                    className="sm:col-span-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800"
                  />
                  <button
                    type="button"
                    disabled={savingKey === key}
                    onClick={() => void handleSave(record.caseId, doc, status)}
                    className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white font-semibold disabled:opacity-50"
                  >
                    {savingKey === key ? 'Saving…' : 'Save Review'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <DocumentPreviewModal
        caseId={previewTarget?.caseId ?? ''}
        doc={previewTarget?.doc ?? null}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
}
