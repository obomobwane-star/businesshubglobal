import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  XCircle,
} from 'lucide-react';

export function formatStatusLabel(status: string): string {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function StatusText({ status }: { status: string }) {
  const s = status.toLowerCase();
  if (['active', 'paid', 'completed', 'verified', 'approved', 'accepted', 'converted', 'done'].includes(s)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {formatStatusLabel(status)}
      </span>
    );
  }
  if (['rejected', 'cancelled', 'overdue', 'expired', 'refunded'].includes(s)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {formatStatusLabel(status)}
      </span>
    );
  }
  if (
    [
      'more_info_required',
      'modifications_requested',
      'revision_required',
      'clarification_required',
      'partially_paid',
      'pending_verification',
      'awaiting_signature',
      'awaiting_feedback',
      'upgrade_requested',
      'cancellation_requested',
    ].includes(s)
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {formatStatusLabel(status)}
      </span>
    );
  }
  if (['draft'].includes(s)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 whitespace-nowrap">
        <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {formatStatusLabel(status)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {formatStatusLabel(status)}
    </span>
  );
}
