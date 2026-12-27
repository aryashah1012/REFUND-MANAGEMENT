import {
  Activity,
  ArrowLeftRight,
  Building2,
  ClipboardCheck,
  FileSearch,
  FolderKanban,
  Headphones,
  LayoutDashboard,
  X,
} from 'lucide-react';
import type { OfficerNavKey, SupportOfficer } from '../../types/refund';
import { SUPPORT_OFFICERS } from '../../data/stores';

interface OfficerSidebarProps {
  activeNav: OfficerNavKey;
  activeOfficer: SupportOfficer;
  paymentCompanyId?: string;
  paymentCompanyName?: string;
  assignedCount: number;
  docsToVerifyCount: number;
  readyForVerificationCount: number;
  mobileOpen: boolean;
  onSelectNav: (nav: OfficerNavKey) => void;
  onChangeOfficer: (officerId: string) => void;
  onCloseMobile: () => void;
  onSwitchToManager: () => void;
  onSwitchPortal: () => void;
  isDemoMode?: boolean;
}

const NAV_ITEMS: { key: OfficerNavKey; label: string; icon: typeof LayoutDashboard }[] = [
  { key: 'overview', label: 'Officer Overview', icon: LayoutDashboard },
  { key: 'assigned_cases', label: 'My Assigned Cases', icon: FolderKanban },
  { key: 'documents', label: 'Document Verification', icon: FileSearch },
  { key: 'bank_coordination', label: 'Bank Coordination', icon: Building2 },
  { key: 'refund_tracking', label: 'Refund Processing', icon: Activity },
  { key: 'submit_verification', label: 'Submit for Verification', icon: ClipboardCheck },
];

export function OfficerSidebar({
  activeNav,
  activeOfficer,
  paymentCompanyId,
  paymentCompanyName,
  assignedCount,
  docsToVerifyCount,
  readyForVerificationCount,
  mobileOpen,
  onSelectNav,
  onChangeOfficer,
  onCloseMobile,
  onSwitchToManager,
  onSwitchPortal,
  isDemoMode,
}: OfficerSidebarProps) {
  const content = (
    <div className="flex flex-col h-full bg-white text-slate-900 border-r border-slate-200/90">
      <div className="h-[72px] px-6 flex items-center justify-between border-b border-slate-200/80 shrink-0">
        <button
          type="button"
          onClick={() => onSelectNav('overview')}
          className="flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 rounded-lg"
        >
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-teal-500 text-white inline-flex items-center justify-center font-bold text-sm shrink-0 shadow-sm"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            P
          </span>
          <div>
            <span
              className="block text-base font-bold tracking-tight text-slate-900 leading-none"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              PaySorter
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-violet-700 mt-1">
              Supporting Officer
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-2 -mr-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-4 pt-5 pb-2">
        <p className="px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
          Case Handling Desk
        </p>
      </div>

      <nav
        className="flex-1 px-3 space-y-1 overflow-y-auto"
        aria-label="Supporting Officer Portal navigation"
      >
        {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
          const isActive = activeNav === key;
          const badge =
            key === 'assigned_cases'
              ? assignedCount
              : key === 'documents'
                ? docsToVerifyCount
                : key === 'submit_verification'
                  ? readyForVerificationCount
                  : 0;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectNav(key)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-violet-50/70 hover:text-violet-900'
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
                      : key === 'documents'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-violet-100 text-violet-800'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200/80 space-y-2.5 shrink-0 bg-slate-50/60">
        <div className="rounded-xl bg-white border border-violet-200/80 p-3.5 space-y-2 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-700">
            <Headphones className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{isDemoMode ? 'Active Officer (Demo)' : 'Active Officer (Dev)'}</span>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-900 truncate">{activeOfficer.name}</p>
            <p className="text-[11px] text-slate-500 truncate">
              {activeOfficer.id} · {activeOfficer.desk}
            </p>
            {paymentCompanyId && (
              <p className="text-[10px] font-mono text-slate-400 mt-0.5 truncate">
                {paymentCompanyName ?? paymentCompanyId} ({paymentCompanyId})
              </p>
            )}
          </div>
          <select
            aria-label="Switch active development officer"
            value={activeOfficer.id}
            onChange={(e) => onChangeOfficer(e.target.value)}
            className="w-full px-2.5 py-1.5 text-[11px] font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-violet-500"
          >
            {SUPPORT_OFFICERS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} ({o.id})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onSwitchToManager}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl transition-colors"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Switch to Manager Portal</span>
        </button>

        <button
          type="button"
          onClick={onSwitchPortal}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-600 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors"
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
          <div className="fixed inset-0 bg-slate-950/40" onClick={onCloseMobile} aria-hidden="true" />
          <aside className="relative w-72 max-w-[84vw] h-full z-10 shadow-2xl">{content}</aside>
        </div>
      )}
    </>
  );
}
