import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { RefundDocumentRef } from '../../types/refund';
import {
  DOCUMENT_CATEGORY_LABELS,
  downloadDocumentFile,
  formatDateTime,
  formatFileSize,
  getDocumentEndpointUrl,
} from '../../services/refundRepository';

interface DocumentPreviewModalProps {
  caseId: string;
  doc: RefundDocumentRef | null;
  onClose: () => void;
}

export function DocumentPreviewModal({ caseId, doc, onClose }: DocumentPreviewModalProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [resolvedMime, setResolvedMime] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    if (!doc) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [doc, onClose]);

  useEffect(() => {
    if (!doc) {
      setBlobUrl(null);
      setError(null);
      setDownloadError(null);
      return;
    }

    if (doc.hasStoredFile === false) {
      setLoading(false);
      setBlobUrl(null);
      setError(
        'This document belongs to a legacy metadata-only record and does not have stored file bytes on the server. Upload a new file on a refund request to preview and download it.'
      );
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;
    const controller = new AbortController();

    const load = async () => {
      setLoading(true);
      setError(null);
      setDownloadError(null);
      setBlobUrl(null);
      try {
        const res = await fetch(getDocumentEndpointUrl(caseId, doc.id, false), {
          method: 'GET',
          credentials: 'include',
          signal: controller.signal,
        });
        if (!res.ok) {
          let message = 'Unable to retrieve this document right now.';
          try {
            const payload = (await res.json()) as { message?: string };
            if (payload?.message) message = payload.message;
          } catch {
            // Keep default message if response body is not JSON
          }
          if (!cancelled) setError(message);
          return;
        }
        const blob = await res.blob();
        createdUrl = URL.createObjectURL(blob);
        if (!cancelled) {
          setResolvedMime(blob.type || doc.mimeType);
          setBlobUrl(createdUrl);
        } else {
          URL.revokeObjectURL(createdUrl);
          createdUrl = null;
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        if (!cancelled) {
          setError('Network error while loading the document. Please try again.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
      controller.abort();
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [caseId, doc?.id, doc?.hasStoredFile, doc?.mimeType]);

  if (!doc) return null;

  const isPdf = (resolvedMime || doc.mimeType) === 'application/pdf';
  const categoryLabel =
    DOCUMENT_CATEGORY_LABELS[doc.category ?? 'additional_supporting_document'];
  const effectiveStoreId = doc.storeId ?? '—';

  const handleDownload = async () => {
    setDownloading(true);
    setDownloadError(null);
    const result = await downloadDocumentFile(caseId, doc.id, doc.fileName);
    setDownloading(false);
    if (!result.ok) {
      setDownloadError(result.message);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="doc-preview-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-5xl h-[88vh] max-h-[860px] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/90 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <span
              className={`w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 border ${
                isPdf
                  ? 'bg-violet-50 text-violet-600 border-violet-200/80'
                  : 'bg-blue-50 text-blue-600 border-blue-200/80'
              }`}
            >
              {isPdf ? (
                <FileText className="w-5 h-5" aria-hidden="true" />
              ) : (
                <ImageIcon className="w-5 h-5" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <h2
                id="doc-preview-title"
                className="text-sm sm:text-base font-bold text-slate-900 truncate"
                title={doc.fileName}
              >
                {doc.fileName}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-semibold text-indigo-700">{categoryLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[11px]">
                  {isPdf ? 'PDF' : doc.mimeType.replace('image/', '').toUpperCase()}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[11px] tabular-nums">
                  {formatFileSize(doc.fileSizeBytes)}
                </span>
                <span aria-hidden="true">·</span>
                <span>Uploaded by {doc.uploadedByStaffName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[11px] tabular-nums">
                  {formatDateTime(doc.uploadedAt)}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {blobUrl && (
              <a
                href={blobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
                title="Open preview in new tab"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading || doc.hasStoredFile === false}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              {downloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{downloading ? 'Downloading…' : 'Download'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close document preview"
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-white rounded-xl border border-transparent hover:border-slate-200 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {downloadError && (
          <div
            role="alert"
            className="mx-5 mt-3 flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl shrink-0"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{downloadError}</span>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 min-h-0 bg-slate-100/90 flex items-center justify-center p-3 sm:p-5 overflow-auto">
          {loading ? (
            <div className="flex flex-col items-center gap-2.5 text-slate-600">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-600" aria-hidden="true" />
              <p className="text-xs font-medium">Loading secure document preview…</p>
            </div>
          ) : error ? (
            <div
              role="alert"
              className="max-w-md w-full bg-white border border-rose-200 rounded-2xl p-6 text-center space-y-3 shadow-sm"
            >
              <span className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 inline-flex items-center justify-center mx-auto">
                <AlertCircle className="w-5 h-5" aria-hidden="true" />
              </span>
              <h3 className="text-sm font-bold text-slate-900">Document cannot be displayed</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{error}</p>
            </div>
          ) : blobUrl ? (
            isPdf ? (
              <iframe
                src={blobUrl}
                title={`PDF preview of ${doc.fileName}`}
                className="w-full h-full rounded-xl border border-slate-300 bg-white shadow-sm"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center overflow-auto">
                <img
                  src={blobUrl}
                  alt={doc.fileName}
                  className="max-h-full max-w-full object-contain rounded-xl border border-slate-200 bg-white shadow-md"
                />
              </div>
            )
          ) : null}
        </div>

        {/* Footer metadata */}
        <div className="px-5 py-2.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 shrink-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono min-w-0">
            <span>
              Case: <strong className="text-slate-700">{caseId}</strong>
            </span>
            <span>
              Store: <strong className="text-slate-700">{effectiveStoreId}</strong>
            </span>
            <span className="truncate max-w-[360px]" title={doc.storageReference}>
              Ref: {doc.storageReference}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-teal-700 font-medium whitespace-nowrap">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Authenticated private access</span>
          </span>
        </div>
      </div>
    </div>
  );
}
