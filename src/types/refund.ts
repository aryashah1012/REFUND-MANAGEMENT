/**
 * Shared domain types for PaySorter refund coordination platform.
 * Designed to be reused across Store Staff, PaySorter Support, and Bank Operations dashboards
 * backed by a single shared database.
 */

export type PlatformRole = 'store_staff' | 'support_agent' | 'bank_ops';

export type RefundStatus =
  | 'pending_review'
  | 'pending_info'
  | 'processing'
  | 'completed'
  | 'rejected';

export type PaymentRail =
  | 'bank_transfer'
  | 'instant_pay'
  | 'merchant_credit'
  | 'tokenized_card_rail';

export type DocumentCategory =
  | 'original_purchase_invoice'
  | 'payment_receipt'
  | 'return_receipt'
  | 'product_damage_evidence'
  | 'additional_supporting_document';

export type BankReviewStatus =
  | 'not_forwarded'
  | 'awaiting_acknowledgement'
  | 'under_review'
  | 'additional_info_requested'
  | 'approved'
  | 'rejected';

export type CreditTrackingStatus =
  | 'not_applicable'
  | 'awaiting_initiation'
  | 'refund_initiated'
  | 'awaiting_credit_confirmation'
  | 'credited'
  | 'credit_failed';

export interface StoreProfile {
  storeId: string;
  storeName: string;
  city: string;
  defaultStaffName: string;
  paymentCompanyId?: string;
}

export interface SupportOfficer {
  id: string;
  name: string;
  desk: string;
}

export interface RefundStatusEvent {
  id: string;
  timestamp: string;
  actorRole: PlatformRole;
  actorLabel: string;
  summary: string;
  action?: string;
  reference?: string;
}

export type DocumentVerificationStatus =
  | 'pending'
  | 'verified'
  | 'missing'
  | 'unclear'
  | 'inconsistent';

export type PaymentCompanySubRole = 'manager' | 'officer';

export interface RefundDocumentRef {
  id: string;
  fileName: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png';
  fileSizeBytes: number;
  uploadedAt: string;
  uploadedByRole: PlatformRole;
  uploadedByStaffName: string;
  storageReference: string;
  category?: DocumentCategory;
  verifiedBySupport?: boolean;
  verificationStatus?: DocumentVerificationStatus;
  verificationNote?: string;
  verifiedByOfficerId?: string;
  verifiedByName?: string;
  verifiedAt?: string;
  forwardedToBank?: boolean;
  forwardedToBankAt?: string;
  forwardedToBankBy?: string;
  hasStoredFile?: boolean;
  caseId?: string;
  storeId?: string;
  sha256?: string;
}

export interface InfoResponse {
  id: string;
  submittedAt: string; // ISO-8601
  submittedByStaffName: string;
  note: string;
  documents: RefundDocumentRef[];
  responseKey?: string;
}

export interface InternalNote {
  id: string;
  createdAt: string;
  authorName: string;
  authorId?: string;
  authorRole?: 'manager' | 'officer' | 'support_agent';
  content: string;
}

export interface ManagerAssignmentRecord {
  id: string;
  officerId: string;
  officerName: string;
  assignedAt: string;
  assignedByManager: string;
  previousOfficerId?: string;
  previousOfficerName?: string;
  isReassignment?: boolean;
}

export type OfficerUpdateKind =
  | 'note'
  | 'document_verification'
  | 'info_request'
  | 'bank_submission'
  | 'bank_response'
  | 'tracking_note'
  | 'manager_verification_submission';

export interface OfficerUpdateRecord {
  id: string;
  createdAt: string;
  officerId: string;
  officerName: string;
  kind: OfficerUpdateKind;
  summary: string;
  reference?: string;
}

export type FinalOutcomeStatus = 'approved' | 'rejected' | 'delayed' | 'completed';

export interface ManagerVerificationSubmission {
  submittedAt: string;
  officerId: string;
  officerName: string;
  summaryOfWork: string;
  bankResponseSnapshot?: {
    status: BankReviewStatus;
    decisionStatus?: 'pending' | 'approved' | 'rejected';
    responseCode?: string;
    rejectionReason?: string;
  };
  initiationSnapshot?: {
    initiated: boolean;
    refundTransactionReference?: string;
    initiationTimestamp?: string;
    initiatingInstitution?: string;
  };
  creditSnapshot?: {
    status: CreditTrackingStatus;
    creditedAmount?: number;
    confirmationRef?: string;
    delayOrFailureNote?: string;
  };
  status: 'pending_verification' | 'verified';
  verifiedAt?: string;
  verifiedByManager?: string;
  verificationOutcome?: FinalOutcomeStatus;
  verificationNotes?: string;
}

export interface FinalStoreCommunication {
  id: string;
  sentAt: string;
  sentByManager: string;
  outcomeStatus: FinalOutcomeStatus;
  message: string;
}

export interface ManagerActivityEvent {
  id: string;
  timestamp: string;
  action: 'assigned' | 'reassigned' | 'outcome_verified' | 'final_store_communication';
  managerName: string;
  summary: string;
  reference?: string;
}

export interface BankTracking {
  isSimulatedTestData: true;
  bankSubmissionTimestamp?: string;
  bankSubmissionReference?: string;
  forwardedDocumentIds: string[];
  forwardedByName?: string;
  bankAcknowledgementTimestamp?: string;
  bankReviewStatus: BankReviewStatus;
  decisionStatus?: 'pending' | 'approved' | 'rejected';
  approvalTimestamp?: string;
  rejectionTimestamp?: string;
  responseTimestamp?: string;
  rejectionReason?: string;
  bankResponseCode?: string; // Clearly labelled illustrative test code
  bankRequestedInformation?: string;
  decisionCommunicatedToStoreAt?: string;
  decisionCommunicatedBy?: string;
}

export interface RefundInitiationTracking {
  isSimulatedTestData: true;
  initiated: boolean;
  initiationTimestamp?: string;
  initiatingInstitution?: string;
  authorizedOperator?: string;
  refundTransactionReference?: string;
  refundAmount?: number;
  initiationStatus: 'awaiting_initiation' | 'initiated' | 'failed' | 'not_applicable';
}

export interface CreditTracking {
  isSimulatedTestData: true;
  status: CreditTrackingStatus;
  creditedAmount?: number;
  creditConfirmationTimestamp?: string;
  refundReferenceNumber?: string;
  paymentProviderConfirmationRef?: string;
  delayOrFailureNote?: string;
}

/**
 * Core refund record schema shared across all PaySorter roles.
 * Strictly excludes card numbers, CVVs, PINs, or raw payment credentials.
 */
export interface RefundRecord {
  caseId: string;
  transactionId: string;
  orderReference: string;
  purchaseDate?: string; // YYYY-MM-DD original transaction date
  storeBranchId: string;
  storeBranchName: string;
  paymentCompanyId?: string;
  bankId?: string;
  submittedByStaffName: string;
  refundAmount: number;
  currency: 'INR';
  paymentRail: PaymentRail;
  reasonCategory:
    | 'damaged_goods'
    | 'duplicate_charge'
    | 'order_cancelled'
    | 'item_returned'
    | 'billing_discrepancy';
  reasonSummary: string;
  submissionDate: string; // ISO-8601 timestamp
  lastUpdated: string; // ISO-8601 timestamp
  status: RefundStatus;
  requestedInformation?: string;
  requestedInfoFrom?: 'support_agent' | 'bank_ops';
  bankRequestedInformation?: string;
  settlementReference?: string;
  supportingDocuments?: RefundDocumentRef[];
  infoResponses?: InfoResponse[];
  assignedSupportOfficer?: string;
  assignedOfficerId?: string;
  assignedAt?: string;
  assignedByManager?: string;
  assignmentHistory?: ManagerAssignmentRecord[];
  officerUpdates?: OfficerUpdateRecord[];
  managerVerification?: ManagerVerificationSubmission;
  finalStoreCommunication?: FinalStoreCommunication;
  storeCommunicationHistory?: FinalStoreCommunication[];
  managerActivityHistory?: ManagerActivityEvent[];
  internalNotes?: InternalNote[];
  flagged?: boolean;
  flagReason?: string;
  flaggedAt?: string;
  flaggedBy?: string;
  bankTracking?: BankTracking;
  initiationTracking?: RefundInitiationTracking;
  creditTracking?: CreditTracking;
  submissionKey?: string;
  timeline: RefundStatusEvent[];
}

export interface SubmitInfoResponseInput {
  caseId: string;
  storeId: string;
  submittedByStaffName: string;
  note: string;
  documents: RefundDocumentRef[];
  responseKey: string;
}

export interface CreateRefundInput {
  transactionId: string;
  orderReference: string;
  purchaseDate: string; // YYYY-MM-DD
  refundAmount: number;
  paymentRail: PaymentRail;
  bankId: string;
  reasonCategory: RefundRecord['reasonCategory'];
  reasonSummary: string;
  store: StoreProfile;
  submittedByStaffName: string;
  supportingDocuments: RefundDocumentRef[];
  submissionKey: string;
}

export type RepositoryResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      code:
        | 'DUPLICATE_TRANSACTION'
        | 'DUPLICATE_SUBMISSION'
        | 'VALIDATION_ERROR'
        | 'FORBIDDEN';
      message: string;
      existingCaseId?: string;
      existingStoreId?: string;
      existingStoreName?: string;
    };

export interface RefundSummaryMetrics {
  totalRequests: number;
  pendingRequests: number;
  processingRequests: number;
  completedRefunds: number;
  rejectedRefunds: number;
  failedRefunds: number;
  delayedRefunds: number;
}

export type StoreStaffNavKey =
  | 'overview'
  | 'register'
  | 'all_requests'
  | 'pending_info'
  | 'history';

export type SupportNavKey =
  | 'overview'
  | 'cases'
  | 'evidence'
  | 'bank_tracking'
  | 'credit_tracking'
  | 'store_registrations';

export type ManagerNavKey =
  | 'overview'
  | 'incoming'
  | 'assign'
  | 'officer_updates'
  | 'verification'
  | 'communications'
  | 'activity_history'
  | 'store_registrations';

export type OfficerNavKey =
  | 'overview'
  | 'assigned_cases'
  | 'documents'
  | 'bank_coordination'
  | 'refund_tracking'
  | 'submit_verification';

export type StoreRegistrationStatus = 'pending_verification' | 'approved' | 'rejected';

export interface StoreReviewNote {
  id: string;
  createdAt: string;
  authorName: string;
  content: string;
}

export interface StoreRegistration {
  userId: string;
  storeId: string;
  storeName: string;
  paymentCompanyId: string;
  businessEmail: string;
  contactPerson: string;
  phoneNumber: string;
  registeredAt: string;
  registrationStatus: StoreRegistrationStatus;
  reviewedAt?: string;
  reviewedBy?: string;
  rejectionReason?: string;
  internalReviewNotes: StoreReviewNote[];
  isPreApprovedSeed?: boolean;
}

export const ROLE_PERMISSIONS = {
  store_staff: {
    canRegisterRefund: true,
    canViewStoreCases: true,
    canReviewAndForward: false,
    canApproveBankRequest: false,
    canRejectBankRequest: false,
    canInitiateRefund: false,
    canConfirmCredit: false,
  },
  support_agent: {
    canRegisterRefund: false,
    canViewStoreCases: true,
    canReviewAndForward: true,
    canApproveBankRequest: false,
    canRejectBankRequest: false,
    canInitiateRefund: false,
    canConfirmCredit: false,
  },
  bank_ops: {
    canRegisterRefund: false,
    canViewStoreCases: true,
    canReviewAndForward: false,
    canApproveBankRequest: true,
    canRejectBankRequest: true,
    canInitiateRefund: true,
    canConfirmCredit: true,
  },
} as const;
