import { authFetch } from './firebase';

export async function downloadOpsCsv(reportType: string): Promise<void> {
  const res = await authFetch(`/api/ops/reports/export?type=${encodeURIComponent(reportType)}`);
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Could not export report.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `businesshub-${reportType}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
