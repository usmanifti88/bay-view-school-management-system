import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { api, formatDate, getDateInputValue, getErrorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import Modal from '../../components/Modal.jsx';
import { DataTable, ErrorState, Field, PageHeader, SearchBox } from '../../components/Ui.jsx';

const today = getDateInputValue;

export default function AssessmentsPage() {
  const { user } = useAuth();
  const notify = useToast();
  const canEnter = user.role === 'teacher';
  const [results, setResults] = useState([]);
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState('');
  const [studentFilter, setStudentFilter] = useState('');
  const [createStudentId, setCreateStudentId] = useState('');
  const [modal, setModal] = useState(false);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (studentFilter) params.studentId = studentFilter;
      const requests = [api.get('/assessments', { params })];
      if (canEnter || user.role === 'parent') requests.push(api.get('/students'));
      const [resultResponse, studentResponse] = await Promise.all(requests);
      setResults(resultResponse.data.items);
      setStudents(studentResponse?.data.items ?? []);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [canEnter, studentFilter, user.role]);
  useEffect(() => { load(); }, [load]);

  const visibleResults = useMemo(() => results.filter((result) => (
    `${result.student_name} ${result.subject_name} ${result.exam_type}`.toLowerCase().includes(search.toLowerCase())
  )), [results, search]);
  const selectedStudent = students.find((student) => String(student.student_id) === createStudentId);
  const allowsTermExams = selected
    ? ![1, 2].includes(Number(selected.grade_no))
    : selectedStudent && ![1, 2].includes(Number(selectedStudent.grade_no));

  async function saveResult(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    const body = {
      studentId: form.studentId,
      subjectName: form.subjectName,
      examType: form.examType,
      examDate: form.examDate,
      marksObtained: Number(form.marksObtained),
      totalMarks: Number(form.totalMarks)
    };
    try {
      if (selected) {
        await api.patch(`/assessments/${selected.result_id}`, {
          subjectName: body.subjectName,
          examType: body.examType,
          examDate: body.examDate,
          marksObtained: body.marksObtained,
          totalMarks: body.totalMarks
        });
        notify('Assessment result updated.');
      } else {
        await api.post('/assessments', body);
        notify('Assessment result recorded.');
      }
      setModal(false);
      setSelected(null);
      await load();
    } catch (requestError) {
      notify(getErrorMessage(requestError), 'error');
    }
  }

  const columns = [
    { key: 'student_name', label: 'Student', render: (row) => (
      <div><span className="table-primary">{row.student_name}</span><small className="table-subtitle">Grade {row.grade_no}-{row.section_name}</small></div>
    ) },
    { key: 'subject_name', label: 'Subject' },
    { key: 'exam_type', label: 'Assessment', render: (row) => row.exam_type.replaceAll('_', ' ') },
    { key: 'exam_date', label: 'Date', render: (row) => formatDate(row.exam_date) },
    { key: 'marks_obtained', label: 'Result', render: (row) => (
      <span className="table-primary">{row.marks_obtained} <span className="muted-text">/ {row.total_marks}</span></span>
    ) },
    { key: 'entered_by_name', label: 'Entered by' },
    ...(canEnter ? [{
      key: 'actions',
      label: '',
      render: (row) => String(row.entered_by) === String(user.teacherId) && (
        <button type="button" className="icon-action" aria-label="Edit assessment" onClick={() => { setSelected(row); setModal(true); }}>
          <Pencil size={15} />
        </button>
      )
    }] : [])
  ];

  return (
    <>
      <PageHeader
        eyebrow="ACADEMICS"
        title={user.role === 'parent' ? 'Results & assessments' : 'Assessment results'}
        description={user.role === 'teacher'
          ? 'Enter marks only for subjects and classes assigned to you. Grade 1 and 2 do not have midterms or finals.'
          : 'Review assessment history sourced from the school database.'}
        action={canEnter && <button className="button button-primary" onClick={() => { setSelected(null); setCreateStudentId(''); setModal(true); }}><Plus size={16} /> Enter marks</button>}
      />
      <section className="panel">
        <div className="panel-body">
          <div className="toolbar">
            <div className="toolbar-left">
              <SearchBox value={search} onChange={setSearch} placeholder="Search student or subject" />
              {user.role === 'parent' && (
                <select className="filter-select" value={studentFilter} onChange={(event) => setStudentFilter(event.target.value)} aria-label="Filter by child">
                  <option value="">All linked children</option>
                  {students.map((student) => <option value={student.student_id} key={student.student_id}>{student.full_name}</option>)}
                </select>
              )}
            </div>
            <span className="record-count">{visibleResults.length} results</span>
          </div>
          {error ? <ErrorState message={error} onRetry={load} /> : (
            <DataTable rows={visibleResults} columns={columns} loading={loading} emptyMessage="No assessment results are available for this view." />
          )}
        </div>
      </section>

      {modal && (
        <Modal title={selected ? 'Update assessment' : 'Record assessment marks'} onClose={() => { setModal(false); setSelected(null); }}>
          <form onSubmit={saveResult}>
            <div className="form-grid">
              {!selected && (
                <Field label="Student" required>
                  <select name="studentId" required value={createStudentId} onChange={(event) => setCreateStudentId(event.target.value)}>
                    <option value="" disabled>Select student</option>
                    {students.map((student) => (
                      <option value={student.student_id} key={student.student_id}>
                        {student.full_name} · Grade {student.grade_no}-{student.section_name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <Field label="Subject" required><input name="subjectName" required defaultValue={selected?.subject_name ?? ''} maxLength="120" /></Field>
              <Field label="Assessment type" required>
                <select name="examType" required defaultValue={selected?.exam_type ?? 'monthly'}>
                  <option value="monthly">Monthly</option>
                  {allowsTermExams && <option value="mid">Midterm</option>}
                  {allowsTermExams && <option value="final">Final</option>}
                </select>
              </Field>
              <Field label="Assessment date" required><input type="date" name="examDate" required defaultValue={selected?.exam_date?.slice(0, 10) ?? today()} /></Field>
              <Field label="Marks obtained" required><input type="number" name="marksObtained" min="0" step="0.01" required defaultValue={selected?.marks_obtained ?? ''} /></Field>
              <Field label="Total marks" required><input type="number" name="totalMarks" min="0.01" step="0.01" required defaultValue={selected?.total_marks ?? 100} /></Field>
            </div>
            <p className="inline-hint">Results are checked against the database assignment and grade rules before they are saved.</p>
            <div className="form-actions">
              <button type="button" className="button button-outline" onClick={() => { setModal(false); setSelected(null); }}>Cancel</button>
              <button className="button button-primary">{selected ? 'Save changes' : 'Record marks'}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
