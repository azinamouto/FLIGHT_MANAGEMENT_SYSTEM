import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { PageHeader } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { Airline } from '../types/models';
import { DataTable, type Column } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { UI } from '../utils/ui';

interface LayoutContext {
  openMobileMenu: () => void;
}

export function AirlinesPage() {
  const { openMobileMenu } = useOutletContext<LayoutContext>();
  const [airlines, setAirlines] = useState<Airline[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Airline | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    airline_code: '',
    airline_name: '',
    country: '',
    contact_email: '',
  });

  const [deleteTarget, setDeleteTarget] = useState<Airline | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const res = await api.get<Airline[]>(`/api/airlines${q}`);
      setAirlines(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load airlines.');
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
    setForm({ airline_code: '', airline_name: '', country: '', contact_email: '' });
    setFormOpen(true);
  };

  const openEdit = (a: Airline) => {
    setEditing(a);
    setFormError(null);
    setForm({
      airline_code: a.airline_code,
      airline_name: a.airline_name,
      country: a.country,
      contact_email: a.contact_email,
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      if (editing) {
        await api.put(`/api/airlines/${editing.airline_id}`, form);
      } else {
        await api.post('/api/airlines', form);
      }
      setFormOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save airline.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete(`/api/airlines/${deleteTarget.airline_id}`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete airline.');
    } finally {
      setDeleting(false);
    }
  };

  const columns: Column<Airline>[] = [
    {
      key: 'code',
      header: 'Code',
      render: (a) => <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{a.airline_code}</span>,
    },
    { key: 'name', header: 'Airline Name', render: (a) => <span className="font-medium text-slate-900 dark:text-slate-100">{a.airline_name}</span> },
    { key: 'country', header: 'Country', render: (a) => a.country },
    { key: 'email', header: 'Contact Email', render: (a) => <span className="text-slate-500 dark:text-slate-400">{a.contact_email}</span> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (a) => (
        <div className="inline-flex items-center gap-1">
          <button type="button" onClick={() => openEdit(a)} aria-label={`Edit ${a.airline_name}`} className={UI.editBtn}>
            <Pencil className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteTarget(a);
            }}
            aria-label={`Delete ${a.airline_name}`}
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
        title="Airlines"
        section="Flight Operations"
        onOpenMobileMenu={openMobileMenu}
        action={
          <button type="button" onClick={openCreate} className={UI.primaryBtn}>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Add Airline</span>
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
              placeholder="Search airlines by code, name, or country..."
              aria-label="Search airlines"
              className={UI.searchInput}
            />
          </div>
        </div>

        <DataTable columns={columns} data={airlines} rowKey={(a) => a.airline_id} loading={loading} error={error} />
      </main>

      <Modal open={formOpen} title={editing ? 'Edit Airline' : 'Add Airline'} onClose={() => setFormOpen(false)}>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && <div className={UI.errorBanner}>{formError}</div>}
          <div>
            <label className={UI.label} htmlFor="airline_code">
              Airline Code
            </label>
            <input
              id="airline_code"
              required
              value={form.airline_code}
              onChange={(e) => setForm({ ...form, airline_code: e.target.value })}
              placeholder="PR"
              className={UI.input}
            />
          </div>
          <div>
            <label className={UI.label} htmlFor="airline_name">
              Airline Name
            </label>
            <input
              id="airline_name"
              required
              value={form.airline_name}
              onChange={(e) => setForm({ ...form, airline_name: e.target.value })}
              className={UI.input}
            />
          </div>
          <div>
            <label className={UI.label} htmlFor="airline_country">
              Country
            </label>
            <input
              id="airline_country"
              required
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              className={UI.input}
            />
          </div>
          <div>
            <label className={UI.label} htmlFor="airline_email">
              Contact Email
            </label>
            <input
              id="airline_email"
              type="email"
              required
              value={form.contact_email}
              onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
              className={UI.input}
            />
          </div>
          <div className={UI.modalFooter}>
            <button type="button" onClick={() => setFormOpen(false)} className={UI.secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={UI.primaryBtn}>
              {submitting ? 'Saving...' : 'Save Airline'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Airline"
        message={deleteTarget ? `Delete ${deleteTarget.airline_name}? Airlines referenced by aircraft or flights cannot be removed.` : ''}
        errorMessage={deleteError}
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
