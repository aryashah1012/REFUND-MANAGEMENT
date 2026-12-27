import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  Search,
  Send,
} from 'lucide-react';
import type {
  DocumentCategory,
  RefundDocumentRef,
  RefundRecord,
} from '../../types/refund';
import {
  DOCUMENT_CATEGORY_LABELS,
  downloadDocumentFile,
  formatDateTime,
  formatFileSize,
} from '../../services/refundRepository';
import { DocumentPreviewModal } from '../common/DocumentPreviewModal';

interface SupportEvidenceViewProps {
  records: RefundRecord[];
  onVerifyDocument: (caseId: string, documentId: string, verified: boolean) => void;
  onSelectCase: (record: RefundRecord) => void;
}

interface FlattenedDoc {
  record: RefundRecord;
  doc: RefundDocumentRef;
}

export function SupportEvidenceView({
  records,
  onVerifyDocument,
  onSelectCase,
}: SupportEvidenceViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<DocumentCategory | 'all'>('all');
  const [forwardedFilter, setForwardedFilter] = useState<'all' | 'forwarded' | 'not_forwarded'>('all');
  const [previewTarget, setPreviewTarget] = useState<{ caseId: string; doc: RefundDocumentRef } | null>(null);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleDownload = async (caseId: string, doc: RefundDocumentRef) => {
    const key = `${caseId}-${doc.id}`;
    setDownloadingKey(key);
    setActionError(null);
    const res = await downloadDocumentFile(caseId, doc.id, doc.fileName);
    setDownloadingKey(null);
    if (!res.ok) setActionError(res.message);
  };

  const allDocs = useMemo<FlattenedDoc[]>(() => {
    const items: FlattenedDoc[] = [];
    for (const record of records) {
      for (const doc of record.supportingDocuments ?? []) {
        items.push({ record, doc });
      }
    }
    return items.sort(
      (a, b) =>
        new Date(b.doc.uploadedAt).getTime() - new Date(a.doc.uploadedAt).getTime()
    );
  }, [records]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allDocs.filter(({ record, doc }) => {
      const cat = doc.category ?? 'additional_supporting_document';
      if (categoryFilter !== 'all' && cat !== categoryFilter) return false;
      if (forwardedFilter === 'forwarded' && !doc.forwardedToBank) return false;
      if (forwardedFilter === 'not_forwarded' && doc.forwardedToBank) return false;
      if (!q) return true;
      return (
        doc.fileName.toLowerCase().includes(q) ||
        record.caseId.toLowerCase().includes(q) ||
        record.storeBranchId.toLowerCase().includes(q) ||
        doc.uploadedByStaffName.toLowerCase().includes(q)
      );
    });
  }, [allDocs, searchQuery, categoryFilter, forwardedFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900">
          Evidence &amp; Documents
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">
          Inspect invoices, payment receipts, return receipts, damage evidence, and supporting files uploaded across all stores. Open any case to select and forward verified documents to Bank Operations.
        </p>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-center gap-2 px-4 py-3 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      <section className="fintech-card rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search filename, Case ID, or Store ID"
                className="w-full pl-10 pr-3.5 py-2 text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-indigo-500"
              />
            </div>

            <select
              aria-label="Filter by document category"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as DocumentCategory | 'all')
              }
              className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
            >
              <option value="all">All categories</option>
              {(Object.keys(DOCUMENT_CATEGORY_LABELS) as DocumentCategory[]).map((key) => (
                <option key={key} value={key}>
                  {DOCUMENT_CATEGORY_LABELS[key]}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by bank forwarding state"
              value={forwardedFilter}
              onChange={(e) =>
                setForwardedFilter(
                  e.target.value as 'all' | 'forwarded' | 'not_forwarded'
                )
              }
              className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
            >
              <option value="all">All forwarding states</option>
              <option value="forwarded">Forwarded to Bank</option>
              <option value="not_forwarded">Not yet forwarded</option>
            </select>
          </div>

          <span className="text-xs font-mono tabular-nums text-slate-500">
            {filtered.length} document{filtered.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-5 whitespace-nowrap">Document</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Category</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Refund Case ID</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Store / Uploader</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Verification</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Bank Forwarding</th>
                <th className="py-3.5 px-5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map(({ record, doc }) => {
                const isPdf = doc.mimeType === 'application/pdf';
                const cat = doc.category ?? 'additional_supporting_document';
                return (
                  <tr key={`${record.caseId}-${doc.id}`} className="hover:bg-indigo-50/30 transition-colors">
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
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
                        <div>
                          <p className="font-medium text-slate-900">{doc.fileName}</p>
                          <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                            {isPdf ? 'PDF' : doc.mimeType.replace('image/', '').toUpperCase()} ·{' '}
                            {formatFileSize(doc.fileSizeBytes)}
                            {doc.hasStoredFile === false && (
                              <span className="ml-2 font-sans text-[10px] font-medium text-amber-700">
                                · Metadata only
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap text-slate-700">
                      {DOCUMENT_CATEGORY_LABELS[cat]}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectCase(record)}
                        className="font-mono font-semibold text-indigo-700 hover:text-indigo-900 underline decoration-indigo-200 hover:decoration-indigo-700"
                      >
                        {record.caseId}
                      </button>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <p className="font-mono text-slate-800">{record.storeBranchId}</p>
                      <p className="text-[11px] text-slate-500">{doc.uploadedByStaffName}</p>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      {doc.verifiedBySupport ? (
                        <span className="inline-flex items-center gap-1 text-teal-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Verified</span>
                        </span>
                      ) : (
                        <span className="text-amber-700 font-medium">Pending review</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      {doc.forwardedToBank ? (
                        <div>
                          <span className="inline-flex items-center gap-1 text-indigo-700 font-medium">
                            <Send className="w-3 h-3" aria-hidden="true" />
                            <span>Forwarded</span>
                          </span>
                          {doc.forwardedToBankAt && (
                            <p className="text-[10px] font-mono text-slate-500 tabular-nums mt-0.5">
                              {formatDateTime(doc.forwardedToBankAt)}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">Not forwarded</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 justify-end">
                        <button
                          type="button"
                          onClick={() => setPreviewTarget({ caseId: record.caseId, doc })}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 bg-white border border-indigo-200 rounded-lg hover:bg-indigo-50 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          disabled={
                            downloadingKey === `${record.caseId}-${doc.id}` ||
                            doc.hasStoredFile === false
                          }
                          onClick={() => {
                            void handleDownload(record.caseId, doc);
                          }}
                          aria-label={`Download ${doc.fileName}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Download</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onVerifyDocument(
                              record.caseId,
                              doc.id,
                              !doc.verifiedBySupport
                            )
                          }
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                            doc.verifiedBySupport
                              ? 'text-slate-600 bg-white border-slate-200 hover:bg-slate-50'
                              : 'text-teal-800 bg-teal-50 border-teal-200 hover:bg-teal-100'
                          }`}
                        >
                          {doc.verifiedBySupport ? 'Unmark' : 'Mark Verified'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 px-6 text-center text-sm text-slate-500">
                    No supporting documents match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <DocumentPreviewModal
        caseId={previewTarget?.caseId ?? ''}
        doc={previewTarget?.doc ?? null}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
}
