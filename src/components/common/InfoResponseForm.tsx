import { useRef, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import type { RefundDocumentRef, RefundRecord } from '../../types/refund';
import {
  MAX_DOCUMENTS_PER_REQUEST,
  deleteStagedDocument,
  formatDateTime,
  formatFileSize,
  refundApi,
  uploadDocumentFile,
} from '../../services/refundRepository';

interface InfoResponseFormProps {
  caseId: string;
  storeId: string;
  defaultStaffName: string;
  onSubmitted: (updated: RefundRecord) => void;
  compact?: boolean;
}

function generateResponseKey(): string {
  return `resp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function InfoResponseForm({
  caseId,
  storeId,
  defaultStaffName,
  onSubmitted,
  compact = false,
}: InfoResponseFormProps) {
  const [note, setNote] = useState('');
  const [documents, setDocuments] = useState<RefundDocumentRef[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);
  const [responseKey, setResponseKey] = useState(generateResponseKey);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const lockRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const inputId = `info-files-${caseId}-${compact ? 'drawer' : 'card'}`;
  const noteId = `info-note-${caseId}-${compact ? 'drawer' : 'card'}`;

  const handleFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setDocError(null);
    setSubmittedAt(null);
    const errors: string[] = [];
    const uploaded: RefundDocumentRef[] = [];
    let nextCount = documents.length;

    setUploadingFiles(true);
    try {
      for (const file of files) {
        if (nextCount >= MAX_DOCUMENTS_PER_REQUEST) {
          errors.push(`Maximum ${MAX_DOCUMENTS_PER_REQUEST} files per response.`);
          break;
        }
        const exists = [...documents, ...uploaded].some(
          (d) =>
            d.fileName.toLowerCase() === file.name.trim().toLowerCase() &&
            d.fileSizeBytes === file.size
        );
        if (exists) {
          errors.push(`"${file.name}" is already selected.`);
          continue;
        }
        const result = await uploadDocumentFile(file, 'additional_supporting_document', {
          caseId,
          uploadedByStaffName: defaultStaffName,
        });
        if (!result.ok) {
          errors.push(result.message);
          continue;
        }
        uploaded.push(result.document);
        nextCount += 1;
      }
    } finally {
      setUploadingFiles(false);
    }

    if (uploaded.length > 0) {
      setDocuments((prev) => [...prev, ...uploaded]);
    }
    if (errors.length > 0) setDocError(errors.join(' '));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (lockRef.current || isSubmitting) return;

    setErrorMsg(null);
    setSubmittedAt(null);

    if (uploadingFiles) {
      setErrorMsg('Please wait for document uploads to finish before submitting.');
      return;
    }

    if (!note.trim() && documents.length === 0) {
      setErrorMsg('Add response notes or upload at least one requested document.');
      return;
    }

    lockRef.current = true;
    setIsSubmitting(true);

    try {
      const result = await refundApi.submitPendingInfoResponse({
        caseId,
        storeId,
        submittedByStaffName: defaultStaffName,
        note,
        documents,
        responseKey,
      });

      if (!result.ok) {
        setErrorMsg(result.message);
        return;
      }

      const lastResponse = result.data.infoResponses?.[result.data.infoResponses.length - 1];
      setSubmittedAt(lastResponse?.submittedAt ?? new Date().toISOString());
      setNote('');
      setDocuments([]);
      setDocError(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setResponseKey(generateResponseKey());
      onSubmitted(result.data);
    } finally {
      lockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
      <div>
        <label
          htmlFor={noteId}
          className="block text-xs font-semibold text-slate-700 mb-1.5"
        >
          Additional Notes
        </label>
        <textarea
          id={noteId}
          rows={compact ? 2 : 3}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            setErrorMsg(null);
            setSubmittedAt(null);
          }}
          placeholder="Provide the requested details (do not enter card numbers or CVVs)."
          className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-colors"
        />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border border-dashed border-violet-200 bg-violet-50/35">
        <div className="flex items-center gap-2 text-xs text-slate-600 min-w-0">
          <Upload className="w-3.5 h-3.5 text-violet-600 shrink-0" aria-hidden="true" />
          <span className="truncate">
            Attach PDF, JPG, JPEG, or PNG (max 5 MB each)
          </span>
        </div>

        <div className="shrink-0">
          <input
            ref={fileInputRef}
            id={inputId}
            type="file"
            multiple
            disabled={uploadingFiles}
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            onChange={(e) => {
              void handleFiles(e);
            }}
            className="sr-only"
          />
          <label
            htmlFor={inputId}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
              uploadingFiles
                ? 'opacity-60 cursor-wait text-slate-500 bg-slate-50 border-slate-200'
                : 'text-violet-700 bg-white border-violet-200 hover:bg-violet-50 cursor-pointer'
            }`}
          >
            {uploadingFiles && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
            <span>{uploadingFiles ? 'Uploading…' : 'Upload Documents'}</span>
          </label>
        </div>
      </div>

      {docError && (
        <p role="alert" className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {docError}
        </p>
      )}

      {documents.length > 0 && (
        <ul className="space-y-1.5" aria-label="Selected response attachments">
          {documents.map((doc) => {
            const isPdf = doc.mimeType === 'application/pdf';
            return (
              <li
                key={doc.id}
                className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200/80 rounded-lg text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {isPdf ? (
                    <FileText className="w-3.5 h-3.5 text-violet-600 shrink-0" aria-hidden="true" />
                  ) : (
                    <ImageIcon className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                  )}
                  <span className="font-medium text-slate-900 truncate">{doc.fileName}</span>
                  <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap">
                    {formatFileSize(doc.fileSizeBytes)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (doc.hasStoredFile) void deleteStagedDocument(doc.id);
                    setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
                  }}
                  aria-label={`Remove ${doc.fileName}`}
                  className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {errorMsg && (
        <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {errorMsg}
        </p>
      )}

      {submittedAt && (
        <div role="status" className="flex items-center gap-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-3 py-2">
          <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0" aria-hidden="true" />
          <span>
            Response submitted on <span className="font-mono tabular-nums">{formatDateTime(submittedAt)}</span>.
          </span>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isSubmitting || uploadingFiles}
          className="fintech-btn-primary px-4 py-2 text-xs font-semibold text-white rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
        >
          {uploadingFiles
            ? 'Uploading files…'
            : isSubmitting
              ? 'Submitting…'
              : 'Submit Response'}
        </button>
      </div>
    </form>
  );
}
