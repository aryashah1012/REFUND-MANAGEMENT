import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Lock,
  ShieldCheck,
  Store,
} from 'lucide-react';
import {
  PORTAL_CONFIG,
  type AuthUser,
  type PortalEnvStatus,
  type PortalSlug,
} from '../../types/auth';
import { apiRequest } from '../../services/apiClient';

interface PortalLoginPageProps {
  portal: PortalSlug;
  onAuthenticated: (user: AuthUser) => void;
  onNavigate: (path: string) => void;
}

const PORTAL_ICONS = {
  store: Store,
  'payment-company': ShieldCheck,
  bank: Building2,
} as const;

const PORTAL_SUBMIT_STYLES: Record<PortalSlug, string> = {
  store:
    'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white',
  'payment-company':
    'bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white',
  bank:
    'bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-700 hover:to-cyan-700 text-white',
};

const PORTAL_TOP_BAR: Record<PortalSlug, string> = {
  store: 'from-blue-500 to-indigo-600',
  'payment-company': 'from-indigo-500 to-violet-600',
  bank: 'from-teal-500 to-cyan-600',
};

export function PortalLoginPage({
  portal,
  onAuthenticated,
  onNavigate,
}: PortalLoginPageProps) {
  const meta = PORTAL_CONFIG[portal];
  const Icon = PORTAL_ICONS[portal];

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepLoggedIn, setKeepLoggedIn] = useState(false);
  const [mode, setMode] = useState<'login' | 'setup'>('login');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [envStatus, setEnvStatus] = useState<PortalEnvStatus | null>(null);

  useEffect(() => {
    setErrorMsg(null);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setMode('login');

    let active = true;
    apiRequest<PortalEnvStatus & { ok: boolean }>(`/api/auth/env-status/${portal}`).then(
      (res) => {
        if (!active || !res.ok || !res.data.ok) return;
        setEnvStatus(res.data);
        if (res.data.sampleEmails.length > 0) {
          setEmail((prev) =>
            prev && res.data.sampleEmails.some((s) => s.email === prev)
              ? prev
              : res.data.sampleEmails[0].email
          );
        }
      }
    );
    return () => {
      active = false;
    };
  }, [portal]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Enter both your email address and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiRequest<{ ok: boolean; user?: AuthUser; message?: string }>(
        `/api/auth/login/${portal}`,
        {
          method: 'POST',
          body: JSON.stringify({
            email: email.trim(),
            password,
            keepLoggedIn,
          }),
        }
      );

      if (res.ok && res.data.ok && res.data.user) {
        onAuthenticated(res.data.user);
      } else {
        setErrorMsg(res.data.message ?? 'Invalid email address or password for this portal.');
      }
    } catch {
      setErrorMsg('Unable to reach the authentication server. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFirstRunSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !password || !confirmPassword) {
      setErrorMsg('Complete all fields to configure your test account password.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiRequest<{ ok: boolean; user?: AuthUser; message?: string }>(
        `/api/auth/setup/${portal}`,
        {
          method: 'POST',
          body: JSON.stringify({
            email: email.trim(),
            password,
            confirmPassword,
          }),
        }
      );

      if (res.ok && res.data.ok && res.data.user) {
        onAuthenticated(res.data.user);
      } else {
        setErrorMsg(res.data.message ?? 'Could not configure test password.');
      }
    } catch {
      setErrorMsg('Unable to reach the authentication server. Please try again.');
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

        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-2 rounded-lg hover:bg-slate-100 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Portal Selection</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-[460px] fintech-card rounded-2xl overflow-hidden">
          <div className={`h-1.5 w-full bg-gradient-to-r ${PORTAL_TOP_BAR[portal]}`} />

          <div className="p-7 sm:p-8 space-y-6">
            <div className="flex items-start gap-4">
              <div
                className={`w-12 h-12 rounded-2xl ${meta.iconBg} inline-flex items-center justify-center shrink-0 shadow-sm`}
              >
                <Icon className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className={`text-[11px] font-semibold uppercase tracking-wider ${meta.accentText}`}>
                  {meta.shortTitle}
                </p>
                <h1
                  className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {mode === 'setup' ? 'Configure Test Password' : meta.title}
                </h1>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  {mode === 'setup'
                    ? 'First-run prototype setup: choose a strong password for this portal account. This locks once saved.'
                    : meta.loginSubtitle}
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

            {mode === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="portal-email"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Email Address
                  </label>
                  <input
                    id="portal-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    required
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="portal-password"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="portal-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      required
                      className="w-full px-3.5 py-2.5 pr-11 text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={keepLoggedIn}
                      onChange={(e) => setKeepLoggedIn(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Keep Me Logged In</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => onNavigate(meta.forgotRoute)}
                    className={`text-xs font-semibold ${meta.accentText} hover:underline`}
                  >
                    Forgot Password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors disabled:opacity-60 ${PORTAL_SUBMIT_STYLES[portal]}`}
                >
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  <span>{isSubmitting ? 'Signing in...' : 'Login'}</span>
                </button>

                {portal === 'store' && (
                  <p className="text-center text-xs text-slate-600 pt-1">
                    New merchant branch?{' '}
                    <button
                      type="button"
                      onClick={() => onNavigate('/register/store')}
                      className="font-semibold text-blue-700 hover:underline"
                    >
                      Register Your Store
                    </button>
                  </p>
                )}
              </form>
            ) : (
              <form onSubmit={handleFirstRunSetup} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="setup-email"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Registered Test Email
                  </label>
                  <input
                    id="setup-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="setup-password"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="setup-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 8 chars, upper, lower, number, symbol"
                      required
                      className="w-full px-3.5 py-2.5 pr-11 text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="setup-confirm"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="setup-confirm"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors disabled:opacity-60 ${PORTAL_SUBMIT_STYLES[portal]}`}
                >
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                  <span>{isSubmitting ? 'Saving...' : 'Save Password & Enter Portal'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setMode('login');
                  }}
                  className="w-full text-xs font-semibold text-slate-500 hover:text-slate-800 py-1"
                >
                  Cancel and return to Login
                </button>
              </form>
            )}

            {envStatus && (
              <div className={`rounded-xl ${meta.accentBgSoft} border ${meta.accentBorder} p-3.5 space-y-2`}>
                <div className="flex items-start gap-2">
                  <Info className={`w-4 h-4 ${meta.accentText} shrink-0 mt-0.5`} aria-hidden="true" />
                  <div className="text-[11px] text-slate-700 leading-relaxed space-y-1.5 min-w-0 flex-1">
                    <p className="font-semibold text-slate-900">Test Authentication Environment</p>
                    <ul className="space-y-1">
                      {envStatus.sampleEmails.map((s) => {
                        const isUnclaimed = envStatus.unclaimedEmails?.includes(s.email) ?? false;
                        return (
                          <li key={s.email} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                            <button
                              type="button"
                              onClick={() => setEmail(s.email)}
                              className={`font-mono text-left underline hover:text-slate-900 ${
                                email === s.email ? 'font-bold text-slate-900' : ''
                              }`}
                            >
                              {s.email}
                            </button>
                            <span className="text-[10px] text-slate-500">
                              {s.label}
                              {isUnclaimed ? ' · Needs setup' : ''}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                    {envStatus.requiresFirstRunSetup && mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          const unclaimed = envStatus.unclaimedEmails ?? [];
                          if (unclaimed.length > 0 && !unclaimed.includes(email)) {
                            setEmail(unclaimed[0]);
                          }
                          setMode('setup');
                        }}
                        className={`inline-block font-semibold ${meta.accentText} underline mt-1`}
                      >
                        First-run setup: configure initial password for an unconfigured test account
                      </button>
                    )}
                    {!envStatus.requiresFirstRunSetup && envStatus.envPasswordConfigured && (
                      <p className="text-slate-600">
                        Managed by configured server environment credentials.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 text-center">
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back to Portal Selection</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
