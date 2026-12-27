import { ShieldAlert } from 'lucide-react';
import { PORTAL_CONFIG, type AuthUser, type PortalSlug } from '../../types/auth';

interface AccessDeniedViewProps {
  attemptedPortal: PortalSlug;
  user: AuthUser;
  onReturnToOwnPortal: () => void;
  onLogout: () => void;
}

export function AccessDeniedView({
  attemptedPortal,
  user,
  onReturnToOwnPortal,
  onLogout,
}: AccessDeniedViewProps) {
  const ownMeta = PORTAL_CONFIG[user.portal];
  const attemptedMeta = PORTAL_CONFIG[attemptedPortal];

  return (
    <div className="min-h-screen flex items-center justify-center px-5 py-12 text-slate-900">
      <div className="w-full max-w-md fintech-card rounded-2xl p-8 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 inline-flex items-center justify-center mx-auto">
          <ShieldAlert className="w-7 h-7" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-600">
            Access Restricted
          </p>
          <h1
            className="text-2xl font-bold tracking-tight text-slate-900"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Portal Permission Denied
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your account (<span className="font-semibold text-slate-800">{user.email}</span>) belongs to
            the <span className="font-semibold">{ownMeta.shortTitle}</span> and cannot open the{' '}
            <span className="font-semibold">{attemptedMeta.shortTitle}</span>.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 pt-2">
          <button
            type="button"
            onClick={onReturnToOwnPortal}
            className="w-full px-4 py-2.5 rounded-xl text-sm font-semibold text-white fintech-btn-primary"
          >
            Return to {ownMeta.shortTitle}
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
