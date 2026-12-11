import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpenCheck, CircleDollarSign, GraduationCap } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api.js';
import { formatDate } from '../../services/date.js';
import { useToast } from '../../context/ToastContext.jsx';
import { DataTable, ErrorState, MetricCard, PageHeader, StatusBadge } from '../../components/Ui.jsx';

const money = new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 });

export default function ParentPortalPage() {
  const notify = useToast();
  const [children, setChildren] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [studentFilter, setStudentFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [studentResponse, assessmentResponse, feeResponse] = await Promise.all([
        api.get('/students'),
        api.get('/assessments'),
        api.get('/finance/fees')
      ]);
      setChildren(studentResponse.data.items);
      setAssessments(assessmentResponse.data.items);
      setVouchers(feeResponse.data.items);
    } catch (requestError) {
      const message = getErrorMessage(requestError);
      setError(message);
      notify(message, 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);
  useEffect(() => { load(); }, [load]);

  const visibleAssessments = useMemo(
    () => assessments.filter((row) => !studentFilter || String(row.student_id) === studentFilter),
    [assessments, studentFilter]
  );
  const visibleVouchers = useMemo(
    () => {
      if (!studentFilter) return vouchers;
      const child = children.find((student) => String(student.student_id) === studentFilter);
      return vouchers.filter((row) => (
        String(row.student_id ?? '') === studentFilter
        || (child?.application_id != null && String(row.application_id) === String(child.application_id))
      ));
    },
    [children, vouchers, studentFilter]
  );
  const outstanding = vouchers.reduce((total, voucher) => total + Number(voucher.outstanding_amount), 0);
  const average = visibleAssessments.length
    ? Math.round(visibleAssessments.reduce((total, result) => total + Number(result.marks_obtained) / Number(result.total_marks) * 100, 0) / visibleAssessments.length)
    : null;

  return (
    <>
      <PageHeader
        eyebrow="FAMILY PORTAL"
        title="My children"
        description="A family view of linked student records, assessment results, and fee vouchers."
      />
      {error ? <ErrorState message={error} onRetry={load} /> : (
        <>
          <div className="metric-grid">
            <MetricCard label="Linked children" value={children.length} icon={GraduationCap} />
            <MetricCard label="Assessment records" value={visibleAssessments.length} icon={BookOpenCheck} tone="amber" />
            <MetricCard label="Average assessment" value={average === null ? '—' : `${average}%`} icon={BookOpenCheck} tone="green" />
            <MetricCard label="Family outstanding" value={money.format(outstanding)} icon={CircleDollarSign} tone="red" />
          </div>

          <section className="panel">
            <header className="panel-header">
              <div><h2>Linked students</h2><p>All children stay visible; use the selector to filter their assessment and fee records.</p></div>
              <label className="filter-field">Show records for
                <select value={studentFilter} onChange={(event) => setStudentFilter(event.target.value)}>
                  <option value="">All children</option>
                  {children.map((child) => <option value={child.student_id} key={child.student_id}>{child.full_name}</option>)}
                </select>
              </label>
            </header>
            <DataTable rows={children} loading={loading} columns={[
              { key: 'full_name', label: 'Student', render: (row) => <span className="table-primary">{row.full_name}</span> },
              { key: 'grade_no', label: 'Class', render: (row) => `Grade ${row.grade_no}-${row.section_name}` },
              { key: 'status', label: 'Enrolment', render: (row) => <StatusBadge value={row.status} /> }
            ]} emptyMessage="No students are linked to this guardian account." />
          </section>

          <section className="panel">
            <header className="panel-header"><div><h2>Assessment results</h2><p>Results recorded for your linked children</p></div></header>
            <DataTable rows={visibleAssessments} loading={loading} columns={[
              { key: 'student_name', label: 'Student' },
              { key: 'grade_no', label: 'Class', render: (row) => `${row.grade_no}-${row.section_name}` },
              { key: 'subject_name', label: 'Subject' },
              { key: 'exam_type', label: 'Assessment', render: (row) => String(row.exam_type).replaceAll('_', ' ') },
              { key: 'exam_date', label: 'Date', render: (row) => formatDate(row.exam_date) },
              { key: 'marks_obtained', label: 'Score', render: (row) => `${row.marks_obtained} / ${row.total_marks}` },
              { key: 'entered_by_name', label: 'Recorded by' }
            ]} emptyMessage="No assessment results are available for this selection." />
          </section>

          <section className="panel">
            <header className="panel-header"><div><h2>Fee vouchers</h2><p>Admission and tuition balances linked to your family account</p></div></header>
            <DataTable rows={visibleVouchers} loading={loading} columns={[
              { key: 'voucher_id', label: 'Voucher', render: (row) => `#${row.voucher_id}` },
              { key: 'student_name', label: 'Student', render: (row) => row.student_name ?? row.applicant_name ?? '—' },
              { key: 'fee_type', label: 'Fee type' },
              { key: 'billing_month', label: 'Billing month', render: (row) => row.billing_month ? row.billing_month.slice(0, 7) : '—' },
              { key: 'payable_amount', label: 'Payable', render: (row) => money.format(row.payable_amount) },
              { key: 'paid_amount', label: 'Paid', render: (row) => money.format(row.paid_amount) },
              { key: 'outstanding_amount', label: 'Outstanding', render: (row) => money.format(row.outstanding_amount) },
              { key: 'due_date', label: 'Due date', render: (row) => formatDate(row.due_date) },
              { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.status} /> }
            ]} emptyMessage="No fee vouchers are available for this selection." />
          </section>
        </>
      )}
    </>
  );
}
