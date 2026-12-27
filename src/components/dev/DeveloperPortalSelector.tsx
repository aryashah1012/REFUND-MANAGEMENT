import {
  ArrowRight,
  Building2,
  FlaskConical,
  ShieldCheck,
  Store,
} from 'lucide-react';
import type { OwnerWorkspaceOptions, PortalSlug } from '../../types/auth';

interface DeveloperPortalSelectorProps {
  options: OwnerWorkspaceOptions | null;
  selectedStoreId: string;
  selectedPaymentCompanyId: string;
  selectedBankId: string;
  enteringPortal: PortalSlug | null;
  errorMessage?: string | null;
  onChangeStoreId: (storeId: string) => void;
  onChangePaymentCompanyId: (companyId: string) => void;
  onChangeBankId: (bankId: string) => void;
  onOpenPortal: (portal: PortalSlug) => void;
}

const CARD_CONFIG: {
  portal: PortalSlug;
  title: string;
  badge: string;
  description: string;
  topBar: string;
  iconBg: string;
  accentText: string;
  buttonStyle: string;
  ringStyle: string;
  icon: typeof Store;
}[] = [
  {
    portal: 'store',
    title: 'Store Staff Portal',
    badge: 'Merchant Workspace',
    description:
      'Manage store refund requests, submit supporting documents and track refund progress.',
    topBar: 'from-blue-500 to-indigo-600',
    iconBg: 'bg-gradient-to-br from-blue-500 to-indigo-600 text-white',
    accentText: 'text-blue-700',
    buttonStyle:
      'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white',
    ringStyle: 'focus-visible:ring-blue-500',
    icon: Store,
  },
  {
    portal: 'payment-company',
    title: 'Payment Company Portal',
    badge: 'PaySorter Support',
    description:
      'Review store requests, manage evidence, forward refunds to banks and monitor bank responses.',
    topBar: 'from-indigo-500 to-violet-600',
    iconBg: 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white',
    accentText: 'text-violet-700',
    buttonStyle:
      'bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white',
    ringStyle: 'focus-visible:ring-violet-500',
    icon: ShieldCheck,
  },
  {
    portal: 'bank',
    title: 'Bank Operations Portal',
    badge: 'Settlement Desk',
    description:
      'Review incoming refund requests, make bank decisions, record refund initiation and confirm credit.',
    topBar: 'from-teal-500 to-cyan-600',
    iconBg: 'bg-gradient-to-br from-teal-500 to-cyan-600 text-white',
    accentText: 'text-teal-700',
    buttonStyle:
      'bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-700 hover:to-cyan-700 text-white',
    ringStyle: 'focus-visible:ring-teal-500',
    icon: Building2,
  },
];

export function DeveloperPortalSelector({
  options,
  selectedStoreId,
  selectedPaymentCompanyId,
  selectedBankId,
  enteringPortal,
  errorMessage,
  onChangeStoreId,
  onChangePaymentCompanyId,
  onChangeBankId,
  onOpenPortal,
}: DeveloperPortalSelectorProps) {
  return (
    <div className="min-h-screen flex flex-col text-slate-900">
      <header className="bg-white/90 border-b border-slate-200/80 px-6 sm:px-10 h-[72px] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white inline-flex items-center justify-center font-bold text-sm shadow-sm"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            P
          </span>
          <div>
            <p
              className="text-lg font-bold tracking-tight text-slate-900 leading-none"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              PaySorter
            </p>
            <p className="text-[11px] font-medium text-slate-500 mt-0.5">
              Refund Coordination Platform
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200/90 px-3 py-1.5 rounded-lg">
          <FlaskConical className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
          <span>DEVELOPMENT / DEMO</span>
        </span>
      </header>

      <main className="flex-1 w-full max-w-[1180px] mx-auto px-5 sm:px-8 py-12 sm:py-16 flex flex-col justify-center">
        <div className="max-w-2xl mx-auto text-center space-y-3 mb-12">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Temporary Developer Preview Mode
          </p>
          <h1
            className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            PaySorter – Developer Preview
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Development environment. Select a portal to explore and test.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="max-w-2xl mx-auto mb-6 w-full rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700 text-center"
          >
            {errorMessage}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {CARD_CONFIG.map((card) => {
            const Icon = card.icon;
            const isOpening = enteringPortal === card.portal;
            const isBusy = enteringPortal !== null;

            return (
              <div
                key={card.portal}
                className="fintech-card rounded-2xl overflow-hidden flex flex-col text-left hover:border-slate-300 transition-colors"
              >
                <div className={`h-1.5 w-full bg-gradient-to-r ${card.topBar}`} />
                <div className="p-7 flex flex-col flex-1">
                  <div
                    className={`w-12 h-12 rounded-2xl ${card.iconBg} inline-flex items-center justify-center shadow-sm mb-6`}
                  >
                    <Icon className="w-6 h-6" aria-hidden="true" />
                  </div>

                  <p className={`text-[11px] font-semibold uppercase tracking-wider ${card.accentText}`}>
                    {card.badge}
                  </p>
                  <h2
                    className="text-xl font-bold text-slate-900 mt-1.5 tracking-tight"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {card.title}
                  </h2>
                  <p className="text-sm text-slate-600 mt-2.5 leading-relaxed flex-1">
                    {card.description}
                  </p>

                  {card.portal === 'store' && options && options.stores.length > 0 && (
                    <div className="mt-5 space-y-1.5">
                      <label
                        htmlFor="dev-select-store"
                        className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                      >
                        Active Store Branch
                      </label>
                      <select
                        id="dev-select-store"
                        value={selectedStoreId}
                        onChange={(e) => onChangeStoreId(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      >
                        {options.stores.map((store) => (
                          <option key={store.storeId} value={store.storeId}>
                            {store.storeName} ({store.storeId}) · {store.paymentCompanyName}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {card.portal === 'payment-company' &&
                    options &&
                    options.paymentCompanies.length > 0 && (
                      <div className="mt-5 space-y-1.5">
                        <label
                          htmlFor="dev-select-company"
                          className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                        >
                          Active Payment Company
                        </label>
                        <select
                          id="dev-select-company"
                          value={selectedPaymentCompanyId}
                          onChange={(e) => onChangePaymentCompanyId(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                        >
                          {options.paymentCompanies.map((company) => (
                            <option key={company.id} value={company.id}>
                              {company.name} ({company.id})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                  {card.portal === 'bank' && options && options.banks.length > 0 && (
                    <div className="mt-5 space-y-1.5">
                      <label
                        htmlFor="dev-select-bank"
                        className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                      >
                        Active Partner Bank
                      </label>
                      <select
                        id="dev-select-bank"
                        value={selectedBankId}
                        onChange={(e) => onChangeBankId(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                      >
                        {options.banks.map((bank) => (
                          <option key={bank.id} value={bank.id}>
                            {bank.name} ({bank.id})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="mt-6 pt-5 border-t border-slate-100">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onOpenPortal(card.portal)}
                      className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${card.ringStyle} ${card.buttonStyle}`}
                    >
                      <span>{isOpening ? 'Opening Portal...' : 'Open Portal'}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-10 rounded-xl bg-amber-50/70 border border-amber-200/80 px-5 py-3.5 text-center max-w-3xl mx-auto">
          <p className="text-xs text-amber-900 leading-relaxed">
            <strong className="font-semibold">DEVELOPMENT / DEMO:</strong>{' '}
            All three portals share the live test refund database and preserve role-based rules.
            Existing login authentication, user accounts, passwords, and store registration
            approvals remain intact and automatically re-enable outside development mode.
          </p>
        </div>
      </main>
    </div>
  );
}
