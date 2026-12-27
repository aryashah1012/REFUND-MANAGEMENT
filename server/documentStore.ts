import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DocumentCategory, RefundDocumentRef } from '../src/types/refund.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DOCS_DIR = path.resolve(DATA_DIR, 'documents');
const DEMO_DOCS_DIR = path.resolve(DATA_DIR, 'demo', 'documents');

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
] as const;

export const ALLOWED_DOCUMENT_CATEGORIES: DocumentCategory[] = [
  'original_purchase_invoice',
  'payment_receipt',
  'return_receipt',
  'product_damage_evidence',
  'additional_supporting_document',
];

export const MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024;

export interface StoredDocumentMeta {
  id: string;
  originalFileName: string;
  safeFileName: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png';
  ext: '.pdf' | '.jpg' | '.png';
  fileSizeBytes: number;
  sha256: string;
  category: DocumentCategory;
  storeId: string;
  paymentCompanyId: string;
  caseId: string | null;
  uploadedAt: string;
  uploadedByRole: RefundDocumentRef['uploadedByRole'];
  uploadedByStaffName: string;
  storagePath: string; // Strictly relative to the store's docsDir
  storageReference: string;
}

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function assertSafePathIn(dir: string, target: string): string {
  const resolved = path.resolve(target);
  const base = path.resolve(dir);
  if (!resolved.startsWith(base + path.sep)) {
    throw new Error('Unsafe document storage path.');
  }
  return resolved;
}

function sanitizeDisplayName(raw: string): string {
  const base = path.basename(raw.replaceAll('\\', '/')).trim();
  // Remove control characters while preserving spaces, parentheses, hyphens, unicode, etc.
  return base.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 180) || 'document';
}

function toAsciiSafeFilename(name: string): string {
  return name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\/;]/g, '_').slice(0, 180) || 'document';
}

function detectExtension(fileName: string, mimeType: StoredDocumentMeta['mimeType']): {
  ext: '.pdf' | '.jpg' | '.png';
  valid: boolean;
} {
  const lower = fileName.toLowerCase();
  if (mimeType === 'application/pdf') {
    return { ext: '.pdf', valid: lower.endsWith('.pdf') };
  }
  if (mimeType === 'image/png') {
    return { ext: '.png', valid: lower.endsWith('.png') };
  }
  if (mimeType === 'image/jpeg') {
    return { ext: '.jpg', valid: lower.endsWith('.jpg') || lower.endsWith('.jpeg') };
  }
  return { ext: '.pdf', valid: false };
}

function verifyMagicBytes(buffer: Buffer, mimeType: StoredDocumentMeta['mimeType']): boolean {
  if (buffer.length < 8) return false;
  if (mimeType === 'application/pdf') {
    // %PDF-
    return (
      buffer[0] === 0x25 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x44 &&
      buffer[3] === 0x46 &&
      buffer[4] === 0x2d
    );
  }
  if (mimeType === 'image/jpeg') {
    // FF D8 FF
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    // 89 50 4E 47 0D 0A 1A 0A
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  return false;
}

export class DocumentStore {
  private readonly docsDir: string;
  private readonly indexFile: string;
  private readonly allowReset: boolean;
  private index: Record<string, StoredDocumentMeta> = {};

  constructor(baseDir: string = DOCS_DIR, allowReset = false) {
    this.docsDir = path.resolve(baseDir);
    if (!this.docsDir.startsWith(DATA_DIR + path.sep)) {
      throw new Error('DocumentStore baseDir must reside inside .data directory.');
    }
    this.indexFile = path.resolve(this.docsDir, 'index.json');
    this.allowReset = allowReset;
    this.load();
  }

  private assertPath(target: string): string {
    return assertSafePathIn(this.docsDir, target);
  }

  private load(): void {
    try {
      ensureDir(this.docsDir);
      if (fs.existsSync(this.indexFile)) {
        const raw = fs.readFileSync(this.indexFile, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          this.index = parsed as Record<string, StoredDocumentMeta>;
        }
      }
    } catch {
      this.index = {};
    }
  }

  private persist(): void {
    ensureDir(this.docsDir);
    this.assertPath(this.indexFile);
    fs.writeFileSync(this.indexFile, JSON.stringify(this.index, null, 2), 'utf-8');
  }

  reset(): void {
    if (!this.allowReset) {
      throw new Error('Reset is only permitted on isolated demo document stores.');
    }
    ensureDir(this.docsDir);
    for (const entry of fs.readdirSync(this.docsDir)) {
      if (entry === 'index.json') continue;
      const target = this.assertPath(path.join(this.docsDir, entry));
      try {
        if (fs.statSync(target).isFile()) {
          fs.unlinkSync(target);
        }
      } catch {
        // Ignore missing/unremovable entries
      }
    }
    this.index = {};
    this.persist();
  }

  saveUploadedDocument(input: {
    buffer: Buffer;
    originalFileName: string;
    mimeType: string;
    category?: string;
    storeId: string;
    paymentCompanyId: string;
    caseId?: string | null;
    uploadedByRole: RefundDocumentRef['uploadedByRole'];
    uploadedByStaffName: string;
  }): { ok: true; meta: StoredDocumentMeta; docRef: RefundDocumentRef } | { ok: false; status: number; message: string } {
    if (!Buffer.isBuffer(input.buffer) || input.buffer.length <= 0) {
      return { ok: false, status: 400, message: 'Uploaded file is empty or invalid.' };
    }
    if (input.buffer.length > MAX_DOCUMENT_SIZE_BYTES) {
      return { ok: false, status: 413, message: 'File exceeds the 5 MB upload limit.' };
    }

    const mimeType = input.mimeType as StoredDocumentMeta['mimeType'];
    if (!ALLOWED_DOCUMENT_MIME_TYPES.includes(mimeType)) {
      return {
        ok: false,
        status: 400,
        message: 'Unsupported file format. Only PDF, JPG, JPEG, and PNG files are allowed.',
      };
    }

    const originalFileName = sanitizeDisplayName(input.originalFileName);
    const { ext, valid } = detectExtension(originalFileName, mimeType);
    if (!valid) {
      return {
        ok: false,
        status: 400,
        message: 'File extension does not match its content type. Upload a valid PDF, JPG, JPEG, or PNG file.',
      };
    }

    if (!verifyMagicBytes(input.buffer, mimeType)) {
      return {
        ok: false,
        status: 400,
        message: 'File contents do not match a valid PDF, JPG, JPEG, or PNG document.',
      };
    }

    const category: DocumentCategory = ALLOWED_DOCUMENT_CATEGORIES.includes(
      input.category as DocumentCategory
    )
      ? (input.category as DocumentCategory)
      : 'additional_supporting_document';

    const docId = `doc-${Date.now().toString(36)}-${crypto.randomBytes(6).toString('hex')}`;
    const storagePath = `${docId}${ext}`;
    const fullPath = this.assertPath(path.join(this.docsDir, storagePath));

    ensureDir(this.docsDir);
    fs.writeFileSync(fullPath, input.buffer);

    const sha256 = crypto.createHash('sha256').update(input.buffer).digest('hex');
    const now = new Date().toISOString();
    const caseId = input.caseId && input.caseId.trim() ? input.caseId.trim() : null;
    const storageReference = caseId
      ? `vault://${input.storeId}/${caseId}/${storagePath}`
      : `vault://${input.storeId}/staged/${storagePath}`;

    const meta: StoredDocumentMeta = {
      id: docId,
      originalFileName,
      safeFileName: toAsciiSafeFilename(originalFileName),
      mimeType,
      ext,
      fileSizeBytes: input.buffer.length,
      sha256,
      category,
      storeId: input.storeId,
      paymentCompanyId: input.paymentCompanyId,
      caseId,
      uploadedAt: now,
      uploadedByRole: input.uploadedByRole,
      uploadedByStaffName: input.uploadedByStaffName.trim().slice(0, 100) || 'Store Staff',
      storagePath,
      storageReference,
    };

    this.index[docId] = meta;
    this.persist();

    return {
      ok: true,
      meta,
      docRef: this.toDocRef(meta),
    };
  }

  toDocRef(meta: StoredDocumentMeta): RefundDocumentRef {
    return {
      id: meta.id,
      fileName: meta.originalFileName,
      mimeType: meta.mimeType,
      fileSizeBytes: meta.fileSizeBytes,
      uploadedAt: meta.uploadedAt,
      uploadedByRole: meta.uploadedByRole,
      uploadedByStaffName: meta.uploadedByStaffName,
      storageReference: meta.storageReference,
      category: meta.category,
      hasStoredFile: this.hasFile(meta.id),
      caseId: meta.caseId ?? undefined,
      storeId: meta.storeId,
      sha256: meta.sha256,
      verifiedBySupport: false,
      forwardedToBank: false,
    };
  }

  getMeta(docId: string): StoredDocumentMeta | undefined {
    return this.index[docId];
  }

  hasFile(docId: string): boolean {
    const meta = this.index[docId];
    if (!meta) return false;
    try {
      const fullPath = this.assertPath(path.join(this.docsDir, meta.storagePath));
      return fs.existsSync(fullPath);
    } catch {
      return false;
    }
  }

  bindDocumentsToCase(
    docIds: string[],
    caseId: string,
    storeId: string,
    paymentCompanyId: string
  ): { ok: true; docs: StoredDocumentMeta[] } | { ok: false; message: string } {
    const resolved: StoredDocumentMeta[] = [];
    for (const id of docIds) {
      const meta = this.index[id];
      if (!meta || !this.hasFile(id)) {
        return {
          ok: false,
          message: 'One or more uploaded documents are missing from server storage. Please re-upload them and try again.',
        };
      }
      if (meta.storeId !== storeId || meta.paymentCompanyId !== paymentCompanyId) {
        return {
          ok: false,
          message: 'Uploaded document does not belong to your store.',
        };
      }
      if (meta.caseId && meta.caseId !== caseId) {
        return {
          ok: false,
          message: 'A selected document is already permanently attached to another refund case.',
        };
      }
      resolved.push(meta);
    }

    for (const meta of resolved) {
      meta.caseId = caseId;
      meta.storageReference = `vault://${storeId}/${caseId}/${meta.storagePath}`;
      this.index[meta.id] = meta;
    }
    if (resolved.length > 0) {
      this.persist();
    }
    return { ok: true, docs: resolved };
  }

  deleteStagedDocument(
    docId: string,
    storeId: string,
    paymentCompanyId: string
  ): { ok: true } | { ok: false; status: number; message: string } {
    const meta = this.index[docId];
    if (!meta) {
      return { ok: true };
    }
    if (meta.storeId !== storeId || meta.paymentCompanyId !== paymentCompanyId) {
      return { ok: false, status: 403, message: 'You cannot delete documents belonging to another store.' };
    }
    if (meta.caseId) {
      return {
        ok: false,
        status: 409,
        message: 'Documents attached to a submitted refund case cannot be deleted.',
      };
    }
    try {
      const fullPath = this.assertPath(path.join(this.docsDir, meta.storagePath));
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    } catch {
      // Ignore unlink failure if already missing
    }
    delete this.index[docId];
    this.persist();
    return { ok: true };
  }

  readDocumentBytes(
    docId: string
  ): { ok: true; meta: StoredDocumentMeta; buffer: Buffer } | { ok: false; status: number; message: string } {
    const meta = this.index[docId];
    if (!meta) {
      return {
        ok: false,
        status: 404,
        message: 'Document file is not stored on the server (this may be an older illustrative test record containing metadata only).',
      };
    }
    let fullPath: string;
    try {
      fullPath = this.assertPath(path.join(this.docsDir, meta.storagePath));
    } catch {
      return { ok: false, status: 400, message: 'Invalid document storage reference.' };
    }
    if (!fs.existsSync(fullPath)) {
      return {
        ok: false,
        status: 404,
        message: 'Stored document file could not be found on disk.',
      };
    }
    const buffer = fs.readFileSync(fullPath);
    return { ok: true, meta, buffer };
  }
}

export const documentStore = new DocumentStore(DOCS_DIR, false);
export const demoDocumentStore = new DocumentStore(DEMO_DOCS_DIR, true);
