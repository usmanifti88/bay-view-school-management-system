import { useCallback, useEffect, useState } from 'react';
import { Eye, Pencil, Plus, UserRoundX } from 'lucide-react';
import { api, formatDate, getDateInputValue, getErrorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import Modal from '../../components/Modal.jsx';
import {
  DataTable, ErrorState, Field, PageHeader, SearchBox, StatusBadge
} from '../../components/Ui.jsx';

const today = getDateInputValue;
const canManage = (role) => role === 'administrator';

export default function StudentsPage() {
  const { user } = useAuth();
  const notify = useToast();
  const [students, setStudents] = useState([]);
  const [guardians, setGuardians] = useState([]);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState('');
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/students', { params: { search } });
      setStudents(data.items);
      if (canManage(user.role)) {
        const guardianResponse = await api.get('/admissions/guardians');
        setGuardians(guardianResponse.data.items);
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [search, user.role]);

  useEffect(() => { load(); }, [load]);

  async function saveStudent(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    const payload = {
      guardianId: form.guardianId,
      fullName: form.fullName,
      dateOfBirth: form.dateOfBirth,
      gender: form.gender,
      address: form.address,
      houseColour: form.houseColour || null,
      enrolmentDate: form.enrolmentDate,
      status: form.status,
      gradeNo: Number(form.gradeNo),
      sectionName: form.sectionName
    };
    try {
      if (selected) {
        await api.patch(`/students/${selected.student_id}`, payload);
        notify('Student profile updated.');
      } else {
        await api.post('/students', payload);
        notify('Student record created.');
      }
      setModal('');
      setSelected(null);
      await load();
    } catch (requestError) {
      notify(getErrorMessage(requestError), 'error');
    }
  }

  async function markLeft(student) {
    if (!window.confirm(`Mark ${student.full_name} as left?`)) return;
    try {
      await api.post(`/students/${student.student_id}/leave`);
      notify('Student status updated.');
      await load();
    } catch (requestError) {
      notify(getErrorMessage(requestError), 'error');
    }
  }

  const columns = [
    { key: 'full_name', label: 'Student', render: (row) => (
      <div><span className="table-primary">{row.full_name}</span><small className="table-subtitle">ID {row.student_id}</small></div>
    ) },
    { key: 'grade_no', label: 'Class', render: (row) => `Grade ${row.grade_no} · ${row.section_name}` },
    { key: 'guardian_name', label: 'Guardian', render: (row) => (
      <div><span>{row.guardian_name}</span><small className="table-subtitle">{row.guardian_phone}</small></div>
    ) },
    { key: 'enrolment_date', label: 'Enrolled', render: (row) => formatDate(row.enrolment_date) },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.status} /> },
    { key: 'actions', label: '', render: (row) => (
      <div className="inline-actions">
        <button type="button" className="icon-action" aria-label={`View ${row.full_name}`} onClick={() => { setSelected(row); setModal('view'); }}>
          <Eye size={15} />
        </button>
        {canManage(user.role) && (
          <>
            <button type="button" className="icon-action" aria-label={`Edit ${row.full_name}`} onClick={() => { setSelected(row); setModal('edit'); }}>
              <Pencil size={15} />
            </button>
            {row.status === 'active' && (
              <button type="button" className="icon-action" aria-label={`Mark ${row.full_name} as left`} onClick={() => markLeft(row)}>
                <UserRoundX size={15} />
              </button>
            )}
          </>
        )}
      </div>
    ) }
  ];

  return (
    <>
      <PageHeader
        eyebrow="STUDENT RECORDS"
        title="Students"
        description="Review student profiles, class placement, guardian links, and section capacity."
        action={canManage(user.role) && (
          <button className="button button-primary" onClick={() => { setSelected(null); setModal('create'); }}>
            <Plus size={16} /> Add student
          </button>
        )}
      />
      <section className="panel">
        <div className="panel-body">
          <div className="toolbar">
            <div className="toolbar-left"><SearchBox value={search} onChange={setSearch} placeholder="Search student name" /></div>
            <span className="record-count">{students.length} student records</span>
          </div>
          {error ? <ErrorState message={error} onRetry={load} /> : (
            <DataTable rows={students} columns={columns} loading={loading} emptyMessage="No students match this search." />
          )}
        </div>
      </section>

      {(modal === 'create' || modal === 'edit') && (
        <Modal title={selected ? `Edit ${selected.full_name}` : 'Add student record'} onClose={() => { setModal(''); setSelected(null); }} wide>
          <form onSubmit={saveStudent}>
            <div className="form-grid">
              <Field label="Full name" required><input name="fullName" required defaultValue={selected?.full_name ?? ''} maxLength="200" /></Field>
              <Field label="Date of birth" required><input name="dateOfBirth" type="date" required defaultValue={selected?.date_of_birth?.slice(0, 10) ?? ''} max={today()} /></Field>
              <Field label="Gender" required><input name="gender" required defaultValue={selected?.gender ?? ''} maxLength="40" /></Field>
              <Field label="Guardian" required>
                <select name="guardianId" defaultValue={selected?.guardian_id ?? ''} required>
                  <option value="" disabled>Select guardian</option>
                  {guardians.map((guardian) => <option value={guardian.guardian_id} key={guardian.guardian_id}>{guardian.full_name} · {guardian.phone}</option>)}
                </select>
              </Field>
              <Field label="Grade" required>
                <select name="gradeNo" defaultValue={selected?.grade_no ?? 1}>{[1, 2, 3, 4, 5].map((grade) => <option key={grade} value={grade}>Grade {grade}</option>)}</select>
              </Field>
              <Field label="Section" required>
                <select name="sectionName" defaultValue={selected?.section_name ?? 'A'}>{['A', 'B', 'C'].map((section) => <option key={section}>{section}</option>)}</select>
              </Field>
              <Field label="Enrolment date" required><input name="enrolmentDate" type="date" required defaultValue={selected?.enrolment_date?.slice(0, 10) ?? today()} /></Field>
              <Field label="Status">
                <select name="status" defaultValue={selected?.status ?? 'active'}>
                  {['active', 'left', 'graduated', 'withdrawn'].map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}
                </select>
              </Field>
              <Field label="Address" required><input name="address" required defaultValue={selected?.address ?? ''} maxLength="500" /></Field>
              <Field label="House colour"><input name="houseColour" defaultValue={selected?.house_colour ?? ''} maxLength="80" /></Field>
            </div>
            <div className="form-actions">
              <button type="button" className="button button-outline" onClick={() => { setModal(''); setSelected(null); }}>Cancel</button>
              <button className="button button-primary">{selected ? 'Save changes' : 'Create student'}</button>
            </div>
          </form>
        </Modal>
      )}

      {modal === 'view' && selected && (
        <Modal title="Student profile" onClose={() => setModal('')}>
          <div className="profile-summary">
            <div className="profile-avatar">{selected.full_name.slice(0, 1)}</div>
            <h3>{selected.full_name}</h3>
            <p>Grade {selected.grade_no} · Section {selected.section_name}</p>
            <StatusBadge value={selected.status} />
          </div>
          <dl className="detail-list">
            <div><dt>Guardian</dt><dd>{selected.guardian_name}</dd></div>
            <div><dt>Phone</dt><dd>{selected.guardian_phone}</dd></div>
            <div><dt>Date of birth</dt><dd>{formatDate(selected.date_of_birth)}</dd></div>
            <div><dt>Enrolment date</dt><dd>{formatDate(selected.enrolment_date)}</dd></div>
            <div><dt>House colour</dt><dd>{selected.house_colour || 'Not assigned'}</dd></div>
            <div><dt>Address</dt><dd>{selected.address}</dd></div>
          </dl>
        </Modal>
      )}
    </>
  );
}
