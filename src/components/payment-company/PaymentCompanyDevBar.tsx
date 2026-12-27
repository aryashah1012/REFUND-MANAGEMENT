import { ArrowLeftRight, FlaskConical, Headphones, ShieldCheck } from 'lucide-react';
import type { OwnerWorkspaceOptions } from '../../types/auth';
import type { PaymentCompanySubRole } from '../../types/refund';
import { SUPPORT_OFFICERS } from '../../data/stores';

interface PaymentCompanyDevBarProps {
  activeSubRole: PaymentCompanySubRole;
  activeOfficerId: string;
  activePaymentCompanyId?: string;
  options: OwnerWorkspaceOptions | null;
  switching?: boolean;
  onSwitchSubRole: (role: PaymentCompanySubRole, officerId?: string) => void;
  onSwitchCompany: (companyId: string) => void;
  onOpenRoleSelector: () => void;
  onSwitchMainPortal: () => void;
}

export function PaymentCompanyDevBar({
  activeSubRole,
  activeOfficerId,
  activePaymentCompanyId,
  options,
  switching,
  onSwitchSubRole,
  onSwitchCompany,
  onOpenRoleSelector,
  onSwitchMainPortal,
}: PaymentCompanyDevBarProps) {
  return (
    <div className="bg-amber-50 border-b border-amber-200/80 px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-2.5 text-xs shrink-0">
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 font-semibold text-amber-900 whitespace-nowrap">
          <FlaskConical className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
          <span>Dev Preview</span>
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-800 bg-amber-100 border border-amber-300/70 px-2 py-0.5 rounded-md whitespace-nowrap">
          DEV ONLY
        </span>

        {options && options.paymentCompanies.length > 1 && (
          <select
            aria-label="Active payment company"
            disabled={switching}
            value={activePaymentCompanyId ?? options.paymentCompanies[0].id}
            onChange={(e) => onSwitchCompany(e.target.value)}
            className="max-w-[210px] px-2 py-1 text-xs font-medium bg-white border border-amber-300/80 rounded-lg text-slate-800 focus:outline-none focus:border-indigo-500"
          >
            {options.paymentCompanies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.shortName} ({c.id})
              </option>
            ))}
          </select>
        )}

        <div className="inline-flex items-center rounded-lg bg-amber-100/80 border border-amber-300/70 p-0.5">
          <button
            type="button"
            disabled={switching}
            onClick={() => onSwitchSubRole('manager')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
              activeSubRole === 'manager'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-amber-900 hover:bg-white/70'
            }`}
          >
            <ShieldCheck className="w-3 h-3" aria-hidden="true" />
            <span>Manager</span>
          </button>
          <button
            type="button"
            disabled={switching}
            onClick={() => onSwitchSubRole('officer', activeOfficerId)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
              activeSubRole === 'officer'
                ? 'bg-violet-600 text-white shadow-xs'
                : 'text-amber-900 hover:bg-white/70'
            }`}
          >
            <Headphones className="w-3 h-3" aria-hidden="true" />
            <span>Officer</span>
          </button>
        </div>

        {activeSubRole === 'officer' && (
          <select
            aria-label="Active development supporting officer"
            disabled={switching}
            value={activeOfficerId}
            onChange={(e) => onSwitchSubRole('officer', e.target.value)}
            className="max-w-[230px] px-2 py-1 text-xs font-medium bg-white border border-violet-300/80 rounded-lg text-slate-800 focus:outline-none focus:border-violet-500"
          >
            {SUPPORT_OFFICERS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} ({o.id})
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenRoleSelector}
          className="px-2.5 py-1 rounded-lg bg-white hover:bg-amber-100 text-amber-900 border border-amber-300/90 font-semibold transition-colors whitespace-nowrap"
        >
          Role Selector
        </button>
        <button
          type="button"
          onClick={onSwitchMainPortal}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 font-semibold transition-colors whitespace-nowrap"
        >
          <ArrowLeftRight className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
          <span>Switch Main Portal</span>
        </button>
      </div>
    </div>
  );
}
