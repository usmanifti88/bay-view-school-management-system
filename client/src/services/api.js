import axios from 'axios';

import { serializeCsvRows } from './csv.js';
export { formatDate, getDateInputValue } from './date.js';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' }
});

export function getErrorMessage(error) {
  if (error.response?.data?.message) return error.response.data.message;
  if (error.response?.data?.error) {
    return error.response.data.error.replaceAll('_', ' ');
  }
  if (error.request) return 'The server could not be reached. Check the API is running.';
  return error.message || 'Something went wrong.';
}

export function exportCsv(filename, rows) {
  if (!rows.length) return;
  const content = serializeCsvRows(rows);
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}
