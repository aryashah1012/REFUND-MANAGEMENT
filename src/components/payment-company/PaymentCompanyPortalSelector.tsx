import {
  ArrowLeft,
  ArrowRight,
  FlaskConical,
  Headphones,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { OwnerWorkspaceOptions } from '../../types/auth';
import type { PaymentCompanySubRole } from '../../types/refund';
import { SUPPORT_OFFICERS } from '../../data/stores';

interface PaymentCompanyPortalSelectorProps {
  options: OwnerWorkspaceOptions | null;
  selectedPaymentCompanyId: string;
  selectedOfficerId: string;
  enteringRole: PaymentCompanySubRole | null;
  errorMessage?: string | null;
  isDemoMode?: boolean;
  onChangePaymentCompanyId: (companyId: string) => void;
  onChangeOfficerId: (officerId: string) => void;
  onSelectRole: (role: PaymentCompanySubRole) => void;
  onBackToMainSelector: () => void;
}

export function PaymentCompanyPortalSelector({
  options,
  selectedPaymentCompanyId,
  selectedOfficerId,
  enteringRole,
  errorMessage,
  isDemoMode,
  onChangePaymentCompanyId,
  onChangeOfficerId,
  onSelectRole,
  onBackToMainSelector,
}: PaymentCompanyPortalSelectorProps) {
  const isBusy = enteringRole !== null;

  return (
    <div className="min-h-screen flex flex-col text-slate-900">
      <header className="bg-white/90 border-b border-slate-200/80 px-6 sm:px-10 h-[72px] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-teal-500 text-white inline-flex items-center justify-center font-bold text-sm shadow-sm"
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
              Payment Company Portal Selector
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200/90 px-3 py-1.5 rounded-lg">
            <FlaskConical className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
            <span>{isDemoMode ? 'DEMO MODE' : 'DEVELOPMENT / DEMO'}</span>
          </span>
          <button
            type="button"
            onClick={onBackToMainSelector}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{isDemoMode ? 'Demo Portals' : 'All Portals'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1040px] mx-auto px-5 sm:px-8 py-12 sm:py-16 flex flex-col justify-center">
        <div className="max-w-2xl mx-auto text-center space-y-3 mb-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-violet-600">
            {isDemoMode
              ? 'Interactive Demo Sandbox · No Login Required'
              : 'Development-Only Role Switcher · No Login Required'}
          </p>
          <h1
            className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Payment Company Workspace
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            {isDemoMode
              ? 'Choose which Payment Company portal to explore. Both portals operate on the same isolated demo refund dataset.'
              : 'Choose which Payment Company portal to open. Both portals connect directly to the shared central refund database with zero duplicate records.'}
          </p>
        </div>

        {options && options.paymentCompanies.length > 0 && (
          <div className="max-w-md mx-auto w-full mb-8 space-y-1.5">
            <label
              htmlFor="pc-selector-company"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-center"
            >
              Active Payment Company
            </label>
            <select
              id="pc-selector-company"
              value={selectedPaymentCompanyId}
              onChange={(e) => onChangePaymentCompanyId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-medium bg-white border border-slate-200 rounded-xl text-slate-800 shadow-xs focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            >
              {options.paymentCompanies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name} ({company.id})
                </option>
              ))}
            </select>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="max-w-2xl mx-auto mb-6 w-full rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700 text-center"
          >
            {errorMessage}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* MANAGER PORTAL CARD */}
          <div className="fintech-card rounded-2xl overflow-hidden flex flex-col text-left hover:border-indigo-300 transition-colors">
            <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 to-blue-600" />
            <div className="p-7 flex flex-col flex-1">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white inline-flex items-center justify-center shadow-sm mb-5">
                <ShieldCheck className="w-6 h-6" aria-hidden="true" />
              </div>

              <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
                Oversight &amp; Final Verification
              </p>
              <h2
                className="text-xl font-bold text-slate-900 mt-1.5 tracking-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Manager Portal
              </h2>
              <p className="text-sm text-slate-600 mt-2.5 leading-relaxed flex-1">
                Supervise all incoming store refund requests, assign or reassign Supporting Officers, monitor officer updates, verify final bank evidence, and communicate verified outcomes to stores.
              </p>

              <ul className="mt-5 space-y-1.5 text-xs text-slate-600 border-t border-slate-100 pt-4">
                <li className="flex items-center gap-2">
                  <UserCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
                  <span>Assign officers &amp; track workload</span>
                </li>
                <li className="flex items-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
                  <span>Verify evidence &amp; send final store updates</span>
                </li>
              </ul>

              <div className="mt-6 pt-5 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onSelectRole('manager')}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white shadow-sm transition-colors disabled:opacity-60"
                >
                  <span>
                    {enteringRole === 'manager' ? 'Entering Manager Portal...' : 'Enter Manager Portal'}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* SUPPORTING OFFICER PORTAL CARD */}
          <div className="fintech-card rounded-2xl overflow-hidden flex flex-col text-left hover:border-violet-300 transition-colors">
            <div className="h-1.5 w-full bg-gradient-to-r from-violet-600 to-teal-500" />
            <div className="p-7 flex flex-col flex-1">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-600 to-teal-500 text-white inline-flex items-center justify-center shadow-sm mb-5">
                <Headphones className="w-6 h-6" aria-hidden="true" />
              </div>

              <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-700">
                Active Case Handling &amp; Bank Coordination
              </p>
              <h2
                className="text-xl font-bold text-slate-900 mt-1.5 tracking-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Supporting Officer Portal
              </h2>
              <p className="text-sm text-slate-600 mt-2.5 leading-relaxed flex-1">
                Review cases assigned to you, inspect and verify uploaded evidence, request missing store details, submit requests to the original transaction bank, track credit status, and submit for Manager Verification.
              </p>

              <div className="mt-5 space-y-1.5 border-t border-slate-100 pt-4">
                <label
                  htmlFor="pc-selector-officer"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                >
                  {isDemoMode ? 'Demo Officer Profile' : 'Development Officer Profile'}
                </label>
                <select
                  id="pc-selector-officer"
                  value={selectedOfficerId}
                  onChange={(e) => onChangeOfficerId(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                >
                  {SUPPORT_OFFICERS.map((officer) => (
                    <option key={officer.id} value={officer.id}>
                      {officer.name} ({officer.id}) · {officer.desk}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-6 pt-5 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onSelectRole('officer')}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-violet-600 to-teal-600 hover:from-violet-700 hover:to-teal-700 text-white shadow-sm transition-colors disabled:opacity-60"
                >
                  <span>
                    {enteringRole === 'officer'
                      ? 'Entering Officer Portal...'
                      : 'Enter Supporting Officer Portal'}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 rounded-xl bg-amber-50/80 border border-amber-200/80 px-5 py-3.5 text-center max-w-3xl mx-auto">
          <p className="text-xs text-amber-900 leading-relaxed">
            <strong className="font-semibold">
              {isDemoMode ? 'DEMO MODE:' : 'DEVELOPMENT / DEMO:'}
            </strong>{' '}
            {isDemoMode
              ? 'All actions stay inside the isolated demo sandbox and never modify real customer records, trigger real payouts, or send real emails.'
              : 'This selector is development-only functionality without login, email, password, or OTP.'}{' '}
            Role separation is enforced by the server — Managers cannot submit cases to banks, and Supporting Officers cannot assign cases or override bank outcomes.
          </p>
        </div>
      </main>
    </div>
  );
}
