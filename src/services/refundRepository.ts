import { apiRequest } from './apiClient';
import type {
  BankReviewStatus,
  CreateRefundInput,
  CreditTrackingStatus,
  DocumentCategory,
  DocumentVerificationStatus,
  FinalOutcomeStatus,
  PaymentRail,
  RefundDocumentRef,
  RefundRecord,
  RefundStatus,
  RefundSummaryMetrics,
  RepositoryResult,
  SubmitInfoResponseInput,
} from '../types/refund';

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
] as const;

export const ALLOWED_DOCUMENT_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'] as const;
export const MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB per file
export const MAX_DOCUMENTS_PER_REQUEST = 8;

export function containsSensitiveCredentialPattern(text: string): boolean {
  return /\b(?:\d[ -]*?){13,19}\b/.test(text) || /\bcvv\b/i.test(text);
}

/**
 * In-memory reactive cache synced from the server RBAC API (`/api/refunds`).
 * Zero refund records or auth credentials are persisted in browser localStorage.
 */
let cachedRecords: RefundRecord[] = [];

function upsertCache(record: RefundRecord): void {
  const idx = cachedRecords.findIndex((r) => r.caseId === record.caseId);
  if (idx === -1) {
    cachedRecords = [record, ...cachedRecords];
  } else {
    const next = [...cachedRecords];
    next[idx] = record;
    cachedRecords = next;
  }
  cachedRecords.sort(
    (a, b) => new Date(b.submissionDate).getTime() - new Date(a.submissionDate).getTime()
  );
}

export function clearRefundCache(): void {
  cachedRecords = [];
}

function resolveMimeTypeForUpload(file: File): RefundDocumentRef['mimeType'] | null {
  const lowerName = file.name.trim().toLowerCase();
  const hasAllowedExt = ALLOWED_DOCUMENT_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  if (!hasAllowedExt) return null;

  if (file.type) {
    if (
      ALLOWED_DOCUMENT_MIME_TYPES.includes(
        file.type as (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number]
      )
    ) {
      return file.type as RefundDocumentRef['mimeType'];
    }
    return null;
  }

  if (lowerName.endsWith('.pdf')) return 'application/pdf';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  return null;
}

export function getDocumentEndpointUrl(
  caseId: string,
  docId: string,
  download = false
): string {
  return `/api/refunds/${encodeURIComponent(caseId)}/documents/${encodeURIComponent(docId)}${
    download ? '?download=1' : ''
  }`;
}

export async function uploadDocumentFile(
  file: File,
  category: DocumentCategory,
  options?: { caseId?: string; uploadedByStaffName?: string }
): Promise<{ ok: true; document: RefundDocumentRef } | { ok: false; message: string }> {
  const trimmedName = file.name.trim();
  if (!trimmedName) {
    return { ok: false, message: 'Selected file does not have a valid filename.' };
  }
  const mimeType = resolveMimeTypeForUpload(file);
  if (!mimeType) {
    return {
      ok: false,
      message: `"${trimmedName}" rejected — only PDF, JPG, JPEG, and PNG files are allowed.`,
    };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      ok: false,
      message: `"${trimmedName}" rejected — empty or invalid files cannot be uploaded.`,
    };
  }
  if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
    return {
      ok: false,
      message: `"${trimmedName}" rejected — exceeds the 5 MB file-size limit.`,
    };
  }

  const headers: Record<string, string> = {
    'Content-Type': mimeType,
    'X-Requested-With': 'PaySorter-Portal',
    'X-File-Name': encodeURIComponent(trimmedName),
    'X-Doc-Category': category,
  };
  if (options?.caseId) {
    headers['X-Case-Id'] = options.caseId;
  }
  if (options?.uploadedByStaffName?.trim()) {
    headers['X-Uploaded-By'] = encodeURIComponent(options.uploadedByStaffName.trim());
  }

  try {
    const res = await fetch('/api/documents/upload', {
      method: 'POST',
      credentials: 'include',
      headers,
      body: file,
    });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      document?: RefundDocumentRef;
      message?: string;
    } | null;

    if (!res.ok || !data?.ok || !data.document) {
      return {
        ok: false,
        message: data?.message ?? `Failed to upload "${trimmedName}" (HTTP ${res.status}).`,
      };
    }

    return { ok: true, document: data.document };
  } catch {
    return {
      ok: false,
      message: `Network error while uploading "${trimmedName}". Please try again.`,
    };
  }
}

export async function deleteStagedDocument(
  docId: string
): Promise<{ ok: boolean; message?: string }> {
  const res = await apiRequest<{ ok: boolean; message?: string }>(
    `/api/documents/${encodeURIComponent(docId)}`,
    { method: 'DELETE' }
  );
  return { ok: res.ok && Boolean(res.data?.ok), message: res.data?.message };
}

export async function downloadDocumentFile(
  caseId: string,
  docId: string,
  fallbackFileName: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const res = await fetch(getDocumentEndpointUrl(caseId, docId, true), {
      method: 'GET',
      credentials: 'include',
    });
    if (!res.ok) {
      let message = `Unable to download "${fallbackFileName}" (HTTP ${res.status}).`;
      try {
        const data = (await res.json()) as { message?: string };
        if (data?.message) message = data.message;
      } catch {
        // Keep fallback error text
      }
      return { ok: false, message };
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fallbackFileName || 'document';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { ok: true };
  } catch {
    return {
      ok: false,
      message: `Network error while downloading "${fallbackFileName}". Please try again.`,
    };
  }
}

export const refundApi = {
  async fetchRefunds(): Promise<{ ok: boolean; status: number; data: RefundRecord[] }> {
    const res = await apiRequest<{ ok: boolean; data?: RefundRecord[] }>('/api/refunds');
    if (res.ok && Array.isArray(res.data?.data)) {
      cachedRecords = res.data.data;
      return { ok: true, status: res.status, data: cachedRecords };
    }
    return { ok: false, status: res.status, data: [] };
  },

  listCached(): RefundRecord[] {
    return cachedRecords;
  },

  listCachedByStore(storeId: string): RefundRecord[] {
    return cachedRecords.filter((r) => r.storeBranchId === storeId);
  },

  findCachedByTransactionId(transactionId: string): RefundRecord | undefined {
    const normalized = transactionId.trim().toUpperCase();
    if (!normalized) return undefined;
    return cachedRecords.find((r) => r.transactionId.trim().toUpperCase() === normalized);
  },

  async submitRefund(input: CreateRefundInput): Promise<RepositoryResult<RefundRecord>> {
    const res = await apiRequest<RepositoryResult<RefundRecord>>('/api/refunds', {
      method: 'POST',
      body: JSON.stringify({
        transactionId: input.transactionId,
        orderReference: input.orderReference,
        purchaseDate: input.purchaseDate,
        refundAmount: input.refundAmount,
        paymentRail: input.paymentRail,
        bankId: input.bankId,
        reasonCategory: input.reasonCategory,
        reasonSummary: input.reasonSummary,
        submittedByStaffName: input.submittedByStaffName,
        supportingDocuments: input.supportingDocuments,
        submissionKey: input.submissionKey,
      }),
    });
    if (res.data.ok) {
      upsertCache(res.data.data);
    }
    return res.data;
  },

  async submitPendingInfoResponse(
    input: SubmitInfoResponseInput
  ): Promise<RepositoryResult<RefundRecord>> {
    const res = await apiRequest<RepositoryResult<RefundRecord>>(
      `/api/refunds/${encodeURIComponent(input.caseId)}/info-response`,
      {
        method: 'POST',
        body: JSON.stringify({
          submittedByStaffName: input.submittedByStaffName,
          note: input.note,
          documents: input.documents,
          responseKey: input.responseKey,
        }),
      }
    );
    if (res.data.ok) {
      upsertCache(res.data.data);
    }
    return res.data;
  },

  // PaySorter Manager & Supporting Officer actions
  async assignOfficer(
    caseId: string,
    officerName: string,
    officerId?: string
  ): Promise<RepositoryResult<RefundRecord>> {
    const res = await apiRequest<RepositoryResult<RefundRecord>>(
      `/api/refunds/${encodeURIComponent(caseId)}/assign`,
      {
        method: 'POST',
        body: JSON.stringify({ officerName, officerId }),
      }
    );
    if (res.data.ok) upsertCache(res.data.data);
    return res.data;
  },

  async addInternalNote(caseId: string, content: string): Promise<RepositoryResult<RefundRecord>> {
    const res = await apiRequest<RepositoryResult<RefundRecord>>(
      `/api/refunds/${encodeURIComponent(caseId)}/internal-notes`,
      {
        method: 'POST',
        body: JSON.stringify({ content }),
      }
    );
    if (res.data.ok) upsertCache(res.data.data);
    return res.data;
  },

  async toggleFlag(
    caseId: string,
    flagged: boolean,
    reason: string
  ): Promise<RepositoryResult<RefundRecord>> {
    const res = await apiRequest<RepositoryResult<RefundRecord>>(
      `/api/refunds/${encodeURIComponent(caseId)}/flag`,
      {
        method: 'POST',
        body: JSON.stringify({ flagged, reason }),
      }
    );
    if (res.data.ok) upsertCache(res.data.data);
    return res.data;
  },

  async requestStoreInfo(caseId: string, message: string): Promise<RepositoryResult<RefundRecord>> {
    const res = await apiRequest<RepositoryResult<RefundRecord>>(
      `/api/refunds/${encodeURIComponent(caseId)}/request-info`,
      {
        method: 'POST',
        body: JSON.stringify({ message }),
      }
    );
    if (res.data.ok) upsertCache(res.data.data);
    return res.data;
  },

  async verifyDocument(
    caseId: string,
    documentId: string,
    verified: boolean,
    verificationStatus?: DocumentVerificationStatus,
    verificationNote?: string
  ): Promise<RepositoryResult<RefundRecord>> {
    const res = await apiRequest<RepositoryResult<RefundRecord>>(
      `/api/refunds/${encodeURIComponent(caseId)}/documents/${encodeURIComponent(documentId)}/verify`,
      {
        method: 'POST',
        body: JSON.stringify({ verified, verificationStatus, verificationNote }),
      }
    );
    if (res.data.ok) upsertCache(res.data.data);
    return res.data;
  },

  async forwardToBank(
    caseId: string,
    docIds: string[],
    bankId?: string
  ): Promise<RepositoryResult<RefundRecord>> {
    const res = await apiRequest<RepositoryResult<RefundRecord>>(
      `/api/refunds/${encodeURIComponent(caseId)}/forward-to-bank`,
      {
        method: 'POST',
        body: JSON.stringify({ docIds, bankId }),
      }
    );
    if (res.data.ok) upsertCache(res.data.data);
    return res.data;
  },

  async addOfficerTrackingNote(
    caseId: string,
    note: string
  ): Promise<RepositoryResult<RefundRecord>> {
    const res = await apiRequest<RepositoryResult<RefundRecord>>(
      `/api/refunds/${encodeURIComponent(caseId)}/officer/tracking-note`,
      {
        method: 'POST',
        body: JSON.stringify({ note }),
      }
    );
    if (res.data.ok) upsertCache(res.data.data);
    return res.data;
  },

  async submitForManagerVerification(
    caseId: string,
    summaryOfWork: string
  ): Promise<RepositoryResult<RefundRecord>> {
    const res = await apiRequest<RepositoryResult<RefundRecord>>(
      `/api/refunds/${encodeURIComponent(caseId)}/officer/submit-verification`,
      {
        method: 'POST',
        body: JSON.stringify({ summaryOfWork }),
      }
    );
    if (res.data.ok) upsertCache(res.data.data);
    return res.data;
  },

  async managerVerifyOutcome(
    caseId: string,
    outcome: FinalOutcomeStatus,
    notes: string
  ): Promise<RepositoryResult<RefundRecord>> {
    const res = await apiRequest<RepositoryResult<RefundRecord>>(
      `/api/refunds/${encodeURIComponent(caseId)}/manager/verify`,
      {
        method: 'POST',
        body: JSON.stringify({ outcome, notes }),
      }
    );
    if (res.data.ok) upsertCache(res.data.data);
    return res.data;
  },

  async managerCommunicateFinal(
    caseId: string,
    outcomeStatus: FinalOutcomeStatus,
    message: string
  ): Promise<RepositoryResult<RefundRecord>> {
    const res = await apiRequest<RepositoryResult<RefundRecord>>(
      `/api/refunds/${encodeURIComponent(caseId)}/manager/communicate-final`,
      {
        method: 'POST',
        body: JSON.stringify({ outcomeStatus, message }),
      }
    );
    if (res.data.ok) upsertCache(res.data.data);
    return res.data;
  },

  async communicateDecision(
    caseId: string,
    message: string
  ): Promise<RepositoryResult<RefundRecord>> {
    const res = await apiRequest<RepositoryResult<RefundRecord>>(
      `/api/refunds/${encodeURIComponent(caseId)}/communicate-decision`,
      {
        method: 'POST',
        body: JSON.stringify({ message }),
      }
    );
    if (res.data.ok) upsertCache(res.data.data);
    return res.data;
  },

  // Bank Operations actions
  async bankAcknowledge(caseId: string): Promise<RepositoryResult<RefundRecord>> {
    const res = await apiRequest<RepositoryResult<RefundRecord>>(
      `/api/refunds/${encodeURIComponent(caseId)}/bank/acknowledge`,
      { method: 'POST' }
    );
    if (res.data.ok) upsertCache(res.data.data);
    return res.data;
  },

  async bankRequestInfo(caseId: string, message: string): Promise<RepositoryResult<RefundRecord>> {
    const res = await apiRequest<RepositoryResult<RefundRecord>>(
      `/api/refunds/${encodeURIComponent(caseId)}/bank/request-info`,
      {
        method: 'POST',
        body: JSON.stringify({ message }),
      }
    );
    if (res.data.ok) upsertCache(res.data.data);
    return res.data;
  },

  async bankDecision(
    caseId: string,
    decision: 'approved' | 'rejected',
    reason: string,
    responseCode: string
  ): Promise<RepositoryResult<RefundRecord>> {
    const res = await apiRequest<RepositoryResult<RefundRecord>>(
      `/api/refunds/${encodeURIComponent(caseId)}/bank/decision`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, reason, responseCode }),
      }
    );
    if (res.data.ok) upsertCache(res.data.data);
    return res.data;
  },

  async bankInitiateRefund(
    caseId: string,
    refundTransactionReference: string
  ): Promise<RepositoryResult<RefundRecord>> {
    const res = await apiRequest<RepositoryResult<RefundRecord>>(
      `/api/refunds/${encodeURIComponent(caseId)}/bank/initiate`,
      {
        method: 'POST',
        body: JSON.stringify({ refundTransactionReference }),
      }
    );
    if (res.data.ok) upsertCache(res.data.data);
    return res.data;
  },

  async bankUpdateCreditStatus(
    caseId: string,
    status: 'awaiting_credit_confirmation' | 'credited' | 'credit_failed',
    confirmationRef: string,
    note: string
  ): Promise<RepositoryResult<RefundRecord>> {
    const res = await apiRequest<RepositoryResult<RefundRecord>>(
      `/api/refunds/${encodeURIComponent(caseId)}/bank/credit-status`,
      {
        method: 'POST',
        body: JSON.stringify({ status, confirmationRef, note }),
      }
    );
    if (res.data.ok) upsertCache(res.data.data);
    return res.data;
  },
};

// Backwards-compatible alias for Store Staff components reading cached lookup helpers
export const refundRepository = {
  findByTransactionId: (txnId: string) => refundApi.findCachedByTransactionId(txnId),
};

export type OverallRefundStatusKey =
  | 'pending_review'
  | 'under_bank_review'
  | 'action_required'
  | 'approved_awaiting_initiation'
  | 'processing'
  | 'delayed'
  | 'failed'
  | 'completed'
  | 'rejected';

export type BankDecisionDisplayKey =
  | 'not_forwarded'
  | 'pending_review'
  | 'info_requested'
  | 'approved'
  | 'rejected';

export type CreditStageDisplayKey =
  | 'not_started'
  | 'awaiting_initiation'
  | 'processing'
  | 'delayed'
  | 'failed'
  | 'credited'
  | 'not_applicable_rejected';

export interface DerivedStatusDisplay<K extends string = string> {
  key: K;
  label: string;
  container: string;
  dot: string;
}

export function isBankRejected(record: RefundRecord): boolean {
  return (
    record.bankTracking?.decisionStatus === 'rejected' ||
    record.bankTracking?.bankReviewStatus === 'rejected'
  );
}

export function isBankApproved(record: RefundRecord): boolean {
  if (isBankRejected(record)) return false;
  return (
    record.bankTracking?.decisionStatus === 'approved' ||
    record.bankTracking?.bankReviewStatus === 'approved'
  );
}

export function isCreditConfirmed(record: RefundRecord): boolean {
  if (isBankRejected(record)) return false;
  return record.creditTracking?.status === 'credited';
}

export function isInitiationOrCreditFailed(record: RefundRecord): boolean {
  if (isBankRejected(record) || isCreditConfirmed(record)) return false;
  return (
    record.initiationTracking?.initiationStatus === 'failed' ||
    record.creditTracking?.status === 'credit_failed'
  );
}

export function isDelayedRefund(record: RefundRecord): boolean {
  if (
    isBankRejected(record) ||
    isCreditConfirmed(record) ||
    isInitiationOrCreditFailed(record)
  ) {
    return false;
  }
  return (
    record.managerVerification?.verificationOutcome === 'delayed' ||
    record.finalStoreCommunication?.outcomeStatus === 'delayed'
  );
}

export function isRefundInitiated(record: RefundRecord): boolean {
  if (isBankRejected(record)) return false;
  return Boolean(
    record.initiationTracking?.initiated ||
      record.initiationTracking?.initiationStatus === 'initiated' ||
      record.creditTracking?.status === 'refund_initiated' ||
      record.creditTracking?.status === 'awaiting_credit_confirmation'
  );
}

export function deriveBankDecisionDisplay(
  record: RefundRecord
): DerivedStatusDisplay<BankDecisionDisplayKey> {
  if (isBankRejected(record)) {
    return {
      key: 'rejected',
      label: 'Rejected',
      container: 'bg-rose-50 text-rose-700 border-rose-200/90',
      dot: 'bg-rose-500',
    };
  }
  if (isBankApproved(record)) {
    return {
      key: 'approved',
      label: 'Approved',
      container: 'bg-teal-50 text-teal-800 border-teal-200/90',
      dot: 'bg-teal-500',
    };
  }
  const br = record.bankTracking?.bankReviewStatus ?? 'not_forwarded';
  if (br === 'additional_info_requested') {
    return {
      key: 'info_requested',
      label: 'Info Requested by Bank',
      container: 'bg-violet-50 text-violet-700 border-violet-200/90',
      dot: 'bg-violet-500',
    };
  }
  if (br === 'awaiting_acknowledgement' || br === 'under_review') {
    return {
      key: 'pending_review',
      label: 'Pending Review',
      container: 'bg-blue-50 text-blue-700 border-blue-200/90',
      dot: 'bg-blue-500',
    };
  }
  return {
    key: 'not_forwarded',
    label: 'Pending Review',
    container: 'bg-slate-50 text-slate-600 border-slate-200',
    dot: 'bg-slate-400',
  };
}

export function deriveOverallRefundStatus(
  record: RefundRecord
): DerivedStatusDisplay<OverallRefundStatusKey> {
  // Case 3: Bank rejects refund — ALWAYS takes highest precedence.
  if (isBankRejected(record)) {
    return {
      key: 'rejected',
      label: 'Rejected',
      container: 'bg-rose-50 text-rose-700 border-rose-200/90',
      dot: 'bg-rose-500',
    };
  }
  // Case 5: Bank confirms successful credit.
  if (isCreditConfirmed(record)) {
    return {
      key: 'completed',
      label: 'Completed',
      container: 'bg-teal-50 text-teal-800 border-teal-200/90',
      dot: 'bg-teal-500',
    };
  }
  // Case 6: Refund initiation or credit fails.
  if (isInitiationOrCreditFailed(record)) {
    return {
      key: 'failed',
      label: 'Failed',
      container: 'bg-rose-50 text-rose-700 border-rose-200/90',
      dot: 'bg-rose-500',
    };
  }
  // Case 7: Refund is delayed.
  if (isDelayedRefund(record)) {
    return {
      key: 'delayed',
      label: 'Delayed',
      container: 'bg-amber-50 text-amber-800 border-amber-200/90',
      dot: 'bg-amber-500',
    };
  }
  // Case 4: Refund successfully initiated.
  if (isRefundInitiated(record)) {
    return {
      key: 'processing',
      label: 'Processing',
      container: 'bg-indigo-50 text-indigo-700 border-indigo-200/90',
      dot: 'bg-indigo-500',
    };
  }
  // Case 2: Bank approves refund (awaiting separate initiation).
  if (isBankApproved(record)) {
    return {
      key: 'approved_awaiting_initiation',
      label: 'Approved / Awaiting Initiation',
      container: 'bg-teal-50 text-teal-700 border-teal-200/90',
      dot: 'bg-teal-500',
    };
  }
  // Case 8: Additional information requested by bank (or support awaiting store info).
  if (
    record.bankTracking?.bankReviewStatus === 'additional_info_requested' ||
    record.status === 'pending_info'
  ) {
    return {
      key: 'action_required',
      label: 'Action Required / Awaiting Information',
      container: 'bg-violet-50 text-violet-700 border-violet-200/90',
      dot: 'bg-violet-500',
    };
  }
  // Case 1: Refund forwarded and awaiting bank decision.
  const br = record.bankTracking?.bankReviewStatus ?? 'not_forwarded';
  if (br === 'awaiting_acknowledgement' || br === 'under_review') {
    return {
      key: 'under_bank_review',
      label: 'Processing / Under Bank Review',
      container: 'bg-indigo-50 text-indigo-700 border-indigo-200/90',
      dot: 'bg-indigo-500',
    };
  }
  // Initial intake awaiting forwarding / bank decision.
  return {
    key: 'pending_review',
    label: 'Processing / Under Bank Review',
    container: 'bg-amber-50 text-amber-800 border-amber-200/90',
    dot: 'bg-amber-500',
  };
}

export function deriveCreditStageDisplay(
  record: RefundRecord
): DerivedStatusDisplay<CreditStageDisplayKey> {
  // Case 3: Bank rejects refund.
  if (isBankRejected(record)) {
    return {
      key: 'not_applicable_rejected',
      label: 'Not Applicable – Bank Rejected',
      container: 'bg-slate-100 text-slate-600 border-slate-300/80',
      dot: 'bg-slate-400',
    };
  }
  // Case 5: Bank confirms credit.
  if (isCreditConfirmed(record)) {
    return {
      key: 'credited',
      label: 'Credited',
      container: 'bg-teal-50 text-teal-800 border-teal-200/90',
      dot: 'bg-teal-500',
    };
  }
  // Case 6: Initiation or credit failed.
  if (isInitiationOrCreditFailed(record)) {
    return {
      key: 'failed',
      label: 'Failed',
      container: 'bg-rose-50 text-rose-700 border-rose-200/90',
      dot: 'bg-rose-500',
    };
  }
  // Case 7: Delayed.
  if (isDelayedRefund(record)) {
    return {
      key: 'delayed',
      label: 'Delayed',
      container: 'bg-amber-50 text-amber-800 border-amber-200/90',
      dot: 'bg-amber-500',
    };
  }
  // Case 4: Refund initiated.
  if (isRefundInitiated(record)) {
    return {
      key: 'processing',
      label: 'Processing',
      container: 'bg-indigo-50 text-indigo-700 border-indigo-200/90',
      dot: 'bg-indigo-500',
    };
  }
  // Case 2: Approved, awaiting initiation.
  if (isBankApproved(record)) {
    return {
      key: 'awaiting_initiation',
      label: 'Awaiting Initiation',
      container: 'bg-blue-50 text-blue-700 border-blue-200/90',
      dot: 'bg-blue-500',
    };
  }
  // Case 1 & Case 8: Awaiting bank decision or additional info requested.
  return {
    key: 'not_started',
    label: 'Not Started',
    container: 'bg-slate-50 text-slate-600 border-slate-200',
    dot: 'bg-slate-400',
  };
}

export function computeRefundMetrics(records: RefundRecord[]): RefundSummaryMetrics {
  let pendingRequests = 0;
  let processingRequests = 0;
  let completedRefunds = 0;
  let rejectedRefunds = 0;
  let failedRefunds = 0;
  let delayedRefunds = 0;

  for (const record of records) {
    const overall = deriveOverallRefundStatus(record).key;
    if (overall === 'rejected') {
      rejectedRefunds += 1;
    } else if (overall === 'completed') {
      completedRefunds += 1;
    } else if (overall === 'failed') {
      failedRefunds += 1;
    } else if (overall === 'delayed') {
      delayedRefunds += 1;
      processingRequests += 1;
    } else if (overall === 'pending_review' || overall === 'action_required') {
      pendingRequests += 1;
    } else {
      processingRequests += 1;
    }
  }

  return {
    totalRequests: records.length,
    pendingRequests,
    processingRequests,
    completedRefunds,
    rejectedRefunds,
    failedRefunds,
    delayedRefunds,
  };
}

export function getEffectiveCreditStatus(record: RefundRecord): CreditTrackingStatus {
  if (isBankRejected(record)) {
    return 'not_applicable';
  }
  return record.creditTracking?.status ?? 'awaiting_initiation';
}

export function getBankResponseTimestamp(record: RefundRecord): string | undefined {
  const bt = record.bankTracking;
  if (bt?.responseTimestamp) return bt.responseTimestamp;
  if (bt?.rejectionTimestamp) return bt.rejectionTimestamp;
  if (bt?.approvalTimestamp) return bt.approvalTimestamp;
  const rejectedEvent = [...record.timeline]
    .reverse()
    .find((evt) => evt.actorRole === 'bank_ops' && /reject/i.test(evt.action ?? ''));
  if (rejectedEvent) return rejectedEvent.timestamp;
  const approvedEvent = [...record.timeline]
    .reverse()
    .find((evt) => evt.actorRole === 'bank_ops' && /approv/i.test(evt.action ?? ''));
  return approvedEvent?.timestamp;
}

export const STATUS_LABELS: Record<RefundStatus, string> = {
  pending_review: 'Pending Review',
  pending_info: 'Action Required / Awaiting Information',
  processing: 'Processing',
  completed: 'Completed',
  rejected: 'Rejected',
};

export const STATUS_TEXT_COLORS: Record<RefundStatus, string> = {
  pending_review: 'text-amber-700',
  pending_info: 'text-violet-700',
  processing: 'text-indigo-700',
  completed: 'text-teal-700',
  rejected: 'text-rose-700',
};

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  original_purchase_invoice: 'Purchase Invoice',
  payment_receipt: 'Original Payment Receipt',
  return_receipt: 'Return / Inspection Report',
  product_damage_evidence: 'Damage Evidence',
  additional_supporting_document: 'Additional Supporting Evidence',
};

export const BANK_REVIEW_LABELS: Record<BankReviewStatus, string> = {
  not_forwarded: 'Not Forwarded',
  awaiting_acknowledgement: 'Awaiting Acknowledgement',
  under_review: 'Under Bank Review',
  additional_info_requested: 'Info Requested by Bank',
  approved: 'Approved',
  rejected: 'Rejected',
};

export const CREDIT_STATUS_LABELS: Record<CreditTrackingStatus, string> = {
  not_applicable: 'Not Applicable – Bank Rejected',
  awaiting_initiation: 'Awaiting Initiation',
  refund_initiated: 'Processing',
  awaiting_credit_confirmation: 'Awaiting Credit Confirmation',
  credited: 'Credited',
  credit_failed: 'Credit Failed',
};

export const REASON_LABELS: Record<RefundRecord['reasonCategory'], string> = {
  damaged_goods: 'Damaged Goods',
  duplicate_charge: 'Duplicate Charge',
  order_cancelled: 'Order Cancelled',
  item_returned: 'Item Returned',
  billing_discrepancy: 'Billing Discrepancy',
};

export const PAYMENT_RAIL_LABELS: Record<PaymentRail, string> = {
  bank_transfer: 'Bank Transfer',
  instant_pay: 'Instant Pay',
  merchant_credit: 'Merchant Credit',
  tokenized_card_rail: 'Tokenized Card Rail',
};

export function formatCurrency(amount: number, currency: 'INR' = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}
