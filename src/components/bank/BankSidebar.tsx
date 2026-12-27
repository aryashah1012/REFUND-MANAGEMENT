import {
  ArrowLeftRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  WalletCards,
  X,
} from 'lucide-react';
import type { AuthUser } from '../../types/auth';

export type BankNavKey = 'overview' | 'submissions' | 'initiation' | 'settlements';

interface BankSidebarProps {
  activeNav: BankNavKey;
  user: AuthUser;
  pendingCount: number;
  readyToInitiateCount: number;
  mobileOpen: boolean;
  onSelectNav: (nav: BankNavKey) => void;
  onLogout: () => void;
  onCloseMobile: () => void;
  devPreviewEnabled?: boolean;
  onSwitchPortal?: () => void;
}

const NAV_ITEMS: {
  key: BankNavKey;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'submissions', label: 'Bank Submissions', icon: ClipboardList },
  { key: 'initiation', label: 'Refund Initiation', icon: WalletCards },
  { key: 'settlements', label: 'Credit Confirmation', icon: CheckCircle2 },
];

export function BankSidebar({
  activeNav,
  user,
  pendingCount,
  readyToInitiateCount,
  mobileOpen,
  onSelectNav,
  onLogout,
  onCloseMobile,
  devPreviewEnabled,
  onSwitchPortal,
}: BankSidebarProps) {
  const navContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/80">
      <div className="h-[72px] px-6 flex items-center justify-between border-b border-slate-100 shrink-0">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 text-white inline-flex items-center justify-center font-bold text-sm shrink-0 shadow-sm"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            P
          </span>
          <div>
            <span
              className="text-lg font-bold tracking-tight text-slate-900 leading-none block"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              PaySorter
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-teal-600">
              Bank Ops
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-2 -mr-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-4 pt-6 pb-2">
        <p className="px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
          Bank Desk
        </p>
      </div>

      <nav className="flex-1 px-3 space-y-1.5 overflow-y-auto" aria-label="Bank Operations navigation">
        {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
          const isActive = activeNav === key;
          const badge =
            key === 'submissions' ? pendingCount : key === 'initiation' ? readyToInitiateCount : 0;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectNav(key)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-gradient-to-r from-teal-50 to-cyan-50 text-teal-700 shadow-[inset_0_0_0_1px_rgba(20,184,166,0.2)]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span className="inline-flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-teal-600' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{label}</span>
              </span>
              {badge > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold tabular-nums shrink-0 ${
                    isActive ? 'bg-teal-600 text-white' : 'bg-teal-50 text-teal-700'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-100 space-y-2.5 shrink-0">
        <div className="rounded-xl bg-gradient-to-br from-teal-50/70 to-cyan-50/40 border border-teal-100 p-3.5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <Building2 className="w-3.5 h-3.5 text-teal-600 shrink-0" aria-hidden="true" />
            <span className="truncate">{user.name}</span>
          </div>
          <p className="text-[11px] font-medium text-slate-700 truncate">
            {user.bankInstitution ?? 'Partner Settlement Bank'}
          </p>
          {user.bankId && (
            <p className="text-[10px] font-mono text-teal-700 font-semibold">
              Bank ID: {user.bankId}
            </p>
          )}
          <p className="text-[11px] font-mono text-teal-700 truncate">{user.email}</p>
        </div>

        {devPreviewEnabled && onSwitchPortal ? (
          <button
            type="button"
            onClick={onSwitchPortal}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/90 transition-colors"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
            <span>Switch Portal</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-rose-50 hover:text-rose-700 border border-slate-200/80 transition-colors"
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
