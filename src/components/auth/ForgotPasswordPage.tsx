import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
} from 'lucide-react';
import { PORTAL_CONFIG, type PortalSlug } from '../../types/auth';
import { apiRequest } from '../../services/apiClient';

interface ForgotPasswordPageProps {
  portal: PortalSlug;
  onNavigate: (path: string) => void;
}

type RecoveryStep = 'email' | 'otp' | 'reset' | 'success';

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

function evaluatePasswordRules(pw: string) {
  return [
    { label: 'At least 8 characters', passed: pw.length >= 8 },
    { label: 'One uppercase letter', passed: /[A-Z]/.test(pw) },
    { label: 'One lowercase letter', passed: /[a-z]/.test(pw) },
    { label: 'One number', passed: /\d/.test(pw) },
    { label: 'One special character', passed: /[^A-Za-z0-9]/.test(pw) },
  ];
}

export function ForgotPasswordPage({ portal, onNavigate }: ForgotPasswordPageProps) {
  const meta = PORTAL_CONFIG[portal];
  const [step, setStep] = useState<RecoveryStep>('email');
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [deliveryStatus, setDeliveryStatus] = useState<
    'sent' | 'pending_integration' | 'provider_error' | 'rate_limited' | null
  >(null);

  const passwordRules = evaluatePasswordRules(newPassword);
  const allRulesPassed = passwordRules.every((r) => r.passed);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (!email.trim()) {
      setErrorMsg('Enter your registered email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiRequest<{
        ok: boolean;
        message?: string;
        emailDeliveryStatus?: 'sent' | 'pending_integration' | 'provider_error' | 'rate_limited';
      }>('/api/auth/forgot-password/request-otp', {
        method: 'POST',
        body: JSON.stringify({ portal, email: email.trim() }),
      });

      if (res.ok && res.data.ok) {
        setDeliveryStatus(res.data.emailDeliveryStatus ?? 'pending_integration');
        setStatusMsg(res.data.message ?? null);
        setStep('otp');
      } else {
        setErrorMsg(res.data.message ?? 'Could not request a verification code right now.');
      }
    } catch {
      setErrorMsg('Unable to reach the server. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setErrorMsg('Enter the 6-digit verification code from your mailbox.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiRequest<{ ok: boolean; message?: string }>(
        '/api/auth/forgot-password/verify-otp',
        {
          method: 'POST',
          body: JSON.stringify({ portal, email: email.trim(), code: otpCode.trim() }),
        }
      );

      if (res.ok && res.data.ok) {
        setStep('reset');
        setStatusMsg(null);
      } else {
        setErrorMsg(res.data.message ?? 'The verification code is invalid or has expired.');
      }
    } catch {
      setErrorMsg('Unable to verify the code right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!allRulesPassed) {
      setErrorMsg('Ensure your new password meets all strength requirements.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('New password and confirmation do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiRequest<{ ok: boolean; message?: string }>(
        '/api/auth/forgot-password/reset-password',
        {
          method: 'POST',
          body: JSON.stringify({ portal, newPassword, confirmPassword }),
        }
      );

      if (res.ok && res.data.ok) {
        setStatusMsg(res.data.message ?? 'Password updated successfully.');
        setStep('success');
      } else {
        setErrorMsg(res.data.message ?? 'Could not reset password.');
      }
    } catch {
      setErrorMsg('Unable to reach the server. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const steps: { id: RecoveryStep; label: string }[] = [
    { id: 'email', label: 'Email' },
    { id: 'otp', label: 'Verify OTP' },
    { id: 'reset', label: 'New Password' },
    { id: 'success', label: 'Done' },
  ];
  const currentIdx = steps.findIndex((s) => s.id === step);

  return (
    <div className="min-h-screen flex flex-col text-slate-900">
      <header className="bg-white/90 border-b border-slate-200/80 px-6 sm:px-10 h-[72px] flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="flex items-center gap-3 text-left"
        >
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white inline-flex items-center justify-center font-bold text-sm"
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
          onClick={() => onNavigate(meta.loginRoute)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-2 rounded-lg hover:bg-slate-100"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to {meta.title}</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-[480px] fintech-card rounded-2xl overflow-hidden">
          <div className={`h-1.5 w-full bg-gradient-to-r ${PORTAL_TOP_BAR[portal]}`} />

          <div className="p-7 sm:p-8 space-y-6">
            <div>
              <p className={`text-[11px] font-semibold uppercase tracking-wider ${meta.accentText}`}>
                {meta.shortTitle}
              </p>
              <h1
                className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Password Recovery
              </h1>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {steps.map((s, idx) => (
                <div key={s.id} className="space-y-1">
                  <div
                    className={`h-1.5 rounded-full ${
                      idx <= currentIdx ? 'bg-indigo-600' : 'bg-slate-200'
                    }`}
                  />
                  <p
                    className={`text-[10px] font-medium ${
                      idx <= currentIdx ? 'text-slate-800' : 'text-slate-400'
                    }`}
                  >
                    {s.label}
                  </p>
                </div>
              ))}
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

            {step === 'email' && (
              <form onSubmit={handleRequestOtp} className="space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Enter the email address associated with your {meta.shortTitle} account.
                  We enforce a 10-minute code expiry, single-use codes, attempt limits, and rate limiting.
                </p>

                <div className="space-y-1.5">
                  <label htmlFor="recovery-email" className="block text-xs font-semibold text-slate-700">
                    Registered Email Address
                  </label>
                  <input
                    id="recovery-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    required
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-60 ${PORTAL_SUBMIT_STYLES[portal]}`}
                >
                  <Mail className="w-4 h-4" aria-hidden="true" />
                  <span>{isSubmitting ? 'Processing...' : 'Send Verification Code'}</span>
                </button>
              </form>
            )}

            {step === 'otp' && (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                {deliveryStatus === 'pending_integration' ? (
                  <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-3 text-xs text-amber-900 leading-relaxed">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">Email delivery pending integration</p>
                      <p className="mt-1">
                        No email provider (such as Resend/SMTP) is connected in this environment, so
                        no verification email was sent. The server generated and hashed a single-use
                        10-minute OTP with rate and attempt limits ready for when an email provider is configured.
                      </p>
                    </div>
                  </div>
                ) : (
                  statusMsg && (
                    <div className="rounded-xl bg-blue-50 border border-blue-200 px-3.5 py-3 text-xs text-blue-900 leading-relaxed">
                      {statusMsg}
                    </div>
                  )
                )}

                <div className="space-y-1.5">
                  <label htmlFor="otp-code" className="block text-xs font-semibold text-slate-700">
                    6-Digit Verification Code
                  </label>
                  <input
                    id="otp-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit code"
                    required
                    className="w-full px-3.5 py-2.5 text-center text-lg font-mono tracking-[0.35em] bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 placeholder:tracking-normal placeholder:text-sm focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                  <p className="text-[11px] text-slate-500">
                    Code expires in 10 minutes and allows up to 5 verification attempts.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-60 ${PORTAL_SUBMIT_STYLES[portal]}`}
                >
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                  <span>{isSubmitting ? 'Verifying...' : 'Verify Code'}</span>
                </button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setStep('email');
                    }}
                    className="text-slate-500 hover:text-slate-900"
                  >
                    Use another email
                  </button>
                  <button
                    type="button"
                    onClick={handleRequestOtp}
                    disabled={isSubmitting}
                    className={`font-semibold ${meta.accentText} hover:underline disabled:opacity-50`}
                  >
                    Resend code
                  </button>
                </div>
              </form>
            )}

            {step === 'reset' && (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="new-password" className="block text-xs font-semibold text-slate-700">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="new-password"
                      type={showPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 pr-11 text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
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
                  <label htmlFor="confirm-new-password" className="block text-xs font-semibold text-slate-700">
                    Confirm New Password
                  </label>
                  <input
                    id="confirm-new-password"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <ul className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1.5">
                  {passwordRules.map((rule) => (
                    <li key={rule.label} className="flex items-center gap-2 text-xs">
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
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-60 ${PORTAL_SUBMIT_STYLES[portal]}`}
                >
                  <span>{isSubmitting ? 'Updating...' : 'Update Password'}</span>
                </button>
              </form>
            )}

            {step === 'success' && (
              <div className="text-center space-y-4 py-2">
                <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 inline-flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-lg font-bold text-slate-900">Password Updated</h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {statusMsg ??
                      'Your password has been updated securely and existing sessions were signed out.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(meta.loginRoute)}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold ${PORTAL_SUBMIT_STYLES[portal]}`}
                >
                  <span>Return to {meta.title}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
