import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Eye, Plus, Search, Trash2 } from 'lucide-react';
import { PageHeader } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { Booking, Flight, Passenger, Payment, Ticket } from '../types/models';
import { DataTable, type Column } from '../components/DataTable';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatCurrency } from '../utils/formatters';
import { UI } from '../utils/ui';

interface LayoutContext {
  openMobileMenu: () => void;
}

const BOOKING_STATUSES = ['Confirmed', 'Pending', 'Cancelled'];

interface BookingDetail extends Booking {
  tickets: Ticket[];
  payments: Payment[];
}

export function BookingsPage() {
  const { openMobileMenu } = useOutletContext<LayoutContext>();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [passengers, setPassengers] = useState<Passenger[]>([]);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    passenger_id: '',
    flight_id: '',
    booking_reference: '',
    booking_date: '2026-12-03',
    booking_status: 'Confirmed',
  });

  const [detail, setDetail] = useState<BookingDetail | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Booking | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadLookups = useCallback(async () => {
    try {
      const [pRes, fRes] = await Promise.all([
        api.get<Passenger[]>('/api/passengers?limit=100'),
        api.get<Flight[]>('/api/flights?limit=100'),
      ]);
      setPassengers(pRes.data);
      setFlights(fRes.data);
    } catch {
      // handled on load
    }
  }, []);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      const res = await api.get<Booking[]>(`/api/bookings?${params.toString()}`);
      setBookings(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load bookings.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    void loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const openCreate = () => {
    setFormError(null);
    const defaultPassenger = passengers[0];
    setForm({
      passenger_id: defaultPassenger ? String(defaultPassenger.passenger_id) : '',
      flight_id: defaultPassenger ? String(defaultPassenger.flight_id) : flights[0] ? String(flights[0].flight_id) : '',
      booking_reference: `BK-${Math.floor(1100 + Math.random() * 8800)}`,
      booking_date: '2026-12-03',
      booking_status: 'Confirmed',
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await api.post('/api/bookings', {
        ...form,
        passenger_id: Number(form.passenger_id),
        flight_id: Number(form.flight_id),
      });
      setFormOpen(false);
      await loadBookings();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create booking.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (b: Booking, nextStatus: string) => {
    try {
      await api.patch(`/api/bookings/${b.booking_id}/status`, { booking_status: nextStatus });
      await loadBookings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update booking status.');
    }
  };

  const handleViewDetail = async (b: Booking) => {
    try {
      const res = await api.get<BookingDetail>(`/api/bookings/${b.booking_id}`);
      setDetail(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load booking details.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete(`/api/bookings/${deleteTarget.booking_id}`);
      setDeleteTarget(null);
      await loadBookings();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete booking.');
    } finally {
      setDeleting(false);
    }
  };

  const columns: Column<Booking>[] = [
    { key: 'ref', header: 'Reference', render: (b) => <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{b.booking_reference}</span> },
    { key: 'passenger', header: 'Passenger', render: (b) => <span className="font-medium text-slate-900 dark:text-slate-100">{b.passenger_name}</span> },
    {
      key: 'flight',
      header: 'Flight',
      render: (b) => (
        <div>
          <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{b.flight_number}</span>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {b.departure_code} → {b.destination_code}
          </div>
        </div>
      ),
    },
    { key: 'date', header: 'Booking Date', render: (b) => <span className="font-mono text-xs tabular-nums">{b.booking_date}</span> },
    {
      key: 'status',
      header: 'Status',
      render: (b) => (
        <div className="flex items-center gap-2">
          <StatusBadge status={b.booking_status} />
          <select
            aria-label={`Change status for ${b.booking_reference}`}
            value={b.booking_status}
            onChange={(e) => void handleStatusChange(b, e.target.value)}
            className={UI.inlineSelect}
          >
            {BOOKING_STATUSES.map((s) => (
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
      render: (b) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => void handleViewDetail(b)}
            aria-label={`View reservation ${b.booking_reference}`}
            className={UI.iconBtn}
          >
            <Eye className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteTarget(b);
            }}
            aria-label={`Delete booking ${b.booking_reference}`}
            className={UI.deleteBtn}
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className={UI.pageShell}>
      <PageHeader
        title="Bookings"
        section="Passenger Management"
        onOpenMobileMenu={openMobileMenu}
        action={
          <button type="button" onClick={openCreate} className={UI.primaryBtn}>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Create Booking</span>
          </button>
        }
      />

      <main className="mx-auto w-full max-w-7xl space-y-5 p-4 lg:p-8">
        <div className={`flex flex-col gap-3 sm:flex-row sm:items-center ${UI.filterCard}`}>
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" strokeWidth={1.5} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by booking reference, passenger, or flight..."
              aria-label="Search bookings"
              className={UI.searchInput}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter bookings by status"
            className={UI.filterSelect}
          >
            <option value="">All Statuses</option>
            {BOOKING_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <DataTable columns={columns} data={bookings} rowKey={(b) => b.booking_id} loading={loading} error={error} />
      </main>

      <Modal open={formOpen} title="Create Booking" onClose={() => setFormOpen(false)}>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && <div className={UI.errorBanner}>{formError}</div>}
          <div>
            <label className={UI.label} htmlFor="bk_passenger">
              Passenger
            </label>
            <select
              id="bk_passenger"
              required
              value={form.passenger_id}
              onChange={(e) => setForm({ ...form, passenger_id: e.target.value })}
              className={UI.select}
            >
              <option value="">Select passenger</option>
              {passengers.map((p) => (
                <option key={p.passenger_id} value={p.passenger_id}>
                  {p.first_name} {p.last_name} ({p.passport_no})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={UI.label} htmlFor="bk_flight">
              Flight
            </label>
            <select
              id="bk_flight"
              required
              value={form.flight_id}
              onChange={(e) => setForm({ ...form, flight_id: e.target.value })}
              className={UI.select}
            >
              <option value="">Select flight</option>
              {flights.map((f) => (
                <option key={f.flight_id} value={f.flight_id}>
                  {f.flight_number} — {f.departure_code} → {f.destination_code} ({f.flight_date})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={UI.label} htmlFor="bk_ref">
                Booking Reference
              </label>
              <input
                id="bk_ref"
                required
                value={form.booking_reference}
                onChange={(e) => setForm({ ...form, booking_reference: e.target.value })}
                className={UI.input}
              />
            </div>
            <div>
              <label className={UI.label} htmlFor="bk_date">
                Booking Date
              </label>
              <input
                id="bk_date"
                type="date"
                required
                value={form.booking_date}
                onChange={(e) => setForm({ ...form, booking_date: e.target.value })}
                className={UI.input}
              />
            </div>
          </div>
          <div>
            <label className={UI.label} htmlFor="bk_status">
              Booking Status
            </label>
            <select
              id="bk_status"
              value={form.booking_status}
              onChange={(e) => setForm({ ...form, booking_status: e.target.value })}
              className={UI.select}
            >
              {BOOKING_STATUSES.map((s) => (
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
              {submitting ? 'Creating...' : 'Create Booking'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detail)}
        title={detail ? `Reservation ${detail.booking_reference}` : 'Reservation Details'}
        onClose={() => setDetail(null)}
        maxWidth="max-w-xl"
      >
        {detail && (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-[#0D131D]">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Passenger</p>
                <p className="font-medium text-slate-900 dark:text-slate-100">{detail.passenger_name}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Status</p>
                <StatusBadge status={detail.booking_status} />
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Flight</p>
                <p className="font-mono text-xs text-slate-900 dark:text-slate-100">
                  {detail.flight_number} ({detail.departure_code} → {detail.destination_code})
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Booking Date</p>
                <p className="font-mono text-xs text-slate-900 dark:text-slate-100">{detail.booking_date}</p>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                Issued Tickets ({detail.tickets.length})
              </h3>
              {detail.tickets.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">No tickets issued for this booking yet.</p>
              ) : (
                <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {detail.tickets.map((t) => (
                    <li key={t.ticket_id} className="flex items-center justify-between px-3 py-2 text-xs">
                      <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                        {t.ticket_number} · {t.ticket_class}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">{formatCurrency(t.fare_amount)}</span>
                        <StatusBadge status={t.ticket_status} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                Payments ({detail.payments.length})
              </h3>
              {detail.payments.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">No payments recorded for this booking yet.</p>
              ) : (
                <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {detail.payments.map((p) => (
                    <li key={p.payment_id} className="flex items-center justify-between px-3 py-2 text-xs">
                      <span className="text-slate-700 dark:text-slate-300">
                        {p.payment_method} · {p.payment_date}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">{formatCurrency(p.amount)}</span>
                        <StatusBadge status={p.payment_status} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Booking"
        message={deleteTarget ? `Delete booking ${deleteTarget.booking_reference}? Bookings with issued tickets or payments cannot be removed.` : ''}
        errorMessage={deleteError}
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
