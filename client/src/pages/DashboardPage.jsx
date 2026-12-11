import { useEffect, useMemo, useState } from 'react';
import { Activity, BookOpenCheck, CircleDollarSign, ClipboardList, GraduationCap, Users } from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis
} from 'recharts';
import { api, getErrorMessage } from '../services/api.js';
import { formatDate } from '../services/date.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { DataTable, ErrorState, MetricCard, PageHeader, StatusBadge } from '../components/Ui.jsx';

const money = new Intl.NumberFormat('en-PK', {
  style: 'currency',
  currency: 'PKR',
  maximumFractionDigits: 0
});
const chartColors = ['#214d7b', '#d6a14f', '#4b9b7a', '#b95d5d', '#7691b4'];

function sumStatuses(items = []) {
  return items.reduce((total, item) => total + Number(item.count), 0);
}

function Cards({ data, role }) {
  if (role === 'admissions_officer') {
    const total = sumStatuses(data.summary);
    const offered = data.summary.find((item) => item.status === 'offered')?.count ?? 0;
    const enrolled = data.summary.find((item) => item.status === 'enrolled')?.count ?? 0;
    return (
      <div className="metric-grid">
        <MetricCard label="Applications" value={total} icon={ClipboardList} />
        <MetricCard label="Currently offered" value={offered} icon={GraduationCap} tone="amber" />
        <MetricCard label="Enrolled from intake" value={enrolled} icon={Users} tone="green" />
      </div>
    );
  }
  if (role === 'administrator') {
    return (
      <div className="metric-grid">
        <MetricCard label="Active students" value={data.summary.active_students} icon={GraduationCap} />
        <MetricCard label="Active teachers" value={data.summary.active_teachers} icon={Users} tone="amber" />
        <MetricCard label="Available seats" value={data.summary.available_seats} icon={BookOpenCheck} tone="green" />
        <MetricCard label="Sections" value={data.sections.length} icon={Activity} />
      </div>
    );
  }
  if (role === 'teacher') {
    return (
      <div className="metric-grid">
        <MetricCard label="Assigned classes & subjects" value={data.assignments.length} icon={BookOpenCheck} />
        <MetricCard label="Results entered this month" value={data.enteredResults} icon={ClipboardList} tone="amber" />
        <MetricCard label="Attendance status" value={data.attendance ? `${data.attendance.present_days} present` : 'No records'} icon={Activity} tone="green" />
      </div>
    );
  }
  if (role === 'hr_officer') {
    return (
      <div className="metric-grid">
        <MetricCard label="Active teachers" value={data.summary.active_teachers} icon={Users} />
        <MetricCard label="Teachers in payroll report" value={data.payroll.teachers_reported} icon={ClipboardList} tone="amber" />
        <MetricCard label="Late arrivals this month" value={data.payroll.late_arrivals} icon={Activity} tone="red" />
        <MetricCard label="Estimated deductions" value={money.format(data.payroll.monthly_deductions)} icon={CircleDollarSign} tone="green" />
      </div>
    );
  }
  if (role === 'accounts_officer') {
    return (
      <div className="metric-grid">
        <MetricCard label="Vouchers" value={data.summary.total_vouchers} icon={ClipboardList} />
        <MetricCard label="Collected" value={money.format(data.summary.total_collected)} icon={CircleDollarSign} tone="green" />
        <MetricCard label="Outstanding dues" value={money.format(data.summary.outstanding_dues)} icon={CircleDollarSign} tone="amber" />
        <MetricCard label="Overdue vouchers" value={data.summary.overdue_vouchers} icon={Activity} tone="red" />
      </div>
    );
  }
  if (role === 'management') {
    return (
      <div className="metric-grid">
        <MetricCard label="Active students" value={data.students.active_students} icon={GraduationCap} />
        <MetricCard label="Applications" value={data.admissions.applications} icon={ClipboardList} tone="amber" />
        <MetricCard label="Fee collection" value={money.format(data.finance.collected)} icon={CircleDollarSign} tone="green" />
        <MetricCard label="Outstanding dues" value={money.format(data.finance.outstanding)} icon={CircleDollarSign} tone="red" />
      </div>
    );
  }
  return (
    <div className="metric-grid">
      <MetricCard label="Linked children" value={data.children.length} icon={Users} />
      <MetricCard label="Open voucher count" value={data.fees.vouchers} icon={ClipboardList} tone="amber" />
      <MetricCard label="Outstanding balance" value={money.format(data.fees.outstanding)} icon={CircleDollarSign} tone="red" />
    </div>
  );
}

function AdmissionsPreview({ rows }) {
  return (
    <DataTable
      rows={rows}
      columns={[
        { key: 'child_name', label: 'Applicant', render: (row) => <span className="table-primary">{row.child_name}</span> },
        { key: 'applied_grade', label: 'Applied grade', render: (row) => `Grade ${row.applied_grade}` },
        { key: 'offered_grade', label: 'Offered grade', render: (row) => row.offered_grade ? `Grade ${row.offered_grade}` : 'Pending review' },
        { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.status} /> },
        { key: 'inquiry_date', label: 'Inquiry date', render: (row) => formatDate(row.inquiry_date) }
      ]}
      emptyMessage="No admission applications are recorded yet."
    />
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const notify = useToast();
  const [data, setData] = useState(null);
  const [chartRows, setChartRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const titles = useMemo(() => ({
    admissions_officer: ['Admissions overview', 'Track the intake pipeline and applicant decisions.'],
    administrator: ['School overview', 'A live view of student enrolment, staff, and section capacity.'],
    teacher: ['Teaching workspace', 'Your assigned classes, assessments, and attendance summary.'],
    hr_officer: ['People & attendance', 'Staff records and the current month attendance summary.'],
    accounts_officer: ['Finance overview', 'Voucher collection, outstanding balances, and payment status.'],
    management: ['Management overview', 'A consolidated read-only view of school activity.'],
    parent: ['Family overview', 'Your linked children and their latest school information.']
  }), []);

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const { data: response } = await api.get('/dashboard');
      setData(response.dashboard);
      if (user.role === 'administrator' || user.role === 'management') {
        const report = await api.get('/reports/enrolment');
        setChartRows(report.data.items);
      } else if (user.role === 'admissions_officer') {
        setChartRows(response.dashboard.summary);
      } else if (user.role === 'accounts_officer') {
        setChartRows(response.dashboard.voucherStatuses);
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      notify(getErrorMessage(requestError), 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadDashboard(); }, [user.role]);

  if (loading) {
    return <><PageHeader eyebrow="OVERVIEW" title="Dashboard" /><div className="table-state">Loading live school data…</div></>;
  }
  if (error || !data) {
    return <ErrorState message={error || 'Dashboard data is unavailable.'} onRetry={loadDashboard} />;
  }

  const [title, description] = titles[user.role] ?? titles.management;
  const chartData = user.role === 'administrator' || user.role === 'management'
    ? chartRows.filter((item) => Number(item.active_students) > 0).slice(0, 15).map((item) => ({
      name: `${item.grade_no}-${item.section_name}`,
      students: Number(item.active_students)
    }))
    : chartRows.map((item) => ({
      name: String(item.status ?? item.inquiry_source ?? 'Record').replaceAll('_', ' '),
      value: Number(item.count ?? item.inquiry_count ?? 0)
    }));

  return (
    <>
      <PageHeader eyebrow="SCHOOL MANAGEMENT" title={title} description={description} />
      <Cards data={data} role={user.role} />

      <div className="panel-grid">
        {chartData.length > 0 && (
          <section className="panel">
            <header className="panel-header">
              <div>
                <h2>{user.role === 'administrator' || user.role === 'management'
                  ? 'Enrolment by section'
                  : user.role === 'accounts_officer' ? 'Voucher status' : 'Application pipeline'}</h2>
                <p>Current figures loaded from PostgreSQL</p>
              </div>
            </header>
            <div className="panel-body">
              <div className="chart-wrap">
                {user.role === 'accounts_officer' ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={88} paddingAngle={3}>
                        {chartData.map((item, index) => <Cell key={item.name} fill={chartColors[index % chartColors.length]} />)}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 12, left: -20, bottom: 4 }}>
                      <CartesianGrid stroke="#edf1f6" vertical={false} />
                      <XAxis dataKey="name" tick={{ fill: '#8290a2', fontSize: 9 }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fill: '#8290a2', fontSize: 9 }} axisLine={false} tickLine={false} />
                      <Tooltip />
                      <Bar dataKey={user.role === 'administrator' || user.role === 'management' ? 'students' : 'value'} fill="#244f7e" radius={[5, 5, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </section>
        )}

        {user.role === 'admissions_officer' && (
          <section className="panel">
            <header className="panel-header"><div><h2>Recent applications</h2><p>Latest inquiries and decisions</p></div></header>
            <AdmissionsPreview rows={data.recentApplications} />
          </section>
        )}
        {user.role === 'administrator' && (
          <section className="panel">
            <header className="panel-header"><div><h2>Section capacity</h2><p>Active students and open seats</p></div></header>
            <DataTable
              rows={data.sections}
              columns={[
                { key: 'grade_no', label: 'Grade', render: (row) => `Grade ${row.grade_no}` },
                { key: 'section_name', label: 'Section' },
                { key: 'active_students', label: 'Students' },
                { key: 'available_seats', label: 'Seats available' }
              ]}
            />
          </section>
        )}
        {user.role === 'teacher' && (
          <section className="panel">
            <header className="panel-header"><div><h2>Assigned classes</h2><p>Classes and subjects linked to your account</p></div></header>
            <DataTable
              rows={data.assignments}
              columns={[
                { key: 'grade_no', label: 'Grade', render: (row) => `Grade ${row.grade_no}` },
                { key: 'section_name', label: 'Section' },
                { key: 'subject_name', label: 'Subject' }
              ]}
            />
          </section>
        )}
        {user.role === 'parent' && (
          <section className="panel">
            <header className="panel-header"><div><h2>Linked children</h2><p>Children associated with your guardian account</p></div></header>
            <DataTable
              rows={data.children}
              columns={[
                { key: 'full_name', label: 'Student', render: (row) => <span className="table-primary">{row.full_name}</span> },
                { key: 'grade_no', label: 'Class', render: (row) => `${row.grade_no}-${row.section_name}` },
                { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.status} /> }
              ]}
            />
          </section>
        )}
      </div>
    </>
  );
}
