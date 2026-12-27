export type PortalSlug = 'store' | 'payment-company' | 'bank';

export type PlatformRole = 'store_staff' | 'support_agent' | 'bank_ops';

export type StoreRegistrationStatus = 'pending_verification' | 'approved' | 'rejected';

export interface StoreReviewNote {
  id: string;
  createdAt: string;
  authorName: string;
  content: string;
}

export interface AuthUserRecord {
  id: string;
  email: string;
  name: string;
  role: PlatformRole;
  portal: PortalSlug;
  storeId?: string;
  storeName?: string;
  storeCity?: string;
  paymentCompanyId?: string;
  phoneNumber?: string;
  registrationStatus?: StoreRegistrationStatus;
  registeredAt?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  rejectionReason?: string;
  internalReviewNotes?: StoreReviewNote[];
  desk?: string;
  bankId?: string;
  bankInstitution?: string;
  passwordSalt: string;
  passwordHash: string;
  passwordUpdatedAt: string;
  isOwner?: boolean;
}

export interface OwnerPasskeyRecord {
  id: string;
  publicKeyBase64Url: string;
  counter: number;
  deviceType: string;
  backedUp: boolean;
  transports?: string[];
  label: string;
  rpId: string;
  createdAt: string;
  lastUsedAt?: string;
}

export interface SafeOwnerPasskey {
  id: string;
  label: string;
  deviceType: string;
  backedUp: boolean;
  createdAt: string;
  lastUsedAt?: string;
}

export interface OwnerWorkspaceStoreOption {
  storeId: string;
  storeName: string;
  storeCity: string;
  paymentCompanyId: string;
  paymentCompanyName: string;
}

export interface OwnerWorkspaceOptions {
  stores: OwnerWorkspaceStoreOption[];
  paymentCompanies: { id: string; name: string; shortName: string }[];
  banks: { id: string; name: string; shortName: string }[];
}

export interface SafeStoreRegistration {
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

export interface SafeUserProfile {
  id: string;
  email: string;
  name: string;
  role: PlatformRole;
  portal: PortalSlug;
  storeId?: string;
  storeName?: string;
  storeCity?: string;
  paymentCompanyId?: string;
  paymentCompanyName?: string;
  paymentCompanyRole?: 'manager' | 'officer';
  officerId?: string;
  officerName?: string;
  desk?: string;
  bankId?: string;
  bankInstitution?: string;
  isOwner?: boolean;
  ownerEmail?: string;
  passkeyCount?: number;
  isDemo?: boolean;
}

export interface ServerSession {
  tokenHash: string;
  userId: string;
  role: PlatformRole;
  portal: PortalSlug;
  keepLoggedIn: boolean;
  createdAt: number;
  expiresAt: number;
  activeStoreId?: string;
  activePaymentCompanyId?: string;
  activeBankId?: string;
  paymentCompanyRole?: 'manager' | 'officer';
  officerId?: string;
  officerName?: string;
  isDemo?: boolean;
}

export interface OtpRecord {
  id: string;
  email: string;
  portal: PortalSlug;
  codeSalt: string;
  codeHash: string;
  createdAt: number;
  expiresAt: number;
  attempts: number;
  maxAttempts: number;
  used: boolean;
}

export interface ResetTokenRecord {
  tokenHash: string;
  userId: string;
  email: string;
  portal: PortalSlug;
  createdAt: number;
  expiresAt: number;
  used: boolean;
}

export const PORTAL_TO_ROLE: Record<PortalSlug, PlatformRole> = {
  store: 'store_staff',
  'payment-company': 'support_agent',
  bank: 'bank_ops',
};

export const ROLE_TO_PORTAL: Record<PlatformRole, PortalSlug> = {
  store_staff: 'store',
  support_agent: 'payment-company',
  bank_ops: 'bank',
};
