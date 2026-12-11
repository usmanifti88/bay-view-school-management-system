import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { api, formatDate, getDateInputValue, getErrorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import Modal from '../../components/Modal.jsx';
import { DataTable, ErrorState, Field, PageHeader, SearchBox, StatusBadge } from '../../components/Ui.jsx';

const today = getDateInputValue;
const currency = new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 });

export default function TeachersPage() {
  const { user } = useAuth();
  const notify = useToast();
  const canEdit = ['hr_officer', 'administrator'].includes(user.role);
  const [teachers, setTeachers] = useState([]);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(false);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/teachers', { params: { search } });
      setTeachers(data.items);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [search]);
  useEffect(() => { load(); }, [load]);

  async function saveTeacher(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    const payload = {
      fullName: form.fullName,
      phone: form.phone,
      email: form.email || null,
      designation: form.designation,
      joinDate: form.joinDate,
      baseSalary: Number(form.baseSalary),
      status: form.status
    };
    try {
      if (selected) {
        await api.patch(`/teachers/${selected.teacher_id}`, payload);
        notify('Teacher record updated.');
      } else {
        await api.post('/teachers', payload);
        notify('Teacher record created.');
      }
      setModal(false);
      setSelected(null);
      await load();
    } catch (requestError) {
      notify(getErrorMessage(requestError), 'error');
    }
  }

  const columns = [
    { key: 'full_name', label: 'Teacher', render: (row) => (
      <div><span className="table-primary">{row.full_name}</span><small className="table-subtitle">{row.designation}</small></div>
    ) },
    { key: 'phone', label: 'Phone' },
    { key: 'email', label: 'Email' },
    { key: 'join_date', label: 'Joined', render: (row) => formatDate(row.join_date) },
    ...(teachers.some((teacher) => teacher.base_salary != null)
      ? [{ key: 'base_salary', label: 'Monthly salary', render: (row) => currency.format(row.base_salary) }]
      : []),
    { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.status} /> },
    ...(canEdit ? [{
      key: 'actions',
      label: '',
      render: (row) => (
        <button type="button" className="icon-action" aria-label={`Edit ${row.full_name}`} onClick={() => { setSelected(row); setModal(true); }}>
          <Pencil size={15} />
        </button>
      )
    }] : [])
  ];

  return (
    <>
      <PageHeader
        eyebrow="HUMAN RESOURCES"
        title="Teachers & staff"
        description="Maintain teacher records and review staff information. Salary details are visible only to authorized staff and management."
        action={canEdit && <button className="button button-primary" onClick={() => { setSelected(null); setModal(true); }}><Plus size={16} /> Add teacher</button>}
      />
      <section className="panel">
        <div className="panel-body">
          <div className="toolbar">
            <div className="toolbar-left"><SearchBox value={search} onChange={setSearch} placeholder="Search teachers" /></div>
            <span className="record-count">{teachers.length} records</span>
          </div>
          {error ? <ErrorState message={error} onRetry={load} /> : <DataTable rows={teachers} columns={columns} loading={loading} emptyMessage="No teacher records found." />}
        </div>
      </section>

      {modal && (
        <Modal title={selected ? `Edit ${selected.full_name}` : 'Add teacher record'} onClose={() => { setModal(false); setSelected(null); }}>
          <form onSubmit={saveTeacher}>
            <div className="form-grid">
              <Field label="Full name" required><input name="fullName" required defaultValue={selected?.full_name ?? ''} maxLength="200" /></Field>
              <Field label="Designation" required><input name="designation" required defaultValue={selected?.designation ?? ''} maxLength="120" /></Field>
              <Field label="Phone" required><input name="phone" required defaultValue={selected?.phone ?? ''} maxLength="40" /></Field>
              <Field label="Email"><input name="email" type="email" defaultValue={selected?.email ?? ''} maxLength="254" /></Field>
              <Field label="Join date" required><input name="joinDate" type="date" required defaultValue={selected?.join_date?.slice(0, 10) ?? today()} /></Field>
              <Field label="Monthly base salary (PKR)" required><input name="baseSalary" type="number" min="0" step="0.01" required defaultValue={selected?.base_salary ?? ''} /></Field>
              <Field label="Employment status">
                <select name="status" defaultValue={selected?.status ?? 'active'}>
                  <option value="active">Active</option><option value="on_leave">On leave</option><option value="left">Left</option>
                </select>
              </Field>
            </div>
            <div className="form-actions">
              <button type="button" className="button button-outline" onClick={() => { setModal(false); setSelected(null); }}>Cancel</button>
              <button className="button button-primary">{selected ? 'Save changes' : 'Create record'}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
