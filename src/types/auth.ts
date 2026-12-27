import type { PlatformRole } from './refund';

export type PortalSlug = 'store' | 'payment-company' | 'bank';

export interface AuthUser {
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

export interface SafeOwnerPasskey {
  id: string;
  label: string;
  deviceType: string;
  backedUp: boolean;
  createdAt: string;
  lastUsedAt?: string;
}

export interface OwnerEnvStatus {
  ownerEmail: string;
  requiresFirstRunSetup: boolean;
  envPasswordConfigured: boolean;
  hasPasskeys: boolean;
  passkeyCount: number;
}

export interface OwnerWorkspaceOptions {
  stores: {
    storeId: string;
    storeName: string;
    storeCity: string;
    paymentCompanyId: string;
    paymentCompanyName: string;
  }[];
  paymentCompanies: { id: string; name: string; shortName: string }[];
  banks: { id: string; name: string; shortName: string }[];
}

export interface PortalEnvStatus {
  environment: 'test';
  requiresFirstRunSetup: boolean;
  envPasswordConfigured: boolean;
  emailProviderConfigured: boolean;
  sampleEmails: { email: string; label: string }[];
  unclaimedEmails?: string[];
}

export interface PortalMeta {
  slug: PortalSlug;
  role: PlatformRole;
  title: string;
  shortTitle: string;
  cardDescription: string;
  loginSubtitle: string;
  loginRoute: string;
  forgotRoute: string;
  dashboardRoute: string;
  buttonLabel: string;
  accentGradient: string;
  accentBgSoft: string;
  accentBorder: string;
  accentText: string;
  accentRing: string;
  iconBg: string;
}

export const PORTAL_CONFIG: Record<PortalSlug, PortalMeta> = {
  store: {
    slug: 'store',
    role: 'store_staff',
    title: 'Store Login',
    shortTitle: 'Store Staff Portal',
    cardDescription: 'Register, manage and track store refund requests.',
    loginSubtitle: 'Sign in with your assigned store staff account to manage branch refunds.',
    loginRoute: '/login/store',
    forgotRoute: '/forgot-password/store',
    dashboardRoute: '/portal/store',
    buttonLabel: 'Open Store Login',
    accentGradient: 'from-blue-600 to-indigo-600',
    accentBgSoft: 'bg-blue-50',
    accentBorder: 'border-blue-200/80',
    accentText: 'text-blue-700',
    accentRing: 'focus-visible:ring-blue-500',
    iconBg: 'bg-gradient-to-br from-blue-500 to-indigo-600 text-white',
  },
  'payment-company': {
    slug: 'payment-company',
    role: 'support_agent',
    title: 'Payment Company Login',
    shortTitle: 'PaySorter Support Portal',
    cardDescription: 'Review refund requests, coordinate with banks and monitor refund progress.',
    loginSubtitle: 'Sign in as a PaySorter Support officer to verify evidence and coordinate banks.',
    loginRoute: '/login/payment-company',
    forgotRoute: '/forgot-password/payment-company',
    dashboardRoute: '/portal/payment-company',
    buttonLabel: 'Open Payment Company Login',
    accentGradient: 'from-indigo-600 to-violet-600',
    accentBgSoft: 'bg-violet-50',
    accentBorder: 'border-violet-200/80',
    accentText: 'text-violet-700',
    accentRing: 'focus-visible:ring-violet-500',
    iconBg: 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white',
  },
  bank: {
    slug: 'bank',
    role: 'bank_ops',
    title: 'Bank Login',
    shortTitle: 'Bank Operations Portal',
    cardDescription: 'Review refund submissions, make bank decisions and manage refund processing.',
    loginSubtitle: 'Sign in as an authorized Bank Operations officer to process forwarded refunds.',
    loginRoute: '/login/bank',
    forgotRoute: '/forgot-password/bank',
    dashboardRoute: '/portal/bank',
    buttonLabel: 'Open Bank Login',
    accentGradient: 'from-teal-600 to-cyan-600',
    accentBgSoft: 'bg-teal-50',
    accentBorder: 'border-teal-200/80',
    accentText: 'text-teal-700',
    accentRing: 'focus-visible:ring-teal-500',
    iconBg: 'bg-gradient-to-br from-teal-500 to-cyan-600 text-white',
  },
};

export const ROLE_TO_PORTAL: Record<PlatformRole, PortalSlug> = {
  store_staff: 'store',
  support_agent: 'payment-company',
  bank_ops: 'bank',
};
