export interface ExportColumn {
  key: string;
  label: string;
}

export type ExportCell = string | number | boolean | null | undefined;
export type ExportRow = Record<string, ExportCell>;

export interface ExportPayload {
  filename: string;
  columns: ExportColumn[];
  rows: ExportRow[];
}

// RFC 4180: a field is quoted when it contains a comma, quote or line break; quotes double up.
export function escapeCsv(value: ExportCell): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(columns: ExportColumn[], rows: ExportRow[]): string {
  const header = columns.map((column) => escapeCsv(column.label)).join(',');
  const body = rows.map((row) => columns.map((column) => escapeCsv(row[column.key])).join(','));
  return [header, ...body].join('\r\n') + '\r\n';
}

// JSON keys use the visible labels, so the file reads like the table it came from.
export function toJson(columns: ExportColumn[], rows: ExportRow[]): string {
  const objects = rows.map((row) => Object.fromEntries(columns.map((column) => [column.label, row[column.key] ?? null])));
  return JSON.stringify(objects, null, 2);
}

const MIME: Record<'csv' | 'json', string> = {
  csv: 'text/csv;charset=utf-8',
  json: 'application/json',
};

function download(filename: string, text: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

declare global {
  interface Window {
    exportButtonsBound?: boolean;
  }
}

// One delegated listener: the router swaps the tables on every navigation, the document stays.
export function initExportButtons(): void {
  if (window.exportButtonsBound) return;
  window.exportButtonsBound = true;

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest<HTMLButtonElement>('[data-export-format]');
    if (!button) return;
    const payloadScript = button.closest('[data-export]')?.querySelector<HTMLScriptElement>('script[type="application/json"]');
    if (!payloadScript?.textContent) return;
    const payload = JSON.parse(payloadScript.textContent) as ExportPayload;
    const format = button.dataset.exportFormat === 'json' ? 'json' : 'csv';
    const text = format === 'csv' ? toCsv(payload.columns, payload.rows) : toJson(payload.columns, payload.rows);
    download(`${payload.filename}.${format}`, text, MIME[format]);
  });
}
