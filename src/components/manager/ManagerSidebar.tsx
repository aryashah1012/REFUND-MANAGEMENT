import {
  Activity,
  ArrowLeftRight,
  ClipboardCheck,
  Inbox,
  LayoutDashboard,
  MessageSquareText,
  Send,
  ShieldCheck,
  Store,
  UserCheck,
  X,
} from 'lucide-react';
import type { ManagerNavKey } from '../../types/refund';
import { getBanksForCompany } from '../../data/entities';

interface ManagerSidebarProps {
  activeNav: ManagerNavKey;
  paymentCompanyId?: string;
  paymentCompanyName?: string;
  managerName: string;
  unassignedCount: number;
  awaitingVerificationCount: number;
  pendingRegistrationsCount: number;
  mobileOpen: boolean;
  onSelectNav: (nav: ManagerNavKey) => void;
  onCloseMobile: () => void;
  onSwitchToOfficer: () => void;
  onSwitchPortal: () => void;
  isDemoMode?: boolean;
}

const NAV_ITEMS: { key: ManagerNavKey; label: string; icon: typeof LayoutDashboard }[] = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'incoming', label: 'Incoming Requests', icon: Inbox },
  { key: 'assign', label: 'Assign Officer', icon: UserCheck },
  { key: 'officer_updates', label: 'Officer Updates', icon: MessageSquareText },
  { key: 'verification', label: 'Manager Verification', icon: ClipboardCheck },
  { key: 'communications', label: 'Store Communication', icon: Send },
  { key: 'activity_history', label: 'Activity History', icon: Activity },
  { key: 'store_registrations', label: 'Store Registrations', icon: Store },
];

export function ManagerSidebar({
  activeNav,
  paymentCompanyId,
  paymentCompanyName,
  managerName,
  unassignedCount,
  awaitingVerificationCount,
  pendingRegistrationsCount,
  mobileOpen,
  onSelectNav,
  onCloseMobile,
  onSwitchToOfficer,
  onSwitchPortal,
  isDemoMode,
}: ManagerSidebarProps) {
  const partnerBanks = getBanksForCompany(paymentCompanyId);

  const content = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100 border-r border-slate-800">
      <div className="h-[72px] px-6 flex items-center justify-between border-b border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => onSelectNav('overview')}
          className="flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded-lg"
        >
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-500 text-white inline-flex items-center justify-center font-bold text-sm shrink-0 shadow-sm"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            P
          </span>
          <div>
            <span
              className="block text-base font-bold tracking-tight text-white leading-none"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              PaySorter
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-indigo-300 mt-1">
              Manager Portal
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-2 -mr-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-4 pt-5 pb-2">
        <p className="px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
          Oversight &amp; Verification
        </p>
      </div>

      <nav className="flex-1 px-3 space-y-1 overflow-y-auto" aria-label="Manager Portal navigation">
        {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
          const isActive = activeNav === key;
          const badge =
            key === 'assign'
              ? unassignedCount
              : key === 'verification'
                ? awaitingVerificationCount
                : key === 'store_registrations'
                  ? pendingRegistrationsCount
                  : 0;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectNav(key)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-white' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{label}</span>
              </span>
              {badge > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold tabular-nums shrink-0 ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : key === 'verification'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-indigo-500/20 text-indigo-300'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800 space-y-2.5 shrink-0">
        <div className="rounded-xl bg-slate-800/90 border border-slate-700/80 p-3.5 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Payment Company Manager</span>
          </div>
          <p className="text-xs font-semibold text-white truncate">{managerName}</p>
          <p className="text-[11px] text-slate-300 truncate">
            {paymentCompanyName ?? 'Payment Company'}
          </p>
          {paymentCompanyId && (
            <p className="text-[10px] font-mono text-slate-400">
              {paymentCompanyId} · {partnerBanks.length} partner banks
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onSwitchToOfficer}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-violet-200 bg-violet-950/60 hover:bg-violet-900/70 border border-violet-700/60 rounded-xl transition-colors"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Switch to Officer Portal</span>
        </button>

        <button
          type="button"
          onClick={onSwitchPortal}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition-colors"
        >
          <span>{isDemoMode ? 'Switch Demo Portal' : 'All Portals (Dev Preview)'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-[272px] shrink-0 sticky top-0 h-screen z-30">
        {content}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50" onClick={onCloseMobile} aria-hidden="true" />
          <aside className="relative w-72 max-w-[84vw] h-full z-10 shadow-2xl">{content}</aside>
        </div>
      )}
    </>
  );
}
