import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { Crew, Flight, FlightCrew } from '../types/models';
import { DataTable, type Column } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { UI } from '../utils/ui';

interface LayoutContext {
  openMobileMenu: () => void;
}

export function FlightCrewPage() {
  const { openMobileMenu } = useOutletContext<LayoutContext>();
  const [assignments, setAssignments] = useState<FlightCrew[]>([]);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [crewList, setCrewList] = useState<Crew[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    flight_id: '',
    crew_id: '',
    assigned_role: 'Captain',
    shift_date: '2026-12-03',
  });

  const [deleteTarget, setDeleteTarget] = useState<FlightCrew | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [fcRes, fRes, cRes] = await Promise.all([
        api.get<FlightCrew[]>('/api/flight-crew?limit=100'),
        api.get<Flight[]>('/api/flights?limit=100'),
        api.get<Crew[]>('/api/crew?limit=100'),
      ]);
      setAssignments(fcRes.data);
      setFlights(fRes.data);
      setCrewList(cRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load flight crew assignments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openCreate = () => {
    setFormError(null);
    const f = flights[0];
    const c = crewList[0];
    setForm({
      flight_id: f ? String(f.flight_id) : '',
      crew_id: c ? String(c.crew_id) : '',
      assigned_role: c ? c.crew_role : 'Captain',
      shift_date: f ? f.flight_date : '2026-12-03',
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await api.post('/api/flight-crew', {
        ...form,
        flight_id: Number(form.flight_id),
        crew_id: Number(form.crew_id),
      });
      setFormOpen(false);
      await loadAll();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to assign crew.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete(`/api/flight-crew/${deleteTarget.flight_crew_id}`);
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to remove assignment.');
    } finally {
      setDeleting(false);
    }
  };

  const columns: Column<FlightCrew>[] = [
    {
      key: 'flight',
      header: 'Flight',
      render: (fc) => (
        <div>
          <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{fc.flight_number}</span>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {fc.departure_code} → {fc.destination_code} · {fc.departure_time}
          </div>
        </div>
      ),
    },
    {
      key: 'crew',
      header: 'Crew Member',
      render: (fc) => (
        <div>
          <span className="font-medium text-slate-900 dark:text-slate-100">{fc.crew_name}</span>
          <div className="font-mono text-xs text-slate-500 dark:text-slate-400">{fc.license_number}</div>
        </div>
      ),
    },
    { key: 'role', header: 'Assigned Role', render: (fc) => <span className="text-slate-700 dark:text-slate-300">{fc.assigned_role}</span> },
    {
      key: 'shift',
      header: 'Shift Date',
      render: (fc) => <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">{fc.shift_date}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (fc) => (
        <button
          type="button"
          onClick={() => {
            setDeleteError(null);
            setDeleteTarget(fc);
          }}
          aria-label={`Remove assignment ${fc.crew_name} from ${fc.flight_number}`}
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
        title="Flight Assignments"
        section="Personnel"
        onOpenMobileMenu={openMobileMenu}
        action={
          <button type="button" onClick={openCreate} className={UI.primaryBtn}>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Assign Crew</span>
          </button>
        }
      />

      <main className="mx-auto w-full max-w-7xl space-y-5 p-4 lg:p-8">
        <DataTable columns={columns} data={assignments} rowKey={(fc) => fc.flight_crew_id} loading={loading} error={error} />
      </main>

      <Modal open={formOpen} title="Assign Crew to Flight" onClose={() => setFormOpen(false)}>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && <div className={UI.errorBanner}>{formError}</div>}
          <div>
            <label className={UI.label} htmlFor="fc_flight">
              Flight
            </label>
            <select
              id="fc_flight"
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
          <div>
            <label className={UI.label} htmlFor="fc_crew">
              Crew Member
            </label>
            <select
              id="fc_crew"
              required
              value={form.crew_id}
              onChange={(e) => setForm({ ...form, crew_id: e.target.value })}
              className={UI.select}
            >
              <option value="">Select crew member</option>
              {crewList.map((c) => (
                <option key={c.crew_id} value={c.crew_id}>
                  {c.first_name} {c.last_name} ({c.crew_role})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={UI.label} htmlFor="fc_role">
                Assigned Role
              </label>
              <input
                id="fc_role"
                required
                value={form.assigned_role}
                onChange={(e) => setForm({ ...form, assigned_role: e.target.value })}
                className={UI.input}
              />
            </div>
            <div>
              <label className={UI.label} htmlFor="fc_date">
                Shift Date
              </label>
              <input
                id="fc_date"
                type="date"
                required
                value={form.shift_date}
                onChange={(e) => setForm({ ...form, shift_date: e.target.value })}
                className={UI.input}
              />
            </div>
          </div>
          <div className={UI.modalFooter}>
            <button type="button" onClick={() => setFormOpen(false)} className={UI.secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={UI.primaryBtn}>
              {submitting ? 'Assigning...' : 'Assign Crew'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Flight Crew Assignment"
        message={deleteTarget ? `Remove ${deleteTarget.crew_name} from flight ${deleteTarget.flight_number}?` : ''}
        errorMessage={deleteError}
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
