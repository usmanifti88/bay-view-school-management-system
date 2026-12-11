import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { api, formatDate, getDateInputValue, getErrorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import Modal from '../../components/Modal.jsx';
import { DataTable, ErrorState, Field, PageHeader, StatusBadge } from '../../components/Ui.jsx';

const currentMonth = () => getDateInputValue().slice(0, 7);
const currency = new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 });

export default function AttendancePage() {
  const { user } = useAuth();
  const notify = useToast();
  const canEdit = ['administrator', 'hr_officer'].includes(user.role);
  const canViewPayroll = ['administrator', 'hr_officer', 'management'].includes(user.role);
  const [month, setMonth] = useState(currentMonth());
  const [attendance, setAttendance] = useState([]);
  const [payroll, setPayroll] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [modal, setModal] = useState(false);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const requests = [
        api.get('/attendance', { params: { month } })
      ];
      if (canEdit) requests.push(api.get('/teachers'));
      if (canViewPayroll) requests.push(api.get('/attendance/payroll', { params: { month } }));
      const responses = await Promise.all(requests);
      setAttendance(responses[0].data.items);
      let nextIndex = 1;
      if (canEdit) {
        setTeachers(responses[nextIndex].data.items);
        nextIndex += 1;
      }
      if (canViewPayroll) setPayroll(responses[nextIndex].data.items);
      else setPayroll([]);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [month, canEdit, canViewPayroll]);
  useEffect(() => { load(); }, [load]);

  async function saveAttendance(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await api.put('/attendance', {
        teacherId: form.teacherId,
        attendanceDate: form.attendanceDate,
        timeIn: form.timeIn || null,
        timeOut: form.timeOut || null,
        status: form.status,
        source: form.source,
        remarks: form.remarks || null
      });
      notify('Attendance record saved.');
      setModal(false);
      setSelected(null);
      await load();
    } catch (requestError) {
      notify(getErrorMessage(requestError), 'error');
    }
  }

  const attendanceColumns = [
    { key: 'teacher_name', label: 'Teacher', render: (row) => <span className="table-primary">{row.teacher_name}</span> },
    { key: 'attendance_date', label: 'Date', render: (row) => formatDate(row.attendance_date) },
    { key: 'time_in', label: 'Time in', render: (row) => row.time_in?.slice(0, 5) ?? '—' },
    { key: 'time_out', label: 'Time out', render: (row) => row.time_out?.slice(0, 5) ?? '—' },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.status} /> },
    { key: 'source', label: 'Source', render: (row) => row.source === 'machine' ? 'Machine' : 'Manual' },
    { key: 'remarks', label: 'Remarks' },
    ...(canEdit ? [{
      key: 'actions',
      label: '',
      render: (row) => (
        <button type="button" className="icon-action" aria-label="Correct attendance" onClick={() => { setSelected(row); setModal(true); }}>
          <Pencil size={15} />
        </button>
      )
    }] : [])
  ];
  const payrollColumns = [
    { key: 'teacher_name', label: 'Teacher', render: (row) => <span className="table-primary">{row.teacher_name}</span> },
    { key: 'present_days', label: 'Present' },
    { key: 'recorded_absences', label: 'Absent' },
    { key: 'leave_days', label: 'On leave' },
    { key: 'late_arrivals', label: 'Late arrivals' },
    { key: 'additional_absences', label: 'Extra absence days' },
    { key: 'deduction_days', label: 'Deduction days' },
    { key: 'salary_deduction', label: 'Deduction', render: (row) => currency.format(row.salary_deduction) }
  ];

  return (
    <>
      <PageHeader
        eyebrow="HUMAN RESOURCES"
        title="Teacher attendance"
        description="Review machine-sourced records, record manual corrections, and verify monthly payroll deductions."
        action={canEdit && <button className="button button-primary" onClick={() => { setSelected(null); setModal(true); }}><Plus size={16} /> Record attendance</button>}
      />
      <div className="toolbar">
        <div className="toolbar-left">
          <label className="filter-field">Month <input type="month" value={month} onChange={(event) => setMonth(event.target.value)} /></label>
        </div>
        {canViewPayroll && <span className="record-count">Deductions reflect database attendance records</span>}
      </div>
      {error ? <ErrorState message={error} onRetry={load} /> : (
        <>
          <section className="panel">
            <header className="panel-header">
              <div><h2>Daily attendance records</h2><p>{attendance.length} attendance entries for {month}</p></div>
            </header>
            <DataTable rows={attendance} columns={attendanceColumns} loading={loading} emptyMessage="No attendance records are available for this month." />
          </section>
          {canViewPayroll && (
            <section className="panel">
              <header className="panel-header">
                <div><h2>Monthly lateness & payroll summary</h2><p>More than five minutes late; every three lates count as one extra deduction day.</p></div>
              </header>
              <DataTable rows={payroll} columns={payrollColumns} loading={loading} emptyMessage="No attendance records exist for this payroll period." />
            </section>
          )}
        </>
      )}

      {modal && canEdit && (
        <Modal title={selected ? 'Correct attendance record' : 'Record attendance'} onClose={() => { setModal(false); setSelected(null); }}>
          <form onSubmit={saveAttendance}>
            <div className="form-grid">
              <Field label="Teacher" required>
                <select name="teacherId" required defaultValue={selected?.teacher_id ?? ''}>
                  <option value="" disabled>Select teacher</option>
                  {teachers.map((teacher) => <option value={teacher.teacher_id} key={teacher.teacher_id}>{teacher.full_name}</option>)}
                </select>
              </Field>
              <Field label="Attendance date" required>
                <input type="date" name="attendanceDate" required defaultValue={selected?.attendance_date?.slice(0, 10) ?? getDateInputValue()} />
              </Field>
              <Field label="Status" required>
                <select name="status" defaultValue={selected?.status ?? 'present'}>
                  <option value="present">Present</option><option value="absent">Absent</option><option value="on_leave">On leave</option>
                </select>
              </Field>
              <Field label="Record source" required>
                <select name="source" defaultValue={selected?.source ?? 'manual'}>
                  <option value="manual">Manual / correction</option><option value="machine">Machine sourced</option>
                </select>
              </Field>
              <Field label="Time in"><input type="time" name="timeIn" defaultValue={selected?.time_in?.slice(0, 5) ?? ''} /></Field>
              <Field label="Time out"><input type="time" name="timeOut" defaultValue={selected?.time_out?.slice(0, 5) ?? ''} /></Field>
              <Field label="Correction notes" hint="Record the reason when correcting an imported time.">
                <input name="remarks" defaultValue={selected?.remarks ?? ''} maxLength="500" />
              </Field>
            </div>
            <div className="form-actions">
              <button type="button" className="button button-outline" onClick={() => { setModal(false); setSelected(null); }}>Cancel</button>
              <button className="button button-primary">Save attendance</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
