import { ArrowLeftRight, LogOut, Menu } from 'lucide-react';
import type { SupportNavKey } from '../../types/refund';

interface SupportHeaderProps {
  activeNav: SupportNavKey;
  onOpenMobileMenu: () => void;
  onLogout: () => void;
  devPreviewEnabled?: boolean;
  onSwitchPortal?: () => void;
}

const ROUTE_TITLES: Record<SupportNavKey, string> = {
  overview: 'Overview',
  cases: 'All Refund Cases',
  evidence: 'Evidence & Documents',
  bank_tracking: 'Bank Coordination',
  credit_tracking: 'Credit Tracking',
  store_registrations: 'Store Registrations',
};

export function SupportHeader({
  activeNav,
  onOpenMobileMenu,
  onLogout,
  devPreviewEnabled,
  onSwitchPortal,
}: SupportHeaderProps) {
  return (
    <header className="h-[72px] bg-white/90 backdrop-blur-sm border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="text-violet-600 font-semibold hidden sm:inline whitespace-nowrap">
            PaySorter Support
          </span>
          <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
            /
          </span>
          <h1 className="font-semibold text-slate-900 truncate tracking-tight">
            {ROUTE_TITLES[activeNav]}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap">
          Bank &amp; credit events are illustrative test data
        </span>
        {devPreviewEnabled && onSwitchPortal ? (
          <button
            type="button"
            onClick={onSwitchPortal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/90 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
            <span>Switch Portal</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        )}
      </div>
    </header>
  );
}
