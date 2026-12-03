import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { Boarding, CheckIn, Flight, Gate, Passenger } from '../types/models';
import { DataTable, type Column } from '../components/DataTable';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { UI } from '../utils/ui';

interface LayoutContext {
  openMobileMenu: () => void;
}

const CHECKIN_METHODS = ['Online', 'Counter', 'Kiosk'];
const CHECKIN_STATUSES = ['Pending', 'Completed', 'Cancelled'];
const BOARDING_STATUSES = ['Not Boarded', 'Boarded', 'Denied'];
const BOARDING_GROUPS = ['Group A', 'Group B', 'Group C', 'Priority'];

export function CheckInBoardingPage() {
  const { openMobileMenu } = useOutletContext<LayoutContext>();
  const [tab, setTab] = useState<'checkin' | 'boarding'>('checkin');
  const [checkins, setCheckins] = useState<CheckIn[]>([]);
  const [boardings, setBoardings] = useState<Boarding[]>([]);
  const [passengers, setPassengers] = useState<Passenger[]>([]);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [gates, setGates] = useState<Gate[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const [ciModal, setCiModal] = useState(false);
  const [ciForm, setCiForm] = useState({
    passenger_id: '',
    flight_id: '',
    checkin_time: '2026-12-03 08:00',
    checkin_method: 'Counter',
    checkin_status: 'Pending',
  });
  const [ciError, setCiError] = useState<string | null>(null);

  const [bdModal, setBdModal] = useState(false);
  const [bdForm, setBdForm] = useState({
    passenger_id: '',
    flight_id: '',
    gate_id: '',
    boarding_group: 'Group A',
    boarding_time: '2026-12-03 08:30',
    boarding_status: 'Not Boarded',
  });
  const [bdError, setBdError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'checkin' | 'boarding'; id: number; label: string } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ciRes, bdRes, pRes, fRes, gRes] = await Promise.all([
        api.get<CheckIn[]>('/api/checkins?limit=100'),
        api.get<Boarding[]>('/api/boarding?limit=100'),
        api.get<Passenger[]>('/api/passengers?limit=100'),
        api.get<Flight[]>('/api/flights?limit=100'),
        api.get<Gate[]>('/api/gates?limit=100'),
      ]);
      setCheckins(ciRes.data);
      setBoardings(bdRes.data);
      setPassengers(pRes.data);
      setFlights(fRes.data);
      setGates(gRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load check-in and boarding records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openCreateModal = () => {
    setActionBanner(null);
    const p = passengers[0];
    if (tab === 'checkin') {
      setCiError(null);
      setCiForm({
        passenger_id: p ? String(p.passenger_id) : '',
        flight_id: p ? String(p.flight_id) : flights[0] ? String(flights[0].flight_id) : '',
        checkin_time: '2026-12-03 08:00',
        checkin_method: 'Counter',
        checkin_status: 'Pending',
      });
      setCiModal(true);
    } else {
      setBdError(null);
      setBdForm({
        passenger_id: p ? String(p.passenger_id) : '',
        flight_id: p ? String(p.flight_id) : flights[0] ? String(flights[0].flight_id) : '',
        gate_id: gates[0] ? String(gates[0].gate_id) : '',
        boarding_group: 'Group A',
        boarding_time: '2026-12-03 08:30',
        boarding_status: 'Not Boarded',
      });
      setBdModal(true);
    }
  };

  const handleSaveCheckIn = async (e: FormEvent) => {
    e.preventDefault();
    setCiError(null);
    setSubmitting(true);
    try {
      await api.post('/api/checkins', {
        ...ciForm,
        passenger_id: Number(ciForm.passenger_id),
        flight_id: Number(ciForm.flight_id),
      });
      setCiModal(false);
      await loadAll();
    } catch (err) {
      setCiError(err instanceof Error ? err.message : 'Failed to save check-in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveBoarding = async (e: FormEvent) => {
    e.preventDefault();
    setBdError(null);
    setSubmitting(true);
    try {
      await api.post('/api/boarding', {
        ...bdForm,
        passenger_id: Number(bdForm.passenger_id),
        flight_id: Number(bdForm.flight_id),
        gate_id: Number(bdForm.gate_id),
      });
      setBdModal(false);
      await loadAll();
    } catch (err) {
      setBdError(err instanceof Error ? err.message : 'Failed to save boarding assignment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckInStatus = async (ci: CheckIn, nextStatus: string) => {
    setActionBanner(null);
    try {
      await api.patch(`/api/checkins/${ci.checkin_id}/status`, { checkin_status: nextStatus });
      await loadAll();
    } catch (err) {
      setActionBanner(err instanceof Error ? err.message : 'Failed to update check-in status.');
    }
  };

  const handleBoardingUpdate = async (bd: Boarding, patch: { boarding_status?: string; boarding_group?: string }) => {
    setActionBanner(null);
    try {
      await api.patch(`/api/boarding/${bd.boarding_id}/status`, patch);
      await loadAll();
    } catch (err) {
      setActionBanner(err instanceof Error ? err.message : 'Unable to update boarding record.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const endpoint = deleteTarget.type === 'checkin' ? 'checkins' : 'boarding';
      await api.delete(`/api/${endpoint}/${deleteTarget.id}`);
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete record.');
    } finally {
      setDeleting(false);
    }
  };

  const checkinCols: Column<CheckIn>[] = [
    {
      key: 'passenger',
      header: 'Passenger',
      render: (c) => <span className="font-medium text-slate-900 dark:text-slate-100">{c.passenger_name}</span>,
    },
    {
      key: 'flight',
      header: 'Flight & Seat',
      render: (c) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
          {c.flight_number} · Seat {c.seat_number}
        </span>
      ),
    },
    { key: 'method', header: 'Method', render: (c) => <span className="text-slate-700 dark:text-slate-300">{c.checkin_method}</span> },
    {
      key: 'time',
      header: 'Check-in Time',
      render: (c) => <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">{c.checkin_time}</span>,
    },
    {
      key: 'status',
      header: 'Check-in Status',
      render: (c) => (
        <div className="flex items-center gap-2">
          <StatusBadge status={c.checkin_status} />
          <select
            aria-label={`Change check-in status for ${c.passenger_name}`}
            value={c.checkin_status}
            onChange={(e) => void handleCheckInStatus(c, e.target.value)}
            className={UI.inlineSelect}
          >
            {CHECKIN_STATUSES.map((s) => (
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
      render: (c) => (
        <button
          type="button"
          onClick={() => {
            setDeleteError(null);
            setDeleteTarget({ type: 'checkin', id: c.checkin_id, label: `Check-in for ${c.passenger_name}` });
          }}
          aria-label={`Delete check-in for ${c.passenger_name}`}
          className={UI.deleteBtn}
        >
          <Trash2 className="h-4 w-4" strokeWidth={1.5} />
        </button>
      ),
    },
  ];

  const boardingCols: Column<Boarding>[] = [
    {
      key: 'passenger',
      header: 'Passenger',
      render: (b) => <span className="font-medium text-slate-900 dark:text-slate-100">{b.passenger_name}</span>,
    },
    {
      key: 'flight',
      header: 'Flight & Gate',
      render: (b) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
          {b.flight_number} · Gate {b.gate_number}
        </span>
      ),
    },
    {
      key: 'checkin',
      header: 'Check-in Status',
      render: (b) => <StatusBadge status={b.checkin_status ?? 'Not Checked In'} />,
    },
    {
      key: 'group',
      header: 'Boarding Group',
      render: (b) => (
        <select
          aria-label={`Assign boarding group for ${b.passenger_name}`}
          value={b.boarding_group}
          onChange={(e) => void handleBoardingUpdate(b, { boarding_group: e.target.value })}
          className={UI.inlineSelect}
        >
          {BOARDING_GROUPS.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      ),
    },
    {
      key: 'status',
      header: 'Boarding Status',
      render: (b) => (
        <div className="flex items-center gap-2">
          <StatusBadge status={b.boarding_status} />
          <select
            aria-label={`Change boarding status for ${b.passenger_name}`}
            value={b.boarding_status}
            onChange={(e) => void handleBoardingUpdate(b, { boarding_status: e.target.value })}
            className={UI.inlineSelect}
          >
            {BOARDING_STATUSES.map((s) => (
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
            setDeleteTarget({ type: 'boarding', id: b.boarding_id, label: `Boarding record for ${b.passenger_name}` });
          }}
          aria-label={`Delete boarding for ${b.passenger_name}`}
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
        title="Check-in & Boarding"
        section="Passenger Management"
        onOpenMobileMenu={openMobileMenu}
        action={
          <button type="button" onClick={openCreateModal} className={UI.primaryBtn}>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>{tab === 'checkin' ? 'New Check-in' : 'Add Boarding Pass'}</span>
          </button>
        }
      />

      <main className="mx-auto w-full max-w-7xl space-y-5 p-4 lg:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className={UI.tablist} role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'checkin'}
              onClick={() => setTab('checkin')}
              className={UI.tabBtn(tab === 'checkin')}
            >
              Check-in Desk ({checkins.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'boarding'}
              onClick={() => setTab('boarding')}
              className={UI.tabBtn(tab === 'boarding')}
            >
              Boarding Gate ({boardings.length})
            </button>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Passengers must have a Completed check-in before they can be marked as Boarded.
          </p>
        </div>

        {actionBanner && (
          <div className={UI.errorBanner} role="alert">
            {actionBanner}
          </div>
        )}

        {tab === 'checkin' ? (
          <DataTable columns={checkinCols} data={checkins} rowKey={(c) => c.checkin_id} loading={loading} error={error} />
        ) : (
          <DataTable columns={boardingCols} data={boardings} rowKey={(b) => b.boarding_id} loading={loading} error={error} />
        )}
      </main>

      <Modal open={ciModal} title="Record Passenger Check-in" onClose={() => setCiModal(false)}>
        <form onSubmit={(e) => void handleSaveCheckIn(e)} className="space-y-4">
          {ciError && <div className={UI.errorBanner}>{ciError}</div>}
          <div>
            <label className={UI.label} htmlFor="ci_p">
              Passenger
            </label>
            <select
              id="ci_p"
              required
              value={ciForm.passenger_id}
              onChange={(e) => setCiForm({ ...ciForm, passenger_id: e.target.value })}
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
            <label className={UI.label} htmlFor="ci_f">
              Flight
            </label>
            <select
              id="ci_f"
              required
              value={ciForm.flight_id}
              onChange={(e) => setCiForm({ ...ciForm, flight_id: e.target.value })}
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
              <label className={UI.label} htmlFor="ci_method">
                Method
              </label>
              <select
                id="ci_method"
                value={ciForm.checkin_method}
                onChange={(e) => setCiForm({ ...ciForm, checkin_method: e.target.value })}
                className={UI.select}
              >
                {CHECKIN_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={UI.label} htmlFor="ci_status">
                Status
              </label>
              <select
                id="ci_status"
                value={ciForm.checkin_status}
                onChange={(e) => setCiForm({ ...ciForm, checkin_status: e.target.value })}
                className={UI.select}
              >
                {CHECKIN_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={UI.label} htmlFor="ci_time">
              Check-in Timestamp
            </label>
            <input
              id="ci_time"
              required
              value={ciForm.checkin_time}
              onChange={(e) => setCiForm({ ...ciForm, checkin_time: e.target.value })}
              className={UI.input}
            />
          </div>
          <div className={UI.modalFooter}>
            <button type="button" onClick={() => setCiModal(false)} className={UI.secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={UI.primaryBtn}>
              {submitting ? 'Saving...' : 'Save Check-in'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={bdModal} title="Assign Passenger Boarding" onClose={() => setBdModal(false)}>
        <form onSubmit={(e) => void handleSaveBoarding(e)} className="space-y-4">
          {bdError && <div className={UI.errorBanner}>{bdError}</div>}
          <div>
            <label className={UI.label} htmlFor="bd_p">
              Passenger
            </label>
            <select
              id="bd_p"
              required
              value={bdForm.passenger_id}
              onChange={(e) => setBdForm({ ...bdForm, passenger_id: e.target.value })}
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={UI.label} htmlFor="bd_f">
                Flight
              </label>
              <select
                id="bd_f"
                required
                value={bdForm.flight_id}
                onChange={(e) => setBdForm({ ...bdForm, flight_id: e.target.value })}
                className={UI.select}
              >
                <option value="">Select flight</option>
                {flights.map((f) => (
                  <option key={f.flight_id} value={f.flight_id}>
                    {f.flight_number}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={UI.label} htmlFor="bd_g">
                Gate
              </label>
              <select
                id="bd_g"
                required
                value={bdForm.gate_id}
                onChange={(e) => setBdForm({ ...bdForm, gate_id: e.target.value })}
                className={UI.select}
              >
                <option value="">Select gate</option>
                {gates.map((g) => (
                  <option key={g.gate_id} value={g.gate_id}>
                    {g.airport_code} · Gate {g.gate_number}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={UI.label} htmlFor="bd_grp">
                Boarding Group
              </label>
              <select
                id="bd_grp"
                value={bdForm.boarding_group}
                onChange={(e) => setBdForm({ ...bdForm, boarding_group: e.target.value })}
                className={UI.select}
              >
                {BOARDING_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={UI.label} htmlFor="bd_st">
                Boarding Status
              </label>
              <select
                id="bd_st"
                value={bdForm.boarding_status}
                onChange={(e) => setBdForm({ ...bdForm, boarding_status: e.target.value })}
                className={UI.select}
              >
                {BOARDING_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={UI.label} htmlFor="bd_time">
              Boarding Time
            </label>
            <input
              id="bd_time"
              required
              value={bdForm.boarding_time}
              onChange={(e) => setBdForm({ ...bdForm, boarding_time: e.target.value })}
              className={UI.input}
            />
          </div>
          <div className={UI.modalFooter}>
            <button type="button" onClick={() => setBdModal(false)} className={UI.secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={UI.primaryBtn}>
              {submitting ? 'Saving...' : 'Save Boarding'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Confirm Deletion"
        message={deleteTarget ? `Delete ${deleteTarget.label}?` : ''}
        errorMessage={deleteError}
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
