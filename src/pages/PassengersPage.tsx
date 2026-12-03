import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { PageHeader } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { Flight, Passenger } from '../types/models';
import { DataTable, type Column } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { UI } from '../utils/ui';

interface LayoutContext {
  openMobileMenu: () => void;
}

export function PassengersPage() {
  const { openMobileMenu } = useOutletContext<LayoutContext>();
  const [passengers, setPassengers] = useState<Passenger[]>([]);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [search, setSearch] = useState('');
  const [flightFilter, setFlightFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Passenger | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    contact_number: '',
    email: '',
    passport_no: '',
    flight_id: '',
    seat_number: '',
  });

  const [deleteTarget, setDeleteTarget] = useState<Passenger | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadFlights = useCallback(async () => {
    try {
      const res = await api.get<Flight[]>('/api/flights?limit=100');
      setFlights(res.data);
    } catch {
      // handled on main load
    }
  }, []);

  const loadPassengers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (flightFilter) params.set('flight_id', flightFilter);
      const res = await api.get<Passenger[]>(`/api/passengers?${params.toString()}`);
      setPassengers(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load passengers.');
    } finally {
      setLoading(false);
    }
  }, [search, flightFilter]);

  useEffect(() => {
    void loadFlights();
  }, [loadFlights]);

  useEffect(() => {
    void loadPassengers();
  }, [loadPassengers]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setForm({
      first_name: '',
      last_name: '',
      contact_number: '',
      email: '',
      passport_no: '',
      flight_id: flights[0] ? String(flights[0].flight_id) : '',
      seat_number: '',
    });
    setFormOpen(true);
  };

  const openEdit = (p: Passenger) => {
    setEditing(p);
    setFormError(null);
    setForm({
      first_name: p.first_name,
      last_name: p.last_name,
      contact_number: p.contact_number,
      email: p.email,
      passport_no: p.passport_no,
      flight_id: String(p.flight_id),
      seat_number: p.seat_number,
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const payload = { ...form, flight_id: Number(form.flight_id) };
      if (editing) {
        await api.put(`/api/passengers/${editing.passenger_id}`, payload);
      } else {
        await api.post('/api/passengers', payload);
      }
      setFormOpen(false);
      await loadPassengers();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save passenger.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete(`/api/passengers/${deleteTarget.passenger_id}`);
      setDeleteTarget(null);
      await loadPassengers();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete passenger.');
    } finally {
      setDeleting(false);
    }
  };

  const columns: Column<Passenger>[] = [
    {
      key: 'name',
      header: 'Passenger Name',
      render: (p) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-slate-100">
            {p.first_name} {p.last_name}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">{p.email}</div>
        </div>
      ),
    },
    { key: 'passport', header: 'Passport', render: (p) => <span className="font-mono text-xs">{p.passport_no}</span> },
    { key: 'contact', header: 'Contact', render: (p) => <span className="font-mono text-xs">{p.contact_number}</span> },
    {
      key: 'flight',
      header: 'Assigned Flight',
      render: (p) => (
        <div>
          <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{p.flight_number}</span>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {p.departure_code} → {p.destination_code} · {p.flight_date}
          </div>
        </div>
      ),
    },
    { key: 'seat', header: 'Seat', render: (p) => <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{p.seat_number}</span> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (p) => (
        <div className="inline-flex items-center gap-1">
          <button type="button" onClick={() => openEdit(p)} aria-label={`Edit ${p.first_name} ${p.last_name}`} className={UI.editBtn}>
            <Pencil className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteTarget(p);
            }}
            aria-label={`Delete ${p.first_name} ${p.last_name}`}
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
        title="Passengers"
        section="Passenger Management"
        onOpenMobileMenu={openMobileMenu}
        action={
          <button type="button" onClick={openCreate} className={UI.primaryBtn}>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Register Passenger</span>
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
              placeholder="Search by passenger name, passport, or seat..."
              aria-label="Search passengers"
              className={UI.searchInput}
            />
          </div>
          <select
            value={flightFilter}
            onChange={(e) => setFlightFilter(e.target.value)}
            aria-label="Filter by flight"
            className={UI.filterSelect}
          >
            <option value="">All Flights</option>
            {flights.map((f) => (
              <option key={f.flight_id} value={f.flight_id}>
                {f.flight_number} ({f.departure_code} → {f.destination_code})
              </option>
            ))}
          </select>
        </div>

        <DataTable columns={columns} data={passengers} rowKey={(p) => p.passenger_id} loading={loading} error={error} />
      </main>

      <Modal open={formOpen} title={editing ? 'Edit Passenger' : 'Register Passenger'} onClose={() => setFormOpen(false)}>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && <div className={UI.errorBanner}>{formError}</div>}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={UI.label} htmlFor="p_first">
                First Name
              </label>
              <input
                id="p_first"
                required
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                className={UI.input}
              />
            </div>
            <div>
              <label className={UI.label} htmlFor="p_last">
                Last Name
              </label>
              <input
                id="p_last"
                required
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                className={UI.input}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={UI.label} htmlFor="p_contact">
                Contact Number
              </label>
              <input
                id="p_contact"
                required
                value={form.contact_number}
                onChange={(e) => setForm({ ...form, contact_number: e.target.value })}
                className={UI.input}
              />
            </div>
            <div>
              <label className={UI.label} htmlFor="p_passport">
                Passport Number
              </label>
              <input
                id="p_passport"
                required
                value={form.passport_no}
                onChange={(e) => setForm({ ...form, passport_no: e.target.value })}
                className={UI.input}
              />
            </div>
          </div>
          <div>
            <label className={UI.label} htmlFor="p_email">
              Email Address
            </label>
            <input
              id="p_email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className={UI.input}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={UI.label} htmlFor="p_flight">
                Assigned Flight
              </label>
              <select
                id="p_flight"
                required
                value={form.flight_id}
                onChange={(e) => setForm({ ...form, flight_id: e.target.value })}
                className={UI.select}
              >
                <option value="">Select flight</option>
                {flights.map((f) => (
                  <option key={f.flight_id} value={f.flight_id}>
                    {f.flight_number} ({f.departure_code} → {f.destination_code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={UI.label} htmlFor="p_seat">
                Seat Number
              </label>
              <input
                id="p_seat"
                required
                value={form.seat_number}
                onChange={(e) => setForm({ ...form, seat_number: e.target.value })}
                placeholder="14A"
                className={UI.input}
              />
            </div>
          </div>
          <div className={UI.modalFooter}>
            <button type="button" onClick={() => setFormOpen(false)} className={UI.secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={UI.primaryBtn}>
              {submitting ? 'Saving...' : 'Save Passenger'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Passenger"
        message={deleteTarget ? `Delete ${deleteTarget.first_name} ${deleteTarget.last_name}? Passengers linked to bookings, baggage, check-in, or boarding cannot be deleted.` : ''}
        errorMessage={deleteError}
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
