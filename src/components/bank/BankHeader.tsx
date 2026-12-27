import { ArrowLeftRight, LogOut, Menu } from 'lucide-react';
import type { BankNavKey } from './BankSidebar';

interface BankHeaderProps {
  activeNav: BankNavKey;
  onOpenMobileMenu: () => void;
  onLogout: () => void;
  devPreviewEnabled?: boolean;
  onSwitchPortal?: () => void;
}

const TITLES: Record<BankNavKey, string> = {
  overview: 'Overview',
  submissions: 'Bank Submissions',
  initiation: 'Refund Initiation',
  settlements: 'Credit Confirmation',
};

export function BankHeader({
  activeNav,
  onOpenMobileMenu,
  onLogout,
  devPreviewEnabled,
  onSwitchPortal,
}: BankHeaderProps) {
  return (
    <header className="h-[72px] bg-white/90 backdrop-blur-sm border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-teal-700 hover:bg-teal-50 rounded-lg"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="text-teal-600 font-semibold hidden sm:inline whitespace-nowrap">
            Bank Operations
          </span>
          <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
            /
          </span>
          <h1 className="font-semibold text-slate-900 truncate tracking-tight">
            {TITLES[activeNav]}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap">
          Illustrative test bank processing environment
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 rounded-xl transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        )}
      </div>
    </header>
  );
}
