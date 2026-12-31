/**
 * Generates clean, printable HTML document downloads for Quotations, Contracts, and Invoices.
 * Avoids window.open (blocked inside iframes) and escapes every value to prevent HTML injection.
 */
function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function downloadPrintableDocument(params: {
  fileName: string;
  docType: string;
  reference: string;
  title: string;
  subtitle?: string;
  fields: Array<{ label: string; value: string }>;
  sections: Array<{ heading: string; content: string }>;
  totals?: Array<{ label: string; value: string; highlight?: boolean }>;
  footerNote?: string;
}) {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(params.docType)} - ${esc(params.reference)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; margin: 40px auto; max-width: 780px; padding: 0 24px; line-height: 1.55; }
  header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0b1528; padding-bottom: 20px; margin-bottom: 28px; }
  h1 { margin: 0; font-size: 22px; color: #0b1528; }
  .brand { font-size: 13px; font-weight: 700; color: #b38c46; letter-spacing: 0.04em; text-transform: uppercase; margin-bottom: 6px; }
  .ref { font-family: monospace; font-size: 13px; color: #334155; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px 28px; margin-bottom: 28px; padding: 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; }
  .label { font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 0.04em; }
  .val { font-size: 14px; font-weight: 600; color: #0f172a; }
  section { margin-bottom: 20px; }
  h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.04em; color: #1d4ed8; margin: 0 0 6px; }
  .content { white-space: pre-wrap; font-size: 14px; color: #334155; margin: 0; }
  .totals { margin-top: 24px; border-top: 2px solid #e2e8f0; padding-top: 14px; max-width: 320px; margin-left: auto; }
  .total-row { display: flex; justify-content: space-between; padding: 5px 0; font-size: 14px; }
  .total-row.highlight { font-weight: 700; font-size: 16px; color: #0b1528; border-top: 1px solid #0b1528; margin-top: 6px; padding-top: 10px; }
  footer { margin-top: 40px; padding-top: 14px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; }
  @media print { body { margin: 0; } }
</style>
</head>
<body>
  <header>
    <div>
      <div class="brand">BusinessHub Global · ${esc(params.docType)}</div>
      <h1>${esc(params.title)}</h1>
      ${params.subtitle ? `<p style="margin:6px 0 0;color:#475569;font-size:13px;">${esc(params.subtitle)}</p>` : ''}
    </div>
    <div style="text-align:right">
      <div class="label">Reference</div>
      <div class="ref">${esc(params.reference)}</div>
      <div style="font-size:11px;color:#64748b;margin-top:6px;">Generated ${esc(new Date().toLocaleDateString())}</div>
    </div>
  </header>
  <div class="grid">
    ${params.fields.map((f) => `<div><div class="label">${esc(f.label)}</div><div class="val">${esc(f.value)}</div></div>`).join('')}
  </div>
  ${params.sections.map((s) => `<section><h2>${esc(s.heading)}</h2><p class="content">${esc(s.content || '—')}</p></section>`).join('')}
  ${params.totals && params.totals.length > 0 ? `<div class="totals">${params.totals.map((t) => `<div class="total-row ${t.highlight ? 'highlight' : ''}"><span>${esc(t.label)}</span><span>${esc(t.value)}</span></div>`).join('')}</div>` : ''}
  <footer>${esc(params.footerNote || 'BusinessHub Global — Print or Save as PDF directly from your browser. Confirm terms inside the authenticated portal.')}</footer>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${params.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}.html`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
