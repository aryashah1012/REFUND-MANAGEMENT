import {
  ArrowLeftRight,
  Building2,
  ClipboardList,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Store,
  WalletCards,
  X,
} from 'lucide-react';
import type { SupportNavKey, SupportOfficer } from '../../types/refund';
import { getBanksForCompany } from '../../data/entities';
import { SUPPORT_OFFICERS } from '../../data/stores';

interface SupportSidebarProps {
  activeNav: SupportNavKey;
  activeOfficer: SupportOfficer;
  userEmail: string;
  paymentCompanyId?: string;
  paymentCompanyName?: string;
  flaggedCount: number;
  pendingReviewCount: number;
  pendingRegistrationsCount: number;
  mobileOpen: boolean;
  onSelectNav: (key: SupportNavKey) => void;
  onChangeOfficer: (officerId: string) => void;
  onLogout: () => void;
  onCloseMobile: () => void;
  devPreviewEnabled?: boolean;
  onSwitchPortal?: () => void;
}

const NAV_ITEMS: {
  key: SupportNavKey;
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
}[] = [
  { key: 'overview', label: 'Overview', href: '#/support/overview', icon: LayoutDashboard },
  { key: 'cases', label: 'All Refund Cases', href: '#/support/cases', icon: ClipboardList },
  { key: 'evidence', label: 'Evidence & Documents', href: '#/support/evidence', icon: FileCheck2 },
  { key: 'bank_tracking', label: 'Bank Coordination', href: '#/support/bank-tracking', icon: Building2 },
  { key: 'credit_tracking', label: 'Credit Tracking', href: '#/support/credit-tracking', icon: WalletCards },
  { key: 'store_registrations', label: 'Store Registrations', href: '#/support/store-registrations', icon: Store },
];

export function SupportSidebar({
  activeNav,
  activeOfficer,
  userEmail,
  paymentCompanyId,
  paymentCompanyName,
  flaggedCount,
  pendingReviewCount,
  pendingRegistrationsCount,
  mobileOpen,
  onSelectNav,
  onChangeOfficer,
  onLogout,
  onCloseMobile,
  devPreviewEnabled,
  onSwitchPortal,
}: SupportSidebarProps) {
  const partnerBanks = getBanksForCompany(paymentCompanyId);
  const navContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/80">
      <div className="h-[72px] px-6 flex items-center justify-between border-b border-slate-100 shrink-0">
        <a
          href="#/support/overview"
          onClick={(e) => {
            e.preventDefault();
            onSelectNav('overview');
          }}
          className="flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
        >
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 via-indigo-600 to-teal-500 text-white inline-flex items-center justify-center font-bold text-sm shrink-0 shadow-sm"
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

      <div className="px-4 pt-6 pb-2 flex items-center justify-between">
        <p className="px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
          Support Desk
        </p>
        {flaggedCount > 0 && (
          <span className="mr-2 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[11px] font-semibold font-mono tabular-nums">
            {flaggedCount} flagged
          </span>
        )}
      </div>

      <nav className="flex-1 px-3 space-y-1.5 overflow-y-auto" aria-label="PaySorter Support navigation">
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
                  ? 'bg-gradient-to-r from-violet-50 via-indigo-50/90 to-blue-50 text-indigo-700 shadow-[inset_0_0_0_1px_rgba(99,102,241,0.16)]'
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
              {key === 'cases' && pendingReviewCount > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold tabular-nums shrink-0 ${
                    isActive
                      ? 'bg-indigo-600 text-white'
                      : 'bg-indigo-50 text-indigo-700'
                  }`}
                >
                  {pendingReviewCount}
                </span>
              )}
              {key === 'store_registrations' && pendingRegistrationsCount > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold tabular-nums shrink-0 ${
                    isActive
                      ? 'bg-indigo-600 text-white'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {pendingRegistrationsCount}
                </span>
              )}
            </a>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-100 space-y-3 shrink-0">
        <div className="rounded-xl bg-gradient-to-br from-violet-50/70 via-indigo-50/40 to-blue-50/40 border border-indigo-100 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="active-officer-select"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-violet-600 shrink-0" aria-hidden="true" />
              <span>Support Officer</span>
            </label>
            <span className="text-[11px] font-mono font-medium text-violet-700">
              {activeOfficer.id}
            </span>
          </div>
          <select
            id="active-officer-select"
            value={activeOfficer.id}
            onChange={(e) => onChangeOfficer(e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200/90 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-colors"
          >
            {SUPPORT_OFFICERS.map((officer) => (
              <option key={officer.id} value={officer.id}>
                {officer.name} · {officer.desk}
              </option>
            ))}
          </select>
          <p className="text-[11px] font-semibold text-slate-800 truncate">
            {paymentCompanyName ?? 'Payment Company Desk'}
          </p>
          {paymentCompanyId && (
            <p className="text-[10px] font-mono text-indigo-700">
              {paymentCompanyId} · {partnerBanks.length} partner bank{partnerBanks.length === 1 ? '' : 's'}
            </p>
          )}
          <p className="text-[11px] font-mono text-violet-700 truncate">{userEmail}</p>
        </div>

        {devPreviewEnabled && onSwitchPortal ? (
          <button
            type="button"
            onClick={onSwitchPortal}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/90 rounded-xl transition-colors"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
            <span>Switch Portal</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-rose-50 hover:text-rose-700 border border-slate-200/80 rounded-xl transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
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
