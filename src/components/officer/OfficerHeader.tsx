import { Headphones, Menu } from 'lucide-react';
import type { OfficerNavKey, SupportOfficer } from '../../types/refund';

interface OfficerHeaderProps {
  activeNav: OfficerNavKey;
  activeOfficer: SupportOfficer;
  paymentCompanyName?: string;
  onOpenMobileMenu: () => void;
}

const TITLES: Record<OfficerNavKey, string> = {
  overview: 'Officer Overview',
  assigned_cases: 'My Assigned Cases',
  documents: 'Document Verification',
  bank_coordination: 'Bank Coordination',
  refund_tracking: 'Refund Processing Tracking',
  submit_verification: 'Submit for Manager Verification',
};

export function OfficerHeader({
  activeNav,
  activeOfficer,
  paymentCompanyName,
  onOpenMobileMenu,
}: OfficerHeaderProps) {
  return (
    <header className="h-[72px] bg-white/95 backdrop-blur-sm border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-violet-700 hover:bg-violet-50 rounded-lg"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline-flex items-center gap-1.5 text-violet-700 font-semibold whitespace-nowrap">
            <Headphones className="w-4 h-4" aria-hidden="true" />
            <span>Officer Portal</span>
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
          {activeOfficer.name} ({activeOfficer.id}) · {paymentCompanyName ?? 'Payment Company'}
        </span>
      </div>
    </header>
  );
}
