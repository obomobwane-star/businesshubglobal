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
  if (
    [
      'active',
      'paid',
      'completed',
      'verified',
      'approved',
      'accepted',
      'converted',
      'done',
      'resolved',
      'published',
      'closed',
    ].includes(s)
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {formatStatusLabel(status)}
      </span>
    );
  }
  if (['rejected', 'cancelled', 'overdue', 'expired', 'refunded', 'suspended', 'hidden', 'unpaid'].includes(s)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-800 whitespace-nowrap">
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
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7616B8] whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {formatStatusLabel(status)}
      </span>
    );
  }
  if (['draft'].includes(s)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#667080] whitespace-nowrap">
        <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {formatStatusLabel(status)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0756D8] whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {formatStatusLabel(status)}
    </span>
  );
}
