import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { PageHeader } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { Aircraft, Airline } from '../types/models';
import { DataTable, type Column } from '../components/DataTable';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { UI } from '../utils/ui';

interface LayoutContext {
  openMobileMenu: () => void;
}

const AIRCRAFT_STATUSES = ['Active', 'Maintenance', 'Retired'];

export function AircraftPage() {
  const { openMobileMenu } = useOutletContext<LayoutContext>();
  const [aircraft, setAircraft] = useState<Aircraft[]>([]);
  const [airlines, setAirlines] = useState<Airline[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Aircraft | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    airline_id: '',
    registration_no: '',
    model: '',
    manufacturer: '',
    capacity: '180',
    aircraft_status: 'Active',
  });

  const [deleteTarget, setDeleteTarget] = useState<Aircraft | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const [acRes, alRes] = await Promise.all([
        api.get<Aircraft[]>(`/api/aircraft${q}`),
        api.get<Airline[]>('/api/airlines?limit=100'),
      ]);
      setAircraft(acRes.data);
      setAirlines(alRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load aircraft.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setForm({
      airline_id: airlines[0] ? String(airlines[0].airline_id) : '',
      registration_no: '',
      model: '',
      manufacturer: '',
      capacity: '180',
      aircraft_status: 'Active',
    });
    setFormOpen(true);
  };

  const openEdit = (ac: Aircraft) => {
    setEditing(ac);
    setFormError(null);
    setForm({
      airline_id: String(ac.airline_id),
      registration_no: ac.registration_no,
      model: ac.model,
      manufacturer: ac.manufacturer,
      capacity: String(ac.capacity),
      aircraft_status: ac.aircraft_status,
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
        capacity: Number(form.capacity),
      };
      if (editing) {
        await api.put(`/api/aircraft/${editing.aircraft_id}`, payload);
      } else {
        await api.post('/api/aircraft', payload);
      }
      setFormOpen(false);
      await loadAll();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save aircraft.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete(`/api/aircraft/${deleteTarget.aircraft_id}`);
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete aircraft.');
    } finally {
      setDeleting(false);
    }
  };

  const columns: Column<Aircraft>[] = [
    { key: 'reg', header: 'Registration', render: (ac) => <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{ac.registration_no}</span> },
    { key: 'model', header: 'Model', render: (ac) => <span className="font-medium text-slate-900 dark:text-slate-100">{ac.model}</span> },
    { key: 'airline', header: 'Airline', render: (ac) => ac.airline_name ?? '—' },
    { key: 'manufacturer', header: 'Manufacturer', render: (ac) => ac.manufacturer },
    { key: 'capacity', header: 'Capacity', align: 'right', render: (ac) => <span className="font-mono tabular-nums">{ac.capacity}</span> },
    { key: 'status', header: 'Status', render: (ac) => <StatusBadge status={ac.aircraft_status} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (ac) => (
        <div className="inline-flex items-center gap-1">
          <button type="button" onClick={() => openEdit(ac)} aria-label={`Edit ${ac.registration_no}`} className={UI.editBtn}>
            <Pencil className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteTarget(ac);
            }}
            aria-label={`Delete ${ac.registration_no}`}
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
        title="Aircraft Fleet"
        section="Flight Operations"
        onOpenMobileMenu={openMobileMenu}
        action={
          <button type="button" onClick={openCreate} className={UI.primaryBtn}>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Add Aircraft</span>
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
              placeholder="Search by registration, model, or airline..."
              aria-label="Search aircraft"
              className={UI.searchInput}
            />
          </div>
        </div>

        <DataTable columns={columns} data={aircraft} rowKey={(ac) => ac.aircraft_id} loading={loading} error={error} />
      </main>

      <Modal open={formOpen} title={editing ? 'Edit Aircraft' : 'Add Aircraft'} onClose={() => setFormOpen(false)}>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && <div className={UI.errorBanner}>{formError}</div>}
          <div>
            <label className={UI.label} htmlFor="ac_airline">
              Airline
            </label>
            <select
              id="ac_airline"
              required
              value={form.airline_id}
              onChange={(e) => setForm({ ...form, airline_id: e.target.value })}
              className={UI.select}
            >
              <option value="">Select airline</option>
              {airlines.map((a) => (
                <option key={a.airline_id} value={a.airline_id}>
                  {a.airline_name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={UI.label} htmlFor="ac_reg">
                Registration No.
              </label>
              <input
                id="ac_reg"
                required
                value={form.registration_no}
                onChange={(e) => setForm({ ...form, registration_no: e.target.value })}
                placeholder="RP-C3219"
                className={UI.input}
              />
            </div>
            <div>
              <label className={UI.label} htmlFor="ac_cap">
                Capacity
              </label>
              <input
                id="ac_cap"
                type="number"
                min={1}
                required
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                className={UI.input}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={UI.label} htmlFor="ac_model">
                Model
              </label>
              <input
                id="ac_model"
                required
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                className={UI.input}
              />
            </div>
            <div>
              <label className={UI.label} htmlFor="ac_mfg">
                Manufacturer
              </label>
              <input
                id="ac_mfg"
                required
                value={form.manufacturer}
                onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                className={UI.input}
              />
            </div>
          </div>
          <div>
            <label className={UI.label} htmlFor="ac_status">
              Status
            </label>
            <select
              id="ac_status"
              value={form.aircraft_status}
              onChange={(e) => setForm({ ...form, aircraft_status: e.target.value })}
              className={UI.select}
            >
              {AIRCRAFT_STATUSES.map((s) => (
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
              {submitting ? 'Saving...' : 'Save Aircraft'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Aircraft"
        message={deleteTarget ? `Delete aircraft ${deleteTarget.registration_no}?` : ''}
        errorMessage={deleteError}
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
