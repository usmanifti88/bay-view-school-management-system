import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import Modal from '../../components/Modal.jsx';
import { DataTable, ErrorState, Field, PageHeader } from '../../components/Ui.jsx';

export default function AssignmentsPage() {
  const { user } = useAuth();
  const notify = useToast();
  const canEdit = user.role === 'administrator';
  const [assignments, setAssignments] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [modal, setModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const requests = [api.get('/assignments')];
      if (canEdit) requests.push(api.get('/teachers'));
      const [assignmentResponse, teacherResponse] = await Promise.all(requests);
      setAssignments(assignmentResponse.data.items);
      setTeachers(teacherResponse?.data.items ?? []);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [canEdit]);
  useEffect(() => { load(); }, [load]);

  async function createAssignment(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await api.post('/assignments', {
        gradeNo: Number(form.gradeNo),
        sectionName: form.sectionName,
        subjectName: form.subjectName,
        teacherId: form.teacherId
      });
      notify('Teaching assignment added.');
      setModal(false);
      await load();
    } catch (requestError) {
      notify(getErrorMessage(requestError), 'error');
    }
  }

  async function removeAssignment(assignment) {
    if (!window.confirm(`Remove ${assignment.subject_name} from Grade ${assignment.grade_no}-${assignment.section_name}?`)) return;
    try {
      await api.delete('/assignments', {
        data: {
          gradeNo: assignment.grade_no,
          sectionName: assignment.section_name,
          subjectName: assignment.subject_name
        }
      });
      notify('Teaching assignment removed.');
      await load();
    } catch (requestError) {
      notify(getErrorMessage(requestError), 'error');
    }
  }

  const columns = [
    { key: 'grade_no', label: 'Grade', render: (row) => `Grade ${row.grade_no}` },
    { key: 'section_name', label: 'Section' },
    { key: 'subject_name', label: 'Subject', render: (row) => <span className="table-primary">{row.subject_name}</span> },
    { key: 'teacher_name', label: 'Assigned teacher' },
    ...(canEdit ? [{
      key: 'actions',
      label: '',
      render: (row) => <button className="icon-action" type="button" aria-label="Remove assignment" onClick={() => removeAssignment(row)}><Trash2 size={15} /></button>
    }] : [])
  ];

  return (
    <>
      <PageHeader
        eyebrow="ACADEMICS"
        title="Classes & teaching assignments"
        description="Review the teacher assigned to each grade, section, and subject combination."
        action={canEdit && <button className="button button-primary" onClick={() => setModal(true)}><Plus size={16} /> Assign subject</button>}
      />
      <section className="panel">
        <div className="panel-body">
          {error ? <ErrorState message={error} onRetry={load} /> : (
            <DataTable rows={assignments} columns={columns} loading={loading} emptyMessage="No teaching assignments are configured." />
          )}
        </div>
      </section>
      {modal && (
        <Modal title="Create teaching assignment" onClose={() => setModal(false)}>
          <form onSubmit={createAssignment}>
            <div className="form-grid">
              <Field label="Grade" required><select name="gradeNo">{[1, 2, 3, 4, 5].map((grade) => <option value={grade} key={grade}>Grade {grade}</option>)}</select></Field>
              <Field label="Section" required><select name="sectionName"><option>A</option><option>B</option><option>C</option></select></Field>
              <Field label="Subject" required><input name="subjectName" required maxLength="120" /></Field>
              <Field label="Teacher" required>
                <select name="teacherId" required defaultValue="">
                  <option value="" disabled>Select teacher</option>
                  {teachers.filter((teacher) => teacher.status === 'active').map((teacher) => (
                    <option value={teacher.teacher_id} key={teacher.teacher_id}>{teacher.full_name}</option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="form-actions">
              <button type="button" className="button button-outline" onClick={() => setModal(false)}>Cancel</button>
              <button className="button button-primary">Save assignment</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
