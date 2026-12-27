import { useState } from 'react';
import { CheckCircle2, ClipboardCheck, Lock } from 'lucide-react';
import type { FinalOutcomeStatus, RefundRecord } from '../../types/refund';
import {
  formatCurrency,
  formatDateTime,
  getBankResponseTimestamp,
  isBankRejected,
} from '../../services/refundRepository';
import { BankReviewBadge } from '../common/BankReviewBadge';
import { CreditStatusBadge } from '../common/CreditStatusBadge';
import { StatusIndicator } from '../common/StatusIndicator';

interface ManagerVerificationViewProps {
  records: RefundRecord[];
  onVerifyOutcome: (
    caseId: string,
    outcome: FinalOutcomeStatus,
    notes: string
  ) => Promise<{ ok: boolean; message?: string }>;
  onSelectCase: (record: RefundRecord) => void;
}

export function ManagerVerificationView({
  records,
  onVerifyOutcome,
  onSelectCase,
}: ManagerVerificationViewProps) {
  const [outcomeDrafts, setOutcomeDrafts] = useState<Record<string, FinalOutcomeStatus>>({});
  const [notesDrafts, setNotesDrafts] = useState<Record<string, string>>({});
  const [busyCaseId, setBusyCaseId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const pendingVerification = records.filter(
    (r) => r.managerVerification?.status === 'pending_verification'
  );
  const verifiedCases = records.filter(
    (r) => r.managerVerification?.status === 'verified'
  );

  const getDefaultOutcome = (r: RefundRecord): FinalOutcomeStatus => {
    const creditConfirmed =
      r.creditTracking?.status === 'credited' &&
      Boolean(r.creditTracking?.paymentProviderConfirmationRef?.trim());
    if (creditConfirmed) return 'completed';
    if (isBankRejected(r)) return 'rejected';
    if (r.bankTracking?.decisionStatus === 'approved') return 'approved';
    return 'delayed';
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
          Awaiting Manager Verification
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Review Supporting Officer submissions alongside bank decision, payout initiation, and credit confirmation evidence. Managers cannot override bank decisions or mark a refund Completed without valid credit confirmation.
        </p>
      </div>

      <div className="rounded-xl bg-blue-50/70 border border-blue-200 px-4 py-3 text-xs text-blue-900 flex items-start gap-2.5">
        <Lock className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <span>
          <strong>Evidence Integrity Guard:</strong> All bank decisions and credit confirmations are simulated test data from Bank Operations. A bank approval alone never permits marking a refund as Completed.
        </span>
      </div>

      {feedback && (
        <p
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`text-xs font-medium px-4 py-3 rounded-xl border ${
            feedback.type === 'ok'
              ? 'bg-teal-50 text-teal-800 border-teal-200'
              : 'bg-rose-50 text-rose-700 border-rose-200'
          }`}
        >
          {feedback.text}
        </p>
      )}

      {pendingVerification.length === 0 ? (
        <div className="fintech-card rounded-2xl p-10 text-center text-sm text-slate-500">
          No cases are currently waiting for Manager Verification. Once a Supporting Officer submits a case for verification, it appears here immediately.
        </div>
      ) : (
        <div className="space-y-4">
          {pendingVerification.map((r) => {
            const bt = r.bankTracking;
            const init = r.initiationTracking;
            const credit = r.creditTracking;
            const mv = r.managerVerification!;
            const creditConfirmed =
              credit?.status === 'credited' &&
              Boolean(credit?.paymentProviderConfirmationRef?.trim());
            const bankApproved = bt?.decisionStatus === 'approved';
            const bankRejected = isBankRejected(r);
            const bankResponseTimestamp = getBankResponseTimestamp(r);
            const chosenOutcome = outcomeDrafts[r.caseId] ?? getDefaultOutcome(r);

            return (
              <div key={r.caseId} className="fintech-card rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectCase(r)}
                        className="font-mono text-sm font-bold text-indigo-700 hover:underline"
                      >
                        {r.caseId}
                      </button>
                      <span className="text-sm font-semibold text-slate-900">
                        {formatCurrency(r.refundAmount, r.currency)}
                      </span>
                      <StatusIndicator record={r} />
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                        Pending Verification
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {r.storeBranchName} ({r.storeBranchId}) · Submitted by{' '}
                      <strong className="text-slate-700">{mv.officerName}</strong> ({mv.officerId}) on{' '}
                      {formatDateTime(mv.submittedAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectCase(r)}
                    className="px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100"
                  >
                    Inspect Full Case
                  </button>
                </div>

                <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-3.5 text-xs">
                  <p className="font-semibold text-amber-900">Officer Summary of Work Performed</p>
                  <p className="mt-1 text-amber-950/90 leading-relaxed">{mv.summaryOfWork}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1.5">
                    <span className="text-slate-500 block">Bank Decision</span>
                    <BankReviewBadge record={r} />
                    {bt?.bankResponseCode && (
                      <p className="font-mono text-[11px] text-slate-700">Code: {bt.bankResponseCode}</p>
                    )}
                    {bankResponseTimestamp && (
                      <p className="font-mono text-[11px] text-slate-500">
                        {formatDateTime(bankResponseTimestamp)}
                      </p>
                    )}
                    {bt?.rejectionReason && (
                      <p className="text-[11px] text-rose-700">{bt.rejectionReason}</p>
                    )}
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1.5">
                    <span className="text-slate-500 block">Refund Initiation</span>
                    {bankRejected ? (
                      <p className="font-semibold text-slate-700">Not Applicable</p>
                    ) : (
                      <>
                        <p className="font-semibold text-slate-900">
                          {init?.initiated ? 'Initiated' : 'Awaiting Initiation'}
                        </p>
                        <p className="font-mono text-[11px] text-slate-600">
                          Ref: {init?.refundTransactionReference ?? '—'}
                        </p>
                        {init?.initiationTimestamp && (
                          <p className="text-[11px] text-slate-500">
                            {formatDateTime(init.initiationTimestamp)}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1.5">
                    <span className="text-slate-500 block">Credit Stage</span>
                    <CreditStatusBadge record={r} />
                    {!bankRejected && (
                      <>
                        <p className="font-mono text-[11px] text-slate-600">
                          Ref: {credit?.paymentProviderConfirmationRef ?? 'Pending'}
                        </p>
                        {credit?.creditedAmount !== undefined && (
                          <p className="font-mono text-[11px] font-semibold text-teal-800">
                            {formatCurrency(credit.creditedAmount, r.currency)}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-col lg:flex-row gap-3 lg:items-end">
                  <div className="w-full lg:w-72 space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-600">
                      Verify Outcome Status
                    </label>
                    <select
                      aria-label={`Outcome status for ${r.caseId}`}
                      value={chosenOutcome}
                      onChange={(e) =>
                        setOutcomeDrafts((prev) => ({
                          ...prev,
                          [r.caseId]: e.target.value as FinalOutcomeStatus,
                        }))
                      }
                      className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-xl"
                    >
                      <option value="approved" disabled={!bankApproved}>
                        Approved (Pending Credit){!bankApproved ? ' [Unavailable]' : ''}
                      </option>
                      <option value="rejected" disabled={!bankRejected}>
                        Rejected{!bankRejected ? ' [Unavailable]' : ''}
                      </option>
                      <option value="delayed" disabled={creditConfirmed || bankRejected}>
                        Delayed / Pending
                        {creditConfirmed
                          ? ' [Unavailable]'
                          : bankRejected
                            ? ' [Bank rejected]'
                            : ''}
                      </option>
                      <option value="completed" disabled={!creditConfirmed}>
                        Completed (Credit Confirmed){!creditConfirmed ? ' [No Credit Ref]' : ''}
                      </option>
                    </select>
                  </div>

                  <div className="flex-1 space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-600">
                      Verification Notes
                    </label>
                    <input
                      type="text"
                      value={notesDrafts[r.caseId] ?? ''}
                      onChange={(e) =>
                        setNotesDrafts((prev) => ({ ...prev, [r.caseId]: e.target.value }))
                      }
                      placeholder="Confirm evidence reviewed (optional note)..."
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-indigo-500"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={busyCaseId === r.caseId}
                    onClick={async () => {
                      setBusyCaseId(r.caseId);
                      setFeedback(null);
                      const res = await onVerifyOutcome(
                        r.caseId,
                        chosenOutcome,
                        notesDrafts[r.caseId] ?? ''
                      );
                      setBusyCaseId(null);
                      if (!res.ok) {
                        setFeedback({ type: 'error', text: res.message ?? 'Verification failed.' });
                        return;
                      }
                      setFeedback({
                        type: 'ok',
                        text: `Verified ${r.caseId} as "${chosenOutcome.toUpperCase()}". It is now ready in Store Communication.`,
                      });
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl disabled:opacity-50 whitespace-nowrap"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    <span>Verify Outcome</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {verifiedCases.length > 0 && (
        <section className="space-y-3 pt-4 border-t border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">
            Recently Verified ({verifiedCases.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {verifiedCases.map((r) => (
              <button
                key={r.caseId}
                type="button"
                onClick={() => onSelectCase(r)}
                className="fintech-card rounded-xl p-4 text-left hover:border-teal-300 transition-colors flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs font-bold text-slate-900">{r.caseId}</p>
                  <p className="text-xs text-slate-500 truncate">{r.storeBranchName}</p>
                  <p className="text-[11px] text-teal-700 font-medium mt-0.5">
                    Verified as {r.managerVerification?.verificationOutcome?.toUpperCase()} ·{' '}
                    {r.managerVerification?.verifiedByManager}
                  </p>
                </div>
                <CheckCircle2 className="w-5 h-5 text-teal-600 shrink-0" />
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
