import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { PlaneTakeoff, Play } from 'lucide-react';
import { PageHeader } from '../layouts/AppLayout';
import { api } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';
import { AviationLoader } from '../components/AviationVisuals';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { formatCurrency } from '../utils/formatters';
import { UI } from '../utils/ui';

interface LayoutContext {
  openMobileMenu: () => void;
}

interface FlightReportData {
  byStatus: { flight_status: string; flight_count: number }[];
  byAirline: { airline_code: string; airline_name: string; flight_count: number }[];
  scheduledAndDelayed: {
    flight_number: string;
    airline_name: string;
    departure_code: string;
    destination_code: string;
    flight_date: string;
    departure_time: string;
    flight_status: string;
  }[];
  flightsByDate: {
    flight_number: string;
    airline_name: string;
    departure_code: string;
    destination_code: string;
    flight_date: string;
    departure_time: string;
    flight_status: string;
  }[];
  aircraftWithoutFlights: { registration_no: string; model: string; airline_name: string }[];
}

interface PassengerReportData {
  passengersPerFlight: {
    flight_number: string;
    flight_date: string;
    airline_name: string;
    passenger_count: number;
  }[];
  passengerFlightJoin: {
    passenger_id: number;
    passenger_name: string;
    seat_number: string;
    flight_number: string;
    departure_code: string;
    destination_code: string;
    checkin_status: string;
    boarding_status: string;
  }[];
  gateBoardingRightJoin: {
    gate_number: string;
    gate_status: string;
    boarding_assignments: number;
  }[];
}

interface PaymentReportData {
  totals: {
    total_transactions: number;
    total_amount: number;
    average_amount: number;
    highest_amount: number;
    lowest_amount: number;
  };
  byMethod: {
    payment_method: string;
    transaction_count: number;
    total_amount: number;
    average_amount: number;
  }[];
  aboveAveragePayments: {
    payment_id: number;
    booking_reference: string;
    passenger_name: string;
    amount: number;
    payment_method: string;
    payment_status: string;
  }[];
}

interface TransactionDemoResult {
  preserved: boolean;
  beforeCount: number;
  afterCount: number;
  steps: { step: string; sql: string; detail: string }[];
}

const REPORT_HEAD =
  'border-b border-slate-200/80 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-[#0D131D] dark:text-slate-400';
const REPORT_HEADER_BAR =
  'border-b border-slate-200/80 px-5 py-4 dark:border-slate-800';
const REPORT_ROW =
  'transition-colors duration-150 hover:bg-slate-50/70 dark:hover:bg-slate-800/35';

export function ReportsPage() {
  const { openMobileMenu } = useOutletContext<LayoutContext>();
  const reducedMotion = usePrefersReducedMotion();
  const location = useLocation();
  const navigate = useNavigate();

  const activeTab: 'flights' | 'passengers' | 'payments' = location.pathname.includes('passengers')
    ? 'passengers'
    : location.pathname.includes('payments')
      ? 'payments'
      : 'flights';

  const [dateFilter, setDateFilter] = useState('2026-12-03');
  const [flightReport, setFlightReport] = useState<FlightReportData | null>(null);
  const [passengerReport, setPassengerReport] = useState<PassengerReportData | null>(null);
  const [paymentReport, setPaymentReport] = useState<PaymentReportData | null>(null);
  const [txResult, setTxResult] = useState<TransactionDemoResult | null>(null);
  const [txRunning, setTxRunning] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [takeoffKey, setTakeoffKey] = useState(0);

  const loadReports = useCallback(
    async (triggerTakeoff = false) => {
      if (triggerTakeoff && !reducedMotion) {
        setTakeoffKey((k) => k + 1);
      }
      setLoading(true);
      setError(null);
      try {
        if (activeTab === 'flights') {
          const q = dateFilter ? `?date=${encodeURIComponent(dateFilter)}` : '';
          const res = await api.get<FlightReportData>(`/api/reports/flights${q}`);
          setFlightReport(res.data);
        } else if (activeTab === 'passengers') {
          const res = await api.get<PassengerReportData>('/api/reports/passengers');
          setPassengerReport(res.data);
        } else {
          const res = await api.get<PaymentReportData>('/api/reports/payments');
          setPaymentReport(res.data);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load report.');
      } finally {
        setLoading(false);
      }
    },
    [activeTab, dateFilter, reducedMotion],
  );

  useEffect(() => {
    void loadReports(false);
  }, [loadReports]);

  const runTransactionDemo = async () => {
    setTxRunning(true);
    setError(null);
    try {
      const res = await api.post<TransactionDemoResult>('/api/reports/transaction-demo', {
        mode: 'full_rollback',
      });
      setTxResult(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transaction demonstration failed.');
    } finally {
      setTxRunning(false);
    }
  };

  const titleMap = {
    flights: 'Flight Reports',
    passengers: 'Passenger Reports',
    payments: 'Payment Reports',
  };

  return (
    <div className={UI.pageShell}>
      <PageHeader
        title={titleMap[activeTab]}
        section="Reports"
        onOpenMobileMenu={openMobileMenu}
        action={
          <button
            type="button"
            onClick={() => void loadReports(true)}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#111722] dark:text-slate-200 dark:hover:bg-slate-800/70 whitespace-nowrap shrink-0"
          >
            <span
              key={takeoffKey}
              className={`inline-flex text-blue-700 dark:text-blue-400 ${
                takeoffKey > 0 && !reducedMotion ? 'animate-aero-takeoff' : ''
              }`}
            >
              <PlaneTakeoff className="h-4 w-4" strokeWidth={1.5} />
            </span>
            <span>Refresh Report</span>
          </button>
        }
      />

      <main className="mx-auto w-full max-w-7xl space-y-6 p-4 lg:p-8">
        {/* Report Section Tabs */}
        <div className="overflow-x-auto">
          <div className={UI.tablist} role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'flights'}
              onClick={() => navigate('/reports/flights')}
              className={UI.tabBtn(activeTab === 'flights')}
            >
              Flight Reports
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'passengers'}
              onClick={() => navigate('/reports/passengers')}
              className={UI.tabBtn(activeTab === 'passengers')}
            >
              Passenger Reports
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'payments'}
              onClick={() => navigate('/reports/payments')}
              className={UI.tabBtn(activeTab === 'payments')}
            >
              Payment Reports
            </button>
          </div>
        </div>

        {error && <div className={UI.errorBanner}>{error}</div>}

        {loading && (
          <div className={UI.panelCard}>
            <AviationLoader label="Running SQL report..." />
          </div>
        )}

        {/* FLIGHT REPORTS */}
        {!loading && activeTab === 'flights' && flightReport && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className={UI.panelCard}>
                <div className={REPORT_HEADER_BAR}>
                  <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">Flights Grouped by Status</h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    SQL: SELECT flight_status, COUNT(*) FROM FlightTable GROUP BY flight_status
                  </p>
                </div>
                <table className="w-full text-left text-sm">
                  <thead className={REPORT_HEAD}>
                    <tr>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Flights</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/75 dark:divide-slate-800/80">
                    {flightReport.byStatus.map((r) => (
                      <tr key={r.flight_status} className={REPORT_ROW}>
                        <td className="px-4 py-2.5">
                          <StatusBadge status={r.flight_status} />
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                          {r.flight_count}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className={UI.panelCard}>
                <div className={REPORT_HEADER_BAR}>
                  <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">Flight Counts by Airline</h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    SQL: LEFT JOIN FlightTable + GROUP BY + HAVING
                  </p>
                </div>
                <table className="w-full text-left text-sm">
                  <thead className={REPORT_HEAD}>
                    <tr>
                      <th className="px-4 py-2.5">Code</th>
                      <th className="px-4 py-2.5">Airline</th>
                      <th className="px-4 py-2.5 text-right">Flights</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/75 dark:divide-slate-800/80">
                    {flightReport.byAirline.map((r) => (
                      <tr key={r.airline_code} className={REPORT_ROW}>
                        <td className="px-4 py-2.5 font-mono font-medium text-slate-900 dark:text-slate-100">{r.airline_code}</td>
                        <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">{r.airline_name}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                          {r.flight_count}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className={UI.panelCard}>
              <div className={`flex flex-wrap items-center justify-between gap-3 ${REPORT_HEADER_BAR}`}>
                <div>
                  <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">Flights Filtered by Date</h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    SQL: INNER JOIN + WHERE flight_date = ? ORDER BY departure_time
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label htmlFor="report_date" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Date:
                  </label>
                  <input
                    id="report_date"
                    type="date"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-[#0D131D] dark:text-slate-100"
                  />
                  {dateFilter && (
                    <button
                      type="button"
                      onClick={() => setDateFilter('')}
                      className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-transparent dark:text-slate-300 dark:hover:bg-slate-800/60"
                    >
                      All Dates
                    </button>
                  )}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className={REPORT_HEAD}>
                    <tr>
                      <th className="px-4 py-2.5">Flight</th>
                      <th className="px-4 py-2.5">Airline</th>
                      <th className="px-4 py-2.5">Route</th>
                      <th className="px-4 py-2.5">Date & Time</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/75 dark:divide-slate-800/80">
                    {flightReport.flightsByDate.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                          No flights scheduled on {dateFilter}.
                        </td>
                      </tr>
                    ) : (
                      flightReport.flightsByDate.map((f) => (
                        <tr key={f.flight_number} className={REPORT_ROW}>
                          <td className="px-4 py-2.5 font-mono font-medium text-slate-900 dark:text-slate-100">{f.flight_number}</td>
                          <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">{f.airline_name}</td>
                          <td className="px-4 py-2.5 font-mono text-xs text-slate-600 dark:text-slate-300">
                            {f.departure_code} → {f.destination_code}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                            {f.flight_date} · {f.departure_time}
                          </td>
                          <td className="px-4 py-2.5">
                            <StatusBadge status={f.flight_status} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className={UI.panelCard}>
                <div className={REPORT_HEADER_BAR}>
                  <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">Scheduled & Delayed Flights</h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    SQL: WHERE flight_status IN (&apos;Scheduled&apos;, &apos;Delayed&apos;)
                  </p>
                </div>
                <table className="w-full text-left text-sm">
                  <thead className={REPORT_HEAD}>
                    <tr>
                      <th className="px-4 py-2.5">Flight</th>
                      <th className="px-4 py-2.5">Route</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/75 dark:divide-slate-800/80">
                    {flightReport.scheduledAndDelayed.map((f) => (
                      <tr key={f.flight_number} className={REPORT_ROW}>
                        <td className="px-4 py-2.5 font-mono font-medium text-slate-900 dark:text-slate-100">{f.flight_number}</td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-600 dark:text-slate-300">
                          {f.departure_code} → {f.destination_code}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge status={f.flight_status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className={UI.panelCard}>
                <div className={REPORT_HEADER_BAR}>
                  <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">Unassigned Aircraft (NOT IN Subquery)</h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    SQL: WHERE aircraft_id NOT IN (SELECT DISTINCT aircraft_id FROM FlightTable)
                  </p>
                </div>
                <table className="w-full text-left text-sm">
                  <thead className={REPORT_HEAD}>
                    <tr>
                      <th className="px-4 py-2.5">Registration</th>
                      <th className="px-4 py-2.5">Model</th>
                      <th className="px-4 py-2.5">Airline</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/75 dark:divide-slate-800/80">
                    {flightReport.aircraftWithoutFlights.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                          All registered aircraft are currently assigned to flights.
                        </td>
                      </tr>
                    ) : (
                      flightReport.aircraftWithoutFlights.map((ac) => (
                        <tr key={ac.registration_no} className={REPORT_ROW}>
                          <td className="px-4 py-2.5 font-mono font-medium text-slate-900 dark:text-slate-100">{ac.registration_no}</td>
                          <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">{ac.model}</td>
                          <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">{ac.airline_name}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* PASSENGER REPORTS */}
        {!loading && activeTab === 'passengers' && passengerReport && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className={UI.panelCard}>
                <div className={REPORT_HEADER_BAR}>
                  <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">Passengers per Flight</h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    SQL: LEFT JOIN PassengerTable + GROUP BY flight_id
                  </p>
                </div>
                <table className="w-full text-left text-sm">
                  <thead className={REPORT_HEAD}>
                    <tr>
                      <th className="px-4 py-2.5">Flight</th>
                      <th className="px-4 py-2.5">Airline</th>
                      <th className="px-4 py-2.5 text-right">Passengers</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/75 dark:divide-slate-800/80">
                    {passengerReport.passengersPerFlight.map((r) => (
                      <tr key={r.flight_number} className={REPORT_ROW}>
                        <td className="px-4 py-2.5 font-mono font-medium text-slate-900 dark:text-slate-100">{r.flight_number}</td>
                        <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">{r.airline_name}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                          {r.passenger_count}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className={UI.panelCard}>
                <div className={REPORT_HEADER_BAR}>
                  <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">Gate Boarding Utilization (RIGHT JOIN)</h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    SQL: BoardingTable RIGHT JOIN Gate GROUP BY gate_id
                  </p>
                </div>
                <table className="w-full text-left text-sm">
                  <thead className={REPORT_HEAD}>
                    <tr>
                      <th className="px-4 py-2.5">Gate</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Boarding Records</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/75 dark:divide-slate-800/80">
                    {passengerReport.gateBoardingRightJoin.map((g) => (
                      <tr key={g.gate_number} className={REPORT_ROW}>
                        <td className="px-4 py-2.5 font-mono font-medium text-slate-900 dark:text-slate-100">{g.gate_number}</td>
                        <td className="px-4 py-2.5">
                          <StatusBadge status={g.gate_status} />
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                          {g.boarding_assignments}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className={UI.panelCard}>
              <div className={REPORT_HEADER_BAR}>
                <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Passenger, Flight, Check-in & Boarding Status (Multi-Table JOIN)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  SQL: INNER JOIN FlightTable + Airport + LEFT JOIN CheckIn + LEFT JOIN BoardingTable
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className={REPORT_HEAD}>
                    <tr>
                      <th className="px-4 py-2.5">Passenger</th>
                      <th className="px-4 py-2.5">Flight</th>
                      <th className="px-4 py-2.5">Seat</th>
                      <th className="px-4 py-2.5">Check-in</th>
                      <th className="px-4 py-2.5">Boarding</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/75 dark:divide-slate-800/80">
                    {passengerReport.passengerFlightJoin.map((p) => (
                      <tr key={p.passenger_id} className={REPORT_ROW}>
                        <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">{p.passenger_name}</td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-600 dark:text-slate-300">
                          {p.flight_number} ({p.departure_code} → {p.destination_code})
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-600 dark:text-slate-300">{p.seat_number}</td>
                        <td className="px-4 py-2.5">
                          <StatusBadge status={p.checkin_status} />
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge status={p.boarding_status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* PAYMENT REPORTS */}
        {!loading && activeTab === 'payments' && paymentReport && (
          <div className="space-y-6">
            <section aria-label="SQL Payment Aggregates" className={UI.panelCard}>
              <div className="grid grid-cols-2 gap-px bg-slate-200/80 sm:grid-cols-4 dark:bg-slate-800">
                <div className="bg-white px-5 py-4 dark:bg-[#111722]">
                  <p className="font-mono text-xs text-slate-500 dark:text-slate-400">SUM(amount)</p>
                  <p className="mt-2 font-mono text-2xl font-light tracking-tight tabular-nums text-blue-700 dark:text-blue-400">
                    {formatCurrency(paymentReport.totals.total_amount)}
                  </p>
                </div>
                <div className="bg-white px-5 py-4 dark:bg-[#111722]">
                  <p className="font-mono text-xs text-slate-500 dark:text-slate-400">AVG(amount)</p>
                  <p className="mt-2 font-mono text-2xl font-light tracking-tight tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(paymentReport.totals.average_amount)}
                  </p>
                </div>
                <div className="bg-white px-5 py-4 dark:bg-[#111722]">
                  <p className="font-mono text-xs text-slate-500 dark:text-slate-400">MAX(amount)</p>
                  <p className="mt-2 font-mono text-2xl font-light tracking-tight tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(paymentReport.totals.highest_amount)}
                  </p>
                </div>
                <div className="bg-white px-5 py-4 dark:bg-[#111722]">
                  <p className="font-mono text-xs text-slate-500 dark:text-slate-400">MIN(amount)</p>
                  <p className="mt-2 font-mono text-2xl font-light tracking-tight tabular-nums text-slate-700 dark:text-slate-300">
                    {formatCurrency(paymentReport.totals.lowest_amount)}
                  </p>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className={UI.panelCard}>
                <div className={REPORT_HEADER_BAR}>
                  <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">Payments Grouped by Method</h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    SQL: GROUP BY payment_method HAVING COUNT(*) &gt;= 1
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className={REPORT_HEAD}>
                      <tr>
                        <th className="px-4 py-2.5">Method</th>
                        <th className="px-4 py-2.5 text-right">Count</th>
                        <th className="px-4 py-2.5 text-right">Total</th>
                        <th className="px-4 py-2.5 text-right">Average</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/75 dark:divide-slate-800/80">
                      {paymentReport.byMethod.map((m) => (
                        <tr key={m.payment_method} className={REPORT_ROW}>
                          <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">{m.payment_method}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {m.transaction_count}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                            {formatCurrency(m.total_amount)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {formatCurrency(m.average_amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className={UI.panelCard}>
                <div className={REPORT_HEADER_BAR}>
                  <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">Above-Average Payments (Subquery)</h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    SQL: WHERE amount &gt; (SELECT AVG(amount) FROM Payment)
                  </p>
                </div>
                <table className="w-full text-left text-sm">
                  <thead className={REPORT_HEAD}>
                    <tr>
                      <th className="px-4 py-2.5">Booking</th>
                      <th className="px-4 py-2.5">Passenger</th>
                      <th className="px-4 py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/75 dark:divide-slate-800/80">
                    {paymentReport.aboveAveragePayments.map((p) => (
                      <tr key={p.payment_id} className={REPORT_ROW}>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-600 dark:text-slate-300">{p.booking_reference}</td>
                        <td className="px-4 py-2.5 text-slate-800 dark:text-slate-200">{p.passenger_name}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                          {formatCurrency(p.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Safe Isolated Transaction / SAVEPOINT / ROLLBACK Demonstration */}
        <section className="rounded-2xl border border-slate-200/85 bg-white p-6 dark:border-slate-800 dark:bg-[#111722]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-medium text-slate-900 dark:text-slate-100">
                SQL Transaction, Savepoint & Rollback Verification
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Executes an isolated BEGIN / INSERT / SAVEPOINT / UPDATE / ROLLBACK TO SAVEPOINT / ROLLBACK sequence without modifying persisted project records.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void runTransactionDemo()}
              disabled={txRunning}
              className={UI.primaryBtn}
            >
              <Play className="h-4 w-4" strokeWidth={1.5} />
              <span>{txRunning ? 'Running Transaction...' : 'Run Transaction Demo'}</span>
            </button>
          </div>

          {txResult && (
            <div className="mt-5 space-y-3 border-t border-slate-200/80 pt-4 dark:border-slate-800">
              <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                Verified: Airport count remained {txResult.beforeCount} → {txResult.afterCount} after rollback.
              </div>
              <div className="divide-y divide-slate-200/80 overflow-hidden rounded-xl border border-slate-200/80 bg-[#FAFBFD] dark:divide-slate-800 dark:border-slate-800 dark:bg-[#0D131D]">
                {txResult.steps.map((s) => (
                  <div key={s.step} className="px-4 py-2.5 text-xs">
                    <div className="font-medium text-slate-900 dark:text-slate-100">{s.step}</div>
                    <div className="mt-0.5 font-mono text-slate-600 dark:text-slate-300">{s.sql}</div>
                    <div className="mt-0.5 text-slate-500 dark:text-slate-400">{s.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
