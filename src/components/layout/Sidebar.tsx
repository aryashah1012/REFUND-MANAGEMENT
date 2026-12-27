import {
  AlertCircle,
  ArrowLeftRight,
  ClipboardList,
  History,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  Store,
  UserPlus,
  X,
} from 'lucide-react';
import type { StoreProfile, StoreStaffNavKey } from '../../types/refund';
import { getPaymentCompanyById } from '../../data/entities';

interface SidebarProps {
  activeNav: StoreStaffNavKey;
  activeStore: StoreProfile;
  userEmail: string;
  pendingInfoCount: number;
  mobileOpen: boolean;
  onSelectNav: (key: StoreStaffNavKey) => void;
  onLogout: () => void;
  onCloseMobile: () => void;
  devPreviewEnabled?: boolean;
  onSwitchPortal?: () => void;
  onOpenStoreRegistration?: () => void;
}

const NAV_ITEMS: {
  key: StoreStaffNavKey;
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
}[] = [
  { key: 'overview', label: 'Overview', href: '#/overview', icon: LayoutDashboard },
  { key: 'register', label: 'Register New Refund', href: '#/register', icon: PlusCircle },
  { key: 'all_requests', label: 'All Refund Requests', href: '#/all-requests', icon: ClipboardList },
  { key: 'pending_info', label: 'Pending Information', href: '#/pending-info', icon: AlertCircle },
  { key: 'history', label: 'Refund History', href: '#/history', icon: History },
];

export function Sidebar({
  activeNav,
  activeStore,
  userEmail,
  pendingInfoCount,
  mobileOpen,
  onSelectNav,
  onLogout,
  onCloseMobile,
  devPreviewEnabled,
  onSwitchPortal,
  onOpenStoreRegistration,
}: SidebarProps) {
  const navContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/80">
      <div className="h-[72px] px-6 flex items-center justify-between border-b border-slate-100 shrink-0">
        <a
          href="#/overview"
          onClick={(e) => {
            e.preventDefault();
            onSelectNav('overview');
          }}
          className="flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
        >
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white inline-flex items-center justify-center font-bold text-sm shrink-0 shadow-sm"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            P
          </span>
          <span
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            PaySorter
          </span>
        </a>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-2 -mr-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-4 pt-6 pb-2">
        <p className="px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
          Workspace
        </p>
      </div>

      <nav className="flex-1 px-3 space-y-1.5 overflow-y-auto" aria-label="Store Staff navigation">
        {NAV_ITEMS.map(({ key, label, href, icon: Icon }) => {
          const isActive = activeNav === key;
          return (
            <a
              key={key}
              href={href}
              onClick={(e) => {
                e.preventDefault();
                onSelectNav(key);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                isActive
                  ? 'bg-gradient-to-r from-blue-50 via-indigo-50/90 to-violet-50 text-indigo-700 shadow-[inset_0_0_0_1px_rgba(99,102,241,0.16)]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span className="inline-flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-indigo-600' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{label}</span>
              </span>
              {key === 'pending_info' && pendingInfoCount > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold tabular-nums shrink-0 ${
                    isActive
                      ? 'bg-violet-600 text-white'
                      : 'bg-violet-50 text-violet-700'
                  }`}
                >
                  {pendingInfoCount}
                </span>
              )}
            </a>
          );
        })}

        {devPreviewEnabled && onOpenStoreRegistration && (
          <div className="pt-4 mt-4 border-t border-slate-100 space-y-1.5">
            <p className="px-3 text-[10px] font-semibold tracking-wider text-amber-700 uppercase">
              Development Testing
            </p>
            <button
              type="button"
              onClick={onOpenStoreRegistration}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-amber-50 hover:text-amber-900 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <UserPlus className="w-[18px] h-[18px] shrink-0 text-amber-600" aria-hidden="true" />
              <span className="truncate">Store Registration</span>
            </button>
          </div>
        )}
      </nav>

      <div className="p-4 border-t border-slate-100 space-y-2.5 shrink-0">
        <div className="rounded-xl bg-gradient-to-br from-slate-50 via-indigo-50/40 to-blue-50/40 border border-slate-200/80 p-3.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <Store className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
              <span>Assigned Store</span>
            </span>
            <span className="text-[11px] font-mono font-medium text-indigo-700">
              {activeStore.storeId}
            </span>
          </div>

          <p className="text-xs font-medium text-slate-800 truncate">
            {activeStore.storeName} · {activeStore.city}
          </p>

          <p className="text-[11px] text-slate-500 truncate">
            {activeStore.defaultStaffName}
          </p>
          {activeStore.paymentCompanyId && (
            <p className="text-[11px] text-slate-600 truncate">
              <span className="font-medium">Processor:</span>{' '}
              {getPaymentCompanyById(activeStore.paymentCompanyId)?.shortName ?? activeStore.paymentCompanyId}{' '}
              <span className="font-mono text-[10px] text-slate-500">({activeStore.paymentCompanyId})</span>
            </p>
          )}
          <p className="text-[11px] font-mono text-indigo-700 truncate">{userEmail}</p>
        </div>

        {devPreviewEnabled && onSwitchPortal ? (
          <button
            type="button"
            onClick={onSwitchPortal}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/90 transition-colors whitespace-nowrap"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
            <span>Switch Portal</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-rose-50 hover:text-rose-700 border border-slate-200/80 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-[272px] shrink-0 sticky top-0 h-screen z-30">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/25"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[84vw] h-full z-10 shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
