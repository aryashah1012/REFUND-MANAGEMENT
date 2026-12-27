import { ArrowRight, Building2, FlaskConical, Lock, ShieldCheck, Store } from 'lucide-react';
import { PORTAL_CONFIG, type PortalSlug } from '../../types/auth';

interface PortalLandingPageProps {
  onSelectPortal: (portal: PortalSlug) => void;
  onExploreDemo: () => void;
  devPreviewEnabled?: boolean;
  onOpenDevPreview?: () => void;
}

const PORTAL_ORDER: PortalSlug[] = ['store', 'payment-company', 'bank'];

const PORTAL_ICONS = {
  store: Store,
  'payment-company': ShieldCheck,
  bank: Building2,
} as const;

const PORTAL_BUTTON_STYLES: Record<PortalSlug, string> = {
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

export function PortalLandingPage({
  onSelectPortal,
  onExploreDemo,
  devPreviewEnabled,
  onOpenDevPreview,
}: PortalLandingPageProps) {
  return (
    <div className="min-h-screen flex flex-col text-slate-900">
      <header className="bg-white/90 border-b border-slate-200/80 px-6 sm:px-10 h-[72px] flex items-center justify-between">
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

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onExploreDemo}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300/90 px-3 py-1.5 rounded-lg transition-colors"
          >
            <FlaskConical className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
            <span>Explore Demo</span>
          </button>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 bg-slate-100 border border-slate-200/80 px-3 py-1.5 rounded-lg">
            <Lock className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
            <span>Role-Isolated Portals</span>
          </span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1160px] mx-auto px-5 sm:px-8 py-12 sm:py-16 flex flex-col justify-center">
        <div className="max-w-2xl mx-auto text-center space-y-3 mb-12">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Secure Multi-Portal Gateway
          </p>
          <h1
            className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Select Your PaySorter Portal
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Every role signs in through a dedicated portal with separate access controls.
            All three portals coordinate over the same central refund record system.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PORTAL_ORDER.map((slug) => {
            const meta = PORTAL_CONFIG[slug];
            const Icon = PORTAL_ICONS[slug];
            return (
              <div
                key={slug}
                onClick={() => onSelectPortal(slug)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectPortal(slug);
                  }
                }}
                role="button"
                tabIndex={0}
                className={`fintech-card group rounded-2xl overflow-hidden flex flex-col text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${meta.accentRing} hover:border-slate-300 transition-colors`}
              >
                <div className={`h-1.5 w-full bg-gradient-to-r ${PORTAL_TOP_BAR[slug]}`} />
                <div className="p-7 flex flex-col flex-1">
                  <div
                    className={`w-12 h-12 rounded-2xl ${meta.iconBg} inline-flex items-center justify-center shadow-sm mb-6`}
                  >
                    <Icon className="w-6 h-6" aria-hidden="true" />
                  </div>

                  <p className={`text-[11px] font-semibold uppercase tracking-wider ${meta.accentText}`}>
                    {meta.shortTitle}
                  </p>
                  <h2
                    className="text-xl font-bold text-slate-900 mt-1.5 tracking-tight"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {meta.title}
                  </h2>
                  <p className="text-sm text-slate-600 mt-2.5 leading-relaxed flex-1">
                    {meta.cardDescription}
                  </p>

                  <div className="mt-7 pt-5 border-t border-slate-100">
                    <span
                      className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${PORTAL_BUTTON_STYLES[slug]}`}
                    >
                      <span>{meta.buttonLabel}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-8 fintech-card rounded-2xl border-amber-200/90 bg-gradient-to-r from-amber-50/90 via-white to-indigo-50/70 px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-800">
              <FlaskConical className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
              <span>Interactive Demo Mode</span>
            </div>
            <p className="text-sm font-semibold text-slate-900">
              Want to try PaySorter without logging in?
            </p>
            <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
              Explore the Store, Payment Company, and Bank portals end-to-end with shared sandbox records,
              document uploads, approvals, and status tracking — completely isolated from real data.
            </p>
          </div>

          <button
            type="button"
            onClick={onExploreDemo}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-amber-500 hover:bg-amber-600 text-white shadow-sm transition-colors whitespace-nowrap shrink-0"
          >
            <FlaskConical className="w-4 h-4" aria-hidden="true" />
            <span>Explore Demo</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-6 rounded-xl bg-white border border-slate-200/80 px-5 py-3.5 text-center max-w-3xl mx-auto space-y-1.5">
          <p className="text-xs text-slate-500 leading-relaxed">
            <strong className="font-semibold text-slate-700">Test Authentication Environment:</strong>{' '}
            Prototype portal sign-in uses server-verified hashed passwords and HttpOnly session cookies.
            Real banking settlement and external email OTP delivery are not connected in this environment.
          </p>
          {devPreviewEnabled && onOpenDevPreview && (
            <button
              type="button"
              onClick={onOpenDevPreview}
              className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 underline underline-offset-2"
            >
              Open Developer Preview
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
