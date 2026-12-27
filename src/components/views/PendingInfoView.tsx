import { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Headphones,
  Inbox,
} from 'lucide-react';
import type { RefundRecord, StoreProfile } from '../../types/refund';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
} from '../../services/refundRepository';
import { StatusIndicator } from '../common/StatusIndicator';
import { BankReviewBadge } from '../common/BankReviewBadge';
import { CreditStatusBadge } from '../common/CreditStatusBadge';
import { InfoResponseForm } from '../common/InfoResponseForm';

interface PendingInfoViewProps {
  activeStore: StoreProfile;
  records: RefundRecord[];
  onRecordUpdated: (updated: RefundRecord) => void;
  onSelectCase: (record: RefundRecord) => void;
}

export function PendingInfoView({
  activeStore,
  records,
  onRecordUpdated,
  onSelectCase,
}: PendingInfoViewProps) {
  const [expandedCaseId, setExpandedCaseId] = useState<string | null>(
    records[0]?.caseId ?? null
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900">
          Pending Information
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">
          Refund cases under{' '}
          <span className="font-semibold text-slate-800">{activeStore.storeName}</span>{' '}
          (<span className="font-mono text-indigo-700">{activeStore.storeId}</span>) where PaySorter Support or Bank Operations requested extra details.
        </p>
      </div>

      {records.length === 0 ? (
        <section className="fintech-card rounded-2xl py-14 px-6 text-center">
          <div className="w-11 h-11 mx-auto rounded-2xl bg-violet-50 text-violet-600 inline-flex items-center justify-center mb-3">
            <Inbox className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-slate-800">
            No cases currently need additional information
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Follow-up requests from PaySorter Support or Bank Operations will appear here.
          </p>
        </section>
      ) : (
        <div className="space-y-5">
          {records.map((record) => {
            const isExpanded = expandedCaseId === record.caseId;
            const responses = record.infoResponses ?? [];
            const latestResponse = responses[responses.length - 1];

            return (
              <article
                key={record.caseId}
                className="fintech-card rounded-2xl overflow-hidden"
              >
                <div
                  aria-hidden="true"
                  className="h-1 w-full bg-gradient-to-r from-violet-500 via-indigo-500 to-teal-500"
                />

                <div className="p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-sm font-bold text-slate-900">
                          {record.caseId}
                        </span>
                        <StatusIndicator record={record} />
                        <BankReviewBadge record={record} />
                        <CreditStatusBadge record={record} />
                        {latestResponse && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-700">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              Response sent {formatDateTime(latestResponse.submittedAt)}
                            </span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span>
                          Transaction <span className="font-mono text-slate-700">{record.transactionId}</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Order <span className="font-mono text-slate-700">{record.orderReference}</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Submitted {formatDate(record.submissionDate)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                        {formatCurrency(record.refundAmount, record.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectCase(record)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <span>Full Details</span>
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {record.requestedInformation && (
                      <div className="rounded-xl bg-violet-50/70 border border-violet-200/80 p-4 space-y-1.5">
                        <div className="flex items-center gap-2 text-xs font-semibold text-violet-900">
                          <Headphones className="w-3.5 h-3.5 text-violet-600 shrink-0" aria-hidden="true" />
                          <span>PaySorter Support Request</span>
                        </div>
                        <p className="text-sm text-violet-950/90 leading-relaxed">
                          {record.requestedInformation}
                        </p>
                      </div>
                    )}

                    {record.bankRequestedInformation && (
                      <div className="rounded-xl bg-teal-50/75 border border-teal-200/80 p-4 space-y-1.5">
                        <div className="flex items-center gap-2 text-xs font-semibold text-teal-900">
                          <Building2 className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                          <span>Bank Operations Request</span>
                        </div>
                        <p className="text-sm text-teal-950/90 leading-relaxed">
                          {record.bankRequestedInformation}
                        </p>
                      </div>
                    )}
                  </div>

                  {responses.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Submitted Responses ({responses.length})
                      </p>
                      <ul className="space-y-2">
                        {responses
                          .slice()
                          .reverse()
                          .map((resp) => (
                            <li
                              key={resp.id}
                              className="rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-3 text-xs space-y-1"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-semibold text-slate-900">
                                  {resp.submittedByStaffName}
                                </span>
                                <span className="font-mono tabular-nums text-[11px] text-slate-500">
                                  Submitted {formatDateTime(resp.submittedAt)}
                                </span>
                              </div>
                              {resp.note && (
                                <p className="text-slate-700 leading-relaxed">{resp.note}</p>
                              )}
                              {resp.documents.length > 0 && (
                                <p className="text-[11px] text-indigo-700">
                                  Documents attached: {resp.documents.map((d) => d.fileName).join(', ')}
                                </p>
                              )}
                            </li>
                          ))}
                      </ul>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCaseId(isExpanded ? null : record.caseId)
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:text-indigo-800 transition-colors"
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {isExpanded
                          ? 'Hide response form'
                          : latestResponse
                          ? 'Add another follow-up response'
                          : 'Respond with requested information'}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="mt-4 pt-4 border-t border-slate-100">
                        <InfoResponseForm
                          caseId={record.caseId}
                          storeId={activeStore.storeId}
                          defaultStaffName={activeStore.defaultStaffName}
                          onSubmitted={onRecordUpdated}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
