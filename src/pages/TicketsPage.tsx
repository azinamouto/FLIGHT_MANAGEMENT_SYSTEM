import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Search, Trash2 } from 'lucide-react';
import { PageHeader } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { Booking, Ticket } from '../types/models';
import { DataTable, type Column } from '../components/DataTable';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatCurrency } from '../utils/formatters';
import { UI } from '../utils/ui';

interface LayoutContext {
  openMobileMenu: () => void;
}

const TICKET_CLASSES = ['Economy', 'Premium Economy', 'Business', 'First'];
const TICKET_STATUSES = ['Issued', 'Used', 'Void', 'Refunded'];

export function TicketsPage() {
  const { openMobileMenu } = useOutletContext<LayoutContext>();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    booking_id: '',
    ticket_number: '',
    ticket_class: 'Economy',
    fare_amount: '5500',
    issued_date: '2026-12-03',
    ticket_status: 'Issued',
  });

  const [deleteTarget, setDeleteTarget] = useState<Ticket | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const [tRes, bRes] = await Promise.all([
        api.get<Ticket[]>(`/api/tickets${q}`),
        api.get<Booking[]>('/api/bookings?limit=100'),
      ]);
      setTickets(tRes.data);
      setBookings(bRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tickets.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openCreate = () => {
    setFormError(null);
    setForm({
      booking_id: bookings[0] ? String(bookings[0].booking_id) : '',
      ticket_number: `TKT-${Math.floor(770200 + Math.random() * 800)}`,
      ticket_class: 'Economy',
      fare_amount: '5500',
      issued_date: '2026-12-03',
      ticket_status: 'Issued',
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await api.post('/api/tickets', {
        ...form,
        booking_id: Number(form.booking_id),
        fare_amount: Number(form.fare_amount),
      });
      setFormOpen(false);
      await loadAll();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to issue ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (t: Ticket, status: string) => {
    try {
      await api.patch(`/api/tickets/${t.ticket_id}/status`, { ticket_status: status });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update ticket status.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete(`/api/tickets/${deleteTarget.ticket_id}`);
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete ticket.');
    } finally {
      setDeleting(false);
    }
  };

  const columns: Column<Ticket>[] = [
    {
      key: 'num',
      header: 'Ticket No.',
      render: (t) => <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{t.ticket_number}</span>,
    },
    {
      key: 'booking',
      header: 'Booking & Passenger',
      render: (t) => (
        <div>
          <span className="font-medium text-slate-900 dark:text-slate-100">{t.passenger_name}</span>
          <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
            {t.booking_reference} · {t.flight_number}
          </div>
        </div>
      ),
    },
    { key: 'class', header: 'Class', render: (t) => <span className="text-slate-700 dark:text-slate-300">{t.ticket_class}</span> },
    {
      key: 'fare',
      header: 'Fare',
      align: 'right',
      render: (t) => <span className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">{formatCurrency(t.fare_amount)}</span>,
    },
    {
      key: 'issued',
      header: 'Issued Date',
      render: (t) => <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">{t.issued_date}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => (
        <div className="flex items-center gap-2">
          <StatusBadge status={t.ticket_status} />
          <select
            aria-label={`Change status for ${t.ticket_number}`}
            value={t.ticket_status}
            onChange={(e) => void handleStatusChange(t, e.target.value)}
            className={UI.inlineSelect}
          >
            {TICKET_STATUSES.map((s) => (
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
      render: (t) => (
        <button
          type="button"
          onClick={() => {
            setDeleteError(null);
            setDeleteTarget(t);
          }}
          aria-label={`Delete ticket ${t.ticket_number}`}
          className={UI.deleteBtn}
        >
          <Trash2 className="h-4 w-4" strokeWidth={1.5} />
        </button>
      ),
    },
  ];

  return (
    <div className={UI.pageShell}>
      <PageHeader
        title="Tickets"
        section="Passenger Management"
        onOpenMobileMenu={openMobileMenu}
        action={
          <button type="button" onClick={openCreate} className={UI.primaryBtn}>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Issue Ticket</span>
          </button>
        }
      />

      <main className="mx-auto w-full max-w-7xl space-y-5 p-4 lg:p-8">
        <div className={UI.filterCard}>
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" strokeWidth={1.5} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by ticket number, booking ref, or passenger..."
              aria-label="Search tickets"
              className={UI.searchInput}
            />
          </div>
        </div>

        <DataTable columns={columns} data={tickets} rowKey={(t) => t.ticket_id} loading={loading} error={error} />
      </main>

      <Modal open={formOpen} title="Issue New Ticket" onClose={() => setFormOpen(false)}>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && <div className={UI.errorBanner}>{formError}</div>}
          <div>
            <label className={UI.label} htmlFor="tk_booking">
              Booking
            </label>
            <select
              id="tk_booking"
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
              <label className={UI.label} htmlFor="tk_num">
                Ticket Number
              </label>
              <input
                id="tk_num"
                required
                value={form.ticket_number}
                onChange={(e) => setForm({ ...form, ticket_number: e.target.value })}
                className={UI.input}
              />
            </div>
            <div>
              <label className={UI.label} htmlFor="tk_class">
                Ticket Class
              </label>
              <select
                id="tk_class"
                value={form.ticket_class}
                onChange={(e) => setForm({ ...form, ticket_class: e.target.value })}
                className={UI.select}
              >
                {TICKET_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={UI.label} htmlFor="tk_fare">
                Fare Amount (PHP)
              </label>
              <input
                id="tk_fare"
                type="number"
                min={0}
                required
                value={form.fare_amount}
                onChange={(e) => setForm({ ...form, fare_amount: e.target.value })}
                className={UI.input}
              />
            </div>
            <div>
              <label className={UI.label} htmlFor="tk_date">
                Issued Date
              </label>
              <input
                id="tk_date"
                type="date"
                required
                value={form.issued_date}
                onChange={(e) => setForm({ ...form, issued_date: e.target.value })}
                className={UI.input}
              />
            </div>
          </div>
          <div>
            <label className={UI.label} htmlFor="tk_status">
              Ticket Status
            </label>
            <select
              id="tk_status"
              value={form.ticket_status}
              onChange={(e) => setForm({ ...form, ticket_status: e.target.value })}
              className={UI.select}
            >
              {TICKET_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className={UI.modalFooter}>
            <button type="button" onClick={() => setFormOpen(false)} className={UI.secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={UI.primaryBtn}>
              {submitting ? 'Issuing...' : 'Issue Ticket'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Ticket"
        message={deleteTarget ? `Delete ticket ${deleteTarget.ticket_number}?` : ''}
        errorMessage={deleteError}
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
