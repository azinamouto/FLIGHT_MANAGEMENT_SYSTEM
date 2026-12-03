import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { PageHeader } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { Airport } from '../types/models';
import { DataTable, type Column } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { UI } from '../utils/ui';

interface LayoutContext {
  openMobileMenu: () => void;
}

export function AirportsPage() {
  const { openMobileMenu } = useOutletContext<LayoutContext>();
  const [airports, setAirports] = useState<Airport[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Airport | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ airport_code: '', airport_name: '', city: '', country: '' });

  const [deleteTarget, setDeleteTarget] = useState<Airport | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const res = await api.get<Airport[]>(`/api/airports${q}`);
      setAirports(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load airports.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setForm({ airport_code: '', airport_name: '', city: '', country: '' });
    setFormOpen(true);
  };

  const openEdit = (ap: Airport) => {
    setEditing(ap);
    setFormError(null);
    setForm({
      airport_code: ap.airport_code,
      airport_name: ap.airport_name,
      city: ap.city,
      country: ap.country,
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      if (editing) {
        await api.put(`/api/airports/${editing.airport_id}`, form);
      } else {
        await api.post('/api/airports', form);
      }
      setFormOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save airport.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete(`/api/airports/${deleteTarget.airport_id}`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete airport.');
    } finally {
      setDeleting(false);
    }
  };

  const columns: Column<Airport>[] = [
    { key: 'code', header: 'Code', render: (a) => <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{a.airport_code}</span> },
    { key: 'name', header: 'Airport Name', render: (a) => <span className="font-medium text-slate-900 dark:text-slate-100">{a.airport_name}</span> },
    { key: 'city', header: 'City', render: (a) => a.city },
    { key: 'country', header: 'Country', render: (a) => a.country },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (a) => (
        <div className="inline-flex items-center gap-1">
          <button type="button" onClick={() => openEdit(a)} aria-label={`Edit ${a.airport_code}`} className={UI.editBtn}>
            <Pencil className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteTarget(a);
            }}
            aria-label={`Delete ${a.airport_code}`}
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
        title="Airports"
        section="Flight Operations"
        onOpenMobileMenu={openMobileMenu}
        action={
          <button type="button" onClick={openCreate} className={UI.primaryBtn}>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Add Airport</span>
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
              placeholder="Search airports by code, name, or city..."
              aria-label="Search airports"
              className={UI.searchInput}
            />
          </div>
        </div>

        <DataTable columns={columns} data={airports} rowKey={(a) => a.airport_id} loading={loading} error={error} />
      </main>

      <Modal open={formOpen} title={editing ? 'Edit Airport' : 'Add Airport'} onClose={() => setFormOpen(false)}>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && <div className={UI.errorBanner}>{formError}</div>}
          <div>
            <label className={UI.label} htmlFor="ap_code">
              Airport Code (IATA)
            </label>
            <input
              id="ap_code"
              required
              value={form.airport_code}
              onChange={(e) => setForm({ ...form, airport_code: e.target.value })}
              placeholder="ILO"
              className={UI.input}
            />
          </div>
          <div>
            <label className={UI.label} htmlFor="ap_name">
              Airport Name
            </label>
            <input
              id="ap_name"
              required
              value={form.airport_name}
              onChange={(e) => setForm({ ...form, airport_name: e.target.value })}
              className={UI.input}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={UI.label} htmlFor="ap_city">
                City
              </label>
              <input
                id="ap_city"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className={UI.input}
              />
            </div>
            <div>
              <label className={UI.label} htmlFor="ap_country">
                Country
              </label>
              <input
                id="ap_country"
                required
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                className={UI.input}
              />
            </div>
          </div>
          <div className={UI.modalFooter}>
            <button type="button" onClick={() => setFormOpen(false)} className={UI.secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={UI.primaryBtn}>
              {submitting ? 'Saving...' : 'Save Airport'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Airport"
        message={deleteTarget ? `Delete ${deleteTarget.airport_name} (${deleteTarget.airport_code})? Airports referenced by terminals or flights cannot be removed.` : ''}
        errorMessage={deleteError}
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
