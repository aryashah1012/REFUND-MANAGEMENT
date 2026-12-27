import { useState } from 'react';
import {
  ArrowLeftRight,
  FlaskConical,
  Headphones,
  LogOut,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import type { OwnerWorkspaceOptions, PortalSlug } from '../../types/auth';
import type { PaymentCompanySubRole } from '../../types/refund';
import { SUPPORT_OFFICERS } from '../../data/stores';

interface DemoModeBarProps {
  portal: PortalSlug;
  options: OwnerWorkspaceOptions | null;
  activeStoreId?: string;
  activePaymentCompanyId?: string;
  activeBankId?: string;
  activeSubRole?: PaymentCompanySubRole;
  activeOfficerId?: string;
  switching?: boolean;
  resetting?: boolean;
  onSwitchEntity: (next: {
    storeId?: string;
    paymentCompanyId?: string;
    bankId?: string;
    paymentCompanyRole?: PaymentCompanySubRole;
    officerId?: string;
  }) => void;
  onSwitchPortal: () => void;
  onResetDemo: () => Promise<void>;
  onExitDemo: () => void;
}

export function DemoModeBar({
  portal,
  options,
  activeStoreId,
  activePaymentCompanyId,
  activeBankId,
  activeSubRole = 'manager',
  activeOfficerId = SUPPORT_OFFICERS[0].id,
  switching,
  resetting,
  onSwitchEntity,
  onSwitchPortal,
  onResetDemo,
  onExitDemo,
}: DemoModeBarProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const handleConfirmReset = async () => {
    setConfirmReset(false);
    await onResetDemo();
  };

  return (
    <div className="bg-amber-50 border-b border-amber-300/80 px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-2.5 text-xs shrink-0">
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-950 bg-amber-200/80 border border-amber-400/70 px-2 py-0.5 rounded-md whitespace-nowrap">
          <FlaskConical className="w-3 h-3 text-amber-800 shrink-0" aria-hidden="true" />
          <span>DEMO MODE</span>
        </span>
        <span className="hidden xl:inline text-[11px] font-medium text-amber-900 whitespace-nowrap">
          Isolated sandbox data · No real transactions or emails
        </span>

        {portal === 'store' && options && options.stores.length > 1 && (
          <select
            aria-label="Demo store branch"
            disabled={switching || resetting}
            value={activeStoreId ?? options.stores[0].storeId}
            onChange={(e) => onSwitchEntity({ storeId: e.target.value })}
            className="max-w-[230px] px-2.5 py-1 text-xs font-medium bg-white border border-amber-300 rounded-lg text-slate-800 focus:outline-none focus:border-indigo-500"
          >
            {options.stores.map((store) => (
              <option key={store.storeId} value={store.storeId}>
                {store.storeName} ({store.storeId})
              </option>
            ))}
          </select>
        )}

        {portal === 'payment-company' && (
          <>
            {options && options.paymentCompanies.length > 1 && (
              <select
                aria-label="Demo payment company"
                disabled={switching || resetting}
                value={activePaymentCompanyId ?? options.paymentCompanies[0].id}
                onChange={(e) =>
                  onSwitchEntity({
                    paymentCompanyId: e.target.value,
                    paymentCompanyRole: activeSubRole,
                    officerId: activeSubRole === 'officer' ? activeOfficerId : undefined,
                  })
                }
                className="max-w-[200px] px-2 py-1 text-xs font-medium bg-white border border-amber-300 rounded-lg text-slate-800 focus:outline-none focus:border-indigo-500"
              >
                {options.paymentCompanies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.shortName} ({c.id})
                  </option>
                ))}
              </select>
            )}

            <div className="inline-flex items-center rounded-lg bg-amber-100/90 border border-amber-300/80 p-0.5">
              <button
                type="button"
                disabled={switching || resetting}
                onClick={() =>
                  onSwitchEntity({
                    paymentCompanyId: activePaymentCompanyId,
                    paymentCompanyRole: 'manager',
                  })
                }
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
                disabled={switching || resetting}
                onClick={() =>
                  onSwitchEntity({
                    paymentCompanyId: activePaymentCompanyId,
                    paymentCompanyRole: 'officer',
                    officerId: activeOfficerId,
                  })
                }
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
                aria-label="Demo supporting officer"
                disabled={switching || resetting}
                value={activeOfficerId}
                onChange={(e) =>
                  onSwitchEntity({
                    paymentCompanyId: activePaymentCompanyId,
                    paymentCompanyRole: 'officer',
                    officerId: e.target.value,
                  })
                }
                className="max-w-[210px] px-2 py-1 text-xs font-medium bg-white border border-violet-300 rounded-lg text-slate-800 focus:outline-none focus:border-violet-500"
              >
                {SUPPORT_OFFICERS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.id})
                  </option>
                ))}
              </select>
            )}
          </>
        )}

        {portal === 'bank' && options && options.banks.length > 1 && (
          <select
            aria-label="Demo partner bank"
            disabled={switching || resetting}
            value={activeBankId ?? options.banks[0].id}
            onChange={(e) => onSwitchEntity({ bankId: e.target.value })}
            className="max-w-[230px] px-2.5 py-1 text-xs font-medium bg-white border border-amber-300 rounded-lg text-slate-800 focus:outline-none focus:border-teal-500"
          >
            {options.banks.map((bank) => (
              <option key={bank.id} value={bank.id}>
                {bank.name} ({bank.id})
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onSwitchPortal}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 font-semibold transition-colors whitespace-nowrap"
        >
          <ArrowLeftRight className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
          <span>Switch Demo Portal</span>
        </button>

        {confirmReset ? (
          <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-lg px-2 py-0.5">
            <span className="text-[11px] font-medium text-rose-800 whitespace-nowrap">
              Reset sandbox?
            </span>
            <button
              type="button"
              disabled={resetting}
              onClick={handleConfirmReset}
              className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold disabled:opacity-60"
            >
              {resetting ? 'Resetting...' : 'Yes'}
            </button>
            <button
              type="button"
              disabled={resetting}
              onClick={() => setConfirmReset(false)}
              className="px-1.5 py-0.5 rounded text-slate-600 hover:bg-white text-[11px] font-medium"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={resetting}
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-amber-100 text-amber-900 border border-amber-300/90 font-semibold transition-colors whitespace-nowrap disabled:opacity-60"
          >
            <RotateCcw className="w-3 h-3 text-amber-700" aria-hidden="true" />
            <span>Reset Demo Data</span>
          </button>
        )}

        <button
          type="button"
          onClick={onExitDemo}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3 h-3" aria-hidden="true" />
          <span>Exit Demo</span>
        </button>
      </div>
    </div>
  );
}
