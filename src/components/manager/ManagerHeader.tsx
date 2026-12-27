import { Menu, ShieldCheck } from 'lucide-react';
import type { ManagerNavKey } from '../../types/refund';

interface ManagerHeaderProps {
  activeNav: ManagerNavKey;
  paymentCompanyName?: string;
  onOpenMobileMenu: () => void;
}

const TITLES: Record<ManagerNavKey, string> = {
  overview: 'Manager Overview',
  incoming: 'Incoming Refund Requests',
  assign: 'Assign Supporting Officer',
  officer_updates: 'Officer Updates',
  verification: 'Awaiting Manager Verification',
  communications: 'Final Store Communication',
  activity_history: 'Manager Activity History',
  store_registrations: 'Store Registrations',
};

export function ManagerHeader({
  activeNav,
  paymentCompanyName,
  onOpenMobileMenu,
}: ManagerHeaderProps) {
  return (
    <header className="h-[72px] bg-white/95 backdrop-blur-sm border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="inline-flex items-center gap-1.5 text-indigo-700 font-semibold hidden sm:inline-flex whitespace-nowrap">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Manager Portal</span>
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
          {paymentCompanyName ?? 'Payment Company'} · Bank data is simulated test data
        </span>
      </div>
    </header>
  );
}
