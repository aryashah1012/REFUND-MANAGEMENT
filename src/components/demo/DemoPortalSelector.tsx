import {
  ArrowLeft,
  ArrowRight,
  Building2,
  FlaskConical,
  ShieldCheck,
  Store,
} from 'lucide-react';
import type { OwnerWorkspaceOptions, PortalSlug } from '../../types/auth';

interface DemoPortalSelectorProps {
  options: OwnerWorkspaceOptions | null;
  selectedStoreId: string;
  selectedPaymentCompanyId: string;
  selectedBankId: string;
  enteringPortal: PortalSlug | null;
  errorMessage?: string | null;
  onChangeStoreId: (storeId: string) => void;
  onChangePaymentCompanyId: (companyId: string) => void;
  onChangeBankId: (bankId: string) => void;
  onSelectPortal: (portal: PortalSlug) => void;
  onBackToLanding: () => void;
}

export function DemoPortalSelector({
  options,
  selectedStoreId,
  selectedPaymentCompanyId,
  selectedBankId,
  enteringPortal,
  errorMessage,
  onChangeStoreId,
  onChangePaymentCompanyId,
  onChangeBankId,
  onSelectPortal,
  onBackToLanding,
}: DemoPortalSelectorProps) {
  const isBusy = enteringPortal !== null;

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
              Interactive Demo Workspace
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200/90 px-3 py-1.5 rounded-lg">
            <FlaskConical className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
            <span>DEMO MODE</span>
          </span>
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Back to Login</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1180px] mx-auto px-5 sm:px-8 py-12 sm:py-16 flex flex-col justify-center">
        <div className="max-w-2xl mx-auto text-center space-y-3 mb-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
            Interactive Sandbox · No Credentials or Registration Required
          </p>
          <h1
            className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Explore the PaySorter Demo
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Try the complete refund workflow across Store, Payment Company, and Bank portals.
            All three demo portals share one isolated sandbox dataset that stays saved across page refreshes.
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
          {/* STORE PORTAL */}
          <div className="fintech-card rounded-2xl overflow-hidden flex flex-col text-left hover:border-blue-300 transition-colors">
            <div className="h-1.5 w-full bg-gradient-to-r from-blue-500 to-indigo-600" />
            <div className="p-7 flex flex-col flex-1">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white inline-flex items-center justify-center shadow-sm mb-5">
                <Store className="w-6 h-6" aria-hidden="true" />
              </div>

              <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                Store Staff Portal
              </p>
              <h2
                className="text-xl font-bold text-slate-900 mt-1.5 tracking-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Explore Store Portal
              </h2>
              <p className="text-sm text-slate-600 mt-2.5 leading-relaxed flex-1">
                Register refund requests, upload mandatory supporting documents, respond to information requests, and track final updates.
              </p>

              {options && options.stores.length > 0 && (
                <div className="mt-5 space-y-1.5">
                  <label
                    htmlFor="demo-store-select"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                  >
                    Demo Store Branch
                  </label>
                  <select
                    id="demo-store-select"
                    value={selectedStoreId}
                    onChange={(e) => onChangeStoreId(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  >
                    {options.stores.map((store) => (
                      <option key={store.storeId} value={store.storeId}>
                        {store.storeName} ({store.storeId})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="mt-6 pt-5 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onSelectPortal('store')}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-sm transition-colors disabled:opacity-60"
                >
                  <span>
                    {enteringPortal === 'store' ? 'Opening Store Demo...' : 'Explore Store Portal'}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* PAYMENT COMPANY PORTAL */}
          <div className="fintech-card rounded-2xl overflow-hidden flex flex-col text-left hover:border-violet-300 transition-colors">
            <div className="h-1.5 w-full bg-gradient-to-r from-indigo-500 to-violet-600" />
            <div className="p-7 flex flex-col flex-1">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white inline-flex items-center justify-center shadow-sm mb-5">
                <ShieldCheck className="w-6 h-6" aria-hidden="true" />
              </div>

              <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-700">
                Manager &amp; Supporting Officer
              </p>
              <h2
                className="text-xl font-bold text-slate-900 mt-1.5 tracking-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Explore Payment Company Portal
              </h2>
              <p className="text-sm text-slate-600 mt-2.5 leading-relaxed flex-1">
                Switch between Manager oversight and Supporting Officer case handling to assign officers, verify documents, forward to banks, and send final store updates.
              </p>

              {options && options.paymentCompanies.length > 0 && (
                <div className="mt-5 space-y-1.5">
                  <label
                    htmlFor="demo-company-select"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                  >
                    Demo Payment Company
                  </label>
                  <select
                    id="demo-company-select"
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

              <div className="mt-6 pt-5 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onSelectPortal('payment-company')}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white shadow-sm transition-colors disabled:opacity-60"
                >
                  <span>
                    {enteringPortal === 'payment-company'
                      ? 'Opening Workspace...'
                      : 'Explore Payment Company Portal'}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* BANK PORTAL */}
          <div className="fintech-card rounded-2xl overflow-hidden flex flex-col text-left hover:border-teal-300 transition-colors">
            <div className="h-1.5 w-full bg-gradient-to-r from-teal-500 to-cyan-600" />
            <div className="p-7 flex flex-col flex-1">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-teal-500 to-cyan-600 text-white inline-flex items-center justify-center shadow-sm mb-5">
                <Building2 className="w-6 h-6" aria-hidden="true" />
              </div>

              <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-700">
                Bank Operations Portal
              </p>
              <h2
                className="text-xl font-bold text-slate-900 mt-1.5 tracking-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Explore Bank Portal
              </h2>
              <p className="text-sm text-slate-600 mt-2.5 leading-relaxed flex-1">
                Review forwarded refund submissions, inspect uploaded evidence, approve or reject with reasons, initiate payouts, and confirm credits.
              </p>

              {options && options.banks.length > 0 && (
                <div className="mt-5 space-y-1.5">
                  <label
                    htmlFor="demo-bank-select"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                  >
                    Demo Partner Bank
                  </label>
                  <select
                    id="demo-bank-select"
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
                  onClick={() => onSelectPortal('bank')}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-700 hover:to-cyan-700 text-white shadow-sm transition-colors disabled:opacity-60"
                >
                  <span>
                    {enteringPortal === 'bank' ? 'Opening Bank Demo...' : 'Explore Bank Portal'}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 rounded-xl bg-amber-50/90 border border-amber-200/90 px-5 py-3.5 text-center max-w-3xl mx-auto">
          <p className="text-xs text-amber-900 leading-relaxed">
            <strong className="font-semibold">DEMO MODE — Isolated Sandbox:</strong>{' '}
            Actions performed here modify only demo records and demo documents. Real customer records,
            real store registrations, financial transactions, and external email notifications are strictly disabled.
          </p>
        </div>
      </main>
    </div>
  );
}
