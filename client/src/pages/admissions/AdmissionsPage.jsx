import { useCallback, useEffect, useState } from 'react';
import { Check, Pencil, Plus, UserPlus } from 'lucide-react';
import { api, formatDate, getDateInputValue, getErrorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import Modal from '../../components/Modal.jsx';
import { DataTable, ErrorState, Field, PageHeader, SearchBox, StatusBadge } from '../../components/Ui.jsx';

const today = getDateInputValue;

export default function AdmissionsPage() {
  const { user } = useAuth();
  const notify = useToast();
  const canEdit = ['admissions_officer', 'administrator'].includes(user.role);
  const [applications, setApplications] = useState([]);
  const [guardians, setGuardians] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modal, setModal] = useState('');
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { search };
      if (statusFilter) params.status = statusFilter;
      const requests = [api.get('/admissions/applications', { params })];
      if (canEdit) requests.push(api.get('/admissions/guardians'));
      const [applicationResponse, guardianResponse] = await Promise.all(requests);
      setApplications(applicationResponse.data.items);
      setGuardians(guardianResponse?.data.items ?? []);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, canEdit]);

  useEffect(() => { load(); }, [load]);

  async function createGuardian(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await api.post('/admissions/guardians', {
        fullName: form.fullName,
        relationshipType: form.relationshipType,
        phone: form.phone,
        email: form.email || null,
        address: form.address,
        organization: form.organization || null,
        education: form.education || null
      });
      notify('Guardian record created.');
      setModal('');
      await load();
    } catch (requestError) {
      notify(getErrorMessage(requestError), 'error');
    }
  }

  async function createApplication(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await api.post('/admissions/applications', {
        guardianId: form.guardianId,
        childName: form.childName,
        dateOfBirth: form.dateOfBirth,
        inquirySource: form.inquirySource,
        inquiryDate: form.inquiryDate || undefined,
        appliedGrade: Number(form.appliedGrade)
      });
      notify('Admission inquiry registered.');
      setModal('');
      await load();
    } catch (requestError) {
      notify(getErrorMessage(requestError), 'error');
    }
  }

  async function updateApplication(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    const update = {
      testDate: form.testDate || null,
      testMarks: form.testMarks === '' ? null : Number(form.testMarks),
      offeredGrade: form.offeredGrade === '' ? null : Number(form.offeredGrade),
      interviewDate: form.interviewDate || null,
      interviewResult: form.interviewResult || null,
      status: form.status
    };
    try {
      await api.patch(`/admissions/applications/${selected.application_id}`, update);
      notify('Application progress updated.');
      setModal('');
      await load();
    } catch (requestError) {
      notify(getErrorMessage(requestError), 'error');
    }
  }

  async function convertApplication(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await api.post(`/admissions/applications/${selected.application_id}/convert`, {
        gender: form.gender,
        address: form.address,
        sectionName: form.sectionName,
        enrolmentDate: form.enrolmentDate,
        houseColour: form.houseColour || null
      });
      notify('Application converted to an enrolled student.');
      setModal('');
      await load();
    } catch (requestError) {
      notify(getErrorMessage(requestError), 'error');
    }
  }

  const columns = [
    { key: 'child_name', label: 'Applicant', render: (row) => (
      <div><span className="table-primary">{row.child_name}</span><small className="table-subtitle">{row.guardian_name}</small></div>
    ) },
    { key: 'applied_grade', label: 'Applied', render: (row) => `Grade ${row.applied_grade}` },
    { key: 'test_marks', label: 'Test result', render: (row) => row.test_marks == null ? 'Not tested' : `${row.test_marks}% · ${row.test_outcome.replaceAll('_', ' ')}` },
    { key: 'offered_grade', label: 'Offered', render: (row) => row.offered_grade ? `Grade ${row.offered_grade}` : 'Review required' },
    { key: 'status', label: 'Progress', render: (row) => <StatusBadge value={row.status} /> },
    { key: 'inquiry_date', label: 'Inquiry date', render: (row) => formatDate(row.inquiry_date) },
    { key: 'actions', label: '', render: (row) => (
      <div className="inline-actions">
        {canEdit && row.status !== 'enrolled' && (
          <button
            type="button"
            className="icon-action"
            aria-label={`Edit ${row.child_name}`}
            title="Update application"
            onClick={() => { setSelected(row); setModal('edit'); }}
          >
            <Pencil size={15} />
          </button>
        )}
        {canEdit && row.status === 'offered' && (
          <button
            type="button"
            className="icon-action"
            aria-label={`Convert ${row.child_name} to student`}
            title="Convert to student"
            onClick={() => { setSelected(row); setModal('convert'); }}
          >
            <Check size={16} />
          </button>
        )}
      </div>
    ) }
  ];

  return (
    <>
      <PageHeader
        eyebrow="ADMISSIONS & MARKETING"
        title="Admissions"
        description="Register inquiries, record test and interview outcomes, review grade recommendations, and convert offered applications."
        action={canEdit ? (
          <div className="page-actions">
            <button className="button button-outline" onClick={() => setModal('guardian')}><UserPlus size={16} /> New guardian</button>
            <button className="button button-primary" onClick={() => setModal('application')}><Plus size={16} /> New inquiry</button>
          </div>
        ) : null}
      />
      <section className="panel">
        <div className="panel-body">
          <div className="toolbar">
            <div className="toolbar-left">
              <SearchBox value={search} onChange={setSearch} placeholder="Search applicants or guardians" />
              <select className="filter-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by application status">
                <option value="">All statuses</option>
                {['inquiry', 'form_submitted', 'tested', 'interviewed', 'offered', 'enrolled', 'rejected'].map((status) => (
                  <option value={status} key={status}>{status.replaceAll('_', ' ')}</option>
                ))}
              </select>
            </div>
            <span className="record-count">{applications.length} applications</span>
          </div>
          {error ? <ErrorState message={error} onRetry={load} /> : (
            <DataTable rows={applications} columns={columns} loading={loading} emptyMessage="No applications match these filters." />
          )}
        </div>
      </section>

      {modal === 'guardian' && (
        <Modal title="Register a guardian" onClose={() => setModal('')}>
          <form onSubmit={createGuardian}>
            <div className="form-grid">
              <Field label="Full name" required><input name="fullName" required maxLength="200" /></Field>
              <Field label="Relationship" required>
                <select name="relationshipType" required><option value="mother">Mother</option><option value="father">Father</option><option value="other guardian">Other guardian</option></select>
              </Field>
              <Field label="Phone number" required><input name="phone" required maxLength="40" /></Field>
              <Field label="Email"><input name="email" type="email" maxLength="254" /></Field>
              <Field label="Home address" required><input name="address" required maxLength="500" /></Field>
              <Field label="Organization"><input name="organization" maxLength="200" /></Field>
              <Field label="Education"><input name="education" maxLength="200" /></Field>
            </div>
            <div className="form-actions">
              <button type="button" className="button button-outline" onClick={() => setModal('')}>Cancel</button>
              <button className="button button-primary">Save guardian</button>
            </div>
          </form>
        </Modal>
      )}

      {modal === 'application' && (
        <Modal title="Create admission inquiry" onClose={() => setModal('')}>
          <form onSubmit={createApplication}>
            <div className="form-grid">
              <Field label="Applicant name" required><input name="childName" required maxLength="200" /></Field>
              <Field label="Date of birth" required><input type="date" name="dateOfBirth" required max={today()} /></Field>
              <Field label="Guardian" required>
                <select name="guardianId" required defaultValue="">
                  <option value="" disabled>Select a guardian</option>
                  {guardians.map((guardian) => <option value={guardian.guardian_id} key={guardian.guardian_id}>{guardian.full_name} · {guardian.phone}</option>)}
                </select>
              </Field>
              <Field label="Applied grade" required>
                <select name="appliedGrade" defaultValue="1">{[1, 2, 3, 4, 5].map((grade) => <option key={grade} value={grade}>Grade {grade}</option>)}</select>
              </Field>
              <Field label="Inquiry source" required>
                <select name="inquirySource"><option value="phone">Phone</option><option value="walk_in">Walk-in</option><option value="facebook">Facebook</option></select>
              </Field>
              <Field label="Inquiry date"><input type="date" name="inquiryDate" defaultValue={today()} /></Field>
            </div>
            {!guardians.length && <p className="inline-hint">Register a guardian before creating an inquiry.</p>}
            <div className="form-actions">
              <button type="button" className="button button-outline" onClick={() => setModal('')}>Cancel</button>
              <button className="button button-primary" disabled={!guardians.length}>Save inquiry</button>
            </div>
          </form>
        </Modal>
      )}

      {modal === 'edit' && selected && (
        <Modal title={`Update ${selected.child_name}`} onClose={() => setModal('')} wide>
          <form onSubmit={updateApplication}>
            <div className="form-grid">
              <Field label="Test date"><input type="date" name="testDate" defaultValue={selected.test_date?.slice(0, 10) ?? ''} /></Field>
              <Field label="Test marks" hint="Score from 0 to 100. A score below 60 suggests the grade below.">
                <input type="number" name="testMarks" min="0" max="100" step="0.01" defaultValue={selected.test_marks ?? ''} />
              </Field>
              <Field label="Offered grade" hint="Override a suggested grade only when authorized.">
                <select name="offeredGrade" defaultValue={selected.offered_grade ?? ''}>
                  <option value="">Needs review / not offered</option>
                  {[1, 2, 3, 4, 5].map((grade) => <option value={grade} key={grade}>Grade {grade}</option>)}
                </select>
              </Field>
              <Field label="Interview date"><input type="date" name="interviewDate" defaultValue={selected.interview_date?.slice(0, 10) ?? ''} /></Field>
              <Field label="Interview outcome">
                <select name="interviewResult" defaultValue={selected.interview_result ?? ''}>
                  <option value="">Not recorded</option>
                  <option value="cleared">Cleared</option>
                  <option value="not_cleared">Not cleared</option>
                </select>
              </Field>
              <Field label="Application status">
                <select name="status" defaultValue={selected.status}>
                  {['inquiry', 'form_submitted', 'tested', 'interviewed', 'offered', 'rejected'].map((status) => <option value={status} key={status}>{status.replaceAll('_', ' ')}</option>)}
                </select>
              </Field>
            </div>
            <div className="form-actions">
              <button type="button" className="button button-outline" onClick={() => setModal('')}>Cancel</button>
              <button className="button button-primary">Save progress</button>
            </div>
          </form>
        </Modal>
      )}

      {modal === 'convert' && selected && (
        <Modal title={`Enroll ${selected.child_name}`} onClose={() => setModal('')}>
          <form onSubmit={convertApplication}>
            <p className="inline-hint">The admission voucher must be fully paid before conversion. The database will enforce section capacity.</p>
            <div className="form-grid">
              <Field label="Grade" required><input value={`Grade ${selected.offered_grade}`} readOnly /></Field>
              <Field label="Section" required><select name="sectionName"><option>A</option><option>B</option><option>C</option></select></Field>
              <Field label="Gender" required><input name="gender" required maxLength="40" /></Field>
              <Field label="Enrolment date" required><input type="date" name="enrolmentDate" defaultValue={today()} required /></Field>
              <Field label="Student address" required><input name="address" defaultValue="" required maxLength="500" /></Field>
              <Field label="House colour"><input name="houseColour" maxLength="80" /></Field>
            </div>
            <div className="form-actions">
              <button type="button" className="button button-outline" onClick={() => setModal('')}>Cancel</button>
              <button className="button button-primary">Convert to student</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
