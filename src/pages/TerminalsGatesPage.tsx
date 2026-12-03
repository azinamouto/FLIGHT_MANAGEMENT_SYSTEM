import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { Airport, Gate, Terminal } from '../types/models';
import { DataTable, type Column } from '../components/DataTable';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { UI } from '../utils/ui';

interface LayoutContext {
  openMobileMenu: () => void;
}

const GATE_STATUSES = ['Available', 'Occupied', 'Maintenance', 'Closed'];

export function TerminalsGatesPage() {
  const { openMobileMenu } = useOutletContext<LayoutContext>();
  const [tab, setTab] = useState<'terminals' | 'gates'>('terminals');
  const [airports, setAirports] = useState<Airport[]>([]);
  const [terminals, setTerminals] = useState<Terminal[]>([]);
  const [gates, setGates] = useState<Gate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [terminalModal, setTerminalModal] = useState(false);
  const [editingTerminal, setEditingTerminal] = useState<Terminal | null>(null);
  const [tForm, setTForm] = useState({ airport_id: '', terminal_name: '', terminal_type: 'International' });
  const [tError, setTError] = useState<string | null>(null);

  const [gateModal, setGateModal] = useState(false);
  const [editingGate, setEditingGate] = useState<Gate | null>(null);
  const [gForm, setGForm] = useState({ terminal_id: '', gate_number: '', gate_status: 'Available' });
  const [gError, setGError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'terminal' | 'gate'; id: number; label: string } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [apRes, termRes, gateRes] = await Promise.all([
        api.get<Airport[]>('/api/airports?limit=100'),
        api.get<Terminal[]>('/api/terminals?limit=100'),
        api.get<Gate[]>('/api/gates?limit=100'),
      ]);
      setAirports(apRes.data);
      setTerminals(termRes.data);
      setGates(gateRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load terminals and gates.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openCreate = () => {
    if (tab === 'terminals') {
      setEditingTerminal(null);
      setTError(null);
      setTForm({
        airport_id: airports[0] ? String(airports[0].airport_id) : '',
        terminal_name: '',
        terminal_type: 'International',
      });
      setTerminalModal(true);
    } else {
      setEditingGate(null);
      setGError(null);
      setGForm({
        terminal_id: terminals[0] ? String(terminals[0].terminal_id) : '',
        gate_number: '',
        gate_status: 'Available',
      });
      setGateModal(true);
    }
  };

  const handleSaveTerminal = async (e: FormEvent) => {
    e.preventDefault();
    setTError(null);
    setSubmitting(true);
    try {
      const payload = { ...tForm, airport_id: Number(tForm.airport_id) };
      if (editingTerminal) {
        await api.put(`/api/terminals/${editingTerminal.terminal_id}`, payload);
      } else {
        await api.post('/api/terminals', payload);
      }
      setTerminalModal(false);
      await loadAll();
    } catch (err) {
      setTError(err instanceof Error ? err.message : 'Failed to save terminal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveGate = async (e: FormEvent) => {
    e.preventDefault();
    setGError(null);
    setSubmitting(true);
    try {
      const payload = { ...gForm, terminal_id: Number(gForm.terminal_id) };
      if (editingGate) {
        await api.put(`/api/gates/${editingGate.gate_id}`, payload);
      } else {
        await api.post('/api/gates', payload);
      }
      setGateModal(false);
      await loadAll();
    } catch (err) {
      setGError(err instanceof Error ? err.message : 'Failed to save gate.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const endpoint = deleteTarget.type === 'terminal' ? 'terminals' : 'gates';
      await api.delete(`/api/${endpoint}/${deleteTarget.id}`);
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete record.');
    } finally {
      setDeleting(false);
    }
  };

  const terminalCols: Column<Terminal>[] = [
    { key: 'airport', header: 'Airport', render: (t) => <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{t.airport_code}</span> },
    { key: 'airport_name', header: 'Airport Name', render: (t) => t.airport_name },
    { key: 'terminal', header: 'Terminal', render: (t) => <span className="font-medium text-slate-900 dark:text-slate-100">{t.terminal_name}</span> },
    { key: 'type', header: 'Type', render: (t) => t.terminal_type },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (t) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setEditingTerminal(t);
              setTError(null);
              setTForm({
                airport_id: String(t.airport_id),
                terminal_name: t.terminal_name,
                terminal_type: t.terminal_type,
              });
              setTerminalModal(true);
            }}
            aria-label={`Edit ${t.terminal_name}`}
            className={UI.editBtn}
          >
            <Pencil className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteTarget({ type: 'terminal', id: t.terminal_id, label: `${t.airport_code} ${t.terminal_name}` });
            }}
            aria-label={`Delete ${t.terminal_name}`}
            className={UI.deleteBtn}
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      ),
    },
  ];

  const gateCols: Column<Gate>[] = [
    { key: 'gate', header: 'Gate', render: (g) => <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{g.gate_number}</span> },
    { key: 'terminal', header: 'Terminal', render: (g) => g.terminal_name },
    { key: 'airport', header: 'Airport', render: (g) => `${g.airport_code} — ${g.airport_name}` },
    { key: 'status', header: 'Status', render: (g) => <StatusBadge status={g.gate_status} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (g) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setEditingGate(g);
              setGError(null);
              setGForm({
                terminal_id: String(g.terminal_id),
                gate_number: g.gate_number,
                gate_status: g.gate_status,
              });
              setGateModal(true);
            }}
            aria-label={`Edit Gate ${g.gate_number}`}
            className={UI.editBtn}
          >
            <Pencil className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteTarget({ type: 'gate', id: g.gate_id, label: `Gate ${g.gate_number}` });
            }}
            aria-label={`Delete Gate ${g.gate_number}`}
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
        title="Terminals & Gates"
        section="Flight Operations"
        onOpenMobileMenu={openMobileMenu}
        action={
          <button type="button" onClick={openCreate} className={UI.primaryBtn}>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>{tab === 'terminals' ? 'Add Terminal' : 'Add Gate'}</span>
          </button>
        }
      />

      <main className="mx-auto w-full max-w-7xl space-y-5 p-4 lg:p-8">
        <div className={UI.tablist} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'terminals'}
            onClick={() => setTab('terminals')}
            className={UI.tabBtn(tab === 'terminals')}
          >
            Terminals ({terminals.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'gates'}
            onClick={() => setTab('gates')}
            className={UI.tabBtn(tab === 'gates')}
          >
            Gates ({gates.length})
          </button>
        </div>

        {tab === 'terminals' ? (
          <DataTable columns={terminalCols} data={terminals} rowKey={(t) => t.terminal_id} loading={loading} error={error} />
        ) : (
          <DataTable columns={gateCols} data={gates} rowKey={(g) => g.gate_id} loading={loading} error={error} />
        )}
      </main>

      <Modal open={terminalModal} title={editingTerminal ? 'Edit Terminal' : 'Add Terminal'} onClose={() => setTerminalModal(false)}>
        <form onSubmit={(e) => void handleSaveTerminal(e)} className="space-y-4">
          {tError && <div className={UI.errorBanner}>{tError}</div>}
          <div>
            <label className={UI.label} htmlFor="t_airport">
              Airport
            </label>
            <select
              id="t_airport"
              required
              value={tForm.airport_id}
              onChange={(e) => setTForm({ ...tForm, airport_id: e.target.value })}
              className={UI.select}
            >
              <option value="">Select airport</option>
              {airports.map((ap) => (
                <option key={ap.airport_id} value={ap.airport_id}>
                  {ap.airport_code} — {ap.airport_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={UI.label} htmlFor="t_name">
              Terminal Name
            </label>
            <input
              id="t_name"
              required
              value={tForm.terminal_name}
              onChange={(e) => setTForm({ ...tForm, terminal_name: e.target.value })}
              placeholder="Terminal 4"
              className={UI.input}
            />
          </div>
          <div>
            <label className={UI.label} htmlFor="t_type">
              Terminal Type
            </label>
            <select
              id="t_type"
              value={tForm.terminal_type}
              onChange={(e) => setTForm({ ...tForm, terminal_type: e.target.value })}
              className={UI.select}
            >
              <option value="International">International</option>
              <option value="Domestic">Domestic</option>
              <option value="International & Domestic">International & Domestic</option>
            </select>
          </div>
          <div className={UI.modalFooter}>
            <button type="button" onClick={() => setTerminalModal(false)} className={UI.secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={UI.primaryBtn}>
              {submitting ? 'Saving...' : 'Save Terminal'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={gateModal} title={editingGate ? 'Edit Gate' : 'Add Gate'} onClose={() => setGateModal(false)}>
        <form onSubmit={(e) => void handleSaveGate(e)} className="space-y-4">
          {gError && <div className={UI.errorBanner}>{gError}</div>}
          <div>
            <label className={UI.label} htmlFor="g_terminal">
              Terminal
            </label>
            <select
              id="g_terminal"
              required
              value={gForm.terminal_id}
              onChange={(e) => setGForm({ ...gForm, terminal_id: e.target.value })}
              className={UI.select}
            >
              <option value="">Select terminal</option>
              {terminals.map((t) => (
                <option key={t.terminal_id} value={t.terminal_id}>
                  {t.airport_code} — {t.terminal_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={UI.label} htmlFor="g_number">
              Gate Number
            </label>
            <input
              id="g_number"
              required
              value={gForm.gate_number}
              onChange={(e) => setGForm({ ...gForm, gate_number: e.target.value })}
              placeholder="G21"
              className={UI.input}
            />
          </div>
          <div>
            <label className={UI.label} htmlFor="g_status">
              Gate Status
            </label>
            <select
              id="g_status"
              value={gForm.gate_status}
              onChange={(e) => setGForm({ ...gForm, gate_status: e.target.value })}
              className={UI.select}
            >
              {GATE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className={UI.modalFooter}>
            <button type="button" onClick={() => setGateModal(false)} className={UI.secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={UI.primaryBtn}>
              {submitting ? 'Saving...' : 'Save Gate'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Confirm Deletion"
        message={deleteTarget ? `Delete ${deleteTarget.label}? Records referenced by gates, flights, or boarding logs cannot be removed.` : ''}
        errorMessage={deleteError}
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
