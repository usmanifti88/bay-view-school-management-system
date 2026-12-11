import { formatCsvDate } from './date.js';

const dateColumn = /(?:_date|_month|^month_start$|^effective_(?:from|to)$|^date_of_birth$)/i;

function csvValue(value, header) {
  if (!dateColumn.test(header)) return value;
  if (value instanceof Date) return formatCsvDate(value);
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    return formatCsvDate(value);
  }
  return value;
}

function escapeCsvValue(value) {
  const text = value == null ? '' : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export function serializeCsvRows(rows) {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  return [
    headers.map(escapeCsvValue).join(','),
    ...rows.map((row) => headers
      .map((header) => escapeCsvValue(csvValue(row[header], header)))
      .join(','))
  ].join('\r\n');
}
