import { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import type { FinalOutcomeStatus, RefundRecord } from '../../types/refund';
import {
  formatCurrency,
  formatDateTime,
  isBankApproved,
  isBankRejected,
} from '../../services/refundRepository';
import { BankReviewBadge } from '../common/BankReviewBadge';
import { StatusIndicator } from '../common/StatusIndicator';
import { CreditStatusBadge } from '../common/CreditStatusBadge';

interface ManagerCommunicationsViewProps {
  records: RefundRecord[];
  onCommunicateFinal: (
    caseId: string,
    outcomeStatus: FinalOutcomeStatus,
    message: string
  ) => Promise<{ ok: boolean; message?: string }>;
  onSelectCase: (record: RefundRecord) => void;
}

const OUTCOME_BADGES: Record<FinalOutcomeStatus, string> = {
  approved: 'bg-blue-50 text-blue-700 border-blue-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  delayed: 'bg-amber-50 text-amber-800 border-amber-200',
  completed: 'bg-teal-50 text-teal-800 border-teal-200',
};

export function ManagerCommunicationsView({
  records,
  onCommunicateFinal,
  onSelectCase,
}: ManagerCommunicationsViewProps) {
  const [messageDrafts, setMessageDrafts] = useState<Record<string, string>>({});
  const [statusDrafts, setStatusDrafts] = useState<Record<string, FinalOutcomeStatus>>({});
  const [busyCaseId, setBusyCaseId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const readyToSend = records.filter((r) => r.managerVerification?.status === 'verified');
  const sentHistory = records
    .flatMap((r) =>
      (r.storeCommunicationHistory ?? []).map((c) => ({ ...c, caseId: r.caseId, store: r.storeBranchName, storeId: r.storeBranchId, record: r }))
    )
    .sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime());

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
          Final Store Communication
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Send verified final refund outcome updates directly to the Store Staff Portal. Only verified cases can be communicated, and Completed status strictly requires bank credit confirmation.
        </p>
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

      <section className="space-y-4">
        <h3 className="text-sm font-bold text-slate-900">
          Verified Cases Ready for Store Update ({readyToSend.length})
        </h3>
        {readyToSend.length === 0 ? (
          <div className="fintech-card rounded-2xl p-8 text-center text-sm text-slate-500">
            No cases have completed Manager Verification yet. Verify outcome evidence first in the Manager Verification section.
          </div>
        ) : (
          <div className="space-y-3">
            {readyToSend.map((r) => {
              const creditConfirmed =
                r.creditTracking?.status === 'credited' &&
                Boolean(r.creditTracking?.paymentProviderConfirmationRef?.trim());
              const bankApproved = isBankApproved(r);
              const bankRejected = isBankRejected(r);
              const defaultStatus: FinalOutcomeStatus =
                r.managerVerification?.verificationOutcome ??
                (bankRejected ? 'rejected' : 'delayed');
              const chosenStatus = statusDrafts[r.caseId] ?? defaultStatus;
              const alreadySent = Boolean(r.finalStoreCommunication);

              return (
                <div key={r.caseId} className="fintech-card rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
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
                      <span className="text-xs text-slate-500">
                        → {r.storeBranchName} ({r.storeBranchId})
                      </span>
                    </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <BankReviewBadge record={r} />
                    <StatusIndicator record={r} />
                    <CreditStatusBadge record={r} />
                  </div>
                    {alreadySent && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>
                          Sent {r.finalStoreCommunication!.outcomeStatus.toUpperCase()}
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <select
                      aria-label={`Communicated status for ${r.caseId}`}
                      value={chosenStatus}
                      onChange={(e) =>
                        setStatusDrafts((prev) => ({
                          ...prev,
                          [r.caseId]: e.target.value as FinalOutcomeStatus,
                        }))
                      }
                      className="sm:w-52 px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl"
                    >
                      <option value="approved" disabled={!bankApproved}>Approved</option>
                      <option value="rejected" disabled={!bankRejected}>Rejected</option>
                      <option value="delayed" disabled={creditConfirmed || bankRejected}>
                        Delayed{bankRejected ? ' [Bank rejected]' : ''}
                      </option>
                      <option value="completed" disabled={!creditConfirmed}>Completed (Credit Confirmed)</option>
                    </select>
                    <input
                      type="text"
                      value={messageDrafts[r.caseId] ?? ''}
                      onChange={(e) =>
                        setMessageDrafts((prev) => ({ ...prev, [r.caseId]: e.target.value }))
                      }
                      placeholder={`Write final ${chosenStatus.toUpperCase()} message for ${r.storeBranchId}...`}
                      className="flex-1 px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-indigo-500"
                    />
                    <button
                      type="button"
                      disabled={busyCaseId === r.caseId}
                      onClick={async () => {
                        setBusyCaseId(r.caseId);
                        setFeedback(null);
                        const res = await onCommunicateFinal(
                          r.caseId,
                          chosenStatus,
                          messageDrafts[r.caseId] ?? ''
                        );
                        setBusyCaseId(null);
                        if (!res.ok) {
                          setFeedback({ type: 'error', text: res.message ?? 'Send failed.' });
                          return;
                        }
                        setMessageDrafts((prev) => ({ ...prev, [r.caseId]: '' }));
                        setFeedback({
                          type: 'ok',
                          text: `Final ${chosenStatus.toUpperCase()} update delivered to ${r.storeBranchName} (${r.storeBranchId}).`,
                        });
                      }}
                      className="fintech-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-xl whitespace-nowrap disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{alreadySent ? 'Send Follow-up Update' : 'Send Final Update'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-3 pt-4 border-t border-slate-200">
        <h3 className="text-sm font-bold text-slate-900">
          Sent Communication History ({sentHistory.length})
        </h3>
        {sentHistory.length === 0 ? (
          <p className="text-xs text-slate-500">No final store communications have been sent yet.</p>
        ) : (
          <ul className="space-y-2.5">
            {sentHistory.map((item) => (
              <li key={item.id} className="fintech-card rounded-xl p-4 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${OUTCOME_BADGES[item.outcomeStatus]}`}
                    >
                      {item.outcomeStatus}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectCase(item.record)}
                      className="font-mono font-bold text-indigo-700 hover:underline"
                    >
                      {item.caseId}
                    </button>
                    <span className="text-slate-500">
                      to {item.store} ({item.storeId})
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">
                    {formatDateTime(item.sentAt)}
                  </span>
                </div>
                <p className="text-slate-700 leading-relaxed">{item.message}</p>
                <p className="text-[11px] text-slate-500">Sent by {item.sentByManager}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
