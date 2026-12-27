import { Menu, Plus } from 'lucide-react';
import type { StoreStaffNavKey } from '../../types/refund';

interface TopHeaderProps {
  activeNav: StoreStaffNavKey;
  onOpenMobileMenu: () => void;
  onRegisterClick: () => void;
}

const ROUTE_TITLES: Record<StoreStaffNavKey, string> = {
  overview: 'Overview',
  register: 'Register New Refund',
  all_requests: 'All Refund Requests',
  pending_info: 'Pending Information',
  history: 'Refund History',
};

export function TopHeader({
  activeNav,
  onOpenMobileMenu,
  onRegisterClick,
}: TopHeaderProps) {
  return (
    <header className="h-[72px] bg-white/90 backdrop-blur-sm border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-6 sticky top-0 z-20 shrink-0">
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
          <span className="text-slate-400 font-medium hidden sm:inline whitespace-nowrap">
            Store Staff
          </span>
          <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
            /
          </span>
          <h1 className="font-semibold text-slate-900 truncate tracking-tight">
            {ROUTE_TITLES[activeNav]}
          </h1>
        </div>
      </div>

      <button
        type="button"
        onClick={onRegisterClick}
        className="fintech-btn-primary inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 text-sm font-medium text-white rounded-xl transition-colors duration-150 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-600"
      >
        <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Register New Refund</span>
      </button>
    </header>
  );
}
