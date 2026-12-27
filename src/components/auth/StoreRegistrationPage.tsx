import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FlaskConical,
  Store,
} from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { PAYMENT_COMPANIES, getPaymentCompanyById } from '../../data/entities';
import type { StoreRegistration } from '../../types/refund';

interface StoreRegistrationPageProps {
  onNavigate: (path: string) => void;
  devPreviewEnabled?: boolean;
  onBackToStorePortal?: () => void;
}

function evaluatePasswordRules(pw: string) {
  return [
    { label: 'At least 8 characters', passed: pw.length >= 8 },
    { label: 'One uppercase letter', passed: /[A-Z]/.test(pw) },
    { label: 'One lowercase letter', passed: /[a-z]/.test(pw) },
    { label: 'One number', passed: /\d/.test(pw) },
    { label: 'One special character', passed: /[^A-Za-z0-9]/.test(pw) },
  ];
}

export function StoreRegistrationPage({
  onNavigate,
  devPreviewEnabled,
  onBackToStorePortal,
}: StoreRegistrationPageProps) {
  const [storeName, setStoreName] = useState('');
  const [paymentCompanyId, setPaymentCompanyId] = useState(PAYMENT_COMPANIES[0].paymentCompanyId);
  const [businessEmail, setBusinessEmail] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<StoreRegistration | null>(null);

  const rules = evaluatePasswordRules(password);
  const allRulesPass = rules.every((r) => r.passed);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (
      !storeName.trim() ||
      !businessEmail.trim() ||
      !contactPerson.trim() ||
      !phoneNumber.trim() ||
      !password ||
      !confirmPassword
    ) {
      setErrorMsg('Please complete all required store registration fields.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(businessEmail.trim())) {
      setErrorMsg('Enter a valid business email address.');
      return;
    }

    const digits = phoneNumber.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) {
      setErrorMsg('Enter a valid phone number with 10 to 15 digits.');
      return;
    }

    if (!allRulesPass) {
      setErrorMsg('Password must meet all listed security requirements.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Password and Confirm Password do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiRequest<{
        ok: boolean;
        registration?: StoreRegistration;
        message?: string;
      }>('/api/auth/register/store', {
        method: 'POST',
        body: JSON.stringify({
          storeName: storeName.trim(),
          paymentCompanyId,
          businessEmail: businessEmail.trim(),
          contactPerson: contactPerson.trim(),
          phoneNumber: phoneNumber.trim(),
          password,
          confirmPassword,
        }),
      });

      if (res.ok && res.data.ok && res.data.registration) {
        setSubmitted(res.data.registration);
        setPassword('');
        setConfirmPassword('');
      } else {
        setErrorMsg(res.data.message ?? 'Could not submit store registration.');
      }
    } catch {
      setErrorMsg('Unable to reach the server. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col text-slate-900">
      <header className="bg-white/90 border-b border-slate-200/80 px-6 sm:px-10 h-[72px] flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
        >
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white inline-flex items-center justify-center font-bold text-sm shadow-sm"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            P
          </span>
          <span
            className="text-lg font-bold tracking-tight text-slate-900"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            PaySorter
          </span>
        </button>

        <div className="flex items-center gap-2.5">
          {devPreviewEnabled && (
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
              <FlaskConical className="w-3 h-3 text-amber-600" aria-hidden="true" />
              <span>DEVELOPMENT / DEMO</span>
            </span>
          )}
          <button
            type="button"
            onClick={() =>
              devPreviewEnabled && onBackToStorePortal
                ? onBackToStorePortal()
                : onNavigate('/login/store')
            }
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-2 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{devPreviewEnabled ? 'Back to Store Portal' : 'Back to Store Login'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-[540px] fintech-card rounded-2xl overflow-hidden">
          <div className="h-1.5 w-full bg-gradient-to-r from-blue-500 to-indigo-600" />

          {submitted ? (
            <div className="p-7 sm:p-8 space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 inline-flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
                    Pending Verification
                  </p>
                  <h1
                    className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Registration Submitted
                  </h1>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Your store registration has been saved and is awaiting verification by{' '}
                    <strong>
                      {getPaymentCompanyById(submitted.paymentCompanyId)?.name ?? submitted.paymentCompanyId}
                    </strong>
                    . Dashboard access remains locked until approved.
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-slate-500">Assigned Store ID</p>
                  <p className="font-mono font-bold text-blue-700 text-sm mt-0.5">
                    {submitted.storeId}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Registration Status</p>
                  <p className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold mt-0.5">
                    Pending Verification
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-slate-500">Associated Payment Company</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {getPaymentCompanyById(submitted.paymentCompanyId)?.name ?? submitted.paymentCompanyId}{' '}
                    <span className="font-mono text-xs text-indigo-700">({submitted.paymentCompanyId})</span>
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Store / Brand Name</p>
                  <p className="font-semibold text-slate-900 mt-0.5">{submitted.storeName}</p>
                </div>
                <div>
                  <p className="text-slate-500">Business Email</p>
                  <p className="font-mono text-slate-800 mt-0.5 break-all">{submitted.businessEmail}</p>
                </div>
                <div>
                  <p className="text-slate-500">Contact Person</p>
                  <p className="font-medium text-slate-800 mt-0.5">{submitted.contactPerson}</p>
                </div>
                <div>
                  <p className="text-slate-500">Phone Number</p>
                  <p className="font-mono text-slate-800 mt-0.5">{submitted.phoneNumber}</p>
                </div>
              </div>

              <div className="rounded-xl bg-blue-50/70 border border-blue-200/70 px-4 py-3 text-xs text-blue-900 leading-relaxed">
                <strong>Prototype Notice:</strong> Real email approval notifications are not
                connected in this environment. Check back after your selected Payment Company
                reviews your request inside <strong>Store Registrations</strong>.
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    devPreviewEnabled && onBackToStorePortal
                      ? onBackToStorePortal()
                      : onNavigate('/login/store')
                  }
                  className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
                >
                  {devPreviewEnabled ? 'Return to Store Portal' : 'Return to Store Login'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/')}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200"
                >
                  {devPreviewEnabled ? 'Switch Portal' : 'Portal Selection'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="p-7 sm:p-8 space-y-5">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white inline-flex items-center justify-center shrink-0 shadow-sm">
                  <Store className="w-6 h-6" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                    Store Staff Portal
                  </p>
                  <h1
                    className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Register Your Store
                  </h1>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Submit your store details for PaySorter Support verification before signing in.
                  </p>
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-3 text-xs text-rose-800"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="reg-store-name" className="block text-xs font-semibold text-slate-700">
                    Store / Brand Name
                  </label>
                  <input
                    id="reg-store-name"
                    type="text"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="e.g. Urban Threads Koramangala"
                    required
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="reg-payment-company" className="block text-xs font-semibold text-slate-700">
                    Associated Payment Company
                  </label>
                  <select
                    id="reg-payment-company"
                    value={paymentCompanyId}
                    onChange={(e) => setPaymentCompanyId(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  >
                    {PAYMENT_COMPANIES.map((company) => (
                      <option key={company.paymentCompanyId} value={company.paymentCompanyId}>
                        {company.name} ({company.paymentCompanyId})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700">
                    Business Email
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={businessEmail}
                    onChange={(e) => setBusinessEmail(e.target.value)}
                    placeholder="refunds@yourstore.in"
                    required
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-contact" className="block text-xs font-semibold text-slate-700">
                    Contact Person Name
                  </label>
                  <input
                    id="reg-contact"
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    placeholder="Full name"
                    required
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-700">
                    Phone Number
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+91 98765 43210"
                    required
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create strong password"
                      required
                      className="w-full px-3.5 py-2.5 pr-11 text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-confirm" className="block text-xs font-semibold text-slate-700">
                    Confirm Password
                  </label>
                  <input
                    id="reg-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    required
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <ul className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {rules.map((rule) => (
                  <li key={rule.label} className="flex items-center gap-2 text-[11px]">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 shrink-0 ${
                        rule.passed ? 'text-teal-600' : 'text-slate-300'
                      }`}
                      aria-hidden="true"
                    />
                    <span className={rule.passed ? 'text-slate-800' : 'text-slate-500'}>
                      {rule.label}
                    </span>
                  </li>
                ))}
              </ul>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60 transition-colors"
              >
                {isSubmitting ? 'Submitting Registration...' : 'Submit Store Registration'}
              </button>

              {devPreviewEnabled ? (
                <div className="flex items-center justify-center gap-4 text-xs text-slate-500">
                  <button
                    type="button"
                    onClick={() => (onBackToStorePortal ? onBackToStorePortal() : onNavigate('/portal/store'))}
                    className="font-semibold text-blue-700 hover:underline"
                  >
                    Return to Store Portal
                  </button>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('/')}
                    className="inline-flex items-center gap-1 font-semibold text-amber-800 hover:underline"
                  >
                    <ArrowLeftRight className="w-3 h-3" aria-hidden="true" />
                    <span>Switch Portal</span>
                  </button>
                </div>
              ) : (
                <p className="text-center text-xs text-slate-500">
                  Already approved?{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('/login/store')}
                    className="font-semibold text-blue-700 hover:underline"
                  >
                    Sign in to Store Portal
                  </button>
                </p>
              )}
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
