import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { Booking, Payment, PaymentSummary } from '../types/models';
import { DataTable, type Column } from '../components/DataTable';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatCurrency } from '../utils/formatters';
import { UI } from '../utils/ui';

interface LayoutContext {
  openMobileMenu: () => void;
}

const PAYMENT_METHODS = ['Credit Card', 'Debit Card', 'Bank Transfer', 'GCash', 'Cash'];
const PAYMENT_STATUSES = ['Paid', 'Pending', 'Failed', 'Refunded'];

export function PaymentsPage() {
  const { openMobileMenu } = useOutletContext<LayoutContext>();
  const [records, setRecords] = useState<Payment[]>([]);
  const [summary, setSummary] = useState<PaymentSummary>({
    count: 0,
    totalAmount: 0,
    averageAmount: 0,
    highestAmount: 0,
    lowestAmount: 0,
  });
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [methodFilter, setMethodFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    booking_id: '',
    amount: '5000',
    payment_method: 'Credit Card',
    payment_date: '2026-12-03',
    payment_status: 'Paid',
  });

  const [deleteTarget, setDeleteTarget] = useState<Payment | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadBookings = useCallback(async () => {
    try {
      const res = await api.get<Booking[]>('/api/bookings?limit=100');
      setBookings(res.data);
    } catch {
      // handled on main load
    }
  }, []);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (methodFilter) params.set('method', methodFilter);
      if (statusFilter) params.set('status', statusFilter);
      const res = await api.get<{ records: Payment[]; summary: PaymentSummary }>(
        `/api/payments?${params.toString()}`,
      );
      setRecords(res.data.records);
      setSummary(res.data.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load payments.');
    } finally {
      setLoading(false);
    }
  }, [methodFilter, statusFilter]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const openCreate = () => {
    setFormError(null);
    setForm({
      booking_id: bookings[0] ? String(bookings[0].booking_id) : '',
      amount: '5500',
      payment_method: 'Credit Card',
      payment_date: '2026-12-03',
      payment_status: 'Paid',
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await api.post('/api/payments', {
        ...form,
        booking_id: Number(form.booking_id),
        amount: Number(form.amount),
      });
      setFormOpen(false);
      await loadPayments();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to record payment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (pay: Payment, nextStatus: string) => {
    try {
      await api.patch(`/api/payments/${pay.payment_id}/status`, { payment_status: nextStatus });
      await loadPayments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update payment status.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete(`/api/payments/${deleteTarget.payment_id}`);
      setDeleteTarget(null);
      await loadPayments();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete payment.');
    } finally {
      setDeleting(false);
    }
  };

  const columns: Column<Payment>[] = [
    {
      key: 'id',
      header: 'Payment ID',
      render: (p) => <span className="font-mono text-xs text-slate-500 dark:text-slate-400">#{p.payment_id}</span>,
    },
    {
      key: 'booking',
      header: 'Booking & Passenger',
      render: (p) => (
        <div>
          <span className="font-medium text-slate-900 dark:text-slate-100">{p.passenger_name}</span>
          <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
            {p.booking_reference} · {p.flight_number}
          </div>
        </div>
      ),
    },
    { key: 'method', header: 'Method', render: (p) => <span className="text-slate-700 dark:text-slate-300">{p.payment_method}</span> },
    {
      key: 'date',
      header: 'Date',
      render: (p) => <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">{p.payment_date}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (p) => <span className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">{formatCurrency(p.amount)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => (
        <div className="flex items-center gap-2">
          <StatusBadge status={p.payment_status} />
          <select
            aria-label={`Change status for payment #${p.payment_id}`}
            value={p.payment_status}
            onChange={(e) => void handleStatusChange(p, e.target.value)}
            className={UI.inlineSelect}
          >
            {PAYMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (p) => (
        <button
          type="button"
          onClick={() => {
            setDeleteError(null);
            setDeleteTarget(p);
          }}
          aria-label={`Delete payment #${p.payment_id}`}
          className={UI.deleteBtn}
        >
          <Trash2 className="h-4 w-4" strokeWidth={1.5} />
        </button>
      ),
    },
  ];

  const aggregateStats = [
    { label: 'Total Payments', value: formatCurrency(summary.totalAmount), tone: 'text-blue-700 dark:text-blue-400' },
    { label: 'Average Payment', value: formatCurrency(summary.averageAmount), tone: 'text-slate-900 dark:text-slate-100' },
    { label: 'Highest Payment', value: formatCurrency(summary.highestAmount), tone: 'text-emerald-700 dark:text-emerald-400' },
    { label: 'Lowest Payment', value: formatCurrency(summary.lowestAmount), tone: 'text-slate-700 dark:text-slate-300' },
  ];

  return (
    <div className={UI.pageShell}>
      <PageHeader
        title="Payments"
        section="Finance"
        onOpenMobileMenu={openMobileMenu}
        action={
          <button type="button" onClick={openCreate} className={UI.primaryBtn}>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Record Payment</span>
          </button>
        }
      />

      <main className="mx-auto w-full max-w-7xl space-y-5 p-4 lg:p-8">
        {/* Clean Unified Payment Stat Strip */}
        <section aria-label="Payment Summary Metrics" className={UI.panelCard}>
          <div className="grid grid-cols-2 gap-px bg-slate-200/80 sm:grid-cols-4 dark:bg-slate-800">
            {aggregateStats.map((stat) => (
              <div key={stat.label} className="bg-white px-5 py-4 dark:bg-[#111722]">
                <p className="text-xs font-normal text-slate-500 dark:text-slate-400">{stat.label}</p>
                <p className={`mt-2 font-mono text-2xl font-light tracking-tight tabular-nums ${stat.tone}`}>
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Filters */}
        <div className={`flex flex-wrap items-center gap-3 ${UI.filterCard}`}>
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            aria-label="Filter by payment method"
            className={UI.filterSelect}
          >
            <option value="">All Payment Methods</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by payment status"
            className={UI.filterSelect}
          >
            <option value="">All Statuses</option>
            {PAYMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <DataTable columns={columns} data={records} rowKey={(p) => p.payment_id} loading={loading} error={error} />
      </main>

      <Modal open={formOpen} title="Record Payment" onClose={() => setFormOpen(false)}>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && <div className={UI.errorBanner}>{formError}</div>}
          <div>
            <label className={UI.label} htmlFor="pay_booking">
              Booking
            </label>
            <select
              id="pay_booking"
              required
              value={form.booking_id}
              onChange={(e) => setForm({ ...form, booking_id: e.target.value })}
              className={UI.select}
            >
              <option value="">Select booking</option>
              {bookings.map((b) => (
                <option key={b.booking_id} value={b.booking_id}>
                  {b.booking_reference} — {b.passenger_name} ({b.flight_number})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={UI.label} htmlFor="pay_amount">
                Amount (Whole Integer PHP)
              </label>
              <input
                id="pay_amount"
                type="number"
                min={1}
                step={1}
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className={UI.input}
              />
            </div>
            <div>
              <label className={UI.label} htmlFor="pay_date">
                Payment Date
              </label>
              <input
                id="pay_date"
                type="date"
                required
                value={form.payment_date}
                onChange={(e) => setForm({ ...form, payment_date: e.target.value })}
                className={UI.input}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={UI.label} htmlFor="pay_method">
                Payment Method
              </label>
              <select
                id="pay_method"
                value={form.payment_method}
                onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
                className={UI.select}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={UI.label} htmlFor="pay_status">
                Payment Status
              </label>
              <select
                id="pay_status"
                value={form.payment_status}
                onChange={(e) => setForm({ ...form, payment_status: e.target.value })}
                className={UI.select}
              >
                {PAYMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className={UI.modalFooter}>
            <button type="button" onClick={() => setFormOpen(false)} className={UI.secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={UI.primaryBtn}>
              {submitting ? 'Recording...' : 'Record Payment'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Payment"
        message={deleteTarget ? `Delete payment record #${deleteTarget.payment_id}?` : ''}
        errorMessage={deleteError}
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
