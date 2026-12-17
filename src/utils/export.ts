// CSV downloads and printable (save-as-PDF) reports. Record data is untrusted:
// HTML is escaped and spreadsheet formulas are neutralised.

/** Escape text before it goes into generated HTML. */
type Cell = string | number | boolean | null | undefined;

export const escapeHtml = (v: Cell): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** Neutralise spreadsheet formula injection (=, +, -, @, tab, CR at cell start). */
export const csvSafe = (v: string): string => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

export function toCsv(
  rows: readonly Record<string, Cell>[],
  columns?: readonly { key: string; header: string }[],
): string {
  const first = rows[0];
  if (!first) return '';
  const cols = columns ?? Object.keys(first).map((key) => ({ key, header: key }));
  const cell = (value: Cell) => {
    const s = csvSafe(value === null || value === undefined ? '' : String(value));
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [
    cols.map((c) => cell(c.header)).join(','),
    ...rows.map((r) => cols.map((c) => cell(r[c.key])).join(',')),
  ].join('\n');
}

export function downloadFile(content: string, filename: string, mimeType: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function exportCsv(rows: readonly Record<string, Cell>[], filename: string): boolean {
  if (rows.length === 0) return false;
  downloadFile(toCsv(rows), `${filename}.csv`, 'text/csv;charset=utf-8');
  return true;
}

/** A titled table as an HTML fragment for printable reports. */
export function tableHtml(heading: string, columns: readonly string[], rows: readonly (readonly Cell[])[]): string {
  return `<h2>${escapeHtml(heading)}</h2><p>Total: ${rows.length}</p><table><thead><tr>${columns
    .map((c) => `<th>${escapeHtml(c)}</th>`)
    .join('')}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((v) => `<td>${escapeHtml(v)}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`;
}

export function printableDocument(title: string, bodyHtml: string, generatedAt: Date = new Date()): string {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
body{font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;padding:40px;max-width:800px;margin:0 auto;color:#1a1a2e}
h1{font-size:24px;margin-bottom:8px}h2{font-size:18px;margin:24px 0 12px}p{line-height:1.6;margin-bottom:12px}
table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #e5e7eb;padding:8px 12px;text-align:left}
th{background:#f9fafb;font-weight:600}.header{border-bottom:2px solid #F37736;padding-bottom:16px;margin-bottom:24px}
.muted{color:#6b7280;font-size:14px}.footer{margin-top:40px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280}
@media print{body{padding:20px}}</style></head><body>
<div class="header"><h1>${escapeHtml(title)}</h1><p class="muted">Generated: ${escapeHtml(generatedAt.toLocaleString())}</p></div>
${bodyHtml}
<div class="footer"><p>KII Consulting.Inc - internal use only</p><p>This document is confidential and intended for internal use only.</p></div>
<script>addEventListener('load',function(){print()})</script>
</body></html>`;
}

/**
 * Open a printable report in a new tab via a Blob URL (no document.write),
 * and start the print dialog so it can be saved as PDF.
 */
export function openPrintable(title: string, bodyHtml: string): boolean {
  const url = URL.createObjectURL(new Blob([printableDocument(title, bodyHtml)], { type: 'text/html' }));
  const win = window.open(url, '_blank');
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
  return win !== null;
}
