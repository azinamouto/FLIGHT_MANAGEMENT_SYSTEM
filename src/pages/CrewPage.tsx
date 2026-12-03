import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { PageHeader } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { Crew } from '../types/models';
import { DataTable, type Column } from '../components/DataTable';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { UI } from '../utils/ui';

interface LayoutContext {
  openMobileMenu: () => void;
}

const CREW_ROLES = ['Captain', 'First Officer', 'Purser', 'Flight Attendant'];
const CREW_STATUSES = ['Active', 'On Leave', 'Inactive'];

export function CrewPage() {
  const { openMobileMenu } = useOutletContext<LayoutContext>();
  const [crew, setCrew] = useState<Crew[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Crew | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    crew_role: 'Captain',
    license_number: '',
    contact_number: '',
    crew_status: 'Active',
  });

  const [deleteTarget, setDeleteTarget] = useState<Crew | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const res = await api.get<Crew[]>(`/api/crew${q}`);
      setCrew(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load crew members.');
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
    setForm({
      first_name: '',
      last_name: '',
      crew_role: 'Captain',
      license_number: '',
      contact_number: '',
      crew_status: 'Active',
    });
    setFormOpen(true);
  };

  const openEdit = (c: Crew) => {
    setEditing(c);
    setFormError(null);
    setForm({
      first_name: c.first_name,
      last_name: c.last_name,
      crew_role: c.crew_role,
      license_number: c.license_number,
      contact_number: c.contact_number,
      crew_status: c.crew_status,
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      if (editing) {
        await api.put(`/api/crew/${editing.crew_id}`, form);
      } else {
        await api.post('/api/crew', form);
      }
      setFormOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save crew member.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete(`/api/crew/${deleteTarget.crew_id}`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete crew member.');
    } finally {
      setDeleting(false);
    }
  };

  const columns: Column<Crew>[] = [
    {
      key: 'name',
      header: 'Crew Member',
      render: (c) => (
        <span className="font-medium text-slate-900 dark:text-slate-100">
          {c.first_name} {c.last_name}
        </span>
      ),
    },
    { key: 'role', header: 'Role', render: (c) => <span className="text-slate-700 dark:text-slate-300">{c.crew_role}</span> },
    {
      key: 'license',
      header: 'License No.',
      render: (c) => <span className="font-mono text-xs text-slate-600 dark:text-slate-300">{c.license_number}</span>,
    },
    {
      key: 'contact',
      header: 'Contact',
      render: (c) => <span className="font-mono text-xs text-slate-500 dark:text-slate-400">{c.contact_number}</span>,
    },
    { key: 'status', header: 'Status', render: (c) => <StatusBadge status={c.crew_status} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (c) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => openEdit(c)}
            aria-label={`Edit ${c.first_name} ${c.last_name}`}
            className={UI.editBtn}
          >
            <Pencil className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteTarget(c);
            }}
            aria-label={`Delete ${c.first_name} ${c.last_name}`}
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
        title="Crew Members"
        section="Personnel"
        onOpenMobileMenu={openMobileMenu}
        action={
          <button type="button" onClick={openCreate} className={UI.primaryBtn}>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Add Crew Member</span>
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
              placeholder="Search crew by name, role, or license..."
              aria-label="Search crew"
              className={UI.searchInput}
            />
          </div>
        </div>

        <DataTable columns={columns} data={crew} rowKey={(c) => c.crew_id} loading={loading} error={error} />
      </main>

      <Modal open={formOpen} title={editing ? 'Edit Crew Member' : 'Add Crew Member'} onClose={() => setFormOpen(false)}>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && <div className={UI.errorBanner}>{formError}</div>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={UI.label} htmlFor="cr_first">
                First Name
              </label>
              <input
                id="cr_first"
                required
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                className={UI.input}
              />
            </div>
            <div>
              <label className={UI.label} htmlFor="cr_last">
                Last Name
              </label>
              <input
                id="cr_last"
                required
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                className={UI.input}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={UI.label} htmlFor="cr_role">
                Role
              </label>
              <select
                id="cr_role"
                value={form.crew_role}
                onChange={(e) => setForm({ ...form, crew_role: e.target.value })}
                className={UI.select}
              >
                {CREW_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={UI.label} htmlFor="cr_status">
                Status
              </label>
              <select
                id="cr_status"
                value={form.crew_status}
                onChange={(e) => setForm({ ...form, crew_status: e.target.value })}
                className={UI.select}
              >
                {CREW_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={UI.label} htmlFor="cr_lic">
                License Number
              </label>
              <input
                id="cr_lic"
                required
                value={form.license_number}
                onChange={(e) => setForm({ ...form, license_number: e.target.value })}
                placeholder="CAAP-ATP-3310"
                className={UI.input}
              />
            </div>
            <div>
              <label className={UI.label} htmlFor="cr_contact">
                Contact Number
              </label>
              <input
                id="cr_contact"
                required
                value={form.contact_number}
                onChange={(e) => setForm({ ...form, contact_number: e.target.value })}
                className={UI.input}
              />
            </div>
          </div>
          <div className={UI.modalFooter}>
            <button type="button" onClick={() => setFormOpen(false)} className={UI.secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={UI.primaryBtn}>
              {submitting ? 'Saving...' : 'Save Crew Member'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Crew Member"
        message={deleteTarget ? `Delete ${deleteTarget.first_name} ${deleteTarget.last_name}? Crew assigned to flights cannot be deleted.` : ''}
        errorMessage={deleteError}
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
