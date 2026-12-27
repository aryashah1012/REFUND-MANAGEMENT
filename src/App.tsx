import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  clearRefundCache,
  computeRefundMetrics,
  refundApi,
} from './services/refundRepository';
import { apiRequest } from './services/apiClient';
import { SUPPORT_OFFICERS } from './data/stores';
import { PORTAL_CONFIG, type AuthUser, type OwnerWorkspaceOptions, type PortalSlug } from './types/auth';
import type {
  CreditTrackingStatus,
  RefundRecord,
  StoreProfile,
  StoreRegistration,
  StoreStaffNavKey,
  SupportNavKey,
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
import { SupportSidebar } from './components/support/SupportSidebar';
import { SupportHeader } from './components/support/SupportHeader';
import { SupportOverviewView } from './components/support/SupportOverviewView';
import { SupportCasesView } from './components/support/SupportCasesView';
import { SupportEvidenceView } from './components/support/SupportEvidenceView';
import { SupportBankTrackingView } from './components/support/SupportBankTrackingView';
import { SupportCreditTrackingView } from './components/support/SupportCreditTrackingView';
import { SupportCaseDrawer } from './components/support/SupportCaseDrawer';
import { StoreRegistrationsView } from './components/support/StoreRegistrationsView';
import { BankSidebar, type BankNavKey } from './components/bank/BankSidebar';
import { BankHeader } from './components/bank/BankHeader';
import { BankOverviewView } from './components/bank/BankOverviewView';
import { BankQueueView } from './components/bank/BankQueueView';
import { BankCaseDrawer } from './components/bank/BankCaseDrawer';
import { DeveloperPortalSelector } from './components/dev/DeveloperPortalSelector';
import { DevPreviewBar } from './components/dev/DevPreviewBar';

type ParsedRoute =
  | { kind: 'landing' }
  | { kind: 'login'; portal: PortalSlug }
  | { kind: 'forgot'; portal: PortalSlug }
  | { kind: 'register_store' }
  | { kind: 'portal'; portal: PortalSlug };

function parsePathname(pathname: string): ParsedRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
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

  // PaySorter Support UI state
  const [supportNav, setSupportNav] = useState<SupportNavKey>('overview');
  const [activeOfficerId, setActiveOfficerId] = useState<string>(SUPPORT_OFFICERS[0].id);
  const [supportMobileOpen, setSupportMobileOpen] = useState(false);
  const [selectedSupportCase, setSelectedSupportCase] = useState<RefundRecord | null>(null);
  const [storeRegistrations, setStoreRegistrations] = useState<StoreRegistration[]>([]);
  const [registrationsLoading, setRegistrationsLoading] = useState(false);

  // Bank Operations UI state
  const [bankNav, setBankNav] = useState<BankNavKey>('overview');
  const [bankMobileOpen, setBankMobileOpen] = useState(false);
  const [selectedBankCase, setSelectedBankCase] = useState<RefundRecord | null>(null);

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

  // Check Developer Preview status and active HttpOnly cookie session on startup
  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<{
        ok: boolean;
        enabled?: boolean;
        options?: OwnerWorkspaceOptions;
      }>('/api/dev-preview/status'),
      apiRequest<{ ok: boolean; authenticated?: boolean; user?: AuthUser }>('/api/auth/me'),
    ])
      .then(([devRes, authRes]) => {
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
        if (authRes.ok && authRes.data.authenticated && authRes.data.user) {
          setCurrentUser(authRes.data.user);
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
    if (user.portal === 'store') return `store:${user.storeId ?? ''}`;
    if (user.portal === 'payment-company') return `payment-company:${user.paymentCompanyId ?? ''}`;
    return `bank:${user.bankId ?? ''}`;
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
    if (currentUser.role === 'support_agent') {
      refreshStoreRegistrations();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, currentUser?.role, currentUser?.storeId, currentUser?.paymentCompanyId, currentUser?.bankId]);

  const enterDevPreview = useCallback(
    async (
      portal: PortalSlug,
      overrides?: { storeId?: string; paymentCompanyId?: string; bankId?: string }
    ): Promise<boolean> => {
      setDevError(null);
      setDevEnteringPortal(portal);
      if (overrides) {
        setDevSwitchingEntity(true);
      }
      const storeId = overrides?.storeId ?? (devStoreId || undefined);
      const paymentCompanyId = overrides?.paymentCompanyId ?? (devCompanyId || undefined);
      const bankId = overrides?.bankId ?? (devBankId || undefined);

      try {
        const res = await apiRequest<{ ok: boolean; user?: AuthUser; message?: string }>(
          '/api/dev-preview/enter',
          {
            method: 'POST',
            body: JSON.stringify({ portal, storeId, paymentCompanyId, bankId }),
          }
        );
        if (!res.ok || !res.data.ok || !res.data.user) {
          setDevError(res.data.message ?? 'Could not open preview portal.');
          return false;
        }
        const nextUser = res.data.user;
        if (nextUser.storeId && portal === 'store') setDevStoreId(nextUser.storeId);
        if (nextUser.paymentCompanyId && portal === 'payment-company') {
          setDevCompanyId(nextUser.paymentCompanyId);
        }
        if (nextUser.bankId && portal === 'bank') setDevBankId(nextUser.bankId);
        setCurrentUser(nextUser);
        setSelectedStoreCase(null);
        setSelectedSupportCase(null);
        setSelectedBankCase(null);
        navigate(PORTAL_CONFIG[portal].dashboardRoute, false);
        return true;
      } catch {
        setDevError('Unable to reach server to open preview portal.');
        return false;
      } finally {
        setDevEnteringPortal(null);
        setDevSwitchingEntity(false);
      }
    },
    [devStoreId, devCompanyId, devBankId, navigate]
  );

  const handleSwitchPortal = useCallback(() => {
    setDevError(null);
    setStoreMobileOpen(false);
    setSupportMobileOpen(false);
    setBankMobileOpen(false);
    navigate('/');
  }, [navigate]);

  const route = useMemo(() => parsePathname(pathname), [pathname]);

  // Redirect unauthenticated users away from protected portals to the respective login page (non-preview mode only)
  useEffect(() => {
    if (!authChecked || devPreviewEnabled) return;
    if (!currentUser && route.kind === 'portal') {
      navigate(PORTAL_CONFIG[route.portal].loginRoute, true);
    }
  }, [authChecked, devPreviewEnabled, currentUser, route, navigate]);

  // Redirect authenticated users visiting "/" or their login/registration pages straight into their dashboard (non-preview mode only)
  useEffect(() => {
    if (!authChecked || !currentUser || devPreviewEnabled) return;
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
    if (devEnteringPortal) return;
    if (!currentUser || currentUser.portal !== route.portal) {
      void enterDevPreview(route.portal);
    }
  }, [authChecked, devPreviewEnabled, route, currentUser, devEnteringPortal, enterDevPreview]);

  const handleAuthenticated = useCallback(
    (user: AuthUser) => {
      setCurrentUser(user);
      setStoreNav('overview');
      setSupportNav('overview');
      setBankNav('overview');
      setSelectedStoreCase(null);
      setSelectedSupportCase(null);
      setSelectedBankCase(null);
      navigate(PORTAL_CONFIG[user.portal].dashboardRoute, true);
    },
    [navigate]
  );

  const handleLogout = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    setCurrentUser(null);
    clearRefundCache();
    setRecords([]);
    setSelectedStoreCase(null);
    setSelectedSupportCase(null);
    setSelectedBankCase(null);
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
      setSelectedSupportCase((prev) => (prev?.caseId === updated.caseId ? updated : prev));
      setSelectedBankCase((prev) => (prev?.caseId === updated.caseId ? updated : prev));
    },
    [currentUser, getCacheKeyForUser]
  );

  // Support handlers (backed by strict server RBAC)
  const handleAssignOfficer = useCallback(
    async (caseId: string, officerName: string) => {
      const res = await refundApi.assignOfficer(caseId, officerName);
      if (res.ok) syncUpdatedRecord(res.data);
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

  const handleToggleFlag = useCallback(
    async (caseId: string, flagged: boolean, reason: string): Promise<{ ok: boolean; message?: string }> => {
      const res = await refundApi.toggleFlag(caseId, flagged, reason);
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
    async (caseId: string, documentId: string, verified: boolean) => {
      const res = await refundApi.verifyDocument(caseId, documentId, verified);
      if (res.ok) syncUpdatedRecord(res.data);
    },
    [syncUpdatedRecord]
  );

  const handleForwardToBank = useCallback(
    async (caseId: string, docIds: string[]): Promise<{ ok: boolean; message?: string }> => {
      const res = await refundApi.forwardToBank(caseId, docIds);
      if (res.ok) {
        syncUpdatedRecord(res.data);
        return { ok: true };
      }
      return { ok: false, message: res.message };
    },
    [syncUpdatedRecord]
  );

  const handleCommunicateDecision = useCallback(
    async (caseId: string, message: string): Promise<{ ok: boolean; message?: string }> => {
      const res = await refundApi.communicateDecision(caseId, message);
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

  const activeOfficer = useMemo(
    () => SUPPORT_OFFICERS.find((o) => o.id === activeOfficerId) ?? SUPPORT_OFFICERS[0],
    [activeOfficerId]
  );

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Verifying session...
      </div>
    );
  }

  // Developer Preview routes: always allow Store Registration & Portal Selector without logout
  if (devPreviewEnabled) {
    if (route.kind === 'register_store') {
      return (
        <StoreRegistrationPage
          devPreviewEnabled
          onNavigate={(p) => navigate(p)}
          onBackToStorePortal={() => {
            if (currentUser?.portal === 'store') {
              navigate('/portal/store');
            } else {
              void enterDevPreview('store');
            }
          }}
        />
      );
    }
    if (
      route.kind === 'landing' ||
      route.kind === 'login' ||
      route.kind === 'forgot'
    ) {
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
            void enterDevPreview(portal);
          }}
        />
      );
    }
    if (!currentUser || (route.kind === 'portal' && currentUser.portal !== route.portal)) {
      return (
        <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
          Opening Developer Preview portal...
        </div>
      );
    }
  }

  // Public gateway & login/forgot routes (standard authenticated mode)
  if (!currentUser) {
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
    if (route.kind === 'register_store') {
      return <StoreRegistrationPage onNavigate={(p) => navigate(p)} />;
    }
    return (
      <PortalLandingPage
        onSelectPortal={(portal) => navigate(PORTAL_CONFIG[portal].loginRoute)}
      />
    );
  }

  // Strict cross-portal URL guard: block unauthorized portal views immediately
  if (!devPreviewEnabled && route.kind === 'portal' && route.portal !== currentUser.portal) {
    return (
      <AccessDeniedView
        attemptedPortal={route.portal}
        user={currentUser}
        onReturnToOwnPortal={() => navigate(PORTAL_CONFIG[currentUser.portal].dashboardRoute, true)}
        onLogout={handleLogout}
      />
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
    const pendingInfoRecords = storeRecords.filter((r) => r.status === 'pending_info');
    const historyRecords = storeRecords.filter((r) => r.status === 'completed');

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
          devPreviewEnabled={devPreviewEnabled}
          onSwitchPortal={handleSwitchPortal}
          onOpenStoreRegistration={() => {
            setStoreMobileOpen(false);
            navigate('/register/store');
          }}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          {devPreviewEnabled && (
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
                    description={`Completed refund cases settled by Bank Operations for ${activeStore.storeName} (${activeStore.storeId}).`}
                    records={historyRecords}
                    emptyMessage={`No completed refunds have been recorded for ${activeStore.storeName} yet.`}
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

  // ---- PORTAL 2: PAYMENT COMPANY PORTAL (PAYSORTER SUPPORT) ----
  if (currentUser.role === 'support_agent') {
    const flaggedCount = records.filter((r) => r.flagged).length;
    const pendingReviewCount = records.filter((r) => r.status === 'pending_review').length;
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
        <SupportSidebar
          activeNav={supportNav}
          activeOfficer={activeOfficer}
          userEmail={currentUser.email}
          paymentCompanyId={currentUser.paymentCompanyId}
          paymentCompanyName={currentUser.paymentCompanyName}
          flaggedCount={flaggedCount}
          pendingReviewCount={pendingReviewCount}
          pendingRegistrationsCount={pendingRegistrationsCount}
          mobileOpen={supportMobileOpen}
          onSelectNav={(nav) => {
            setSupportNav(nav);
            setSupportMobileOpen(false);
            if (nav === 'store_registrations') {
              refreshStoreRegistrations();
            }
          }}
          onChangeOfficer={setActiveOfficerId}
          onLogout={handleLogout}
          onCloseMobile={() => setSupportMobileOpen(false)}
          devPreviewEnabled={devPreviewEnabled}
          onSwitchPortal={handleSwitchPortal}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          {devPreviewEnabled && (
            <DevPreviewBar
              portal="payment-company"
              options={devOptions}
              activePaymentCompanyId={currentUser.paymentCompanyId}
              switching={devSwitchingEntity}
              onSwitchEntity={(next) => {
                void enterDevPreview('payment-company', next);
              }}
              onSwitchPortal={handleSwitchPortal}
            />
          )}
          <SupportHeader
            activeNav={supportNav}
            onOpenMobileMenu={() => setSupportMobileOpen(true)}
            onLogout={handleLogout}
            devPreviewEnabled={devPreviewEnabled}
            onSwitchPortal={handleSwitchPortal}
          />

          <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
            {dataLoading && records.length === 0 && supportNav !== 'store_registrations' ? (
              <p className="text-sm text-slate-500">Loading central refund records...</p>
            ) : (
              <>
                {supportNav === 'overview' && (
                  <SupportOverviewView
                    records={records}
                    onSelectCase={setSelectedSupportCase}
                    onNavigate={setSupportNav}
                  />
                )}
                {supportNav === 'cases' && (
                  <SupportCasesView
                    records={records}
                    paymentCompanyId={currentUser.paymentCompanyId}
                    paymentCompanyName={currentUser.paymentCompanyName}
                    onSelectCase={setSelectedSupportCase}
                  />
                )}
                {supportNav === 'evidence' && (
                  <SupportEvidenceView
                    records={records}
                    onVerifyDocument={handleVerifyDocument}
                    onSelectCase={setSelectedSupportCase}
                  />
                )}
                {supportNav === 'bank_tracking' && (
                  <SupportBankTrackingView
                    records={records}
                    paymentCompanyId={currentUser.paymentCompanyId}
                    paymentCompanyName={currentUser.paymentCompanyName}
                    onSelectCase={setSelectedSupportCase}
                  />
                )}
                {supportNav === 'credit_tracking' && (
                  <SupportCreditTrackingView
                    records={records}
                    onSelectCase={setSelectedSupportCase}
                  />
                )}
                {supportNav === 'store_registrations' && (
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

        <SupportCaseDrawer
          record={selectedSupportCase}
          activeOfficer={activeOfficer}
          onAssignOfficer={handleAssignOfficer}
          onAddInternalNote={handleAddInternalNote}
          onToggleFlag={handleToggleFlag}
          onRequestInfo={handleRequestStoreInfo}
          onVerifyDocument={handleVerifyDocument}
          onForwardToBank={handleForwardToBank}
          onCommunicateDecision={handleCommunicateDecision}
          onClose={() => setSelectedSupportCase(null)}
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
        devPreviewEnabled={devPreviewEnabled}
        onSwitchPortal={handleSwitchPortal}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {devPreviewEnabled && (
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
        )}
        <BankHeader
          activeNav={bankNav}
          onOpenMobileMenu={() => setBankMobileOpen(true)}
          onLogout={handleLogout}
          devPreviewEnabled={devPreviewEnabled}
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
