import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { api, exportCsv, getDateInputValue, getErrorMessage } from '../../services/api.js';
import { buildReportExportRows } from '../../services/reportExport.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { DataTable, ErrorState, MetricCard, PageHeader } from '../../components/Ui.jsx';

const money = new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 });
const monthValue = () => getDateInputValue().slice(0, 7);

export default function ReportsPage() {
  const { user } = useAuth();
  const [month, setMonth] = useState(monthValue());
  const [reports, setReports] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const canSeeAdmissions = ['admissions_officer', 'administrator', 'management'].includes(user.role);
  const canSeeEnrolment = ['administrator', 'management'].includes(user.role);
  const canSeeFinance = ['accounts_officer', 'administrator', 'management'].includes(user.role);
  const canSeePayroll = ['hr_officer', 'administrator', 'management'].includes(user.role);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const keys = [];
      const requests = [];
      if (canSeeAdmissions) {
        keys.push('admissions');
        requests.push(api.get('/reports/admissions'));
      }
      if (canSeeEnrolment) {
        keys.push('enrolment');
        requests.push(api.get('/reports/enrolment'));
      }
      if (canSeeFinance) {
        keys.push('finance');
        requests.push(api.get('/reports/finance'));
      }
      if (canSeePayroll) {
        keys.push('payroll');
        requests.push(api.get('/reports/payroll', { params: { month } }));
      }
      const responses = await Promise.all(requests);
      setReports(Object.fromEntries(responses.map((response, index) => [keys[index], response.data])));
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [canSeeAdmissions, canSeeEnrolment, canSeeFinance, canSeePayroll, month]);
  useEffect(() => { load(); }, [load]);

  const reportRows = buildReportExportRows(reports);
  const reportHeaders = [...new Set(reportRows.flatMap((row) => Object.keys(row)))];
  const exportRows = reportRows.map((row) => Object.fromEntries(reportHeaders.map((header) => [header, row[header] ?? ''])));

  return (
    <>
      <PageHeader
        eyebrow="SCHOOL INSIGHTS"
        title="Reports"
        description="Operational summaries generated from the school database."
        action={(
          <div className="page-actions">
            {canSeePayroll && (
              <label className="filter-field">Payroll month
                <input type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
              </label>
            )}
            <button type="button" className="button button-outline" disabled={!exportRows.length} onClick={() => exportCsv('school-report.csv', exportRows)}>
              <Download size={15} /> Export visible data
            </button>
          </div>
        )}
      />
      {error ? <ErrorState message={error} onRetry={load} /> : loading ? (
        <div className="table-state">Loading reports…</div>
      ) : (
        <div className="report-stack">
          {reports.admissions && (
            <section className="panel">
              <header className="panel-header"><div><h2>Admissions by status and grade</h2><p>Application counts and test outcomes</p></div></header>
              <DataTable rows={reports.admissions.byStatusAndGrade} columns={[
                { key: 'applied_grade', label: 'Applied grade', render: (row) => `Grade ${row.applied_grade}` },
                { key: 'status', label: 'Status', render: (row) => String(row.status).replaceAll('_', ' ') },
                { key: 'application_count', label: 'Applications' },
                { key: 'successful_tests', label: 'Test passed' },
                { key: 'unsuccessful_tests', label: 'Test not passed' }
              ]} emptyMessage="No admission applications are recorded." />
              <header className="panel-header"><div><h2>Inquiry sources</h2><p>Where applicant inquiries originated</p></div></header>
              <DataTable rows={reports.admissions.byInquirySource} columns={[
                { key: 'inquiry_source', label: 'Source' },
                { key: 'inquiry_count', label: 'Inquiries' }
              ]} emptyMessage="No inquiry source data is available." />
            </section>
          )}

          {reports.enrolment && (
            <section className="panel">
              <header className="panel-header"><div><h2>Enrolment by section</h2><p>Active students and capacity by grade and section</p></div></header>
              <DataTable rows={reports.enrolment.items} columns={[
                { key: 'grade_no', label: 'Grade', render: (row) => `Grade ${row.grade_no}` },
                { key: 'section_name', label: 'Section' },
                { key: 'active_students', label: 'Active students' },
                { key: 'capacity', label: 'Capacity' },
                { key: 'available_seats', label: 'Available seats' }
              ]} emptyMessage="No section enrolment data is available." />
            </section>
          )}

          {reports.finance && (
            <section className="panel">
              <header className="panel-header"><div><h2>Fee collection</h2><p>Current voucher balances</p></div></header>
              <div className="panel-body">
                <div className="metric-grid">
                  <MetricCard label="Vouchers" value={reports.finance.summary.total_vouchers} />
                  <MetricCard label="Total billed" value={money.format(reports.finance.summary.total_billed)} />
                  <MetricCard label="Collected" value={money.format(reports.finance.summary.total_collected)} tone="green" />
                  <MetricCard label="Outstanding" value={money.format(reports.finance.summary.outstanding_dues)} tone="amber" />
                  <MetricCard label="Overdue vouchers" value={reports.finance.summary.overdue_vouchers} tone="red" />
                </div>
              </div>
              <header className="panel-header"><div><h2>Outstanding dues by grade</h2><p>Includes linked admission applications</p></div></header>
              <DataTable rows={reports.finance.outstandingByGrade} columns={[
                { key: 'grade_no', label: 'Grade', render: (row) => row.grade_no ? `Grade ${row.grade_no}` : 'Not assigned' },
                { key: 'outstanding_dues', label: 'Outstanding', render: (row) => money.format(row.outstanding_dues) }
              ]} emptyMessage="No outstanding fees are recorded." />
            </section>
          )}

          {reports.payroll && (
            <section className="panel">
              <header className="panel-header"><div><h2>Teacher payroll · {reports.payroll.month}</h2><p>Absence and lateness deductions for the selected month</p></div></header>
              <DataTable rows={reports.payroll.items} columns={[
                { key: 'teacher_name', label: 'Teacher' },
                { key: 'present_days', label: 'Present' },
                { key: 'recorded_absences', label: 'Absent' },
                { key: 'leave_days', label: 'On leave' },
                { key: 'late_arrivals', label: 'Late arrivals' },
                { key: 'additional_absences', label: 'Extra absence days' },
                { key: 'deduction_days', label: 'Deduction days' },
                { key: 'salary_deduction', label: 'Deduction', render: (row) => money.format(row.salary_deduction) },
                { key: 'estimated_net_salary', label: 'Estimated net', render: (row) => money.format(row.estimated_net_salary) }
              ]} emptyMessage="No teacher attendance is recorded for this month." />
            </section>
          )}
        </div>
      )}
    </>
  );
}
