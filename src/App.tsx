import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  clearRefundCache,
  computeRefundMetrics,
  deriveOverallRefundStatus,
  isBankRejected,
  refundApi,
} from './services/refundRepository';
import { apiRequest } from './services/apiClient';
import { SUPPORT_OFFICERS } from './data/stores';
import { PORTAL_CONFIG, type AuthUser, type OwnerWorkspaceOptions, type PortalSlug } from './types/auth';
import type {
  CreditTrackingStatus,
  DocumentVerificationStatus,
  FinalOutcomeStatus,
  ManagerNavKey,
  OfficerNavKey,
  PaymentCompanySubRole,
  RefundRecord,
  StoreProfile,
  StoreRegistration,
  StoreStaffNavKey,
} from './types/refund';
import { PortalLandingPage } from './components/auth/PortalLandingPage';
import { PortalLoginPage } from './components/auth/PortalLoginPage';
import { ForgotPasswordPage } from './components/auth/ForgotPasswordPage';
import { StoreRegistrationPage } from './components/auth/StoreRegistrationPage';
import { AccessDeniedView } from './components/auth/AccessDeniedView';
import { Sidebar } from './components/layout/Sidebar';
import { TopHeader } from './components/layout/TopHeader';
import { CaseDetailDrawer } from './components/common/CaseDetailDrawer';
import { OverviewView } from './components/views/OverviewView';
import { RefundListView } from './components/views/RefundListView';
import { PendingInfoView } from './components/views/PendingInfoView';
import { RegisterRefundView } from './components/views/RegisterRefundView';
import { StoreRegistrationsView } from './components/support/StoreRegistrationsView';
import { PaymentCompanyPortalSelector } from './components/payment-company/PaymentCompanyPortalSelector';
import { PaymentCompanyDevBar } from './components/payment-company/PaymentCompanyDevBar';
import { ManagerSidebar } from './components/manager/ManagerSidebar';
import { ManagerHeader } from './components/manager/ManagerHeader';
import { ManagerOverviewView } from './components/manager/ManagerOverviewView';
import { ManagerIncomingView } from './components/manager/ManagerIncomingView';
import { ManagerAssignView } from './components/manager/ManagerAssignView';
import { ManagerUpdatesView } from './components/manager/ManagerUpdatesView';
import { ManagerVerificationView } from './components/manager/ManagerVerificationView';
import { ManagerCommunicationsView } from './components/manager/ManagerCommunicationsView';
import { ManagerActivityHistoryView } from './components/manager/ManagerActivityHistoryView';
import { ManagerCaseDrawer } from './components/manager/ManagerCaseDrawer';
import { OfficerSidebar } from './components/officer/OfficerSidebar';
import { OfficerHeader } from './components/officer/OfficerHeader';
import { OfficerOverviewView } from './components/officer/OfficerOverviewView';
import { OfficerAssignedCasesView } from './components/officer/OfficerAssignedCasesView';
import { OfficerDocumentsView } from './components/officer/OfficerDocumentsView';
import { OfficerBankCoordinationView } from './components/officer/OfficerBankCoordinationView';
import { OfficerRefundTrackingView } from './components/officer/OfficerRefundTrackingView';
import { OfficerSubmitVerificationView } from './components/officer/OfficerSubmitVerificationView';
import { OfficerCaseDrawer, type OfficerDrawerTab } from './components/officer/OfficerCaseDrawer';
import { BankSidebar, type BankNavKey } from './components/bank/BankSidebar';
import { BankHeader } from './components/bank/BankHeader';
import { BankOverviewView } from './components/bank/BankOverviewView';
import { BankQueueView } from './components/bank/BankQueueView';
import { BankCaseDrawer } from './components/bank/BankCaseDrawer';
import { DeveloperPortalSelector } from './components/dev/DeveloperPortalSelector';
import { DevPreviewBar } from './components/dev/DevPreviewBar';
import { DemoPortalSelector } from './components/demo/DemoPortalSelector';
import { DemoModeBar } from './components/demo/DemoModeBar';

type ParsedRoute =
  | { kind: 'landing' }
  | { kind: 'demo' }
  | { kind: 'demo_pc_selector' }
  | { kind: 'dev' }
  | { kind: 'login'; portal: PortalSlug }
  | { kind: 'forgot'; portal: PortalSlug }
  | { kind: 'register_store' }
  | { kind: 'portal'; portal: PortalSlug };

function parsePathname(pathname: string): ParsedRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/demo') return { kind: 'demo' };
  if (clean === '/demo/payment-company') return { kind: 'demo_pc_selector' };
  if (clean === '/dev') return { kind: 'dev' };
  if (clean === '/register/store') return { kind: 'register_store' };
  if (clean === '/login/store') return { kind: 'login', portal: 'store' };
  if (clean === '/login/payment-company') return { kind: 'login', portal: 'payment-company' };
  if (clean === '/login/bank') return { kind: 'login', portal: 'bank' };
  if (clean === '/forgot-password/store') return { kind: 'forgot', portal: 'store' };
  if (clean === '/forgot-password/payment-company') return { kind: 'forgot', portal: 'payment-company' };
  if (clean === '/forgot-password/bank') return { kind: 'forgot', portal: 'bank' };
  if (clean === '/portal/store' || clean.startsWith('/portal/store/')) {
    return { kind: 'portal', portal: 'store' };
  }
  if (clean === '/portal/payment-company' || clean.startsWith('/portal/payment-company/')) {
    return { kind: 'portal', portal: 'payment-company' };
  }
  if (clean === '/portal/bank' || clean.startsWith('/portal/bank/')) {
    return { kind: 'portal', portal: 'bank' };
  }
  return { kind: 'landing' };
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);
  const [authChecked, setAuthChecked] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [records, setRecords] = useState<RefundRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  // Store Staff UI state
  const [storeNav, setStoreNav] = useState<StoreStaffNavKey>('overview');
  const [storeMobileOpen, setStoreMobileOpen] = useState(false);
  const [selectedStoreCase, setSelectedStoreCase] = useState<RefundRecord | null>(null);

  // PaySorter Payment Company split UI state (Manager & Supporting Officer)
  const [pcSubRole, setPcSubRole] = useState<PaymentCompanySubRole | null>(null);
  const [activeOfficerId, setActiveOfficerId] = useState<string>(SUPPORT_OFFICERS[0].id);
  const [managerNav, setManagerNav] = useState<ManagerNavKey>('overview');
  const [managerMobileOpen, setManagerMobileOpen] = useState(false);
  const [selectedManagerCase, setSelectedManagerCase] = useState<RefundRecord | null>(null);
  const [officerNav, setOfficerNav] = useState<OfficerNavKey>('overview');
  const [officerMobileOpen, setOfficerMobileOpen] = useState(false);
  const [selectedOfficerCase, setSelectedOfficerCase] = useState<RefundRecord | null>(null);
  const [officerDrawerTab, setOfficerDrawerTab] = useState<OfficerDrawerTab>('review');
  const [pcEnteringRole, setPcEnteringRole] = useState<PaymentCompanySubRole | null>(null);
  const [pcError, setPcError] = useState<string | null>(null);
  const [storeRegistrations, setStoreRegistrations] = useState<StoreRegistration[]>([]);
  const [registrationsLoading, setRegistrationsLoading] = useState(false);

  // Bank Operations UI state
  const [bankNav, setBankNav] = useState<BankNavKey>('overview');
  const [bankMobileOpen, setBankMobileOpen] = useState(false);
  const [selectedBankCase, setSelectedBankCase] = useState<RefundRecord | null>(null);

  // Interactive Demo Mode state (isolated sandbox, enabled in dev & production)
  const [demoOptions, setDemoOptions] = useState<OwnerWorkspaceOptions | null>(null);
  const [demoStoreId, setDemoStoreId] = useState('');
  const [demoCompanyId, setDemoCompanyId] = useState('');
  const [demoBankId, setDemoBankId] = useState('');
  const [demoOfficerId, setDemoOfficerId] = useState<string>(SUPPORT_OFFICERS[0].id);
  const [demoEnteringPortal, setDemoEnteringPortal] = useState<PortalSlug | null>(null);
  const [demoEnteringRole, setDemoEnteringRole] = useState<PaymentCompanySubRole | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [demoSwitchingEntity, setDemoSwitchingEntity] = useState(false);
  const [demoResetting, setDemoResetting] = useState(false);

  // Temporary Developer Preview state (only active when backend enables DEV_PREVIEW_MODE)
  const [devPreviewEnabled, setDevPreviewEnabled] = useState(false);
  const [devOptions, setDevOptions] = useState<OwnerWorkspaceOptions | null>(null);
  const [devStoreId, setDevStoreId] = useState('');
  const [devCompanyId, setDevCompanyId] = useState('');
  const [devBankId, setDevBankId] = useState('');
  const [devEnteringPortal, setDevEnteringPortal] = useState<PortalSlug | null>(null);
  const [devError, setDevError] = useState<string | null>(null);
  const [devSwitchingEntity, setDevSwitchingEntity] = useState(false);
  const [portalRecordsCache, setPortalRecordsCache] = useState<Record<string, RefundRecord[]>>({});

  const navigate = useCallback((nextPath: string, replace = false) => {
    if (window.location.pathname !== nextPath) {
      if (replace) {
        window.history.replaceState(null, '', nextPath);
      } else {
        window.history.pushState(null, '', nextPath);
      }
    }
    setPathname(nextPath);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  // Listen to browser back/forward navigation
  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Check Developer Preview status, Demo options, and active HttpOnly cookie session on startup
  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<{
        ok: boolean;
        enabled?: boolean;
        options?: OwnerWorkspaceOptions;
      }>('/api/dev-preview/status'),
      apiRequest<{
        ok: boolean;
        options?: OwnerWorkspaceOptions;
      }>('/api/demo/options'),
      apiRequest<{ ok: boolean; authenticated?: boolean; user?: AuthUser }>('/api/auth/me'),
    ])
      .then(([devRes, demoRes, authRes]) => {
        if (!active) return;
        if (devRes.ok && devRes.data.enabled) {
          setDevPreviewEnabled(true);
          if (devRes.data.options) {
            setDevOptions(devRes.data.options);
            setDevStoreId(devRes.data.options.stores[0]?.storeId ?? '');
            setDevCompanyId(devRes.data.options.paymentCompanies[0]?.id ?? '');
            setDevBankId(devRes.data.options.banks[0]?.id ?? '');
          }
        } else {
          setDevPreviewEnabled(false);
        }
        if (demoRes.ok && demoRes.data.options) {
          setDemoOptions(demoRes.data.options);
          setDemoStoreId(demoRes.data.options.stores[0]?.storeId ?? '');
          setDemoCompanyId(demoRes.data.options.paymentCompanies[0]?.id ?? '');
          setDemoBankId(demoRes.data.options.banks[0]?.id ?? '');
        }
        if (authRes.ok && authRes.data.authenticated && authRes.data.user) {
          const loadedUser = authRes.data.user;
          setCurrentUser(loadedUser);
          if (loadedUser.portal === 'payment-company') {
            if (loadedUser.paymentCompanyRole === 'manager' || loadedUser.paymentCompanyRole === 'officer') {
              setPcSubRole(loadedUser.paymentCompanyRole);
            }
            if (loadedUser.officerId) {
              if (loadedUser.isDemo) {
                setDemoOfficerId(loadedUser.officerId);
              } else {
                setActiveOfficerId(loadedUser.officerId);
              }
            }
          }
          if (loadedUser.isDemo) {
            if (loadedUser.storeId) setDemoStoreId(loadedUser.storeId);
            if (loadedUser.paymentCompanyId) setDemoCompanyId(loadedUser.paymentCompanyId);
            if (loadedUser.bankId) setDemoBankId(loadedUser.bankId);
          }
        } else {
          setCurrentUser(null);
        }
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const getCacheKeyForUser = useCallback((user: AuthUser): string => {
    const scope = user.isDemo ? 'demo' : 'real';
    if (user.portal === 'store') return `${scope}:store:${user.storeId ?? ''}`;
    if (user.portal === 'payment-company') {
      const subRole = user.paymentCompanyRole ?? 'default';
      const off = user.officerId ?? '';
      return `${scope}:payment-company:${user.paymentCompanyId ?? ''}:${subRole}:${off}`;
    }
    return `${scope}:bank:${user.bankId ?? ''}`;
  }, []);

  // Fetch central shared refund records whenever a user signs in or switches entity
  const refreshRecords = useCallback(async () => {
    setDataLoading(true);
    const res = await refundApi.fetchRefunds();
    if (res.status === 401) {
      setCurrentUser(null);
      if (!devPreviewEnabled) {
        clearRefundCache();
        setRecords([]);
        navigate('/', true);
      }
    } else if (res.ok) {
      setRecords(res.data);
      if (currentUser) {
        const key = getCacheKeyForUser(currentUser);
        setPortalRecordsCache((prev) => ({ ...prev, [key]: res.data }));
      }
    }
    setDataLoading(false);
  }, [navigate, devPreviewEnabled, currentUser, getCacheKeyForUser]);

  const refreshStoreRegistrations = useCallback(async () => {
    setRegistrationsLoading(true);
    const res = await apiRequest<{ ok: boolean; data?: StoreRegistration[] }>(
      '/api/store-registrations'
    );
    if (res.ok && res.data.ok && Array.isArray(res.data.data)) {
      setStoreRegistrations(res.data.data);
    }
    setRegistrationsLoading(false);
  }, []);

  useEffect(() => {
    if (!currentUser) {
      if (!devPreviewEnabled) {
        clearRefundCache();
        setRecords([]);
        setStoreRegistrations([]);
      }
      return;
    }
    // Hydrate instantly from cached snapshot if revisiting this portal/entity
    const cacheKey = getCacheKeyForUser(currentUser);
    if (portalRecordsCache[cacheKey]) {
      setRecords(portalRecordsCache[cacheKey]);
    }
    refreshRecords();
    if (currentUser.role === 'support_agent' && !currentUser.isDemo) {
      refreshStoreRegistrations();
    } else if (currentUser.isDemo) {
      setStoreRegistrations([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    currentUser?.id,
    currentUser?.isDemo,
    currentUser?.role,
    currentUser?.storeId,
    currentUser?.paymentCompanyId,
    currentUser?.paymentCompanyRole,
    currentUser?.officerId,
    currentUser?.bankId,
  ]);

  const enterDevPreview = useCallback(
    async (
      portal: PortalSlug,
      overrides?: {
        storeId?: string;
        paymentCompanyId?: string;
        bankId?: string;
        paymentCompanyRole?: PaymentCompanySubRole;
        officerId?: string;
        officerName?: string;
        showPcSelector?: boolean;
      }
    ): Promise<boolean> => {
      setDevError(null);
      setPcError(null);
      if (overrides?.paymentCompanyRole) {
        setPcEnteringRole(overrides.paymentCompanyRole);
      }
      setDevEnteringPortal(portal);
      if (overrides) {
        setDevSwitchingEntity(true);
      }
      const storeId = overrides?.storeId ?? (devStoreId || undefined);
      const paymentCompanyId = overrides?.paymentCompanyId ?? (devCompanyId || undefined);
      const bankId = overrides?.bankId ?? (devBankId || undefined);
      const paymentCompanyRole =
        portal === 'payment-company'
          ? overrides?.paymentCompanyRole ?? pcSubRole ?? 'manager'
          : undefined;
      const targetOfficerId =
        portal === 'payment-company' && paymentCompanyRole === 'officer'
          ? overrides?.officerId ?? activeOfficerId
          : undefined;
      const targetOfficerObj = targetOfficerId
        ? SUPPORT_OFFICERS.find((o) => o.id === targetOfficerId) ?? SUPPORT_OFFICERS[0]
        : undefined;

      try {
        const res = await apiRequest<{ ok: boolean; user?: AuthUser; message?: string }>(
          '/api/dev-preview/enter',
          {
            method: 'POST',
            body: JSON.stringify({
              portal,
              storeId,
              paymentCompanyId,
              bankId,
              paymentCompanyRole,
              officerId: targetOfficerObj?.id,
              officerName: targetOfficerObj?.name,
            }),
          }
        );
        if (!res.ok || !res.data.ok || !res.data.user) {
          const msg = res.data.message ?? 'Could not open preview portal.';
          setDevError(msg);
          setPcError(msg);
          return false;
        }
        const nextUser = res.data.user;
        if (nextUser.storeId && portal === 'store') setDevStoreId(nextUser.storeId);
        if (nextUser.paymentCompanyId && portal === 'payment-company') {
          setDevCompanyId(nextUser.paymentCompanyId);
        }
        if (nextUser.bankId && portal === 'bank') setDevBankId(nextUser.bankId);
        if (portal === 'payment-company') {
          if (overrides?.showPcSelector) {
            setPcSubRole(null);
          } else if (overrides?.paymentCompanyRole) {
            setPcSubRole(overrides.paymentCompanyRole);
          } else if (nextUser.paymentCompanyRole === 'manager' || nextUser.paymentCompanyRole === 'officer') {
            setPcSubRole(nextUser.paymentCompanyRole);
          }
          if (targetOfficerObj) {
            setActiveOfficerId(targetOfficerObj.id);
          }
        }
        setCurrentUser(nextUser);
        setSelectedStoreCase(null);
        setSelectedManagerCase(null);
        setSelectedOfficerCase(null);
        setSelectedBankCase(null);
        navigate(PORTAL_CONFIG[portal].dashboardRoute, false);
        return true;
      } catch {
        const msg = 'Unable to reach server to open preview portal.';
        setDevError(msg);
        setPcError(msg);
        return false;
      } finally {
        setDevEnteringPortal(null);
        setPcEnteringRole(null);
        setDevSwitchingEntity(false);
      }
    },
    [devStoreId, devCompanyId, devBankId, pcSubRole, activeOfficerId, navigate]
  );

  const enterDemoPortal = useCallback(
    async (
      portal: PortalSlug,
      overrides?: {
        storeId?: string;
        paymentCompanyId?: string;
        bankId?: string;
        paymentCompanyRole?: PaymentCompanySubRole;
        officerId?: string;
        officerName?: string;
      }
    ): Promise<boolean> => {
      setDemoError(null);
      setPcError(null);
      if (overrides?.paymentCompanyRole) {
        setDemoEnteringRole(overrides.paymentCompanyRole);
      }
      setDemoEnteringPortal(portal);
      if (overrides) {
        setDemoSwitchingEntity(true);
      }
      const storeId = overrides?.storeId ?? (demoStoreId || undefined);
      const paymentCompanyId = overrides?.paymentCompanyId ?? (demoCompanyId || undefined);
      const bankId = overrides?.bankId ?? (demoBankId || undefined);
      const paymentCompanyRole =
        portal === 'payment-company'
          ? overrides?.paymentCompanyRole ?? pcSubRole ?? 'manager'
          : undefined;
      const targetOfficerId =
        portal === 'payment-company' && paymentCompanyRole === 'officer'
          ? overrides?.officerId ?? demoOfficerId
          : undefined;
      const targetOfficerObj = targetOfficerId
        ? SUPPORT_OFFICERS.find((o) => o.id === targetOfficerId) ?? SUPPORT_OFFICERS[0]
        : undefined;

      try {
        const res = await apiRequest<{ ok: boolean; user?: AuthUser; message?: string }>(
          '/api/demo/enter',
          {
            method: 'POST',
            body: JSON.stringify({
              portal,
              storeId,
              paymentCompanyId,
              bankId,
              paymentCompanyRole,
              officerId: targetOfficerObj?.id,
              officerName: targetOfficerObj?.name,
            }),
          }
        );
        if (!res.ok || !res.data.ok || !res.data.user) {
          const msg = res.data.message ?? 'Could not open demo portal.';
          setDemoError(msg);
          setPcError(msg);
          return false;
        }
        const nextUser = res.data.user;
        if (nextUser.storeId && portal === 'store') setDemoStoreId(nextUser.storeId);
        if (nextUser.paymentCompanyId && portal === 'payment-company') {
          setDemoCompanyId(nextUser.paymentCompanyId);
        }
        if (nextUser.bankId && portal === 'bank') setDemoBankId(nextUser.bankId);
        if (portal === 'payment-company') {
          if (overrides?.paymentCompanyRole) {
            setPcSubRole(overrides.paymentCompanyRole);
          } else if (nextUser.paymentCompanyRole === 'manager' || nextUser.paymentCompanyRole === 'officer') {
            setPcSubRole(nextUser.paymentCompanyRole);
          }
          if (targetOfficerObj) {
            setDemoOfficerId(targetOfficerObj.id);
          }
        }
        setCurrentUser(nextUser);
        setSelectedStoreCase(null);
        setSelectedManagerCase(null);
        setSelectedOfficerCase(null);
        setSelectedBankCase(null);
        navigate(PORTAL_CONFIG[portal].dashboardRoute, false);
        return true;
      } catch {
        const msg = 'Unable to reach server to open demo portal.';
        setDemoError(msg);
        setPcError(msg);
        return false;
      } finally {
        setDemoEnteringPortal(null);
        setDemoEnteringRole(null);
        setDemoSwitchingEntity(false);
      }
    },
    [demoStoreId, demoCompanyId, demoBankId, pcSubRole, demoOfficerId, navigate]
  );

  const handleResetDemo = useCallback(async () => {
    setDemoResetting(true);
    try {
      const res = await apiRequest<{ ok: boolean; data?: RefundRecord[] }>('/api/demo/reset', {
        method: 'POST',
      });
      if (res.ok && res.data.ok && Array.isArray(res.data.data)) {
        clearRefundCache();
        setPortalRecordsCache((prev) => {
          const next: Record<string, RefundRecord[]> = {};
          for (const [key, value] of Object.entries(prev)) {
            if (!key.startsWith('demo:')) next[key] = value;
          }
          return next;
        });
        setRecords(res.data.data);
        setSelectedStoreCase(null);
        setSelectedManagerCase(null);
        setSelectedOfficerCase(null);
        setSelectedBankCase(null);
      }
    } finally {
      setDemoResetting(false);
    }
  }, []);

  const handleSwitchPortal = useCallback(() => {
    setDevError(null);
    setDemoError(null);
    setPcError(null);
    setStoreMobileOpen(false);
    setManagerMobileOpen(false);
    setOfficerMobileOpen(false);
    setBankMobileOpen(false);
    if (currentUser?.isDemo) {
      navigate('/demo');
    } else if (devPreviewEnabled) {
      navigate('/dev');
    } else {
      navigate('/');
    }
  }, [currentUser?.isDemo, devPreviewEnabled, navigate]);

  const route = useMemo(() => parsePathname(pathname), [pathname]);

  // Redirect unauthenticated users away from protected portals to the respective login page
  useEffect(() => {
    if (!authChecked) return;
    if (route.kind === 'portal' && !currentUser && !devPreviewEnabled) {
      navigate(PORTAL_CONFIG[route.portal].loginRoute, true);
    }
  }, [authChecked, devPreviewEnabled, currentUser, route, navigate]);

  // Redirect authenticated REAL users visiting "/" or their login/registration pages straight into their dashboard
  useEffect(() => {
    if (!authChecked || !currentUser || currentUser.isDemo || devPreviewEnabled) return;
    if (
      route.kind === 'landing' ||
      route.kind === 'login' ||
      route.kind === 'forgot' ||
      route.kind === 'register_store'
    ) {
      navigate(PORTAL_CONFIG[currentUser.portal].dashboardRoute, true);
    }
  }, [authChecked, currentUser, devPreviewEnabled, route, navigate]);

  // In Developer Preview mode, auto-enter when visiting /portal/:portal directly without matching session
  useEffect(() => {
    if (!authChecked || !devPreviewEnabled || route.kind !== 'portal') return;
    if (devEnteringPortal || demoEnteringPortal) return;
    if (currentUser?.isDemo) return;
    if (route.portal === 'payment-company' && !pcSubRole) return;
    if (!currentUser || currentUser.portal !== route.portal) {
      void enterDevPreview(route.portal);
    }
  }, [
    authChecked,
    devPreviewEnabled,
    route,
    currentUser,
    devEnteringPortal,
    demoEnteringPortal,
    pcSubRole,
    enterDevPreview,
  ]);

  const handleAuthenticated = useCallback(
    (user: AuthUser) => {
      setCurrentUser(user);
      setStoreNav('overview');
      setManagerNav('overview');
      setOfficerNav('overview');
      setBankNav('overview');
      setSelectedStoreCase(null);
      setSelectedManagerCase(null);
      setSelectedOfficerCase(null);
      setSelectedBankCase(null);
      if (user.portal === 'payment-company') {
        setPcSubRole(user.paymentCompanyRole ?? 'manager');
        if (user.officerId) setActiveOfficerId(user.officerId);
      }
      navigate(PORTAL_CONFIG[user.portal].dashboardRoute, true);
    },
    [navigate]
  );

  const handleLogout = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    setCurrentUser(null);
    clearRefundCache();
    setPortalRecordsCache({});
    setRecords([]);
    setSelectedStoreCase(null);
    setSelectedManagerCase(null);
    setSelectedOfficerCase(null);
    setSelectedBankCase(null);
    setPcSubRole(null);
    navigate('/', true);
  }, [navigate]);

  const syncUpdatedRecord = useCallback(
    (updated: RefundRecord) => {
      setRecords((prev) => {
        const idx = prev.findIndex((r) => r.caseId === updated.caseId);
        const next = idx === -1 ? [updated, ...prev] : prev.map((r) => (r.caseId === updated.caseId ? updated : r));
        const sorted = [...next].sort(
          (a, b) => new Date(b.submissionDate).getTime() - new Date(a.submissionDate).getTime()
        );
        if (currentUser) {
          const key = getCacheKeyForUser(currentUser);
          setPortalRecordsCache((cachePrev) => ({ ...cachePrev, [key]: sorted }));
        }
        return sorted;
      });
      setSelectedStoreCase((prev) => (prev?.caseId === updated.caseId ? updated : prev));
      setSelectedManagerCase((prev) => (prev?.caseId === updated.caseId ? updated : prev));
      setSelectedOfficerCase((prev) => (prev?.caseId === updated.caseId ? updated : prev));
      setSelectedBankCase((prev) => (prev?.caseId === updated.caseId ? updated : prev));
    },
    [currentUser, getCacheKeyForUser]
  );

  // Payment Company Manager & Supporting Officer handlers (strictly RBAC-enforced server-side)
  const handleAssignOfficer = useCallback(
    async (
      caseId: string,
      officerName: string,
      officerId?: string
    ): Promise<{ ok: boolean; message?: string }> => {
      const res = await refundApi.assignOfficer(caseId, officerName, officerId);
      if (res.ok) {
        syncUpdatedRecord(res.data);
        return { ok: true };
      }
      return { ok: false, message: res.message };
    },
    [syncUpdatedRecord]
  );

  const handleAddInternalNote = useCallback(
    async (caseId: string, content: string): Promise<{ ok: boolean; message?: string }> => {
      const res = await refundApi.addInternalNote(caseId, content);
      if (res.ok) {
        syncUpdatedRecord(res.data);
        return { ok: true };
      }
      return { ok: false, message: res.message };
    },
    [syncUpdatedRecord]
  );

  const handleRequestStoreInfo = useCallback(
    async (caseId: string, message: string): Promise<{ ok: boolean; message?: string }> => {
      const res = await refundApi.requestStoreInfo(caseId, message);
      if (res.ok) {
        syncUpdatedRecord(res.data);
        return { ok: true };
      }
      return { ok: false, message: res.message };
    },
    [syncUpdatedRecord]
  );

  const handleVerifyDocument = useCallback(
    async (
      caseId: string,
      documentId: string,
      verified: boolean,
      verificationStatus?: DocumentVerificationStatus,
      verificationNote?: string
    ): Promise<{ ok: boolean; message?: string }> => {
      const res = await refundApi.verifyDocument(
        caseId,
        documentId,
        verified,
        verificationStatus,
        verificationNote
      );
      if (res.ok) {
        syncUpdatedRecord(res.data);
        return { ok: true };
      }
      return { ok: false, message: res.message };
    },
    [syncUpdatedRecord]
  );

  const handleForwardToBank = useCallback(
    async (
      caseId: string,
      docIds: string[],
      bankId?: string
    ): Promise<{ ok: boolean; message?: string }> => {
      const res = await refundApi.forwardToBank(caseId, docIds, bankId);
      if (res.ok) {
        syncUpdatedRecord(res.data);
        return { ok: true };
      }
      return { ok: false, message: res.message };
    },
    [syncUpdatedRecord]
  );

  const handleAddOfficerTrackingNote = useCallback(
    async (caseId: string, note: string): Promise<{ ok: boolean; message?: string }> => {
      const res = await refundApi.addOfficerTrackingNote(caseId, note);
      if (res.ok) {
        syncUpdatedRecord(res.data);
        return { ok: true };
      }
      return { ok: false, message: res.message };
    },
    [syncUpdatedRecord]
  );

  const handleSubmitForManagerVerification = useCallback(
    async (caseId: string, summaryOfWork: string): Promise<{ ok: boolean; message?: string }> => {
      const res = await refundApi.submitForManagerVerification(caseId, summaryOfWork);
      if (res.ok) {
        syncUpdatedRecord(res.data);
        return { ok: true };
      }
      return { ok: false, message: res.message };
    },
    [syncUpdatedRecord]
  );

  const handleManagerVerifyOutcome = useCallback(
    async (
      caseId: string,
      outcome: FinalOutcomeStatus,
      notes: string
    ): Promise<{ ok: boolean; message?: string }> => {
      const res = await refundApi.managerVerifyOutcome(caseId, outcome, notes);
      if (res.ok) {
        syncUpdatedRecord(res.data);
        return { ok: true };
      }
      return { ok: false, message: res.message };
    },
    [syncUpdatedRecord]
  );

  const handleManagerCommunicateFinal = useCallback(
    async (
      caseId: string,
      outcomeStatus: FinalOutcomeStatus,
      message: string
    ): Promise<{ ok: boolean; message?: string }> => {
      const res = await refundApi.managerCommunicateFinal(caseId, outcomeStatus, message);
      if (res.ok) {
        syncUpdatedRecord(res.data);
        return { ok: true };
      }
      return { ok: false, message: res.message };
    },
    [syncUpdatedRecord]
  );

  // Bank Operations handlers (backed by strict server RBAC)
  const handleBankAcknowledge = useCallback(
    async (caseId: string): Promise<{ ok: boolean; message?: string }> => {
      const res = await refundApi.bankAcknowledge(caseId);
      if (res.ok) {
        syncUpdatedRecord(res.data);
        return { ok: true };
      }
      return { ok: false, message: res.message };
    },
    [syncUpdatedRecord]
  );

  const handleBankRequestInfo = useCallback(
    async (caseId: string, message: string): Promise<{ ok: boolean; message?: string }> => {
      const res = await refundApi.bankRequestInfo(caseId, message);
      if (res.ok) {
        syncUpdatedRecord(res.data);
        return { ok: true };
      }
      return { ok: false, message: res.message };
    },
    [syncUpdatedRecord]
  );

  const handleBankDecision = useCallback(
    async (
      caseId: string,
      decision: 'approved' | 'rejected',
      reason: string,
      responseCode: string
    ): Promise<{ ok: boolean; message?: string }> => {
      const res = await refundApi.bankDecision(caseId, decision, reason, responseCode);
      if (res.ok) {
        syncUpdatedRecord(res.data);
        return { ok: true };
      }
      return { ok: false, message: res.message };
    },
    [syncUpdatedRecord]
  );

  const handleBankInitiate = useCallback(
    async (
      caseId: string,
      refundTransactionReference: string
    ): Promise<{ ok: boolean; message?: string }> => {
      const res = await refundApi.bankInitiateRefund(caseId, refundTransactionReference);
      if (res.ok) {
        syncUpdatedRecord(res.data);
        return { ok: true };
      }
      return { ok: false, message: res.message };
    },
    [syncUpdatedRecord]
  );

  const handleBankCreditStatus = useCallback(
    async (
      caseId: string,
      status: Extract<CreditTrackingStatus, 'awaiting_credit_confirmation' | 'credited' | 'credit_failed'>,
      confirmationRef: string,
      note: string
    ): Promise<{ ok: boolean; message?: string }> => {
      const res = await refundApi.bankUpdateCreditStatus(caseId, status, confirmationRef, note);
      if (res.ok) {
        syncUpdatedRecord(res.data);
        return { ok: true };
      }
      return { ok: false, message: res.message };
    },
    [syncUpdatedRecord]
  );

  const isDemoMode = Boolean(currentUser?.isDemo);
  const activeOfficer = useMemo(() => {
    const id = isDemoMode ? demoOfficerId : activeOfficerId;
    return SUPPORT_OFFICERS.find((o) => o.id === id) ?? SUPPORT_OFFICERS[0];
  }, [isDemoMode, demoOfficerId, activeOfficerId]);

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Verifying session...
      </div>
    );
  }

  // Interactive Demo Mode selector routes (available in BOTH dev & production)
  if (route.kind === 'demo') {
    return (
      <DemoPortalSelector
        options={demoOptions}
        selectedStoreId={demoStoreId}
        selectedPaymentCompanyId={demoCompanyId}
        selectedBankId={demoBankId}
        enteringPortal={demoEnteringPortal}
        errorMessage={demoError}
        onChangeStoreId={setDemoStoreId}
        onChangePaymentCompanyId={setDemoCompanyId}
        onChangeBankId={setDemoBankId}
        onSelectPortal={(portal) => {
          if (portal === 'payment-company') {
            setPcError(null);
            navigate('/demo/payment-company', false);
            return;
          }
          void enterDemoPortal(portal);
        }}
        onBackToLanding={() => navigate('/')}
      />
    );
  }

  if (route.kind === 'demo_pc_selector') {
    return (
      <PaymentCompanyPortalSelector
        isDemoMode
        options={demoOptions}
        selectedPaymentCompanyId={demoCompanyId}
        selectedOfficerId={demoOfficerId}
        enteringRole={demoEnteringRole}
        errorMessage={pcError}
        onChangePaymentCompanyId={setDemoCompanyId}
        onChangeOfficerId={setDemoOfficerId}
        onSelectRole={(role) => {
          void enterDemoPortal('payment-company', {
            paymentCompanyId: demoCompanyId || undefined,
            paymentCompanyRole: role,
            officerId: role === 'officer' ? demoOfficerId : undefined,
          });
        }}
        onBackToMainSelector={() => navigate('/demo')}
      />
    );
  }

  // Developer Preview selector & store registration route (preserved when DEV_PREVIEW_MODE is active)
  if (devPreviewEnabled && route.kind === 'dev') {
    return (
      <DeveloperPortalSelector
        options={devOptions}
        selectedStoreId={devStoreId}
        selectedPaymentCompanyId={devCompanyId}
        selectedBankId={devBankId}
        enteringPortal={devEnteringPortal}
        errorMessage={devError}
        onChangeStoreId={setDevStoreId}
        onChangePaymentCompanyId={setDevCompanyId}
        onChangeBankId={setDevBankId}
        onOpenPortal={(portal) => {
          if (portal === 'payment-company') {
            setPcSubRole(null);
            setPcError(null);
            navigate(PORTAL_CONFIG['payment-company'].dashboardRoute, false);
            return;
          }
          void enterDevPreview(portal);
        }}
      />
    );
  }

  // Landing gateway (shows all 3 login cards + prominent Explore Demo CTA in dev AND prod)
  if (route.kind === 'landing') {
    return (
      <PortalLandingPage
        onSelectPortal={(portal) => navigate(PORTAL_CONFIG[portal].loginRoute)}
        onExploreDemo={() => {
          setDemoError(null);
          navigate('/demo');
        }}
        devPreviewEnabled={devPreviewEnabled}
        onOpenDevPreview={() => navigate('/dev')}
      />
    );
  }

  // Standard auth routes (login, forgot password, store registration)
  if (route.kind === 'register_store') {
    return (
      <StoreRegistrationPage
        devPreviewEnabled={devPreviewEnabled && !isDemoMode}
        onNavigate={(p) => navigate(p)}
        onBackToStorePortal={() => {
          if (currentUser?.portal === 'store') {
            navigate('/portal/store');
          } else if (devPreviewEnabled) {
            void enterDevPreview('store');
          } else {
            navigate('/login/store');
          }
        }}
      />
    );
  }

  if (route.kind === 'login') {
    return (
      <PortalLoginPage
        portal={route.portal}
        onAuthenticated={handleAuthenticated}
        onNavigate={(p) => navigate(p)}
      />
    );
  }

  if (route.kind === 'forgot') {
    return (
      <ForgotPasswordPage
        portal={route.portal}
        onNavigate={(p) => navigate(p)}
      />
    );
  }

  // Developer Preview payment-company sub-role selector when entering /portal/payment-company via /dev
  if (
    devPreviewEnabled &&
    !isDemoMode &&
    route.kind === 'portal' &&
    route.portal === 'payment-company' &&
    !pcSubRole
  ) {
    return (
      <PaymentCompanyPortalSelector
        options={devOptions}
        selectedPaymentCompanyId={devCompanyId}
        selectedOfficerId={activeOfficerId}
        enteringRole={pcEnteringRole}
        errorMessage={pcError}
        onChangePaymentCompanyId={setDevCompanyId}
        onChangeOfficerId={setActiveOfficerId}
        onSelectRole={(role) => {
          void enterDevPreview('payment-company', {
            paymentCompanyId: devCompanyId || undefined,
            paymentCompanyRole: role,
            officerId: role === 'officer' ? activeOfficerId : undefined,
          });
        }}
        onBackToMainSelector={handleSwitchPortal}
      />
    );
  }

  // Guard while waiting for Developer Preview auto-enter or unauthenticated redirect
  if (!currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        {devPreviewEnabled ? 'Opening Developer Preview portal...' : 'Redirecting to sign in...'}
      </div>
    );
  }

  // Strict cross-portal URL guard: block unauthorized portal views immediately
  if (
    !devPreviewEnabled &&
    route.kind === 'portal' &&
    route.portal !== currentUser.portal
  ) {
    return (
      <AccessDeniedView
        attemptedPortal={route.portal}
        user={currentUser}
        onReturnToOwnPortal={() => navigate(PORTAL_CONFIG[currentUser.portal].dashboardRoute, true)}
        onLogout={handleLogout}
      />
    );
  }

  if (devPreviewEnabled && !isDemoMode && route.kind === 'portal' && currentUser.portal !== route.portal) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Opening Developer Preview portal...
      </div>
    );
  }

  // ---- PORTAL 1: STORE STAFF DASHBOARD ----
  if (currentUser.role === 'store_staff') {
    const activeStore: StoreProfile = {
      storeId: currentUser.storeId ?? 'STR-MUM-01',
      storeName: currentUser.storeName ?? 'Assigned Store Branch',
      city: currentUser.storeCity ?? 'India',
      defaultStaffName: currentUser.name,
      paymentCompanyId: currentUser.paymentCompanyId ?? 'PC-PAYSORTER-01',
    };
    const storeRecords = records.filter((r) => r.storeBranchId === activeStore.storeId);
    const metrics = computeRefundMetrics(storeRecords);
    const recentRecords = storeRecords.slice(0, 6);
    const pendingInfoRecords = storeRecords.filter(
      (r) => !isBankRejected(r) && deriveOverallRefundStatus(r).key === 'action_required'
    );
    const historyRecords = storeRecords.filter((r) => {
      const key = deriveOverallRefundStatus(r).key;
      return key === 'completed' || key === 'rejected';
    });

    return (
      <div className="min-h-screen flex text-slate-900">
        <Sidebar
          activeNav={storeNav}
          activeStore={activeStore}
          userEmail={currentUser.email}
          pendingInfoCount={pendingInfoRecords.length}
          mobileOpen={storeMobileOpen}
          onSelectNav={(nav) => {
            setStoreNav(nav);
            setStoreMobileOpen(false);
          }}
          onLogout={handleLogout}
          onCloseMobile={() => setStoreMobileOpen(false)}
          devPreviewEnabled={devPreviewEnabled && !isDemoMode}
          onSwitchPortal={handleSwitchPortal}
          onOpenStoreRegistration={
            isDemoMode
              ? undefined
              : () => {
                  setStoreMobileOpen(false);
                  navigate('/register/store');
                }
          }
        />

        <div className="flex-1 min-w-0 flex flex-col">
          {isDemoMode ? (
            <DemoModeBar
              portal="store"
              options={demoOptions}
              activeStoreId={activeStore.storeId}
              switching={demoSwitchingEntity}
              resetting={demoResetting}
              onSwitchEntity={(next) => {
                void enterDemoPortal('store', next);
              }}
              onSwitchPortal={handleSwitchPortal}
              onResetDemo={handleResetDemo}
              onExitDemo={handleLogout}
            />
          ) : (
            devPreviewEnabled && (
              <DevPreviewBar
                portal="store"
                options={devOptions}
                activeStoreId={activeStore.storeId}
                switching={devSwitchingEntity}
                onSwitchEntity={(next) => {
                  void enterDevPreview('store', next);
                }}
                onSwitchPortal={handleSwitchPortal}
              />
            )
          )}
          <TopHeader
            activeNav={storeNav}
            onOpenMobileMenu={() => setStoreMobileOpen(true)}
            onRegisterClick={() => setStoreNav('register')}
          />

          <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
            {dataLoading && records.length === 0 ? (
              <p className="text-sm text-slate-500">Loading store refund records...</p>
            ) : (
              <>
                {storeNav === 'overview' && (
                  <OverviewView
                    activeStore={activeStore}
                    metrics={metrics}
                    recentRecords={recentRecords}
                    onSelectCase={setSelectedStoreCase}
                    onNavigate={setStoreNav}
                  />
                )}
                {storeNav === 'register' && (
                  <RegisterRefundView
                    activeStore={activeStore}
                    onRefundCreated={syncUpdatedRecord}
                    onInspectCase={setSelectedStoreCase}
                    onNavigate={setStoreNav}
                  />
                )}
                {storeNav === 'all_requests' && (
                  <RefundListView
                    title="All Refund Requests"
                    description={`Every refund request registered under ${activeStore.storeName} (${activeStore.storeId}).`}
                    records={storeRecords}
                    showStatusTabs
                    emptyMessage={`No refund requests match the selected filter for ${activeStore.storeName}.`}
                    onSelectCase={setSelectedStoreCase}
                  />
                )}
                {storeNav === 'pending_info' && (
                  <PendingInfoView
                    activeStore={activeStore}
                    records={pendingInfoRecords}
                    onRecordUpdated={syncUpdatedRecord}
                    onSelectCase={setSelectedStoreCase}
                  />
                )}
                {storeNav === 'history' && (
                  <RefundListView
                    title="Refund History"
                    description={`Completed and rejected refund cases finalized by Bank Operations for ${activeStore.storeName} (${activeStore.storeId}).`}
                    records={historyRecords}
                    emptyMessage={`No finalized refunds have been recorded for ${activeStore.storeName} yet.`}
                    onSelectCase={setSelectedStoreCase}
                  />
                )}
              </>
            )}
          </main>
        </div>

        <CaseDetailDrawer
          record={selectedStoreCase}
          activeStaffName={activeStore.defaultStaffName}
          onRecordUpdated={syncUpdatedRecord}
          onClose={() => setSelectedStoreCase(null)}
        />
      </div>
    );
  }

  // ---- PORTAL 2: PAYMENT COMPANY (MANAGER & SUPPORTING OFFICER PORTALS) ----
  if (currentUser.role === 'support_agent') {
    const resolvedSubRole: PaymentCompanySubRole =
      pcSubRole ?? currentUser.paymentCompanyRole ?? 'manager';

    const switchPcSubRole = (nextRole: PaymentCompanySubRole, nextOfficerId?: string) => {
      const targetOfficerId = nextOfficerId ?? (isDemoMode ? demoOfficerId : activeOfficerId);
      if (nextOfficerId) {
        if (isDemoMode) {
          setDemoOfficerId(nextOfficerId);
        } else {
          setActiveOfficerId(nextOfficerId);
        }
      }
      setSelectedManagerCase(null);
      setSelectedOfficerCase(null);
      if (isDemoMode) {
        void enterDemoPortal('payment-company', {
          paymentCompanyId: currentUser.paymentCompanyId ?? (demoCompanyId || undefined),
          paymentCompanyRole: nextRole,
          officerId: nextRole === 'officer' ? targetOfficerId : undefined,
        });
      } else {
        void enterDevPreview('payment-company', {
          paymentCompanyId: currentUser.paymentCompanyId ?? (devCompanyId || undefined),
          paymentCompanyRole: nextRole,
          officerId: nextRole === 'officer' ? targetOfficerId : undefined,
        });
      }
    };

    const switchPcCompany = (companyId: string) => {
      if (isDemoMode) {
        setDemoCompanyId(companyId);
        void enterDemoPortal('payment-company', {
          paymentCompanyId: companyId,
          paymentCompanyRole: resolvedSubRole,
          officerId: resolvedSubRole === 'officer' ? demoOfficerId : undefined,
        });
      } else {
        setDevCompanyId(companyId);
        void enterDevPreview('payment-company', {
          paymentCompanyId: companyId,
          paymentCompanyRole: resolvedSubRole,
          officerId: resolvedSubRole === 'officer' ? activeOfficerId : undefined,
        });
      }
    };

    if (resolvedSubRole === 'officer') {
      const assignedCases = records;
      const docsToVerifyCount = assignedCases.reduce((count, r) => {
        const docs = [
          ...(r.supportingDocuments ?? []),
          ...(r.infoResponses ?? []).flatMap((ir) => ir.documents),
        ];
        return (
          count +
          docs.filter((d) => {
            const s = d.verificationStatus ?? (d.verifiedBySupport ? 'verified' : 'pending');
            return s !== 'verified';
          }).length
        );
      }, 0);
      const readyForVerificationCount = assignedCases.filter(
        (r) => !r.managerVerification
      ).length;

      const openOfficerCaseWithTab = (record: RefundRecord, tab: OfficerDrawerTab = 'review') => {
        setOfficerDrawerTab(tab);
        setSelectedOfficerCase(record);
      };

      return (
        <div className="min-h-screen flex text-slate-900">
          <OfficerSidebar
            activeNav={officerNav}
            activeOfficer={activeOfficer}
            paymentCompanyId={currentUser.paymentCompanyId}
            paymentCompanyName={currentUser.paymentCompanyName}
            assignedCount={assignedCases.length}
            docsToVerifyCount={docsToVerifyCount}
            readyForVerificationCount={readyForVerificationCount}
            mobileOpen={officerMobileOpen}
            onSelectNav={(nav) => {
              setOfficerNav(nav);
              setOfficerMobileOpen(false);
            }}
            onChangeOfficer={(id) => switchPcSubRole('officer', id)}
            onCloseMobile={() => setOfficerMobileOpen(false)}
            onSwitchToManager={() => switchPcSubRole('manager')}
            onSwitchPortal={handleSwitchPortal}
            isDemoMode={isDemoMode}
          />

          <div className="flex-1 min-w-0 flex flex-col">
            {isDemoMode ? (
              <DemoModeBar
                portal="payment-company"
                options={demoOptions}
                activePaymentCompanyId={currentUser.paymentCompanyId}
                activeSubRole="officer"
                activeOfficerId={demoOfficerId}
                switching={demoSwitchingEntity}
                resetting={demoResetting}
                onSwitchEntity={(next) => {
                  if (next.paymentCompanyRole) {
                    switchPcSubRole(next.paymentCompanyRole, next.officerId);
                  } else if (next.paymentCompanyId) {
                    switchPcCompany(next.paymentCompanyId);
                  }
                }}
                onSwitchPortal={handleSwitchPortal}
                onResetDemo={handleResetDemo}
                onExitDemo={handleLogout}
              />
            ) : (
              devPreviewEnabled && (
                <PaymentCompanyDevBar
                  activeSubRole="officer"
                  activeOfficerId={activeOfficerId}
                  activePaymentCompanyId={currentUser.paymentCompanyId}
                  options={devOptions}
                  switching={devSwitchingEntity}
                  onSwitchSubRole={switchPcSubRole}
                  onSwitchCompany={switchPcCompany}
                  onOpenRoleSelector={() => setPcSubRole(null)}
                  onSwitchMainPortal={handleSwitchPortal}
                />
              )
            )}
            <OfficerHeader
              activeNav={officerNav}
              activeOfficer={activeOfficer}
              paymentCompanyName={currentUser.paymentCompanyName}
              onOpenMobileMenu={() => setOfficerMobileOpen(true)}
            />

            <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
              {dataLoading && records.length === 0 ? (
                <p className="text-sm text-slate-500">Loading assigned refund cases...</p>
              ) : (
                <>
                  {officerNav === 'overview' && (
                    <OfficerOverviewView
                      records={assignedCases}
                      activeOfficer={activeOfficer}
                      onSelectCase={(r) => openOfficerCaseWithTab(r, 'review')}
                      onNavigate={setOfficerNav}
                    />
                  )}
                  {officerNav === 'assigned_cases' && (
                    <OfficerAssignedCasesView
                      records={assignedCases}
                      activeOfficer={activeOfficer}
                      onSelectCase={(r) => openOfficerCaseWithTab(r, 'review')}
                    />
                  )}
                  {officerNav === 'documents' && (
                    <OfficerDocumentsView
                      records={assignedCases}
                      onVerifyDocument={handleVerifyDocument}
                      onSelectCase={(r) => openOfficerCaseWithTab(r, 'documents')}
                    />
                  )}
                  {officerNav === 'bank_coordination' && (
                    <OfficerBankCoordinationView
                      records={assignedCases}
                      onOpenBankTab={(r) => openOfficerCaseWithTab(r, 'bank')}
                    />
                  )}
                  {officerNav === 'refund_tracking' && (
                    <OfficerRefundTrackingView
                      records={assignedCases}
                      onOpenTrackingTab={(r) => openOfficerCaseWithTab(r, 'tracking')}
                    />
                  )}
                  {officerNav === 'submit_verification' && (
                    <OfficerSubmitVerificationView
                      records={assignedCases}
                      onOpenSubmitTab={(r) => openOfficerCaseWithTab(r, 'submit_verification')}
                    />
                  )}
                </>
              )}
            </main>
          </div>

          <OfficerCaseDrawer
            record={selectedOfficerCase}
            initialTab={officerDrawerTab}
            activeOfficer={activeOfficer}
            onAddInternalNote={handleAddInternalNote}
            onRequestInfo={handleRequestStoreInfo}
            onVerifyDocument={handleVerifyDocument}
            onForwardToBank={handleForwardToBank}
            onAddTrackingNote={handleAddOfficerTrackingNote}
            onSubmitForVerification={handleSubmitForManagerVerification}
            onClose={() => setSelectedOfficerCase(null)}
          />
        </div>
      );
    }

    // MANAGER PORTAL
    const unassignedCount = records.filter(
      (r) => !r.assignedOfficerId && !r.assignedSupportOfficer
    ).length;
    const awaitingVerificationCount = records.filter(
      (r) => r.managerVerification?.status === 'pending_verification'
    ).length;
    const pendingRegistrationsCount = storeRegistrations.filter(
      (r) => r.registrationStatus === 'pending_verification'
    ).length;

    const handleApproveRegistration = async (
      userId: string
    ): Promise<{ ok: boolean; message?: string }> => {
      const res = await apiRequest<{ ok: boolean; data?: StoreRegistration; message?: string }>(
        `/api/store-registrations/${encodeURIComponent(userId)}/approve`,
        { method: 'POST' }
      );
      if (res.ok && res.data.ok && res.data.data) {
        setStoreRegistrations((prev) =>
          prev.map((r) => (r.userId === userId ? res.data.data! : r))
        );
        return { ok: true };
      }
      return { ok: false, message: res.data.message };
    };

    const handleRejectRegistration = async (
      userId: string,
      reason: string
    ): Promise<{ ok: boolean; message?: string }> => {
      const res = await apiRequest<{ ok: boolean; data?: StoreRegistration; message?: string }>(
        `/api/store-registrations/${encodeURIComponent(userId)}/reject`,
        {
          method: 'POST',
          body: JSON.stringify({ reason }),
        }
      );
      if (res.ok && res.data.ok && res.data.data) {
        setStoreRegistrations((prev) =>
          prev.map((r) => (r.userId === userId ? res.data.data! : r))
        );
        return { ok: true };
      }
      return { ok: false, message: res.data.message };
    };

    const handleAddRegistrationNote = async (
      userId: string,
      content: string
    ): Promise<{ ok: boolean; message?: string }> => {
      const res = await apiRequest<{ ok: boolean; data?: StoreRegistration; message?: string }>(
        `/api/store-registrations/${encodeURIComponent(userId)}/notes`,
        {
          method: 'POST',
          body: JSON.stringify({ content }),
        }
      );
      if (res.ok && res.data.ok && res.data.data) {
        setStoreRegistrations((prev) =>
          prev.map((r) => (r.userId === userId ? res.data.data! : r))
        );
        return { ok: true };
      }
      return { ok: false, message: res.data.message };
    };

    return (
      <div className="min-h-screen flex text-slate-900">
        <ManagerSidebar
          activeNav={managerNav}
          paymentCompanyId={currentUser.paymentCompanyId}
          paymentCompanyName={currentUser.paymentCompanyName}
          managerName={currentUser.name}
          unassignedCount={unassignedCount}
          awaitingVerificationCount={awaitingVerificationCount}
          pendingRegistrationsCount={pendingRegistrationsCount}
          mobileOpen={managerMobileOpen}
          onSelectNav={(nav) => {
            setManagerNav(nav);
            setManagerMobileOpen(false);
            if (nav === 'store_registrations') {
              refreshStoreRegistrations();
            }
          }}
          onCloseMobile={() => setManagerMobileOpen(false)}
          onSwitchToOfficer={() => switchPcSubRole('officer', isDemoMode ? demoOfficerId : activeOfficerId)}
          onSwitchPortal={handleSwitchPortal}
          isDemoMode={isDemoMode}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          {isDemoMode ? (
            <DemoModeBar
              portal="payment-company"
              options={demoOptions}
              activePaymentCompanyId={currentUser.paymentCompanyId}
              activeSubRole="manager"
              activeOfficerId={demoOfficerId}
              switching={demoSwitchingEntity}
              resetting={demoResetting}
              onSwitchEntity={(next) => {
                if (next.paymentCompanyRole) {
                  switchPcSubRole(next.paymentCompanyRole, next.officerId);
                } else if (next.paymentCompanyId) {
                  switchPcCompany(next.paymentCompanyId);
                }
              }}
              onSwitchPortal={handleSwitchPortal}
              onResetDemo={handleResetDemo}
              onExitDemo={handleLogout}
            />
          ) : (
            devPreviewEnabled && (
              <PaymentCompanyDevBar
                activeSubRole="manager"
                activeOfficerId={activeOfficerId}
                activePaymentCompanyId={currentUser.paymentCompanyId}
                options={devOptions}
                switching={devSwitchingEntity}
                onSwitchSubRole={switchPcSubRole}
                onSwitchCompany={switchPcCompany}
                onOpenRoleSelector={() => setPcSubRole(null)}
                onSwitchMainPortal={handleSwitchPortal}
              />
            )
          )}
          <ManagerHeader
            activeNav={managerNav}
            paymentCompanyName={currentUser.paymentCompanyName}
            onOpenMobileMenu={() => setManagerMobileOpen(true)}
          />

          <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
            {dataLoading && records.length === 0 && managerNav !== 'store_registrations' ? (
              <p className="text-sm text-slate-500">Loading central refund records...</p>
            ) : (
              <>
                {managerNav === 'overview' && (
                  <ManagerOverviewView
                    records={records}
                    onSelectCase={setSelectedManagerCase}
                    onNavigate={setManagerNav}
                  />
                )}
                {managerNav === 'incoming' && (
                  <ManagerIncomingView
                    records={records}
                    onSelectCase={setSelectedManagerCase}
                  />
                )}
                {managerNav === 'assign' && (
                  <ManagerAssignView
                    records={records}
                    onAssignOfficer={handleAssignOfficer}
                    onSelectCase={setSelectedManagerCase}
                  />
                )}
                {managerNav === 'officer_updates' && (
                  <ManagerUpdatesView
                    records={records}
                    onSelectCase={setSelectedManagerCase}
                  />
                )}
                {managerNav === 'verification' && (
                  <ManagerVerificationView
                    records={records}
                    onVerifyOutcome={handleManagerVerifyOutcome}
                    onSelectCase={setSelectedManagerCase}
                  />
                )}
                {managerNav === 'communications' && (
                  <ManagerCommunicationsView
                    records={records}
                    onCommunicateFinal={handleManagerCommunicateFinal}
                    onSelectCase={setSelectedManagerCase}
                  />
                )}
                {managerNav === 'activity_history' && (
                  <ManagerActivityHistoryView
                    records={records}
                    onSelectCase={setSelectedManagerCase}
                  />
                )}
                {managerNav === 'store_registrations' && (
                  <StoreRegistrationsView
                    registrations={storeRegistrations}
                    loading={registrationsLoading}
                    onApprove={handleApproveRegistration}
                    onReject={handleRejectRegistration}
                    onAddNote={handleAddRegistrationNote}
                  />
                )}
              </>
            )}
          </main>
        </div>

        <ManagerCaseDrawer
          record={selectedManagerCase}
          allRecords={records}
          onAssignOfficer={handleAssignOfficer}
          onAddNote={handleAddInternalNote}
          onVerifyOutcome={handleManagerVerifyOutcome}
          onCommunicateFinal={handleManagerCommunicateFinal}
          onClose={() => setSelectedManagerCase(null)}
        />
      </div>
    );
  }

  // ---- PORTAL 3: BANK OPERATIONS PORTAL ----
  const forwardedRecords = records.filter(
    (r) => r.bankTracking && r.bankTracking.bankReviewStatus !== 'not_forwarded'
  );
  const readyToInitiate = forwardedRecords.filter(
    (r) => r.bankTracking?.decisionStatus === 'approved' && !r.initiationTracking?.initiated
  );
  const settlementRecords = forwardedRecords.filter((r) => Boolean(r.initiationTracking?.initiated));
  const pendingBankCount = forwardedRecords.filter(
    (r) =>
      r.bankTracking?.bankReviewStatus === 'awaiting_acknowledgement' ||
      r.bankTracking?.bankReviewStatus === 'under_review'
  ).length;

  return (
    <div className="min-h-screen flex text-slate-900">
      <BankSidebar
        activeNav={bankNav}
        user={currentUser}
        pendingCount={pendingBankCount}
        readyToInitiateCount={readyToInitiate.length}
        mobileOpen={bankMobileOpen}
        onSelectNav={(nav) => {
          setBankNav(nav);
          setBankMobileOpen(false);
        }}
        onLogout={handleLogout}
        onCloseMobile={() => setBankMobileOpen(false)}
        devPreviewEnabled={devPreviewEnabled && !isDemoMode}
        onSwitchPortal={handleSwitchPortal}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {isDemoMode ? (
          <DemoModeBar
            portal="bank"
            options={demoOptions}
            activeBankId={currentUser.bankId}
            switching={demoSwitchingEntity}
            resetting={demoResetting}
            onSwitchEntity={(next) => {
              void enterDemoPortal('bank', next);
            }}
            onSwitchPortal={handleSwitchPortal}
            onResetDemo={handleResetDemo}
            onExitDemo={handleLogout}
          />
        ) : (
          devPreviewEnabled && (
            <DevPreviewBar
              portal="bank"
              options={devOptions}
              activeBankId={currentUser.bankId}
              switching={devSwitchingEntity}
              onSwitchEntity={(next) => {
                void enterDevPreview('bank', next);
              }}
              onSwitchPortal={handleSwitchPortal}
            />
          )
        )}
        <BankHeader
          activeNav={bankNav}
          onOpenMobileMenu={() => setBankMobileOpen(true)}
          onLogout={handleLogout}
          devPreviewEnabled={devPreviewEnabled && !isDemoMode}
          onSwitchPortal={handleSwitchPortal}
        />

        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {dataLoading && records.length === 0 ? (
            <p className="text-sm text-slate-500">Loading bank submissions...</p>
          ) : (
            <>
              {bankNav === 'overview' && (
                <BankOverviewView
                  records={records}
                  bankId={currentUser.bankId}
                  bankName={currentUser.bankInstitution}
                  onSelectCase={setSelectedBankCase}
                  onNavigate={setBankNav}
                />
              )}
              {bankNav === 'submissions' && (
                <BankQueueView
                  title="Bank Submissions"
                  description={`Refund cases forwarded to ${currentUser.bankInstitution ?? 'your bank'} (${currentUser.bankId ?? '—'}) across partnered Payment Companies.`}
                  records={forwardedRecords}
                  emptyMessage="No refund submissions have been forwarded to this bank yet."
                  onSelectCase={setSelectedBankCase}
                />
              )}
              {bankNav === 'initiation' && (
                <BankQueueView
                  title="Refund Initiation"
                  description={`Approved refunds assigned to ${currentUser.bankId ?? 'your bank'} waiting for separate payout initiation.`}
                  records={readyToInitiate}
                  emptyMessage="No approved refunds are currently awaiting initiation."
                  onSelectCase={setSelectedBankCase}
                />
              )}
              {bankNav === 'settlements' && (
                <BankQueueView
                  title="Credit Confirmation"
                  description={`Initiated refunds for ${currentUser.bankId ?? 'your bank'} awaiting final credit confirmation or failure resolution.`}
                  records={settlementRecords}
                  emptyMessage="No initiated refunds are currently awaiting credit confirmation."
                  onSelectCase={setSelectedBankCase}
                />
              )}
            </>
          )}
        </main>
      </div>

      <BankCaseDrawer
        record={selectedBankCase}
        onAcknowledge={handleBankAcknowledge}
        onRequestInfo={handleBankRequestInfo}
        onDecision={handleBankDecision}
        onInitiate={handleBankInitiate}
        onUpdateCreditStatus={handleBankCreditStatus}
        onClose={() => setSelectedBankCase(null)}
      />
    </div>
  );
}
