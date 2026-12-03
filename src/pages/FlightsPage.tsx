import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { PageHeader } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { Aircraft, Airline, Flight, Gate } from '../types/models';
import { DataTable, type Column } from '../components/DataTable';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { RouteProgressTrack } from '../components/AviationVisuals';
import { UI } from '../utils/ui';

interface LayoutContext {
  openMobileMenu: () => void;
}

const FLIGHT_STATUSES = [
  'Scheduled',
  'Boarding',
  'Delayed',
  'Departed',
  'In Flight',
  'Arrived',
  'Cancelled',
];

interface FlightDetail extends Flight {
  passengers: { passenger_id: number; first_name: string; last_name: string; seat_number: string }[];
  crew: { flight_crew_id: number; first_name: string; last_name: string; assigned_role: string }[];
}

export function FlightsPage() {
  const { openMobileMenu } = useOutletContext<LayoutContext>();
  const [flights, setFlights] = useState<Flight[]>([]);
  const [airlines, setAirlines] = useState<Airline[]>([]);
  const [aircraftList, setAircraftList] = useState<Aircraft[]>([]);
  const [airports, setAirports] = useState<{ airport_id: number; airport_code: string; airport_name: string }[]>([]);
  const [gates, setGates] = useState<Gate[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [airlineFilter, setAirlineFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Flight | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [detailFlight, setDetailFlight] = useState<FlightDetail | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Flight | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState({
    flight_number: '',
    airline_id: '',
    aircraft_id: '',
    departure_airport_id: '',
    destination_airport_id: '',
    gate_id: '',
    flight_date: '2026-12-05',
    departure_time: '09:00',
    arrival_time: '12:00',
    flight_status: 'Scheduled',
  });

  const loadLookups = useCallback(async () => {
    try {
      const [alRes, acRes, apRes, gtRes] = await Promise.all([
        api.get<Airline[]>('/api/airlines?limit=100'),
        api.get<Aircraft[]>('/api/aircraft?limit=100'),
        api.get<{ airport_id: number; airport_code: string; airport_name: string }[]>('/api/airports?limit=100'),
        api.get<Gate[]>('/api/gates?limit=100'),
      ]);
      setAirlines(alRes.data);
      setAircraftList(acRes.data);
      setAirports(apRes.data);
      setGates(gtRes.data);
    } catch {
      // handled on main load
    }
  }, []);

  const loadFlights = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (airlineFilter) params.set('airline_id', airlineFilter);
      const res = await api.get<Flight[]>(`/api/flights?${params.toString()}`);
      setFlights(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load flights.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, airlineFilter]);

  useEffect(() => {
    void loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    void loadFlights();
  }, [loadFlights]);

  const openCreateModal = () => {
    setEditing(null);
    setFormError(null);
    setForm({
      flight_number: '',
      airline_id: airlines[0] ? String(airlines[0].airline_id) : '',
      aircraft_id: aircraftList[0] ? String(aircraftList[0].aircraft_id) : '',
      departure_airport_id: airports[0] ? String(airports[0].airport_id) : '',
      destination_airport_id: airports[1] ? String(airports[1].airport_id) : '',
      gate_id: gates[0] ? String(gates[0].gate_id) : '',
      flight_date: '2026-12-05',
      departure_time: '09:00',
      arrival_time: '12:00',
      flight_status: 'Scheduled',
    });
    setFormOpen(true);
  };

  const openEditModal = (flight: Flight) => {
    setEditing(flight);
    setFormError(null);
    setForm({
      flight_number: flight.flight_number,
      airline_id: String(flight.airline_id),
      aircraft_id: String(flight.aircraft_id),
      departure_airport_id: String(flight.departure_airport_id),
      destination_airport_id: String(flight.destination_airport_id),
      gate_id: String(flight.gate_id),
      flight_date: flight.flight_date,
      departure_time: flight.departure_time,
      arrival_time: flight.arrival_time,
      flight_status: flight.flight_status,
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        airline_id: Number(form.airline_id),
        aircraft_id: Number(form.aircraft_id),
        departure_airport_id: Number(form.departure_airport_id),
        destination_airport_id: Number(form.destination_airport_id),
        gate_id: Number(form.gate_id),
      };
      if (editing) {
        await api.put(`/api/flights/${editing.flight_id}`, payload);
      } else {
        await api.post('/api/flights', payload);
      }
      setFormOpen(false);
      await loadFlights();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save flight.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickStatusChange = async (flight: Flight, nextStatus: string) => {
    try {
      await api.patch(`/api/flights/${flight.flight_id}/status`, { flight_status: nextStatus });
      await loadFlights();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleViewDetail = async (flight: Flight) => {
    try {
      const res = await api.get<FlightDetail>(`/api/flights/${flight.flight_id}`);
      setDetailFlight(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load flight details.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete(`/api/flights/${deleteTarget.flight_id}`);
      setDeleteTarget(null);
      await loadFlights();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete flight.');
    } finally {
      setDeleting(false);
    }
  };

  const columns: Column<Flight>[] = [
    {
      key: 'flight_number',
      header: 'Flight',
      render: (f) => (
        <div>
          <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{f.flight_number}</span>
          <div className="text-xs text-slate-500 dark:text-slate-400">{f.airline_name}</div>
        </div>
      ),
    },
    {
      key: 'route',
      header: 'Route',
      render: (f) => (
        <div>
          <RouteProgressTrack
            departure={f.departure_code ?? ''}
            destination={f.destination_code ?? ''}
            status={f.flight_status}
          />
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {f.departure_city} to {f.destination_city}
          </div>
        </div>
      ),
    },
    {
      key: 'aircraft',
      header: 'Aircraft & Gate',
      render: (f) => (
        <div>
          <span className="text-xs font-medium text-slate-900 dark:text-slate-100">{f.aircraft_model}</span>
          <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
            {f.registration_no} · Gate {f.gate_number}
          </div>
        </div>
      ),
    },
    {
      key: 'schedule',
      header: 'Schedule',
      render: (f) => (
        <div className="font-mono text-xs tabular-nums">
          <div className="text-slate-900 dark:text-slate-100">{f.flight_date}</div>
          <div className="text-slate-500 dark:text-slate-400">
            {f.departure_time} – {f.arrival_time}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (f) => (
        <div className="flex items-center gap-2">
          <StatusBadge status={f.flight_status} />
          <select
            aria-label={`Change status for ${f.flight_number}`}
            value={f.flight_status}
            onChange={(e) => void handleQuickStatusChange(f, e.target.value)}
            className={UI.inlineSelect}
          >
            {FLIGHT_STATUSES.map((s) => (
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
      render: (f) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => void handleViewDetail(f)}
            aria-label={`View flight ${f.flight_number}`}
            className={UI.iconBtn}
          >
            <Eye className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => openEditModal(f)}
            aria-label={`Edit flight ${f.flight_number}`}
            className={UI.editBtn}
          >
            <Pencil className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteTarget(f);
            }}
            aria-label={`Delete flight ${f.flight_number}`}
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
        title="Flight Management"
        section="Flight Operations"
        onOpenMobileMenu={openMobileMenu}
        action={
          <button type="button" onClick={openCreateModal} className={UI.primaryBtn}>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Add Flight</span>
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
              placeholder="Search by flight number or airport code..."
              aria-label="Search flights"
              className={UI.searchInput}
            />
          </div>
          <select
            value={airlineFilter}
            onChange={(e) => setAirlineFilter(e.target.value)}
            aria-label="Filter by airline"
            className={UI.filterSelect}
          >
            <option value="">All Airlines</option>
            {airlines.map((a) => (
              <option key={a.airline_id} value={a.airline_id}>
                {a.airline_name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className={UI.filterSelect}
          >
            <option value="">All Statuses</option>
            {FLIGHT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <DataTable
          columns={columns}
          data={flights}
          rowKey={(f) => f.flight_id}
          loading={loading}
          error={error}
          emptyTitle="No flights found"
          emptyDescription="No flights match your current filter criteria."
          emptyAction={
            <button type="button" onClick={openCreateModal} className={UI.primaryBtn}>
              Add Flight
            </button>
          }
        />
      </main>

      <Modal
        open={formOpen}
        title={editing ? `Edit Flight ${editing.flight_number}` : 'Add New Flight'}
        onClose={() => setFormOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && <div className={UI.errorBanner}>{formError}</div>}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={UI.label} htmlFor="flight_number">
                Flight Number
              </label>
              <input
                id="flight_number"
                required
                value={form.flight_number}
                onChange={(e) => setForm({ ...form, flight_number: e.target.value })}
                placeholder="PR105"
                className={UI.input}
              />
            </div>

            <div>
              <label className={UI.label} htmlFor="airline_id">
                Airline
              </label>
              <select
                id="airline_id"
                required
                value={form.airline_id}
                onChange={(e) => setForm({ ...form, airline_id: e.target.value })}
                className={UI.select}
              >
                <option value="">Select airline</option>
                {airlines.map((a) => (
                  <option key={a.airline_id} value={a.airline_id}>
                    {a.airline_code} — {a.airline_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={UI.label} htmlFor="aircraft_id">
                Aircraft
              </label>
              <select
                id="aircraft_id"
                required
                value={form.aircraft_id}
                onChange={(e) => setForm({ ...form, aircraft_id: e.target.value })}
                className={UI.select}
              >
                <option value="">Select aircraft</option>
                {aircraftList.map((ac) => (
                  <option key={ac.aircraft_id} value={ac.aircraft_id}>
                    {ac.registration_no} — {ac.model}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={UI.label} htmlFor="gate_id">
                Gate
              </label>
              <select
                id="gate_id"
                required
                value={form.gate_id}
                onChange={(e) => setForm({ ...form, gate_id: e.target.value })}
                className={UI.select}
              >
                <option value="">Select gate</option>
                {gates.map((g) => (
                  <option key={g.gate_id} value={g.gate_id}>
                    {g.airport_code} · {g.terminal_name} · Gate {g.gate_number}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={UI.label} htmlFor="departure_airport_id">
                Departure Airport
              </label>
              <select
                id="departure_airport_id"
                required
                value={form.departure_airport_id}
                onChange={(e) => setForm({ ...form, departure_airport_id: e.target.value })}
                className={UI.select}
              >
                <option value="">Select departure</option>
                {airports.map((ap) => (
                  <option key={ap.airport_id} value={ap.airport_id}>
                    {ap.airport_code} — {ap.airport_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={UI.label} htmlFor="destination_airport_id">
                Destination Airport
              </label>
              <select
                id="destination_airport_id"
                required
                value={form.destination_airport_id}
                onChange={(e) => setForm({ ...form, destination_airport_id: e.target.value })}
                className={UI.select}
              >
                <option value="">Select destination</option>
                {airports.map((ap) => (
                  <option key={ap.airport_id} value={ap.airport_id}>
                    {ap.airport_code} — {ap.airport_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={UI.label} htmlFor="flight_date">
                Flight Date (YYYY-MM-DD)
              </label>
              <input
                id="flight_date"
                type="date"
                required
                value={form.flight_date}
                onChange={(e) => setForm({ ...form, flight_date: e.target.value })}
                className={UI.input}
              />
            </div>

            <div>
              <label className={UI.label} htmlFor="flight_status">
                Flight Status
              </label>
              <select
                id="flight_status"
                required
                value={form.flight_status}
                onChange={(e) => setForm({ ...form, flight_status: e.target.value })}
                className={UI.select}
              >
                {FLIGHT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={UI.label} htmlFor="departure_time">
                Departure Time (HH:MM)
              </label>
              <input
                id="departure_time"
                required
                value={form.departure_time}
                onChange={(e) => setForm({ ...form, departure_time: e.target.value })}
                placeholder="09:30"
                className={UI.input}
              />
            </div>

            <div>
              <label className={UI.label} htmlFor="arrival_time">
                Arrival Time (HH:MM)
              </label>
              <input
                id="arrival_time"
                required
                value={form.arrival_time}
                onChange={(e) => setForm({ ...form, arrival_time: e.target.value })}
                placeholder="12:45"
                className={UI.input}
              />
            </div>
          </div>

          <div className={UI.modalFooter}>
            <button type="button" onClick={() => setFormOpen(false)} className={UI.secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={UI.primaryBtn}>
              {submitting ? 'Saving...' : editing ? 'Save Changes' : 'Create Flight'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detailFlight)}
        title={detailFlight ? `Flight ${detailFlight.flight_number} Details` : 'Flight Details'}
        onClose={() => setDetailFlight(null)}
        maxWidth="max-w-xl"
      >
        {detailFlight && (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-[#0D131D]">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Airline</p>
                <p className="font-medium text-slate-900 dark:text-slate-100">{detailFlight.airline_name}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Status</p>
                <StatusBadge status={detailFlight.flight_status} />
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Route</p>
                <p className="font-medium text-slate-900 dark:text-slate-100">
                  {detailFlight.departure_airport_name} → {detailFlight.destination_airport_name}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Schedule & Gate</p>
                <p className="font-mono text-xs text-slate-900 dark:text-slate-100">
                  {detailFlight.flight_date} · {detailFlight.departure_time}–{detailFlight.arrival_time} · Gate{' '}
                  {detailFlight.gate_number}
                </p>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                Assigned Passengers ({detailFlight.passengers.length})
              </h3>
              {detailFlight.passengers.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">No passengers assigned to this flight.</p>
              ) : (
                <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {detailFlight.passengers.map((p) => (
                    <li key={p.passenger_id} className="flex items-center justify-between px-3 py-2 text-xs">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {p.first_name} {p.last_name}
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">Seat {p.seat_number}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                Assigned Crew ({detailFlight.crew.length})
              </h3>
              {detailFlight.crew.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">No crew assigned to this flight.</p>
              ) : (
                <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {detailFlight.crew.map((c) => (
                    <li key={c.flight_crew_id} className="flex items-center justify-between px-3 py-2 text-xs">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {c.first_name} {c.last_name}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">{c.assigned_role}</span>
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
        title="Delete Flight"
        message={
          deleteTarget
            ? `Are you sure you want to delete flight ${deleteTarget.flight_number}? Records referenced by passengers, bookings, or crew cannot be deleted.`
            : ''
        }
        errorMessage={deleteError}
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
