import { ArrowLeftRight, FlaskConical } from 'lucide-react';
import type { OwnerWorkspaceOptions, PortalSlug } from '../../types/auth';

interface DevPreviewBarProps {
  portal: PortalSlug;
  options: OwnerWorkspaceOptions | null;
  activeStoreId?: string;
  activePaymentCompanyId?: string;
  activeBankId?: string;
  switching?: boolean;
  onSwitchEntity: (next: {
    storeId?: string;
    paymentCompanyId?: string;
    bankId?: string;
  }) => void;
  onSwitchPortal: () => void;
}

export function DevPreviewBar({
  portal,
  options,
  activeStoreId,
  activePaymentCompanyId,
  activeBankId,
  switching,
  onSwitchEntity,
  onSwitchPortal,
}: DevPreviewBarProps) {
  return (
    <div className="bg-amber-50 border-b border-amber-200/80 px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-2.5 text-xs shrink-0">
      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
        <span className="inline-flex items-center gap-1.5 font-semibold text-amber-900 whitespace-nowrap">
          <FlaskConical className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
          <span>Developer Preview</span>
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-800 bg-amber-100 border border-amber-300/70 px-2 py-0.5 rounded-md whitespace-nowrap">
          DEVELOPMENT / DEMO
        </span>

        {portal === 'store' && options && options.stores.length > 1 && (
          <select
            aria-label="Preview store branch"
            disabled={switching}
            value={activeStoreId ?? options.stores[0].storeId}
            onChange={(e) => onSwitchEntity({ storeId: e.target.value })}
            className="max-w-[260px] px-2.5 py-1 text-xs font-medium bg-white border border-amber-300/80 rounded-lg text-slate-800 focus:outline-none focus:border-indigo-500"
          >
            {options.stores.map((store) => (
              <option key={store.storeId} value={store.storeId}>
                {store.storeName} ({store.storeId})
              </option>
            ))}
          </select>
        )}

        {portal === 'payment-company' && options && options.paymentCompanies.length > 1 && (
          <select
            aria-label="Preview payment company"
            disabled={switching}
            value={activePaymentCompanyId ?? options.paymentCompanies[0].id}
            onChange={(e) => onSwitchEntity({ paymentCompanyId: e.target.value })}
            className="max-w-[260px] px-2.5 py-1 text-xs font-medium bg-white border border-amber-300/80 rounded-lg text-slate-800 focus:outline-none focus:border-violet-500"
          >
            {options.paymentCompanies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.name} ({company.id})
              </option>
            ))}
          </select>
        )}

        {portal === 'bank' && options && options.banks.length > 1 && (
          <select
            aria-label="Preview partner bank"
            disabled={switching}
            value={activeBankId ?? options.banks[0].id}
            onChange={(e) => onSwitchEntity({ bankId: e.target.value })}
            className="max-w-[260px] px-2.5 py-1 text-xs font-medium bg-white border border-amber-300/80 rounded-lg text-slate-800 focus:outline-none focus:border-teal-500"
          >
            {options.banks.map((bank) => (
              <option key={bank.id} value={bank.id}>
                {bank.name} ({bank.id})
              </option>
            ))}
          </select>
        )}
      </div>

      <button
        type="button"
        onClick={onSwitchPortal}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 font-semibold transition-colors whitespace-nowrap shrink-0"
      >
        <ArrowLeftRight className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
        <span>Switch Portal</span>
      </button>
    </div>
  );
}
