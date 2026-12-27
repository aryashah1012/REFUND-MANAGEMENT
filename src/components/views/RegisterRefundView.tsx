import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Loader2,
  Lock,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import type {
  DocumentCategory,
  PaymentRail,
  RefundDocumentRef,
  RefundRecord,
  StoreProfile,
  StoreStaffNavKey,
} from '../../types/refund';
import {
  DOCUMENT_CATEGORY_LABELS,
  MAX_DOCUMENTS_PER_REQUEST,
  deleteStagedDocument,
  formatCurrency,
  formatDateTime,
  formatFileSize,
  refundApi,
  refundRepository,
  uploadDocumentFile,
} from '../../services/refundRepository';
import {
  getBankById,
  getBanksForCompany,
  getPaymentCompanyById,
} from '../../data/entities';
import { StatusIndicator } from '../common/StatusIndicator';

interface RegisterRefundViewProps {
  activeStore: StoreProfile;
  onRefundCreated: (record: RefundRecord) => void;
  onInspectCase: (record: RefundRecord) => void;
  onNavigate: (nav: StoreStaffNavKey) => void;
}

function generateSubmissionKey(): string {
  return `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

interface DocumentSlotConfig {
  category: DocumentCategory;
  title: string;
  required: boolean;
  multiple: boolean;
  helperText: string;
}

const DOCUMENT_SLOTS: DocumentSlotConfig[] = [
  {
    category: 'original_purchase_invoice',
    title: 'Purchase Invoice',
    required: true,
    multiple: false,
    helperText: 'Original tax invoice or bill issued to the customer.',
  },
  {
    category: 'payment_receipt',
    title: 'Original Payment Receipt',
    required: true,
    multiple: false,
    helperText: 'POS slip, UPI/card receipt, or payment confirmation showing the transaction.',
  },
  {
    category: 'return_receipt',
    title: 'Return / Inspection Report',
    required: false,
    multiple: false,
    helperText: 'Return counter receipt or product inspection note, if applicable.',
  },
  {
    category: 'additional_supporting_document',
    title: 'Additional Supporting Evidence',
    required: false,
    multiple: true,
    helperText: 'Any extra proof such as damage photos, packaging images, or emails.',
  },
];

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-colors';

export function RegisterRefundView({
  activeStore,
  onRefundCreated,
  onInspectCase,
  onNavigate,
}: RegisterRefundViewProps) {
  const partnerBanks = useMemo(
    () => getBanksForCompany(activeStore.paymentCompanyId ?? 'PC-PAYSORTER-01'),
    [activeStore.paymentCompanyId]
  );
  const companyMeta = useMemo(
    () => getPaymentCompanyById(activeStore.paymentCompanyId ?? 'PC-PAYSORTER-01'),
    [activeStore.paymentCompanyId]
  );

  const [transactionId, setTransactionId] = useState('');
  const [orderReference, setOrderReference] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [paymentRail, setPaymentRail] = useState<PaymentRail>('tokenized_card_rail');
  const [bankId, setBankId] = useState<string>(() => partnerBanks[0]?.bankId ?? '');
  const [reasonCategory, setReasonCategory] =
    useState<RefundRecord['reasonCategory']>('item_returned');
  const [staffName, setStaffName] = useState(activeStore.defaultStaffName);
  const [reasonSummary, setReasonSummary] = useState('');
  const [invoiceDoc, setInvoiceDoc] = useState<RefundDocumentRef | null>(null);
  const [receiptDoc, setReceiptDoc] = useState<RefundDocumentRef | null>(null);
  const [returnReportDoc, setReturnReportDoc] = useState<RefundDocumentRef | null>(null);
  const [additionalDocs, setAdditionalDocs] = useState<RefundDocumentRef[]>([]);
  const [slotErrors, setSlotErrors] = useState<Partial<Record<DocumentCategory, string>>>({});
  const [uploadingSlots, setUploadingSlots] = useState<Partial<Record<DocumentCategory, number>>>({});
  const [missingMandatory, setMissingMandatory] = useState<{
    original_purchase_invoice?: boolean;
    payment_receipt?: boolean;
  }>({});

  const invoiceInputRef = useRef<HTMLInputElement | null>(null);
  const receiptInputRef = useRef<HTMLInputElement | null>(null);
  const returnReportInputRef = useRef<HTMLInputElement | null>(null);
  const additionalInputRef = useRef<HTMLInputElement | null>(null);
  const invoiceCardRef = useRef<HTMLDivElement | null>(null);
  const receiptCardRef = useRef<HTMLDivElement | null>(null);

  const [submissionKey, setSubmissionKey] = useState(generateSubmissionKey);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdRecord, setCreatedRecord] = useState<RefundRecord | null>(null);
  const todayStr = useMemo(() => getTodayDateString(), []);

  const allDocuments = useMemo(() => {
    const list: RefundDocumentRef[] = [];
    if (invoiceDoc) list.push(invoiceDoc);
    if (receiptDoc) list.push(receiptDoc);
    if (returnReportDoc) list.push(returnReportDoc);
    list.push(...additionalDocs);
    return list;
  }, [invoiceDoc, receiptDoc, returnReportDoc, additionalDocs]);

  const anySlotUploading = useMemo(
    () => Object.values(uploadingSlots).some((count) => (count ?? 0) > 0),
    [uploadingSlots]
  );

  useEffect(() => {
    setStaffName(activeStore.defaultStaffName);
    setBankId((prev) =>
      partnerBanks.some((b) => b.bankId === prev) ? prev : partnerBanks[0]?.bankId ?? ''
    );
    setErrorMsg(null);
  }, [activeStore.storeId, activeStore.defaultStaffName, partnerBanks]);

  const duplicateMatch = useMemo(() => {
    const trimmed = transactionId.trim();
    if (trimmed.length < 4) return undefined;
    return refundRepository.findByTransactionId(trimmed);
  }, [transactionId, createdRecord]);

  const clearFileInputs = () => {
    if (invoiceInputRef.current) invoiceInputRef.current.value = '';
    if (receiptInputRef.current) receiptInputRef.current.value = '';
    if (returnReportInputRef.current) returnReportInputRef.current.value = '';
    if (additionalInputRef.current) additionalInputRef.current.value = '';
  };

  const clearAllDocuments = (deleteStaged = false) => {
    if (deleteStaged) {
      for (const doc of allDocuments) {
        if (doc.hasStoredFile) {
          void deleteStagedDocument(doc.id);
        }
      }
    }
    setInvoiceDoc(null);
    setReceiptDoc(null);
    setReturnReportDoc(null);
    setAdditionalDocs([]);
    setSlotErrors({});
    setUploadingSlots({});
    setMissingMandatory({});
    clearFileInputs();
  };

  const handleReset = () => {
    setTransactionId('');
    setOrderReference('');
    setPurchaseDate('');
    setRefundAmount('');
    setPaymentRail('tokenized_card_rail');
    setBankId(partnerBanks[0]?.bankId ?? '');
    setReasonCategory('item_returned');
    setStaffName(activeStore.defaultStaffName);
    setReasonSummary('');
    clearAllDocuments(true);
    setSubmissionKey(generateSubmissionKey());
    setErrorMsg(null);
    setCreatedRecord(null);
  };

  const setSlotUploadingDelta = (category: DocumentCategory, delta: number) => {
    setUploadingSlots((prev) => {
      const nextCount = Math.max(0, (prev[category] ?? 0) + delta);
      const next = { ...prev };
      if (nextCount === 0) delete next[category];
      else next[category] = nextCount;
      return next;
    });
  };

  const handleSlotFileSelect = async (
    category: DocumentCategory,
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    event.target.value = '';
    setErrorMsg(null);
    setSlotErrors((prev) => {
      const next = { ...prev };
      delete next[category];
      return next;
    });

    const uploaderName = staffName.trim() || activeStore.defaultStaffName;

    if (category === 'additional_supporting_document') {
      const errors: string[] = [];
      const uploadedDocs: RefundDocumentRef[] = [];
      const baseCount =
        (invoiceDoc ? 1 : 0) + (receiptDoc ? 1 : 0) + (returnReportDoc ? 1 : 0);
      let currentAdditionalCount = additionalDocs.length;

      setSlotUploadingDelta(category, 1);
      try {
        for (const file of files) {
          if (baseCount + currentAdditionalCount >= MAX_DOCUMENTS_PER_REQUEST) {
            errors.push(
              `Maximum of ${MAX_DOCUMENTS_PER_REQUEST} documents allowed per refund request.`
            );
            break;
          }
          const duplicate = [...allDocuments, ...uploadedDocs].some(
            (d) =>
              d.fileName.toLowerCase() === file.name.trim().toLowerCase() &&
              d.fileSizeBytes === file.size
          );
          if (duplicate) {
            errors.push(`"${file.name}" is already attached.`);
            continue;
          }

          const uploaded = await uploadDocumentFile(file, category, {
            uploadedByStaffName: uploaderName,
          });
          if (!uploaded.ok) {
            errors.push(uploaded.message);
            continue;
          }
          uploadedDocs.push(uploaded.document);
          currentAdditionalCount += 1;
        }
      } finally {
        setSlotUploadingDelta(category, -1);
      }

      if (uploadedDocs.length > 0) {
        setAdditionalDocs((prev) => [...prev, ...uploadedDocs]);
      }
      if (errors.length > 0) {
        setSlotErrors((prev) => ({ ...prev, [category]: errors.join(' ') }));
      }
      return;
    }

    const file = files[0];
    const currentSlotDoc =
      category === 'original_purchase_invoice'
        ? invoiceDoc
        : category === 'payment_receipt'
          ? receiptDoc
          : returnReportDoc;
    const otherSlotsCount = allDocuments.length - (currentSlotDoc ? 1 : 0);

    if (otherSlotsCount + 1 > MAX_DOCUMENTS_PER_REQUEST) {
      setSlotErrors((prev) => ({
        ...prev,
        [category]: `Maximum of ${MAX_DOCUMENTS_PER_REQUEST} documents allowed per refund request. Remove an extra file first.`,
      }));
      return;
    }

    setSlotUploadingDelta(category, 1);
    try {
      const uploaded = await uploadDocumentFile(file, category, {
        uploadedByStaffName: uploaderName,
      });
      if (!uploaded.ok) {
        setSlotErrors((prev) => ({ ...prev, [category]: uploaded.message }));
        return;
      }

      // Delete the previously staged file only after the replacement upload succeeds
      if (currentSlotDoc?.hasStoredFile) {
        void deleteStagedDocument(currentSlotDoc.id);
      }

      if (category === 'original_purchase_invoice') {
        setInvoiceDoc(uploaded.document);
        setMissingMandatory((prev) => ({ ...prev, original_purchase_invoice: false }));
      } else if (category === 'payment_receipt') {
        setReceiptDoc(uploaded.document);
        setMissingMandatory((prev) => ({ ...prev, payment_receipt: false }));
      } else {
        setReturnReportDoc(uploaded.document);
      }
    } finally {
      setSlotUploadingDelta(category, -1);
    }
  };

  const handleRemoveSlotDocument = (category: DocumentCategory, docId?: string) => {
    setSlotErrors((prev) => {
      const next = { ...prev };
      delete next[category];
      return next;
    });
    if (category === 'original_purchase_invoice') {
      if (invoiceDoc?.hasStoredFile) void deleteStagedDocument(invoiceDoc.id);
      setInvoiceDoc(null);
      if (invoiceInputRef.current) invoiceInputRef.current.value = '';
    } else if (category === 'payment_receipt') {
      if (receiptDoc?.hasStoredFile) void deleteStagedDocument(receiptDoc.id);
      setReceiptDoc(null);
      if (receiptInputRef.current) receiptInputRef.current.value = '';
    } else if (category === 'return_receipt') {
      if (returnReportDoc?.hasStoredFile) void deleteStagedDocument(returnReportDoc.id);
      setReturnReportDoc(null);
      if (returnReportInputRef.current) returnReportInputRef.current.value = '';
    } else if (docId) {
      const target = additionalDocs.find((d) => d.id === docId);
      if (target?.hasStoredFile) void deleteStagedDocument(target.id);
      setAdditionalDocs((prev) => prev.filter((doc) => doc.id !== docId));
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitLockRef.current || isSubmitting) return;

    setErrorMsg(null);
    const parsedAmount = Number.parseFloat(refundAmount);

    if (!transactionId.trim() || !orderReference.trim()) {
      setErrorMsg('Transaction ID and Order Reference are required.');
      return;
    }
    if (!purchaseDate.trim()) {
      setErrorMsg('Purchase Date is required to verify the original transaction.');
      return;
    }
    if (purchaseDate > todayStr) {
      setErrorMsg('Purchase Date cannot be in the future.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('Enter a valid refund amount in rupees greater than ₹0.00.');
      return;
    }
    if (!staffName.trim()) {
      setErrorMsg('Enter the name of the store staff member registering this request.');
      return;
    }
    if (!reasonSummary.trim()) {
      setErrorMsg('Add brief case notes for PaySorter Support.');
      return;
    }
    if (!bankId) {
      setErrorMsg('Select the bank associated with the original customer payment.');
      return;
    }

    if (anySlotUploading) {
      setErrorMsg('Please wait for supporting document uploads to finish before submitting.');
      return;
    }

    // Mandatory supporting documents check
    const invoiceMissing = !invoiceDoc;
    const receiptMissing = !receiptDoc;
    if (invoiceMissing || receiptMissing) {
      setMissingMandatory({
        original_purchase_invoice: invoiceMissing,
        payment_receipt: receiptMissing,
      });
      setSlotErrors((prev) => ({
        ...prev,
        ...(invoiceMissing
          ? {
              original_purchase_invoice:
                'Purchase Invoice is required before submitting this refund request.',
            }
          : {}),
        ...(receiptMissing
          ? {
              payment_receipt:
                'Original Payment Receipt is required before submitting this refund request.',
            }
          : {}),
      }));
      const missingLabels: string[] = [];
      if (invoiceMissing) missingLabels.push('Purchase Invoice');
      if (receiptMissing) missingLabels.push('Original Payment Receipt');
      setErrorMsg(
        `Upload required supporting documents before submitting: ${missingLabels.join(' and ')}.`
      );
      const targetEl = invoiceMissing ? invoiceCardRef.current : receiptCardRef.current;
      targetEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);

    try {
      const result = await refundApi.submitRefund({
        transactionId,
        orderReference,
        purchaseDate,
        refundAmount: parsedAmount,
        paymentRail,
        bankId,
        reasonCategory,
        reasonSummary,
        store: activeStore,
        submittedByStaffName: staffName,
        supportingDocuments: allDocuments.map((doc) => ({
          ...doc,
          uploadedByStaffName: staffName.trim() || activeStore.defaultStaffName,
        })),
        submissionKey,
      });

      if (!result.ok) {
        setErrorMsg(result.message);
        return;
      }

      setCreatedRecord(result.data);
      onRefundCreated(result.data);
      setTransactionId('');
      setOrderReference('');
      setPurchaseDate('');
      setRefundAmount('');
      setReasonSummary('');
      clearAllDocuments();
      setSubmissionKey(generateSubmissionKey());
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => onNavigate('overview')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-700 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Overview</span>
        </button>

        <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900">
          Register New Refund
        </h2>
        <p className="text-sm text-slate-500">
          Submissions are assigned to{' '}
          <span className="font-semibold text-slate-800">{activeStore.storeName}</span>{' '}
          (<span className="font-mono text-indigo-700">{activeStore.storeId}</span>) and created as Pending Review. Never enter card numbers or CVVs.
        </p>
      </div>

      {createdRecord && (
        <div
          role="status"
          className="bg-gradient-to-br from-teal-50 via-emerald-50/70 to-white border border-teal-200 rounded-2xl p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl bg-teal-100 text-teal-700 inline-flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-semibold text-sm text-teal-950">
                  Refund request registered successfully
                </p>
                <p className="mt-0.5 text-xs text-teal-900/80">
                  {formatCurrency(createdRecord.refundAmount, createdRecord.currency)} recorded under {createdRecord.storeBranchName} ({createdRecord.storeBranchId}).
                  {createdRecord.supportingDocuments && createdRecord.supportingDocuments.length > 0 && (
                    <>
                      {' '}· {createdRecord.supportingDocuments.length} supporting{' '}
                      {createdRecord.supportingDocuments.length === 1 ? 'document' : 'documents'} linked.
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onInspectCase(createdRecord)}
                className="px-3.5 py-2 text-xs font-semibold text-teal-900 bg-white border border-teal-200 rounded-xl hover:bg-teal-50 transition-colors whitespace-nowrap"
              >
                View Case
              </button>
              <button
                type="button"
                onClick={() => onNavigate('all_requests')}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-teal-600 rounded-xl hover:bg-teal-700 transition-colors whitespace-nowrap"
              >
                All Requests
              </button>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-3 border-t border-teal-200/70 text-xs">
            <div>
              <dt className="text-teal-800/75 font-medium">Refund Case ID</dt>
              <dd className="mt-1 font-mono font-semibold text-teal-950">
                {createdRecord.caseId}
              </dd>
            </div>
            <div>
              <dt className="text-teal-800/75 font-medium">Original Payment Bank</dt>
              <dd className="mt-1 font-medium text-teal-950">
                {getBankById(createdRecord.bankId)?.shortName ?? createdRecord.bankId ?? '—'}{' '}
                <span className="font-mono text-[10px] text-teal-800">({createdRecord.bankId})</span>
              </dd>
            </div>
            <div>
              <dt className="text-teal-800/75 font-medium">Submission Timestamp</dt>
              <dd className="mt-1 font-mono text-teal-950 tabular-nums">
                {formatDateTime(createdRecord.submissionDate)}
              </dd>
            </div>
            <div>
              <dt className="text-teal-800/75 font-medium">Initial Status</dt>
              <dd className="mt-1">
                <StatusIndicator status={createdRecord.status} />
              </dd>
            </div>
          </dl>

          {createdRecord.supportingDocuments && createdRecord.supportingDocuments.length > 0 && (
            <div className="pt-3 border-t border-teal-200/70 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-800">
                Documents Linked to {createdRecord.caseId}
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {createdRecord.supportingDocuments.map((doc) => (
                  <li
                    key={doc.id}
                    className="flex items-center gap-2 rounded-lg bg-white/90 border border-teal-200/80 px-3 py-2 text-xs"
                  >
                    <FileText className="w-3.5 h-3.5 text-teal-600 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="font-semibold text-teal-950 truncate">{doc.fileName}</p>
                      <p className="text-[10px] text-teal-800">
                        {DOCUMENT_CATEGORY_LABELS[doc.category ?? 'additional_supporting_document']} ·{' '}
                        {formatFileSize(doc.fileSizeBytes)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="fintech-card rounded-2xl overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="h-1 w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600"
        />

        <div className="divide-y divide-slate-100">
          <div className="p-6 sm:p-7 space-y-5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Transaction Reference
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Duplicate Transaction IDs are automatically blocked across all PaySorter stores.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="reg-txn-id"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Transaction ID
                </label>
                <input
                  id="reg-txn-id"
                  type="text"
                  required
                  value={transactionId}
                  onChange={(e) => {
                    setTransactionId(e.target.value);
                    setErrorMsg(null);
                    setCreatedRecord(null);
                  }}
                  placeholder="e.g. TXN-98422015"
                  className={`${INPUT_CLASS} font-mono ${
                    duplicateMatch
                      ? 'border-amber-400 focus:border-amber-500 focus:ring-amber-100'
                      : ''
                  }`}
                />
                {duplicateMatch && (
                  <div className="mt-2 flex items-start gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200/80 rounded-lg px-2.5 py-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" aria-hidden="true" />
                    <span>
                      Already registered as{' '}
                      <strong className="font-mono">{duplicateMatch.caseId}</strong> under{' '}
                      <span className="font-mono">{duplicateMatch.storeBranchId}</span>.
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-order-ref"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Order Reference
                </label>
                <input
                  id="reg-order-ref"
                  type="text"
                  required
                  value={orderReference}
                  onChange={(e) => {
                    setOrderReference(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="e.g. ORD-552014"
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>

              <div>
                <label
                  htmlFor="reg-amount"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Refund Amount (INR)
                </label>
                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-indigo-600 pointer-events-none"
                  >
                    ₹
                  </span>
                  <input
                    id="reg-amount"
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={refundAmount}
                    onChange={(e) => {
                      setRefundAmount(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="0.00"
                    className={`${INPUT_CLASS} pl-8 font-mono tabular-nums`}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-purchase-date"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Purchase Date <span className="text-rose-600">*</span>
                </label>
                <input
                  id="reg-purchase-date"
                  type="date"
                  required
                  max={todayStr}
                  value={purchaseDate}
                  onChange={(e) => {
                    setPurchaseDate(e.target.value);
                    setErrorMsg(null);
                  }}
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label
                  htmlFor="reg-channel"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Original Payment Channel
                </label>
                <select
                  id="reg-channel"
                  value={paymentRail}
                  onChange={(e) => setPaymentRail(e.target.value as PaymentRail)}
                  className={INPUT_CLASS}
                >
                  <option value="tokenized_card_rail">Tokenized Card Rail</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="instant_pay">Instant Pay</option>
                  <option value="merchant_credit">Merchant Credit</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="reg-bank"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Original Payment Bank <span className="text-rose-600">*</span>
                </label>
                <select
                  id="reg-bank"
                  required
                  value={bankId}
                  onChange={(e) => {
                    setBankId(e.target.value);
                    setErrorMsg(null);
                  }}
                  className={INPUT_CLASS}
                >
                  {partnerBanks.map((bank) => (
                    <option key={bank.bankId} value={bank.bankId}>
                      {bank.name} · {bank.bankId}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500">
                  Partnered with {companyMeta?.shortName ?? activeStore.paymentCompanyId}. Refunds route strictly to this bank.
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-7 space-y-5">
            <h3 className="text-sm font-semibold text-slate-900">
              Store Attribution &amp; Refund Details
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="reg-branch"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Store Branch (Locked to Active Store)
                </label>
                <div className="relative">
                  <input
                    id="reg-branch"
                    type="text"
                    readOnly
                    value={`${activeStore.storeName} (${activeStore.storeId})`}
                    className="w-full pl-3.5 pr-9 py-2.5 text-sm font-medium bg-indigo-50/60 border border-indigo-200/70 rounded-xl text-indigo-950 cursor-default"
                  />
                  <Lock
                    className="w-3.5 h-3.5 text-indigo-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-staff"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Submitted By (Staff Name)
                </label>
                <input
                  id="reg-staff"
                  type="text"
                  required
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="reg-reason"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Reason Category
                </label>
                <select
                  id="reg-reason"
                  value={reasonCategory}
                  onChange={(e) =>
                    setReasonCategory(e.target.value as RefundRecord['reasonCategory'])
                  }
                  className={INPUT_CLASS}
                >
                  <option value="item_returned">Item Returned</option>
                  <option value="damaged_goods">Damaged Goods</option>
                  <option value="duplicate_charge">Duplicate Charge</option>
                  <option value="order_cancelled">Order Cancelled</option>
                  <option value="billing_discrepancy">Billing Discrepancy</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-summary"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Case Notes for PaySorter Support
              </label>
              <textarea
                id="reg-summary"
                rows={3}
                required
                value={reasonSummary}
                onChange={(e) => {
                  setReasonSummary(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="Describe the return verification or issue observed at the counter."
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="p-6 sm:p-7 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Supporting Documents{' '}
                  <span className="ml-1 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-rose-50 text-rose-700 border border-rose-200">
                    Required
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Both the <strong>Purchase Invoice</strong> and <strong>Original Payment Receipt</strong> are mandatory for every new refund submission. Allowed: PDF, JPG, JPEG, or PNG · Max 5 MB per file · Up to {MAX_DOCUMENTS_PER_REQUEST} files total. Do not upload card numbers, CVVs, or sensitive payment credentials.
                </p>
              </div>
              <span className="text-[11px] font-mono font-semibold text-slate-500 whitespace-nowrap shrink-0">
                {allDocuments.length}/{MAX_DOCUMENTS_PER_REQUEST} attached
              </span>
            </div>

            <div className="space-y-3.5">
              {DOCUMENT_SLOTS.map((slot) => {
                const inputId = `reg-doc-${slot.category}`;
                const inputRef =
                  slot.category === 'original_purchase_invoice'
                    ? invoiceInputRef
                    : slot.category === 'payment_receipt'
                      ? receiptInputRef
                      : slot.category === 'return_receipt'
                        ? returnReportInputRef
                        : additionalInputRef;
                const cardRef =
                  slot.category === 'original_purchase_invoice'
                    ? invoiceCardRef
                    : slot.category === 'payment_receipt'
                      ? receiptCardRef
                      : undefined;
                const slotDocs =
                  slot.category === 'original_purchase_invoice'
                    ? invoiceDoc
                      ? [invoiceDoc]
                      : []
                    : slot.category === 'payment_receipt'
                      ? receiptDoc
                        ? [receiptDoc]
                        : []
                      : slot.category === 'return_receipt'
                        ? returnReportDoc
                          ? [returnReportDoc]
                          : []
                        : additionalDocs;
                const isMissing =
                  (slot.category === 'original_purchase_invoice' &&
                    Boolean(missingMandatory.original_purchase_invoice) &&
                    !invoiceDoc) ||
                  (slot.category === 'payment_receipt' &&
                    Boolean(missingMandatory.payment_receipt) &&
                    !receiptDoc);
                const slotError = slotErrors[slot.category];
                const isUploading = Boolean(uploadingSlots[slot.category]);
                const hasError = isMissing || Boolean(slotError);

                return (
                  <div
                    key={slot.category}
                    ref={cardRef}
                    data-doc-slot={slot.category}
                    className={`rounded-xl border p-4 transition-colors ${
                      hasError
                        ? 'border-rose-400 bg-rose-50/45 ring-2 ring-rose-100'
                        : slotDocs.length > 0
                          ? 'border-teal-200 bg-teal-50/25'
                          : slot.required
                            ? 'border-dashed border-indigo-200 bg-indigo-50/25'
                            : 'border-dashed border-slate-200 bg-slate-50/45'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 border ${
                            hasError
                              ? 'bg-white border-rose-200 text-rose-600'
                              : slotDocs.length > 0
                                ? 'bg-white border-teal-200 text-teal-600'
                                : slot.required
                                  ? 'bg-white border-indigo-100 text-indigo-600'
                                  : 'bg-white border-slate-200 text-slate-500'
                          }`}
                        >
                          {isUploading ? (
                            <Loader2 className="w-4 h-4 animate-spin text-indigo-600" aria-hidden="true" />
                          ) : hasError ? (
                            <AlertCircle className="w-4 h-4" aria-hidden="true" />
                          ) : slotDocs.length > 0 ? (
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Upload className="w-4 h-4" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <label
                              htmlFor={inputId}
                              className="text-xs font-semibold text-slate-900 cursor-pointer"
                            >
                              {slot.title}
                            </label>
                            {slot.required ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 text-rose-700 border border-rose-200/80">
                                Required
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200/80">
                                Optional{slot.multiple ? ' · Multiple' : ''}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500 leading-relaxed">
                            {slot.helperText}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0">
                        <input
                          ref={inputRef}
                          id={inputId}
                          type="file"
                          disabled={isUploading}
                          multiple={slot.multiple}
                          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                          onChange={(e) => {
                            void handleSlotFileSelect(slot.category, e);
                          }}
                          className="sr-only"
                        />
                        <label
                          htmlFor={inputId}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                            isUploading
                              ? 'opacity-60 cursor-wait text-slate-500 bg-slate-50 border-slate-200'
                              : hasError
                                ? 'cursor-pointer text-rose-700 bg-white border-rose-300 hover:bg-rose-50'
                                : 'cursor-pointer text-indigo-700 bg-white border-indigo-200 hover:bg-indigo-50'
                          }`}
                        >
                          {isUploading ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                              <span>Uploading…</span>
                            </>
                          ) : slotDocs.length > 0 && !slot.multiple ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Replace File</span>
                            </>
                          ) : (
                            <>
                              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{slot.multiple ? 'Add Files' : 'Upload File'}</span>
                            </>
                          )}
                        </label>
                      </div>
                    </div>

                    {slotDocs.length > 0 && (
                      <ul
                        className="mt-3 space-y-2"
                        aria-label={`Uploaded files for ${slot.title}`}
                      >
                        {slotDocs.map((doc) => {
                          const isPdf = doc.mimeType === 'application/pdf';
                          return (
                            <li
                              key={doc.id}
                              className="flex items-center justify-between gap-3 px-3 py-2 bg-white border border-slate-200/90 rounded-lg"
                            >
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
                                  <p className="text-xs font-medium text-slate-900 truncate">
                                    {doc.fileName}
                                  </p>
                                  <p className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
                                    {isPdf ? 'PDF' : doc.mimeType.replace('image/', '').toUpperCase()} ·{' '}
                                    {formatFileSize(doc.fileSizeBytes)} · Uploaded by {doc.uploadedByStaffName} ·{' '}
                                    {formatDateTime(doc.uploadedAt)}
                                  </p>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleRemoveSlotDocument(slot.category, doc.id)}
                                aria-label={`Remove ${doc.fileName}`}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors shrink-0"
                              >
                                <X className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    {slotError && (
                      <p
                        role="alert"
                        className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-rose-700"
                      >
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{slotError}</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mx-6 sm:mx-7 my-4 flex items-start gap-2 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="px-6 sm:px-7 py-4 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              New requests enter Pending Review. Store Staff cannot approve or complete refunds.
            </p>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
              >
                Clear
              </button>
              <button
                type="submit"
                disabled={isSubmitting || anySlotUploading || Boolean(duplicateMatch)}
                className="fintech-btn-primary px-5 py-2.5 text-xs font-semibold text-white rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                {anySlotUploading
                  ? 'Uploading files…'
                  : isSubmitting
                    ? 'Submitting…'
                    : 'Register New Refund'}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
