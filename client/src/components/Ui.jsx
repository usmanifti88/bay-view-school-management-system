import { Search, Download, LoaderCircle } from 'lucide-react';
import { exportCsv } from '../services/api.js';

export function PageHeader({ eyebrow, title, description, action }) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function MetricCard({ label, value, note, icon: Icon, tone = 'blue' }) {
  return (
    <article className="metric-card">
      <div className="metric-copy">
        <span>{label}</span>
        <strong>{value ?? '—'}</strong>
        {note && <small>{note}</small>}
      </div>
      {Icon && <div className={`metric-icon tone-${tone}`}><Icon size={20} /></div>}
    </article>
  );
}

export function DataTable({ columns, rows, loading, emptyMessage = 'No records found.' }) {
  if (loading) {
    return <div className="table-state"><LoaderCircle className="spin" size={22} /> Loading records…</div>;
  }
  if (!rows.length) return <div className="table-state">{emptyMessage}</div>;
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>{columns.map((column) => <th key={column.key}>{column.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={`${row.id ?? row.result_id ?? row.student_id ?? row.application_id ?? row.voucher_id ?? row.teacher_id ?? 'row'}-${index}`}>
              {columns.map((column) => (
                <td key={column.key}>
                  {column.render ? column.render(row) : (row[column.key] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder = 'Search records' }) {
  return (
    <label className="search-box">
      <Search size={17} />
      <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
    </label>
  );
}

export function ExportButton({ rows, filename = 'school-report.csv' }) {
  const disabled = !rows.length;
  return (
    <button
      type="button"
      className="button button-outline"
      disabled={disabled}
      onClick={() => exportCsv(filename, rows)}
    >
      <Download size={16} /> Export CSV
    </button>
  );
}

export function Field({ label, children, required = false, hint }) {
  return (
    <label className="form-field">
      <span>{label}{required && <b className="required-mark"> *</b>}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function StatusBadge({ value }) {
  const text = String(value ?? 'unknown').replaceAll('_', ' ');
  return <span className={`status-badge status-${String(value ?? '').replaceAll('_', '-')}`}>{text}</span>;
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="error-state" role="alert">
      <p>{message}</p>
      {onRetry && <button className="button button-outline" onClick={onRetry}>Try again</button>}
    </div>
  );
}
