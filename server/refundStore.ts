import fs from 'node:fs';
import path from 'node:path';
import {
  getBankById,
  getPaymentCompanyById,
  isBankLinkedToCompany,
} from '../src/data/entities.ts';
import { MOCK_REFUND_RECORDS } from '../src/data/mockRefunds.ts';
import type {
  CreditTrackingStatus,
  InternalNote,
  PaymentRail,
  RefundDocumentRef,
  RefundRecord,
  RepositoryResult,
} from '../src/types/refund.ts';
import { documentStore } from './documentStore.ts';
import type { SafeUserProfile } from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const REFUNDS_FILE = path.resolve(DATA_DIR, 'refunds.json');

const ALLOWED_DOCUMENT_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const;
const ALLOWED_DOCUMENT_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'] as const;
const ALLOWED_DOCUMENT_CATEGORIES = [
  'original_purchase_invoice',
  'payment_receipt',
  'return_receipt',
  'product_damage_evidence',
  'additional_supporting_document',
] as const;
const MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_DOCUMENTS_PER_REQUEST = 8;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function assertSafePath(target: string): void {
  const resolved = path.resolve(target);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Unsafe storage path');
  }
}

function normalizeId(value: string): string {
  return value.trim().toUpperCase();
}

function sortByNewest(records: RefundRecord[]): RefundRecord[] {
  return [...records].sort(
    (a, b) => new Date(b.submissionDate).getTime() - new Date(a.submissionDate).getTime()
  );
}

function containsSensitiveCredentialPattern(text: string): boolean {
  return /\b(?:\d[ -]*?){13,19}\b/.test(text) || /\bcvv\b/i.test(text);
}

function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName.replaceAll('\\', '/')).trim();
  return base.replace(/[^\w.\- ()]/g, '_').slice(0, 180);
}

function hasAllowedExtension(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return ALLOWED_DOCUMENT_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function sanitizeDocs(
  rawDocs: unknown,
  uploadedByRole: RefundDocumentRef['uploadedByRole'],
  uploadedByStaffName: string
): { ok: true; docs: RefundDocumentRef[] } | { ok: false; message: string } {
  if (!Array.isArray(rawDocs)) return { ok: true, docs: [] };
  if (rawDocs.length > MAX_DOCUMENTS_PER_REQUEST) {
    return { ok: false, message: `Maximum ${MAX_DOCUMENTS_PER_REQUEST} supporting documents allowed.` };
  }
  const clean: RefundDocumentRef[] = [];
  const seenIds = new Set<string>();
  for (const d of rawDocs) {
    if (!d || typeof d !== 'object') {
      return { ok: false, message: 'Invalid document attachment payload.' };
    }
    const doc = d as Partial<RefundDocumentRef>;
    const safeName = typeof doc.fileName === 'string' ? sanitizeFileName(doc.fileName) : '';
    const mimeOk =
      typeof doc.mimeType === 'string' &&
      ALLOWED_DOCUMENT_MIME_TYPES.includes(doc.mimeType);
    const extOk = Boolean(safeName) && hasAllowedExtension(safeName);
    const sizeOk =
      typeof doc.fileSizeBytes === 'number' &&
      Number.isFinite(doc.fileSizeBytes) &&
      doc.fileSizeBytes > 0 &&
      doc.fileSizeBytes <= MAX_DOCUMENT_SIZE_BYTES;

    if (!safeName || !mimeOk || !extOk || !sizeOk) {
      return {
        ok: false,
        message: 'Invalid or empty document attachment. Allowed: PDF, JPG, JPEG, or PNG up to 5 MB each.',
      };
    }

    const category =
      typeof doc.category === 'string' &&
      ALLOWED_DOCUMENT_CATEGORIES.includes(
        doc.category as (typeof ALLOWED_DOCUMENT_CATEGORIES)[number]
      )
        ? (doc.category as RefundDocumentRef['category'])
        : 'additional_supporting_document';

    let docId =
      typeof doc.id === 'string' && /^[\w\-]{4,80}$/.test(doc.id.trim())
        ? doc.id.trim()
        : `doc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    if (seenIds.has(docId)) {
      docId = `doc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    }
    seenIds.add(docId);

    const parsedUploadTs =
      typeof doc.uploadedAt === 'string' && !Number.isNaN(new Date(doc.uploadedAt).getTime())
        ? new Date(doc.uploadedAt).toISOString()
        : new Date().toISOString();

    clean.push({
      id: docId,
      fileName: safeName,
      mimeType: doc.mimeType!,
      fileSizeBytes: doc.fileSizeBytes!,
      uploadedAt: parsedUploadTs,
      uploadedByRole,
      uploadedByStaffName,
      storageReference:
        typeof doc.storageReference === 'string' && doc.storageReference.trim()
          ? doc.storageReference.slice(0, 320)
          : `test-vault/${safeName}`,
      category,
      verifiedBySupport: false,
      forwardedToBank: false,
    });
  }
  return { ok: true, docs: clean };
}

const CASE_BANK_HYDRATION_MAP: Record<string, string> = {
  'PB-2026-1042': 'BNK-AXIS-01',
  'PB-2026-1041': 'BNK-HDFC-02',
  'PB-2026-1040': 'BNK-AXIS-01',
  'PB-2026-1039': 'BNK-HDFC-02',
  'PB-2026-1038': 'BNK-ICICI-03',
  'PB-2026-1037': 'BNK-ICICI-03',
  'PB-2026-1036': 'BNK-AXIS-01',
  'PB-2026-1035': 'BNK-HDFC-02',
  'PB-2026-1034': 'BNK-ICICI-03',
  'PB-2026-1033': 'BNK-AXIS-01',
};

const BANK_FALLBACK_CYCLE = ['BNK-AXIS-01', 'BNK-HDFC-02', 'BNK-ICICI-03'];

const NEXAPAY_SAMPLE_RECORD: RefundRecord = {
  caseId: 'PB-2026-1032',
  transactionId: 'TXN-NXP-900412',
  orderReference: 'ORD-NXP-77410',
  purchaseDate: '2026-12-10',
  storeBranchId: 'STR-NXP-01',
  storeBranchName: 'NexaPay Demo Store (#01)',
  paymentCompanyId: 'PC-NEXAPAY-02',
  bankId: 'BNK-HDFC-02',
  submittedByStaffName: 'Siddharth Kulkarni',
  refundAmount: 4250,
  currency: 'INR',
  paymentRail: 'instant_pay',
  reasonCategory: 'item_returned',
  reasonSummary: 'Customer returned unopened headphones within return window (sample NexaPay case).',
  submissionDate: '2026-12-12T10:15:00Z',
  lastUpdated: '2026-12-12T14:20:00Z',
  status: 'processing',
  supportingDocuments: [
    {
      id: 'doc-nxp-1032-1',
      fileName: 'nexapay_return_receipt_77410.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: 184220,
      uploadedAt: '2026-12-12T10:15:00Z',
      uploadedByRole: 'store_staff',
      uploadedByStaffName: 'Siddharth Kulkarni',
      storageReference: 'test-vault/nexapay_return_receipt_77410.pdf',
      category: 'return_receipt',
      verifiedBySupport: true,
      verifiedByName: 'Arjun Malhotra',
      verifiedAt: '2026-12-12T13:40:00Z',
      forwardedToBank: true,
      forwardedToBankAt: '2026-12-12T14:20:00Z',
      forwardedToBankBy: 'Arjun Malhotra',
    },
  ],
  bankTracking: {
    isSimulatedTestData: true,
    bankSubmissionTimestamp: '2026-12-12T14:20:00Z',
    bankSubmissionReference: 'TEST-SUB-1032',
    forwardedDocumentIds: ['doc-nxp-1032-1'],
    forwardedByName: 'Arjun Malhotra',
    bankReviewStatus: 'awaiting_acknowledgement',
    decisionStatus: 'pending',
  },
  initiationTracking: {
    isSimulatedTestData: true,
    initiated: false,
    initiationStatus: 'awaiting_initiation',
  },
  creditTracking: {
    isSimulatedTestData: true,
    status: 'awaiting_initiation',
  },
  timeline: [
    {
      id: 'evt-nxp-1',
      timestamp: '2026-12-12T10:15:00Z',
      actorRole: 'store_staff',
      actorLabel: 'Store Staff · Siddharth Kulkarni (STR-NXP-01)',
      action: 'Store Submission',
      summary: 'Refund case registered under NexaPay Processing Ltd for original payment via HDFC Merchant Bank (Test).',
      reference: 'PB-2026-1032',
    },
    {
      id: 'evt-nxp-2',
      timestamp: '2026-12-12T14:20:00Z',
      actorRole: 'support_agent',
      actorLabel: 'NexaPay Processing · Arjun Malhotra',
      action: 'Forwarded to Bank Operations',
      summary: 'Forwarded case with 1 verified document to HDFC Merchant Bank (Test) (BNK-HDFC-02) (test coordination).',
      reference: 'TEST-SUB-1032',
    },
  ],
};

class ServerRefundStore {
  private records: RefundRecord[] = [];

  constructor() {
    this.load();
  }

  private load(): void {
    let loaded = false;
    try {
      ensureDataDir();
      assertSafePath(REFUNDS_FILE);
      if (fs.existsSync(REFUNDS_FILE)) {
        const raw = fs.readFileSync(REFUNDS_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.records = sortByNewest(parsed);
          loaded = true;
        }
      }
    } catch {
      // Fallback to initial seed below
    }

    if (!loaded) {
      this.records = sortByNewest(structuredClone(MOCK_REFUND_RECORDS));
    }

    // Non-destructively hydrate missing paymentCompanyId and bankId on existing records
    let changed = !loaded;
    for (const record of this.records) {
      if (!record.paymentCompanyId) {
        record.paymentCompanyId =
          record.storeBranchId === 'STR-NXP-01' ? 'PC-NEXAPAY-02' : 'PC-PAYSORTER-01';
        changed = true;
      }
      if (!record.bankId) {
        const mapped = CASE_BANK_HYDRATION_MAP[record.caseId];
        if (mapped) {
          record.bankId = mapped;
        } else {
          const suffix = Number.parseInt(record.caseId.split('-').pop() ?? '0', 10);
          record.bankId = BANK_FALLBACK_CYCLE[Math.abs(suffix) % BANK_FALLBACK_CYCLE.length];
        }
        changed = true;
      }
    }

    // Seed one sample NexaPay refund routed to BNK-HDFC-02 to demonstrate many-to-many isolation
    if (!this.records.some((r) => r.caseId === NEXAPAY_SAMPLE_RECORD.caseId)) {
      this.records.push(structuredClone(NEXAPAY_SAMPLE_RECORD));
      changed = true;
    }

    this.records = sortByNewest(this.records);
    if (changed) {
      this.persist();
    }
  }

  private persist(): void {
    try {
      ensureDataDir();
      assertSafePath(REFUNDS_FILE);
      fs.writeFileSync(REFUNDS_FILE, JSON.stringify(sortByNewest(this.records), null, 2), 'utf-8');
    } catch {
      // Ignore write failures safely
    }
  }

  private hydrateRecord(record: RefundRecord): RefundRecord {
    const hydrateDoc = (doc: RefundDocumentRef): RefundDocumentRef => ({
      ...doc,
      hasStoredFile: documentStore.hasFile(doc.id),
      caseId: doc.caseId ?? record.caseId,
      storeId: doc.storeId ?? record.storeBranchId,
    });
    return {
      ...record,
      supportingDocuments: record.supportingDocuments?.map(hydrateDoc),
      infoResponses: record.infoResponses?.map((resp) => ({
        ...resp,
        documents: resp.documents.map(hydrateDoc),
      })),
    };
  }

  listForUser(user: SafeUserProfile): RefundRecord[] {
    let matched: RefundRecord[] = [];
    if (user.role === 'store_staff') {
      matched = this.records.filter(
        (r) =>
          r.storeBranchId === user.storeId &&
          r.paymentCompanyId === user.paymentCompanyId
      );
    } else if (user.role === 'support_agent') {
      if (!user.paymentCompanyId) return [];
      matched = this.records.filter((r) => r.paymentCompanyId === user.paymentCompanyId);
    } else if (user.role === 'bank_ops') {
      if (!user.bankId) return [];
      matched = this.records.filter(
        (r) =>
          r.bankId === user.bankId &&
          Boolean(r.bankTracking) &&
          r.bankTracking!.bankReviewStatus !== 'not_forwarded'
      );
    }
    return matched.map((r) => this.hydrateRecord(r));
  }

  findByCaseId(caseId: string): RefundRecord | undefined {
    return this.records.find((r) => r.caseId === caseId);
  }

  canStoreAccessCase(user: SafeUserProfile, caseId: string): boolean {
    if (user.role !== 'store_staff' || !user.storeId || !user.paymentCompanyId) return false;
    const record = this.records.find((r) => r.caseId === caseId);
    if (!record) return false;
    return (
      record.storeBranchId === user.storeId &&
      record.paymentCompanyId === user.paymentCompanyId
    );
  }

  authorizeDocumentRead(
    user: SafeUserProfile,
    caseId: string,
    docId: string
  ):
    | { ok: true; record: RefundRecord; doc: RefundDocumentRef }
    | { ok: false; status: number; message: string } {
    const record = this.records.find((r) => r.caseId === caseId);
    if (!record) {
      return { ok: false, status: 404, message: `Refund case ${caseId} was not found.` };
    }

    const doc =
      record.supportingDocuments?.find((d) => d.id === docId) ??
      record.infoResponses?.flatMap((r) => r.documents).find((d) => d.id === docId);

    if (!doc) {
      return { ok: false, status: 404, message: 'Document was not found on this refund case.' };
    }

    if (user.role === 'store_staff') {
      if (
        record.storeBranchId !== user.storeId ||
        record.paymentCompanyId !== user.paymentCompanyId
      ) {
        return {
          ok: false,
          status: 403,
          message: 'Access denied: this document belongs to a different store.',
        };
      }
      return { ok: true, record, doc };
    }

    if (user.role === 'support_agent') {
      if (!user.paymentCompanyId || record.paymentCompanyId !== user.paymentCompanyId) {
        return {
          ok: false,
          status: 403,
          message: 'Access denied: this document belongs to a different Payment Company.',
        };
      }
      return { ok: true, record, doc };
    }

    if (user.role === 'bank_ops') {
      if (!user.bankId || record.bankId !== user.bankId) {
        return {
          ok: false,
          status: 403,
          message: 'Access denied: this refund case is assigned to a different bank.',
        };
      }
      if (!record.bankTracking || record.bankTracking.bankReviewStatus === 'not_forwarded') {
        return {
          ok: false,
          status: 403,
          message: 'Access denied: this refund case has not been forwarded to your bank.',
        };
      }
      const isForwarded =
        Boolean(doc.forwardedToBank) ||
        record.bankTracking.forwardedDocumentIds.includes(doc.id);
      if (!isForwarded) {
        return {
          ok: false,
          status: 403,
          message: 'Access denied: this document was not forwarded to your bank.',
        };
      }
      return { ok: true, record, doc };
    }

    return { ok: false, status: 403, message: 'Access denied.' };
  }

  findByTransactionId(txnId: string): RefundRecord | undefined {
    const normalized = normalizeId(txnId);
    if (!normalized) return undefined;
    return this.records.find((r) => normalizeId(r.transactionId) === normalized);
  }

  private ensureSupportAccess(
    user: SafeUserProfile,
    caseId: string
  ): { ok: true; record: RefundRecord } | { ok: false; code: 'FORBIDDEN' | 'VALIDATION_ERROR'; message: string } {
    if (user.role !== 'support_agent' || !user.paymentCompanyId) {
      return { ok: false, code: 'FORBIDDEN', message: 'Payment Company Support access required.' };
    }
    const existing = this.records.find((r) => r.caseId === caseId);
    if (!existing) {
      return { ok: false, code: 'VALIDATION_ERROR', message: `Case ${caseId} not found.` };
    }
    if (existing.paymentCompanyId !== user.paymentCompanyId) {
      return {
        ok: false,
        code: 'FORBIDDEN',
        message: 'Access denied: this refund belongs to a different Payment Company.',
      };
    }
    return { ok: true, record: existing };
  }

  private ensureBankAccess(
    user: SafeUserProfile,
    caseId: string,
    requireForwarded = true
  ): { ok: true; record: RefundRecord } | { ok: false; code: 'FORBIDDEN' | 'VALIDATION_ERROR'; message: string } {
    if (user.role !== 'bank_ops' || !user.bankId) {
      return { ok: false, code: 'FORBIDDEN', message: 'Bank Operations access required.' };
    }
    const existing = this.records.find((r) => r.caseId === caseId);
    if (!existing) {
      return { ok: false, code: 'VALIDATION_ERROR', message: `Case ${caseId} not found.` };
    }
    if (existing.bankId !== user.bankId) {
      return {
        ok: false,
        code: 'FORBIDDEN',
        message: 'Access denied: this refund is assigned to a different bank.',
      };
    }
    if (
      requireForwarded &&
      (!existing.bankTracking || existing.bankTracking.bankReviewStatus === 'not_forwarded')
    ) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Case has not been forwarded to Bank Operations.',
      };
    }
    return { ok: true, record: existing };
  }

  private updateRecord(
    caseId: string,
    updater: (record: RefundRecord) => RefundRecord
  ): RefundRecord | null {
    const idx = this.records.findIndex((r) => r.caseId === caseId);
    if (idx === -1) return null;
    const updated = updater(this.records[idx]);
    this.records[idx] = updated;
    this.records = sortByNewest(this.records);
    this.persist();
    return updated;
  }

  // ---- STORE STAFF ACTIONS ----
  submitRefund(user: SafeUserProfile, body: Record<string, unknown>): RepositoryResult<RefundRecord> {
    if (user.role !== 'store_staff' || !user.storeId || !user.storeName || !user.paymentCompanyId) {
      return {
        ok: false,
        code: 'FORBIDDEN',
        message: 'Only Store Staff accounts are permitted to register new refund requests.',
      };
    }

    const transactionId = typeof body.transactionId === 'string' ? normalizeId(body.transactionId) : '';
    const orderReference = typeof body.orderReference === 'string' ? normalizeId(body.orderReference) : '';
    const purchaseDate = typeof body.purchaseDate === 'string' ? body.purchaseDate.trim() : '';
    const reasonSummary = typeof body.reasonSummary === 'string' ? body.reasonSummary.trim() : '';
    const bankId = typeof body.bankId === 'string' ? body.bankId.trim() : '';
    const staffName =
      typeof body.submittedByStaffName === 'string' && body.submittedByStaffName.trim()
        ? body.submittedByStaffName.trim().slice(0, 100)
        : user.name;
    const refundAmount = Number(body.refundAmount);
    const paymentRail = body.paymentRail as PaymentRail;
    const reasonCategory = body.reasonCategory as RefundRecord['reasonCategory'];
    const submissionKey = typeof body.submissionKey === 'string' ? body.submissionKey.trim() : undefined;

    if (!transactionId || !orderReference || !purchaseDate || !reasonSummary || !bankId) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Transaction ID, Order Reference, Purchase Date, Original Payment Bank, and Case Notes are required.',
      };
    }

    const selectedBank = getBankById(bankId);
    if (!selectedBank || !isBankLinkedToCompany(user.paymentCompanyId, bankId)) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Selected bank is not partnered with your store’s Payment Company.',
      };
    }

    const parsedDate = new Date(`${purchaseDate}T00:00:00`);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.getTime() > todayEnd.getTime()) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Purchase Date must be a valid date today or in the past.',
      };
    }

    if (containsSensitiveCredentialPattern(reasonSummary)) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Remove any card numbers, CVVs, or sensitive payment credentials before submitting.',
      };
    }

    if (!Number.isFinite(refundAmount) || refundAmount <= 0) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Refund amount must be greater than ₹0.00.',
      };
    }

    if (submissionKey && this.records.some((r) => r.submissionKey === submissionKey)) {
      return {
        ok: false,
        code: 'DUPLICATE_SUBMISSION',
        message: 'This refund submission has already been recorded.',
      };
    }

    const duplicate = this.findByTransactionId(transactionId);
    if (duplicate) {
      const sameTenant =
        duplicate.storeBranchId === user.storeId &&
        duplicate.paymentCompanyId === user.paymentCompanyId;
      return {
        ok: false,
        code: 'DUPLICATE_TRANSACTION',
        message: sameTenant
          ? `A refund request (${duplicate.caseId}) already exists for Transaction ID ${transactionId}.`
          : `A refund request already exists for Transaction ID ${transactionId}.`,
        existingCaseId: sameTenant ? duplicate.caseId : undefined,
        existingStoreId: sameTenant ? duplicate.storeBranchId : undefined,
        existingStoreName: sameTenant ? duplicate.storeBranchName : undefined,
      };
    }

    const docsResult = sanitizeDocs(body.supportingDocuments, 'store_staff', staffName);
    if (!docsResult.ok) {
      return { ok: false, code: 'VALIDATION_ERROR', message: docsResult.message };
    }

    const hasPurchaseInvoice = docsResult.docs.some(
      (doc) => doc.category === 'original_purchase_invoice'
    );
    const hasPaymentReceipt = docsResult.docs.some(
      (doc) => doc.category === 'payment_receipt'
    );
    if (!hasPurchaseInvoice || !hasPaymentReceipt) {
      const missing: string[] = [];
      if (!hasPurchaseInvoice) missing.push('Purchase Invoice');
      if (!hasPaymentReceipt) missing.push('Original Payment Receipt');
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: `Mandatory supporting documents missing: ${missing.join(' and ')}. Upload both files before submitting this refund request.`,
      };
    }

    const suffixes = this.records
      .map((r) => Number.parseInt(r.caseId.split('-').pop() ?? '', 10))
      .filter((n) => Number.isFinite(n));
    const nextNum = suffixes.length > 0 ? Math.max(...suffixes) + 1 : 1043;
    const caseId = `PB-2026-${nextNum}`;
    const now = new Date().toISOString();

    const bindResult = documentStore.bindDocumentsToCase(
      docsResult.docs.map((d) => d.id),
      caseId,
      user.storeId,
      user.paymentCompanyId
    );
    if (!bindResult.ok) {
      return { ok: false, code: 'VALIDATION_ERROR', message: bindResult.message };
    }

    const storedMap = new Map(bindResult.docs.map((m) => [m.id, m]));
    const boundDocs: RefundDocumentRef[] = docsResult.docs.map((doc) => {
      const meta = storedMap.get(doc.id)!;
      return {
        ...doc,
        fileName: meta.originalFileName,
        mimeType: meta.mimeType,
        fileSizeBytes: meta.fileSizeBytes,
        uploadedAt: meta.uploadedAt,
        uploadedByStaffName: meta.uploadedByStaffName,
        storageReference: meta.storageReference,
        hasStoredFile: true,
        caseId,
        storeId: user.storeId,
        sha256: meta.sha256,
      };
    });

    const newRecord: RefundRecord = {
      caseId,
      transactionId,
      orderReference,
      purchaseDate,
      storeBranchId: user.storeId,
      storeBranchName: user.storeName,
      paymentCompanyId: user.paymentCompanyId,
      bankId,
      submittedByStaffName: staffName,
      refundAmount: Math.round(refundAmount * 100) / 100,
      currency: 'INR',
      paymentRail: paymentRail || 'tokenized_card_rail',
      reasonCategory: reasonCategory || 'item_returned',
      reasonSummary,
      submissionDate: now,
      lastUpdated: now,
      status: 'pending_review',
      supportingDocuments: boundDocs,
      bankTracking: {
        isSimulatedTestData: true,
        forwardedDocumentIds: [],
        bankReviewStatus: 'not_forwarded',
      },
      initiationTracking: {
        isSimulatedTestData: true,
        initiated: false,
        initiationStatus: 'awaiting_initiation',
      },
      creditTracking: {
        isSimulatedTestData: true,
        status: 'awaiting_initiation',
      },
      submissionKey,
      timeline: [
        {
          id: `evt-${Date.now().toString(36)}`,
          timestamp: now,
          actorRole: 'store_staff',
          actorLabel: `Store Staff · ${staffName} (${user.storeId})`,
          action: 'Store Submission',
          summary:
            docsResult.docs.length > 0
              ? `Refund case registered at ${user.storeName} with ${docsResult.docs.length} supporting ${docsResult.docs.length === 1 ? 'document' : 'documents'} · Original payment bank: ${selectedBank.name} (${bankId}).`
              : `Refund case registered at ${user.storeName} · Original payment bank: ${selectedBank.name} (${bankId}).`,
          reference: caseId,
        },
      ],
    };

    this.records = sortByNewest([newRecord, ...this.records]);
    this.persist();
    return { ok: true, data: this.hydrateRecord(newRecord) };
  }

  submitInfoResponse(
    user: SafeUserProfile,
    caseId: string,
    body: Record<string, unknown>
  ): RepositoryResult<RefundRecord> {
    if (user.role !== 'store_staff' || !user.storeId) {
      return {
        ok: false,
        code: 'FORBIDDEN',
        message: 'Only Store Staff can respond to store information requests.',
      };
    }

    const target = this.records.find((r) => r.caseId === caseId);
    if (!target) {
      return { ok: false, code: 'VALIDATION_ERROR', message: `Case ${caseId} was not found.` };
    }
    if (target.storeBranchId !== user.storeId || target.paymentCompanyId !== user.paymentCompanyId) {
      return {
        ok: false,
        code: 'FORBIDDEN',
        message: 'You can only respond to refund cases belonging to your assigned store.',
      };
    }
    if (target.status !== 'pending_info') {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'This case is not currently awaiting additional information.',
      };
    }

    const note = typeof body.note === 'string' ? body.note.trim() : '';
    const staffName =
      typeof body.submittedByStaffName === 'string' && body.submittedByStaffName.trim()
        ? body.submittedByStaffName.trim().slice(0, 100)
        : user.name;
    const responseKey = typeof body.responseKey === 'string' ? body.responseKey.trim() : undefined;

    if (note && containsSensitiveCredentialPattern(note)) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Remove any card numbers, CVVs, or payment credentials before submitting.',
      };
    }

    const docsResult = sanitizeDocs(body.documents, 'store_staff', staffName);
    if (!docsResult.ok) {
      return { ok: false, code: 'VALIDATION_ERROR', message: docsResult.message };
    }

    if (!note && docsResult.docs.length === 0) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Provide response notes or attach at least one document.',
      };
    }

    const existingResponses = target.infoResponses ?? [];
    if (responseKey && existingResponses.some((res) => res.responseKey === responseKey)) {
      return {
        ok: false,
        code: 'DUPLICATE_SUBMISSION',
        message: 'This response has already been submitted.',
      };
    }

    let boundResponseDocs: RefundDocumentRef[] = [];
    if (docsResult.docs.length > 0) {
      const bindResult = documentStore.bindDocumentsToCase(
        docsResult.docs.map((d) => d.id),
        caseId,
        user.storeId,
        user.paymentCompanyId!
      );
      if (!bindResult.ok) {
        return { ok: false, code: 'VALIDATION_ERROR', message: bindResult.message };
      }
      const storedMap = new Map(bindResult.docs.map((m) => [m.id, m]));
      boundResponseDocs = docsResult.docs.map((doc) => {
        const meta = storedMap.get(doc.id)!;
        return {
          ...doc,
          fileName: meta.originalFileName,
          mimeType: meta.mimeType,
          fileSizeBytes: meta.fileSizeBytes,
          uploadedAt: meta.uploadedAt,
          uploadedByStaffName: meta.uploadedByStaffName,
          storageReference: meta.storageReference,
          hasStoredFile: true,
          caseId,
          storeId: user.storeId,
          sha256: meta.sha256,
        };
      });
    }

    const now = new Date().toISOString();
    const newResponse = {
      id: `resp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      submittedAt: now,
      submittedByStaffName: staffName,
      note,
      documents: boundResponseDocs,
      responseKey,
    };

    const updated = this.updateRecord(caseId, (record) => ({
      ...record,
      lastUpdated: now,
      supportingDocuments: [...(record.supportingDocuments ?? []), ...boundResponseDocs],
      infoResponses: [...existingResponses, newResponse],
      timeline: [
        ...record.timeline,
        {
          id: `evt-${Date.now().toString(36)}`,
          timestamp: now,
          actorRole: 'store_staff',
          actorLabel: `Store Staff · ${staffName} (${record.storeBranchId})`,
          action: 'Store Response',
          summary: note
            ? `Submitted requested information: "${note}"`
            : `Submitted ${docsResult.docs.length} requested supporting documents.`,
          reference: newResponse.id.toUpperCase(),
        },
      ],
    }));

    return updated
      ? { ok: true, data: updated }
      : { ok: false, code: 'VALIDATION_ERROR', message: `Case ${caseId} not found.` };
  }

  // ---- PAYMENT COMPANY SUPPORT ACTIONS ----
  assignOfficer(
    user: SafeUserProfile,
    caseId: string,
    officerName: string
  ): RepositoryResult<RefundRecord> {
    const access = this.ensureSupportAccess(user, caseId);
    if (!access.ok) return access;
    const companyLabel = getPaymentCompanyById(user.paymentCompanyId)?.shortName ?? 'Support';
    const clean = officerName.trim().slice(0, 100);
    const now = new Date().toISOString();
    const updated = this.updateRecord(caseId, (record) => ({
      ...record,
      assignedSupportOfficer: clean || undefined,
      lastUpdated: now,
      timeline: [
        ...record.timeline,
        {
          id: `evt-${Date.now().toString(36)}`,
          timestamp: now,
          actorRole: 'support_agent',
          actorLabel: `${companyLabel} · ${user.name}`,
          action: 'Case Assigned',
          summary: clean ? `Assigned case to ${clean}.` : 'Cleared officer assignment.',
          reference: caseId,
        },
      ],
    }));
    return updated
      ? { ok: true, data: updated }
      : { ok: false, code: 'VALIDATION_ERROR', message: `Case ${caseId} not found.` };
  }

  addInternalNote(
    user: SafeUserProfile,
    caseId: string,
    content: string
  ): RepositoryResult<RefundRecord> {
    const access = this.ensureSupportAccess(user, caseId);
    if (!access.ok) return access;
    const companyLabel = getPaymentCompanyById(user.paymentCompanyId)?.shortName ?? 'Support';
    const trimmed = content.trim();
    if (!trimmed) {
      return { ok: false, code: 'VALIDATION_ERROR', message: 'Enter a note before saving.' };
    }
    if (containsSensitiveCredentialPattern(trimmed)) {
      return { ok: false, code: 'VALIDATION_ERROR', message: 'Remove card numbers or CVVs.' };
    }
    const now = new Date().toISOString();
    const noteObj: InternalNote = {
      id: `note-${Date.now().toString(36)}`,
      createdAt: now,
      authorName: user.name,
      content: trimmed,
    };
    const updated = this.updateRecord(caseId, (record) => ({
      ...record,
      lastUpdated: now,
      internalNotes: [...(record.internalNotes ?? []), noteObj],
      timeline: [
        ...record.timeline,
        {
          id: `evt-${Date.now().toString(36)}`,
          timestamp: now,
          actorRole: 'support_agent',
          actorLabel: `${companyLabel} · ${user.name}`,
          action: 'Internal Support Note',
          summary: trimmed,
          reference: noteObj.id.toUpperCase(),
        },
      ],
    }));
    return updated
      ? { ok: true, data: updated }
      : { ok: false, code: 'VALIDATION_ERROR', message: `Case ${caseId} not found.` };
  }

  toggleFlag(
    user: SafeUserProfile,
    caseId: string,
    flagged: boolean,
    reason: string
  ): RepositoryResult<RefundRecord> {
    const access = this.ensureSupportAccess(user, caseId);
    if (!access.ok) return access;
    const companyLabel = getPaymentCompanyById(user.paymentCompanyId)?.shortName ?? 'Support';
    const cleanReason = reason.trim();
    if (flagged && !cleanReason) {
      return { ok: false, code: 'VALIDATION_ERROR', message: 'Provide a reason for flagging.' };
    }
    const now = new Date().toISOString();
    const updated = this.updateRecord(caseId, (record) => ({
      ...record,
      flagged,
      flagReason: flagged ? cleanReason : undefined,
      flaggedAt: flagged ? now : undefined,
      flaggedBy: flagged ? user.name : undefined,
      lastUpdated: now,
      timeline: [
        ...record.timeline,
        {
          id: `evt-${Date.now().toString(36)}`,
          timestamp: now,
          actorRole: 'support_agent',
          actorLabel: `${companyLabel} · ${user.name}`,
          action: flagged ? 'Case Flagged' : 'Flag Cleared',
          summary: flagged ? `Flagged for review: ${cleanReason}` : 'Cleared review flag.',
          reference: `FLAG-${caseId.split('-').pop()}`,
        },
      ],
    }));
    return updated
      ? { ok: true, data: updated }
      : { ok: false, code: 'VALIDATION_ERROR', message: `Case ${caseId} not found.` };
  }

  requestStoreInfo(
    user: SafeUserProfile,
    caseId: string,
    message: string
  ): RepositoryResult<RefundRecord> {
    const access = this.ensureSupportAccess(user, caseId);
    if (!access.ok) return access;
    const companyLabel = getPaymentCompanyById(user.paymentCompanyId)?.shortName ?? 'Support';
    const trimmed = message.trim();
    if (!trimmed) {
      return { ok: false, code: 'VALIDATION_ERROR', message: 'Enter requested information details.' };
    }
    const now = new Date().toISOString();
    const updated = this.updateRecord(caseId, (record) => ({
      ...record,
      status: 'pending_info',
      requestedInfoFrom: 'support_agent',
      requestedInformation: trimmed,
      lastUpdated: now,
      timeline: [
        ...record.timeline,
        {
          id: `evt-${Date.now().toString(36)}`,
          timestamp: now,
          actorRole: 'support_agent',
          actorLabel: `${companyLabel} · ${user.name}`,
          action: 'Information Requested',
          summary: `Requested from store (${record.storeBranchId}): ${trimmed}`,
          reference: `REQ-${caseId.split('-').pop()}`,
        },
      ],
    }));
    return updated
      ? { ok: true, data: updated }
      : { ok: false, code: 'VALIDATION_ERROR', message: `Case ${caseId} not found.` };
  }

  verifyDocument(
    user: SafeUserProfile,
    caseId: string,
    documentId: string,
    verified: boolean
  ): RepositoryResult<RefundRecord> {
    const access = this.ensureSupportAccess(user, caseId);
    if (!access.ok) return access;
    const companyLabel = getPaymentCompanyById(user.paymentCompanyId)?.shortName ?? 'Support';
    const now = new Date().toISOString();
    let docName = documentId;
    const updated = this.updateRecord(caseId, (record) => ({
      ...record,
      supportingDocuments: (record.supportingDocuments ?? []).map((doc) => {
        if (doc.id !== documentId) return doc;
        docName = doc.fileName;
        return {
          ...doc,
          verifiedBySupport: verified,
          verifiedByName: verified ? user.name : undefined,
          verifiedAt: verified ? now : undefined,
        };
      }),
      lastUpdated: now,
      timeline: [
        ...record.timeline,
        {
          id: `evt-${Date.now().toString(36)}`,
          timestamp: now,
          actorRole: 'support_agent',
          actorLabel: `${companyLabel} · ${user.name}`,
          action: verified ? 'Document Verified' : 'Document Verification Removed',
          summary: verified
            ? `Verified supporting evidence "${docName}".`
            : `Unmarked verification for "${docName}".`,
          reference: documentId.toUpperCase(),
        },
      ],
    }));
    return updated
      ? { ok: true, data: updated }
      : { ok: false, code: 'VALIDATION_ERROR', message: `Case ${caseId} not found.` };
  }

  forwardToBank(
    user: SafeUserProfile,
    caseId: string,
    docIds: string[]
  ): RepositoryResult<RefundRecord> {
    const access = this.ensureSupportAccess(user, caseId);
    if (!access.ok) return access;
    const targetBankId = access.record.bankId;
    const targetBank = getBankById(targetBankId);
    if (!targetBankId || !targetBank || !isBankLinkedToCompany(user.paymentCompanyId!, targetBankId)) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Assigned original-payment bank is not linked to your Payment Company.',
      };
    }

    const companyLabel = getPaymentCompanyById(user.paymentCompanyId)?.shortName ?? 'Support';
    const now = new Date().toISOString();
    const submissionRef = `TEST-SUB-${caseId.split('-').pop()}`;
    const existingDocIds = new Set(
      (access.record.supportingDocuments ?? []).map((doc) => doc.id)
    );
    const selected = Array.isArray(docIds)
      ? Array.from(
          new Set(
            docIds.filter((x): x is string => typeof x === 'string' && existingDocIds.has(x))
          )
        )
      : [];
    const updated = this.updateRecord(caseId, (record) => {
      const mergedForwarded = Array.from(
        new Set([...(record.bankTracking?.forwardedDocumentIds ?? []), ...selected])
      );
      return {
        ...record,
        status: record.status === 'completed' ? 'completed' : 'processing',
        supportingDocuments: (record.supportingDocuments ?? []).map((doc) =>
          selected.includes(doc.id)
            ? {
                ...doc,
                forwardedToBank: true,
                forwardedToBankAt: doc.forwardedToBankAt ?? now,
                forwardedToBankBy: doc.forwardedToBankBy ?? user.name,
              }
            : doc
        ),
        lastUpdated: now,
        bankTracking: {
          ...record.bankTracking,
          isSimulatedTestData: true,
          bankSubmissionTimestamp: record.bankTracking?.bankSubmissionTimestamp ?? now,
          bankSubmissionReference: record.bankTracking?.bankSubmissionReference ?? submissionRef,
          forwardedDocumentIds: mergedForwarded,
          forwardedByName: user.name,
          bankReviewStatus:
            record.bankTracking?.bankReviewStatus &&
            record.bankTracking.bankReviewStatus !== 'not_forwarded'
              ? record.bankTracking.bankReviewStatus
              : 'awaiting_acknowledgement',
          decisionStatus: record.bankTracking?.decisionStatus ?? 'pending',
        },
        initiationTracking: record.initiationTracking ?? {
          isSimulatedTestData: true,
          initiated: false,
          initiationStatus: 'awaiting_initiation',
        },
        creditTracking: record.creditTracking ?? {
          isSimulatedTestData: true,
          status: 'awaiting_initiation',
        },
        timeline: [
          ...record.timeline,
          {
            id: `evt-${Date.now().toString(36)}`,
            timestamp: now,
            actorRole: 'support_agent',
            actorLabel: `${companyLabel} · ${user.name}`,
            action: 'Forwarded to Bank Operations',
            summary: `Forwarded case with ${selected.length} selected ${selected.length === 1 ? 'document' : 'documents'} to original payment bank ${targetBank.name} (${targetBankId}) (test coordination).`,
            reference: submissionRef,
          },
        ],
      };
    });
    return updated
      ? { ok: true, data: updated }
      : { ok: false, code: 'VALIDATION_ERROR', message: `Case ${caseId} not found.` };
  }

  communicateDecision(
    user: SafeUserProfile,
    caseId: string,
    message: string
  ): RepositoryResult<RefundRecord> {
    const access = this.ensureSupportAccess(user, caseId);
    if (!access.ok) return access;
    const companyLabel = getPaymentCompanyById(user.paymentCompanyId)?.shortName ?? 'Support';
    const trimmed = message.trim();
    if (!trimmed) {
      return { ok: false, code: 'VALIDATION_ERROR', message: 'Enter an update message.' };
    }
    const now = new Date().toISOString();
    const updated = this.updateRecord(caseId, (record) => ({
      ...record,
      lastUpdated: now,
      bankTracking: {
        ...(record.bankTracking ?? {
          isSimulatedTestData: true,
          forwardedDocumentIds: [],
          bankReviewStatus: 'not_forwarded',
        }),
        decisionCommunicatedToStoreAt: now,
        decisionCommunicatedBy: user.name,
      },
      timeline: [
        ...record.timeline,
        {
          id: `evt-${Date.now().toString(36)}`,
          timestamp: now,
          actorRole: 'support_agent',
          actorLabel: `${companyLabel} · ${user.name}`,
          action: 'Bank Decision Communicated',
          summary: `Shared update with ${record.storeBranchId}: ${trimmed}`,
          reference: record.bankTracking?.bankResponseCode ?? caseId,
        },
      ],
    }));
    return updated
      ? { ok: true, data: updated }
      : { ok: false, code: 'VALIDATION_ERROR', message: `Case ${caseId} not found.` };
  }

  // ---- BANK OPERATIONS ACTIONS ----
  bankAcknowledge(user: SafeUserProfile, caseId: string): RepositoryResult<RefundRecord> {
    const access = this.ensureBankAccess(user, caseId, true);
    if (!access.ok) return access;
    const bankLabel = getBankById(user.bankId)?.shortName ?? user.bankInstitution ?? 'Bank Operations';
    const now = new Date().toISOString();
    const updated = this.updateRecord(caseId, (record) => ({
      ...record,
      status: record.status === 'completed' ? 'completed' : 'processing',
      lastUpdated: now,
      bankTracking: {
        ...record.bankTracking!,
        isSimulatedTestData: true,
        bankAcknowledgementTimestamp: record.bankTracking?.bankAcknowledgementTimestamp ?? now,
        bankReviewStatus:
          record.bankTracking?.decisionStatus === 'approved'
            ? 'approved'
            : record.bankTracking?.decisionStatus === 'rejected'
              ? 'rejected'
              : 'under_review',
      },
      timeline: [
        ...record.timeline,
        {
          id: `evt-${Date.now().toString(36)}`,
          timestamp: now,
          actorRole: 'bank_ops',
          actorLabel: `${bankLabel} (${user.bankId}) · ${user.name}`,
          action: 'Bank Submission Acknowledged',
          summary: `Case acknowledged by ${bankLabel} (${user.bankId}) and moved into review (test data).`,
          reference: record.bankTracking?.bankSubmissionReference ?? caseId,
        },
      ],
    }));
    return updated
      ? { ok: true, data: updated }
      : { ok: false, code: 'VALIDATION_ERROR', message: `Case ${caseId} not found.` };
  }

  bankRequestInfo(
    user: SafeUserProfile,
    caseId: string,
    message: string
  ): RepositoryResult<RefundRecord> {
    const access = this.ensureBankAccess(user, caseId, true);
    if (!access.ok) return access;
    const bankLabel = getBankById(user.bankId)?.shortName ?? user.bankInstitution ?? 'Bank Operations';
    const trimmed = message.trim();
    if (!trimmed) {
      return { ok: false, code: 'VALIDATION_ERROR', message: 'Describe what additional information is required.' };
    }
    const now = new Date().toISOString();
    const responseCode = `TEST-INF-${Math.floor(300 + Math.random() * 99)}`;
    const updated = this.updateRecord(caseId, (record) => ({
      ...record,
      status: 'pending_info',
      requestedInfoFrom: 'bank_ops',
      bankRequestedInformation: trimmed,
      requestedInformation: trimmed,
      lastUpdated: now,
      bankTracking: {
        ...(record.bankTracking ?? { isSimulatedTestData: true, forwardedDocumentIds: [] }),
        isSimulatedTestData: true,
        bankAcknowledgementTimestamp: record.bankTracking?.bankAcknowledgementTimestamp ?? now,
        bankReviewStatus: 'additional_info_requested',
        bankRequestedInformation: trimmed,
        bankResponseCode: responseCode,
        decisionStatus: 'pending',
      },
      timeline: [
        ...record.timeline,
        {
          id: `evt-${Date.now().toString(36)}`,
          timestamp: now,
          actorRole: 'bank_ops',
          actorLabel: `${bankLabel} (${user.bankId}) · ${user.name}`,
          action: 'Bank Info Requested',
          summary: `Additional information requested: ${trimmed}`,
          reference: responseCode,
        },
      ],
    }));
    return updated
      ? { ok: true, data: updated }
      : { ok: false, code: 'VALIDATION_ERROR', message: `Case ${caseId} not found.` };
  }

  bankDecision(
    user: SafeUserProfile,
    caseId: string,
    decision: 'approved' | 'rejected',
    reason: string,
    responseCodeInput?: string
  ): RepositoryResult<RefundRecord> {
    const access = this.ensureBankAccess(user, caseId, true);
    if (!access.ok) return access;
    const bankLabel = getBankById(user.bankId)?.shortName ?? user.bankInstitution ?? 'Bank Operations';
    const cleanReason = reason.trim();
    if (decision === 'rejected' && !cleanReason) {
      return { ok: false, code: 'VALIDATION_ERROR', message: 'Rejection reason is required.' };
    }
    const now = new Date().toISOString();
    const defaultCode = decision === 'approved' ? 'TEST-APR-000' : 'TEST-REJ-412';
    const responseCode = (responseCodeInput?.trim().toUpperCase() || defaultCode).slice(0, 32);

    const updated = this.updateRecord(caseId, (record) => ({
      ...record,
      status: record.status === 'completed' ? 'completed' : 'processing',
      lastUpdated: now,
      bankTracking: {
        ...record.bankTracking!,
        isSimulatedTestData: true,
        bankAcknowledgementTimestamp: record.bankTracking?.bankAcknowledgementTimestamp ?? now,
        bankReviewStatus: decision,
        decisionStatus: decision,
        approvalTimestamp: decision === 'approved' ? now : undefined,
        rejectionReason: decision === 'rejected' ? cleanReason : undefined,
        bankResponseCode: responseCode,
      },
      // Approval NEVER auto-initiates or auto-completes refund
      initiationTracking: record.initiationTracking ?? {
        isSimulatedTestData: true,
        initiated: false,
        initiationStatus: 'awaiting_initiation',
      },
      creditTracking: record.creditTracking ?? {
        isSimulatedTestData: true,
        status: 'awaiting_initiation',
      },
      timeline: [
        ...record.timeline,
        {
          id: `evt-${Date.now().toString(36)}`,
          timestamp: now,
          actorRole: 'bank_ops',
          actorLabel: `${bankLabel} (${user.bankId}) · ${user.name}`,
          action: decision === 'approved' ? 'Bank Approved (Test)' : 'Bank Rejected (Test)',
          summary:
            decision === 'approved'
              ? `Approved refund case for separate initiation (illustrative code ${responseCode}).`
              : `Rejected refund case: ${cleanReason} (illustrative code ${responseCode}).`,
          reference: responseCode,
        },
      ],
    }));
    return updated
      ? { ok: true, data: updated }
      : { ok: false, code: 'VALIDATION_ERROR', message: `Case ${caseId} not found.` };
  }

  bankInitiateRefund(
    user: SafeUserProfile,
    caseId: string,
    refundTransactionReference: string
  ): RepositoryResult<RefundRecord> {
    const access = this.ensureBankAccess(user, caseId, true);
    if (!access.ok) return access;
    if (access.record.bankTracking?.decisionStatus !== 'approved') {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Bank approval is required before initiating refund payout.',
      };
    }
    const bankName = getBankById(user.bankId)?.name ?? user.bankInstitution ?? 'Partner Settlement Bank (Test)';
    const bankShort = getBankById(user.bankId)?.shortName ?? 'Bank Operations';
    const ref =
      refundTransactionReference.trim().toUpperCase() ||
      `TEST-RFD-${access.record.caseId.split('-').pop()}`;
    const now = new Date().toISOString();

    const updated = this.updateRecord(caseId, (record) => ({
      ...record,
      status: 'processing',
      lastUpdated: now,
      initiationTracking: {
        isSimulatedTestData: true,
        initiated: true,
        initiationTimestamp: now,
        initiatingInstitution: bankName,
        authorizedOperator: user.name,
        refundTransactionReference: ref,
        refundAmount: record.refundAmount,
        initiationStatus: 'initiated',
      },
      // Initiation NEVER auto-marks Credited to Original Source
      creditTracking: {
        ...record.creditTracking,
        isSimulatedTestData: true,
        status: 'refund_initiated',
        refundReferenceNumber: ref,
      },
      timeline: [
        ...record.timeline,
        {
          id: `evt-${Date.now().toString(36)}`,
          timestamp: now,
          actorRole: 'bank_ops',
          actorLabel: `${bankShort} (${user.bankId}) · ${user.name}`,
          action: 'Refund Initiated (Test)',
          summary: `Initiated ₹${record.refundAmount.toFixed(2)} refund via ${bankName} (awaiting credit confirmation).`,
          reference: ref,
        },
      ],
    }));
    return updated
      ? { ok: true, data: updated }
      : { ok: false, code: 'VALIDATION_ERROR', message: `Case ${caseId} not found.` };
  }

  bankUpdateCreditStatus(
    user: SafeUserProfile,
    caseId: string,
    status: Exclude<CreditTrackingStatus, 'awaiting_initiation' | 'refund_initiated'>,
    confirmationRef: string,
    note: string
  ): RepositoryResult<RefundRecord> {
    const access = this.ensureBankAccess(user, caseId, true);
    if (!access.ok) return access;
    if (!access.record.initiationTracking?.initiated) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Refund must be initiated before updating credit confirmation status.',
      };
    }

    const bankShort = getBankById(user.bankId)?.shortName ?? 'Bank Operations';
    const now = new Date().toISOString();
    const cleanRef = confirmationRef.trim().toUpperCase();
    const cleanNote = note.trim();

    if (status === 'credited' && !cleanRef) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Enter a provider confirmation reference before marking credited.',
      };
    }
    if (status === 'credit_failed' && !cleanNote) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Describe the delay or failure reason.',
      };
    }

    const updated = this.updateRecord(caseId, (record) => ({
      ...record,
      status: status === 'credited' ? 'completed' : 'processing',
      settlementReference: status === 'credited' ? cleanRef : record.settlementReference,
      lastUpdated: now,
      creditTracking: {
        isSimulatedTestData: true,
        status,
        creditedAmount: status === 'credited' ? record.refundAmount : record.creditTracking?.creditedAmount,
        creditConfirmationTimestamp: status === 'credited' ? now : undefined,
        refundReferenceNumber:
          record.initiationTracking?.refundTransactionReference ??
          record.creditTracking?.refundReferenceNumber,
        paymentProviderConfirmationRef:
          cleanRef || record.creditTracking?.paymentProviderConfirmationRef,
        delayOrFailureNote: cleanNote || undefined,
      },
      timeline: [
        ...record.timeline,
        {
          id: `evt-${Date.now().toString(36)}`,
          timestamp: now,
          actorRole: 'bank_ops',
          actorLabel: `${bankShort} (${user.bankId}) · ${user.name}`,
          action:
            status === 'credited'
              ? 'Credited to Original Source (Test)'
              : status === 'credit_failed'
                ? 'Credit Failed (Test)'
                : 'Awaiting Credit Confirmation (Test)',
          summary:
            status === 'credited'
              ? `Confirmed credit of ₹${record.refundAmount.toFixed(2)} to original payment source (illustrative ref ${cleanRef}).`
              : status === 'credit_failed'
                ? `Credit failure reported: ${cleanNote}`
                : cleanNote || 'Marked awaiting final payment provider credit confirmation.',
          reference: cleanRef || record.initiationTracking?.refundTransactionReference || caseId,
        },
      ],
    }));

    return updated
      ? { ok: true, data: updated }
      : { ok: false, code: 'VALIDATION_ERROR', message: `Case ${caseId} not found.` };
  }
}

export const refundStore = new ServerRefundStore();
