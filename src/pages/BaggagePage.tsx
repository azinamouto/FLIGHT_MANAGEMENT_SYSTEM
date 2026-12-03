import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Search, Trash2 } from 'lucide-react';
import { PageHeader } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { Baggage, Flight, Passenger } from '../types/models';
import { DataTable, type Column } from '../components/DataTable';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { UI } from '../utils/ui';

interface LayoutContext {
  openMobileMenu: () => void;
}

const BAGGAGE_TYPES = ['Checked', 'Carry-On', 'Oversized'];
const BAGGAGE_STATUSES = ['Checked', 'In Transit', 'Loaded', 'Claimed', 'Delayed'];

export function BaggagePage() {
  const { openMobileMenu } = useOutletContext<LayoutContext>();
  const [baggage, setBaggage] = useState<Baggage[]>([]);
  const [passengers, setPassengers] = useState<Passenger[]>([]);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    passenger_id: '',
    flight_id: '',
    tag_number: '',
    weight_kg: '20',
    baggage_type: 'Checked',
    baggage_status: 'Checked',
  });

  const [deleteTarget, setDeleteTarget] = useState<Baggage | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const [bgRes, pRes, fRes] = await Promise.all([
        api.get<Baggage[]>(`/api/baggage${q}`),
        api.get<Passenger[]>('/api/passengers?limit=100'),
        api.get<Flight[]>('/api/flights?limit=100'),
      ]);
      setBaggage(bgRes.data);
      setPassengers(pRes.data);
      setFlights(fRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load baggage records.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openCreate = () => {
    setFormError(null);
    const p = passengers[0];
    setForm({
      passenger_id: p ? String(p.passenger_id) : '',
      flight_id: p ? String(p.flight_id) : flights[0] ? String(flights[0].flight_id) : '',
      tag_number: `BAG-${Math.floor(8900 + Math.random() * 900)}`,
      weight_kg: '20',
      baggage_type: 'Checked',
      baggage_status: 'Checked',
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await api.post('/api/baggage', {
        ...form,
        passenger_id: Number(form.passenger_id),
        flight_id: Number(form.flight_id),
        weight_kg: Number(form.weight_kg),
      });
      setFormOpen(false);
      await loadAll();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to register baggage.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (item: Baggage, status: string) => {
    try {
      await api.patch(`/api/baggage/${item.baggage_id}/status`, { baggage_status: status });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update baggage status.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete(`/api/baggage/${deleteTarget.baggage_id}`);
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete baggage record.');
    } finally {
      setDeleting(false);
    }
  };

  const columns: Column<Baggage>[] = [
    {
      key: 'tag',
      header: 'Tag No.',
      render: (b) => <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{b.tag_number}</span>,
    },
    {
      key: 'passenger',
      header: 'Passenger',
      render: (b) => <span className="font-medium text-slate-900 dark:text-slate-100">{b.passenger_name}</span>,
    },
    {
      key: 'flight',
      header: 'Flight',
      render: (b) => <span className="font-mono text-xs text-slate-600 dark:text-slate-300">{b.flight_number}</span>,
    },
    { key: 'type', header: 'Type', render: (b) => <span className="text-slate-700 dark:text-slate-300">{b.baggage_type}</span> },
    {
      key: 'weight',
      header: 'Weight (kg)',
      align: 'right',
      render: (b) => <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">{b.weight_kg} kg</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (b) => (
        <div className="flex items-center gap-2">
          <StatusBadge status={b.baggage_status} />
          <select
            aria-label={`Change status for ${b.tag_number}`}
            value={b.baggage_status}
            onChange={(e) => void handleStatusChange(b, e.target.value)}
            className={UI.inlineSelect}
          >
            {BAGGAGE_STATUSES.map((s) => (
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
        <button
          type="button"
          onClick={() => {
            setDeleteError(null);
            setDeleteTarget(b);
          }}
          aria-label={`Delete baggage ${b.tag_number}`}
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
        title="Baggage Handling"
        section="Passenger Management"
        onOpenMobileMenu={openMobileMenu}
        action={
          <button type="button" onClick={openCreate} className={UI.primaryBtn}>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Add Baggage</span>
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
              placeholder="Search baggage by passenger name, tag, or flight..."
              aria-label="Search baggage"
              className={UI.searchInput}
            />
          </div>
        </div>

        <DataTable columns={columns} data={baggage} rowKey={(b) => b.baggage_id} loading={loading} error={error} />
      </main>

      <Modal open={formOpen} title="Register Baggage" onClose={() => setFormOpen(false)}>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && <div className={UI.errorBanner}>{formError}</div>}
          <div>
            <label className={UI.label} htmlFor="bg_passenger">
              Passenger
            </label>
            <select
              id="bg_passenger"
              required
              value={form.passenger_id}
              onChange={(e) => setForm({ ...form, passenger_id: e.target.value })}
              className={UI.select}
            >
              <option value="">Select passenger</option>
              {passengers.map((p) => (
                <option key={p.passenger_id} value={p.passenger_id}>
                  {p.first_name} {p.last_name} ({p.flight_number})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={UI.label} htmlFor="bg_flight">
              Flight
            </label>
            <select
              id="bg_flight"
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={UI.label} htmlFor="bg_tag">
                Tag Number
              </label>
              <input
                id="bg_tag"
                required
                value={form.tag_number}
                onChange={(e) => setForm({ ...form, tag_number: e.target.value })}
                className={UI.input}
              />
            </div>
            <div>
              <label className={UI.label} htmlFor="bg_weight">
                Weight (kg)
              </label>
              <input
                id="bg_weight"
                type="number"
                min={1}
                max={150}
                required
                value={form.weight_kg}
                onChange={(e) => setForm({ ...form, weight_kg: e.target.value })}
                className={UI.input}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={UI.label} htmlFor="bg_type">
                Baggage Type
              </label>
              <select
                id="bg_type"
                value={form.baggage_type}
                onChange={(e) => setForm({ ...form, baggage_type: e.target.value })}
                className={UI.select}
              >
                {BAGGAGE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={UI.label} htmlFor="bg_status">
                Status
              </label>
              <select
                id="bg_status"
                value={form.baggage_status}
                onChange={(e) => setForm({ ...form, baggage_status: e.target.value })}
                className={UI.select}
              >
                {BAGGAGE_STATUSES.map((s) => (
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
              {submitting ? 'Saving...' : 'Add Baggage'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Baggage Record"
        message={deleteTarget ? `Delete baggage tag ${deleteTarget.tag_number}?` : ''}
        errorMessage={deleteError}
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
