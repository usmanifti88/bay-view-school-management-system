import { useCallback, useEffect, useMemo, useState } from 'react';
import { CircleDollarSign, Download, Pencil, Plus, ReceiptText } from 'lucide-react';
import { api, exportCsv, formatDate, getDateInputValue, getErrorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import Modal from '../../components/Modal.jsx';
import {
  DataTable, ErrorState, Field, PageHeader, SearchBox, StatusBadge
} from '../../components/Ui.jsx';

const today = getDateInputValue;
const currentMonth = () => getDateInputValue().slice(0, 7);
const currency = new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 });

export default function FinancePage() {
  const { user } = useAuth();
  const notify = useToast();
  const canEdit = ['accounts_officer', 'administrator'].includes(user.role);
  const [vouchers, setVouchers] = useState([]);
  const [rates, setRates] = useState([]);
  const [students, setStudents] = useState([]);
  const [applications, setApplications] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modal, setModal] = useState('');
  const [selected, setSelected] = useState(null);
  const [selectedRate, setSelectedRate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const requests = [api.get('/finance/fees')];
      if (user.role !== 'parent') requests.push(api.get('/finance/rates'));
      if (canEdit) {
        requests.push(api.get('/students'));
        requests.push(api.get('/finance/applications/offered'));
      } else if (user.role === 'parent') {
        requests.push(api.get('/students'));
      }
      const responses = await Promise.all(requests);
      setVouchers(responses[0].data.items);
      let index = 1;
      if (user.role !== 'parent') {
        setRates(responses[index].data.items);
        index += 1;
      }
      if (canEdit) {
        setStudents(responses[index].data.items);
        setApplications(responses[index + 1].data.items);
      } else if (user.role === 'parent') {
        setStudents(responses[index].data.items);
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [canEdit, user.role]);
  useEffect(() => { load(); }, [load]);

  const filteredVouchers = useMemo(() => vouchers.filter((voucher) => {
    const text = `${voucher.student_name ?? ''} ${voucher.applicant_name ?? ''} ${voucher.voucher_id}`.toLowerCase();
    return text.includes(search.toLowerCase())
      && (!statusFilter || voucher.status === statusFilter);
  }), [vouchers, search, statusFilter]);

  async function submitVoucher(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    const discountAmount = Number(form.discountAmount || 0);
    if (discountAmount > 0 && !form.discountReason?.trim()) {
      notify('Enter a reason for the discount.', 'error');
      return;
    }
    const payload = {
      dueDate: form.dueDate,
      deliveryMode: form.deliveryMode,
      discountAmount,
      discountReason: form.discountReason || null
    };
    try {
      if (modal === 'admission') {
        await api.post('/finance/fees/admission-vouchers', {
          ...payload,
          applicationId: form.applicationId
        });
      } else {
        await api.post('/finance/fees/tuition-vouchers', {
          ...payload,
          studentId: form.studentId,
          billingMonth: form.billingMonth
        });
      }
      notify('Fee voucher generated.');
      setModal('');
      await load();
    } catch (requestError) {
      notify(getErrorMessage(requestError), 'error');
    }
  }

  async function recordPayment(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await api.post(`/finance/fees/${selected.voucher_id}/payments`, {
        amount: Number(form.amount),
        paidDate: form.paidDate
      });
      notify('Payment recorded against the voucher.');
      setModal('');
      await load();
    } catch (requestError) {
      notify(getErrorMessage(requestError), 'error');
    }
  }

  async function saveDiscount(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    if (Number(form.discountAmount) > 0 && !form.discountReason?.trim()) {
      notify('Enter a reason for the discount.', 'error');
      return;
    }
    try {
      await api.patch(`/finance/fees/${selected.voucher_id}/discount`, {
        discountAmount: Number(form.discountAmount),
        discountReason: form.discountReason || null
      });
      notify('Voucher discount updated.');
      setModal('');
      await load();
    } catch (requestError) {
      notify(getErrorMessage(requestError), 'error');
    }
  }

  async function saveRate(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      if (modal === 'edit-rate') {
        await api.patch(
          `/finance/rates/${selectedRate.grade_no}/${selectedRate.fee_type}/${selectedRate.effective_from}`,
          { amount: Number(form.amount), effectiveTo: form.effectiveTo || null }
        );
        notify('Grade fee rate updated.');
      } else {
        await api.post('/finance/rates', {
          gradeNo: Number(form.gradeNo),
          feeType: form.feeType,
          amount: Number(form.amount),
          effectiveFrom: form.effectiveFrom,
          effectiveTo: form.effectiveTo || null
        });
        notify('Grade fee rate added.');
      }
      setModal('');
      setSelectedRate(null);
      await load();
    } catch (requestError) {
      notify(getErrorMessage(requestError), 'error');
    }
  }

  const voucherColumns = [
    { key: 'voucher_id', label: 'Voucher', render: (row) => (
      <div><span className="table-primary">#{row.voucher_id}</span><small className="table-subtitle">{row.fee_type} {row.billing_month ? `· ${row.billing_month.slice(0, 7)}` : ''}</small></div>
    ) },
    { key: 'student_name', label: 'Billed to', render: (row) => row.student_name ?? row.applicant_name ?? '—' },
    { key: 'payable_amount', label: 'Payable', render: (row) => currency.format(row.payable_amount) },
    { key: 'paid_amount', label: 'Paid', render: (row) => currency.format(row.paid_amount) },
    { key: 'outstanding_amount', label: 'Outstanding', render: (row) => <span className={Number(row.outstanding_amount) > 0 ? 'amount-due' : ''}>{currency.format(row.outstanding_amount)}</span> },
    { key: 'due_date', label: 'Due date', render: (row) => formatDate(row.due_date) },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.status} /> },
    ...(canEdit ? [{
      key: 'actions',
      label: '',
      render: (row) => (
        <div className="inline-actions">
          {Number(row.outstanding_amount) > 0 && (
            <button type="button" className="button button-quiet compact-button" onClick={() => { setSelected(row); setModal('payment'); }}>
              Record payment
            </button>
          )}
          <button type="button" className="icon-action" aria-label="Edit voucher discount" onClick={() => { setSelected(row); setModal('discount'); }}>
            <ReceiptText size={15} />
          </button>
        </div>
      )
    }] : [])
  ];

  const roleTitle = user.role === 'parent' ? 'My fee vouchers' : 'Fees & finance';
  return (
    <>
      <PageHeader
        eyebrow={user.role === 'parent' ? 'FAMILY PORTAL' : 'ACCOUNTS'}
        title={roleTitle}
        description={user.role === 'parent'
          ? 'Review vouchers and balances for your linked children.'
          : 'Generate admission and tuition vouchers, record cumulative payments, manage rates, and follow up on balances.'}
        action={canEdit && (
          <div className="page-actions">
            <button className="button button-outline" onClick={() => setModal('rate')}><CircleDollarSign size={16} /> Fee rates</button>
            <button className="button button-primary" onClick={() => setModal('admission')}><Plus size={16} /> Admission voucher</button>
            <button className="button button-outline" onClick={() => setModal('tuition')}><Plus size={16} /> Tuition voucher</button>
          </div>
        )}
      />
      <section className="panel">
        <div className="panel-body">
          <div className="toolbar">
            <div className="toolbar-left">
              <SearchBox value={search} onChange={setSearch} placeholder="Search student or voucher" />
              <select className="filter-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by voucher status">
                <option value="">All statuses</option>
                {['paid', 'partially_paid', 'unpaid', 'overdue'].map((status) => <option value={status} key={status}>{status.replaceAll('_', ' ')}</option>)}
              </select>
            </div>
            <div className="toolbar-right">
              <span className="record-count">{filteredVouchers.length} vouchers</span>
              <button
                type="button"
                className="button button-outline"
                disabled={!filteredVouchers.length}
                onClick={() => exportCsv('fee-vouchers.csv', filteredVouchers)}
              >
                <Download size={15} /> Export CSV
              </button>
            </div>
          </div>
          {error ? <ErrorState message={error} onRetry={load} /> : (
            <DataTable rows={filteredVouchers} columns={voucherColumns} loading={loading} emptyMessage="No fee vouchers match this filter." />
          )}
        </div>
      </section>

      {rates.length > 0 && user.role !== 'parent' && (
        <section className="panel">
          <header className="panel-header"><div><h2>Configured grade fees</h2><p>Effective-dated admission and tuition rates</p></div></header>
          <DataTable rows={rates} columns={[
            { key: 'grade_no', label: 'Grade', render: (row) => `Grade ${row.grade_no}` },
            { key: 'fee_type', label: 'Fee type' },
            { key: 'amount', label: 'Amount', render: (row) => currency.format(row.amount) },
            { key: 'effective_from', label: 'Effective from', render: (row) => formatDate(row.effective_from) },
            { key: 'effective_to', label: 'Effective to', render: (row) => row.effective_to ? formatDate(row.effective_to) : 'Current' },
            ...(canEdit ? [{
              key: 'actions',
              label: '',
              render: (row) => (
                <button
                  type="button"
                  className="icon-action"
                  aria-label={`Edit Grade ${row.grade_no} ${row.fee_type} rate`}
                  onClick={() => { setSelectedRate(row); setModal('edit-rate'); }}
                >
                  <Pencil size={15} />
                </button>
              )
            }] : [])
          ]} />
        </section>
      )}

      {(modal === 'admission' || modal === 'tuition') && (
        <Modal title={modal === 'admission' ? 'Generate admission voucher' : 'Generate tuition voucher'} onClose={() => setModal('')}>
          <form onSubmit={submitVoucher}>
            <div className="form-grid">
              {modal === 'admission' ? (
                <Field label="Offered applicant" required>
                  <select name="applicationId" required defaultValue="">
                    <option value="" disabled>Select offered application</option>
                    {applications.map((application) => (
                      <option value={application.application_id} key={application.application_id}>
                        {application.child_name} · Grade {application.offered_grade}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : (
                <>
                  <Field label="Student" required>
                    <select name="studentId" required defaultValue="">
                      <option value="" disabled>Select student</option>
                      {students.filter((student) => student.status === 'active').map((student) => (
                        <option value={student.student_id} key={student.student_id}>
                          {student.full_name} · Grade {student.grade_no}-{student.section_name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Billing month" required><input type="month" name="billingMonth" defaultValue={currentMonth()} required /></Field>
                </>
              )}
              <Field label="Due date (today or later)" required><input type="date" name="dueDate" min={today()} defaultValue={today()} required /></Field>
              <Field label="Delivery mode" required><select name="deliveryMode"><option value="soft">Soft copy</option><option value="hard">Hard copy</option></select></Field>
              <Field label="Discount amount (PKR)"><input type="number" name="discountAmount" min="0" step="0.01" defaultValue="0" /></Field>
              <Field label="Discount reason"><input name="discountReason" maxLength="500" /></Field>
            </div>
            <p className="inline-hint">The amount is loaded from the effective fee rate in PostgreSQL. Discounts require a reason.</p>
            <div className="form-actions">
              <button type="button" className="button button-outline" onClick={() => setModal('')}>Cancel</button>
              <button className="button button-primary">Generate voucher</button>
            </div>
          </form>
        </Modal>
      )}

      {modal === 'payment' && selected && (
        <Modal title={`Record payment · Voucher #${selected.voucher_id}`} onClose={() => setModal('')}>
          <form onSubmit={recordPayment}>
            <p className="inline-hint">Current outstanding balance: <strong>{currency.format(selected.outstanding_amount)}</strong>. Payments accumulate on this voucher.</p>
            <div className="form-grid">
              <Field label="Payment amount (PKR)" required><input name="amount" type="number" min="0.01" step="0.01" max={selected.outstanding_amount} required /></Field>
              <Field label="Payment date" required><input name="paidDate" type="date" max={today()} defaultValue={today()} required /></Field>
            </div>
            <div className="form-actions">
              <button type="button" className="button button-outline" onClick={() => setModal('')}>Cancel</button>
              <button className="button button-primary">Record payment</button>
            </div>
          </form>
        </Modal>
      )}

      {modal === 'discount' && selected && (
        <Modal title={`Voucher discount · #${selected.voucher_id}`} onClose={() => setModal('')}>
          <form onSubmit={saveDiscount}>
            <div className="form-grid">
              <Field label="Discount amount (PKR)" required><input name="discountAmount" type="number" min="0" step="0.01" max={selected.amount} defaultValue={selected.discount_amount} required /></Field>
              <Field label="Reason" required={Number(selected.discount_amount) > 0}>
                <input name="discountReason" maxLength="500" defaultValue={selected.discount_reason ?? ''} />
              </Field>
            </div>
            <div className="form-actions">
              <button type="button" className="button button-outline" onClick={() => setModal('')}>Cancel</button>
              <button className="button button-primary">Save discount</button>
            </div>
          </form>
        </Modal>
      )}

      {(modal === 'rate' || modal === 'edit-rate') && (
        <Modal title={modal === 'rate' ? 'Add grade fee rate' : 'Edit grade fee rate'} onClose={() => { setModal(''); setSelectedRate(null); }}>
          <form onSubmit={saveRate}>
            <div className="form-grid">
              {modal === 'rate' ? (
                <>
                  <Field label="Grade" required><select name="gradeNo">{[1, 2, 3, 4, 5].map((grade) => <option value={grade} key={grade}>Grade {grade}</option>)}</select></Field>
                  <Field label="Fee type" required><select name="feeType"><option value="tuition">Tuition</option><option value="admission">Admission</option></select></Field>
                  <Field label="Effective from" required><input type="date" name="effectiveFrom" defaultValue={today()} required /></Field>
                </>
              ) : (
                <>
                  <Field label="Grade"><input value={`Grade ${selectedRate.grade_no}`} readOnly /></Field>
                  <Field label="Fee type"><input value={selectedRate.fee_type} readOnly /></Field>
                  <Field label="Effective from"><input value={selectedRate.effective_from.slice(0, 10)} readOnly /></Field>
                </>
              )}
              <Field label="Amount (PKR)" required><input type="number" name="amount" min="0" step="0.01" defaultValue={selectedRate?.amount ?? ''} required /></Field>
              <Field label="Effective to"><input type="date" name="effectiveTo" defaultValue={selectedRate?.effective_to?.slice(0, 10) ?? ''} min={selectedRate?.effective_from?.slice(0, 10)} /></Field>
            </div>
            <p className="inline-hint">End an existing open-ended rate before adding its successor. For a rate starting 1 January 2027, set the current rate to end 31 December 2026.</p>
            <div className="form-actions">
              <button type="button" className="button button-outline" onClick={() => { setModal(''); setSelectedRate(null); }}>Cancel</button>
              <button className="button button-primary">{modal === 'rate' ? 'Save rate' : 'Update rate'}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
