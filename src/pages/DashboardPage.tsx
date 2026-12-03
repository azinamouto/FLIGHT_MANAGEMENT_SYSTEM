import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { PlaneTakeoff } from 'lucide-react';
import { PageHeader } from '../layouts/AppLayout';
import { api } from '../services/api';
import type { DashboardData } from '../types/models';
import { StatusBadge } from '../components/StatusBadge';
import { formatCurrency } from '../utils/formatters';
import { useCountUp, usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import {
  AviationLoader,
  FlightStatusCombinedPanel,
  RouteNetworkHero,
  RouteProgressTrack,
} from '../components/AviationVisuals';

interface LayoutContext {
  openMobileMenu: () => void;
}

function AnimatedStatValue({
  value,
  currency = false,
  enabled,
}: {
  value: number;
  currency?: boolean;
  enabled: boolean;
}) {
  const animated = useCountUp(value, 750, enabled);
  return <>{currency ? formatCurrency(animated) : animated.toLocaleString()}</>;
}

export function DashboardPage() {
  const { openMobileMenu } = useOutletContext<LayoutContext>();
  const reducedMotion = usePrefersReducedMotion();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [takeoffKey, setTakeoffKey] = useState(0);

  const loadDashboard = async (triggerTakeoff = false) => {
    if (triggerTakeoff && !reducedMotion) {
      setTakeoffKey((k) => k + 1);
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<DashboardData>('/api/dashboard');
      setData(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard(false);
  }, []);

  const statsReady = Boolean(data) && !loading;
  const kpis = [
    {
      label: 'Total Flights',
      sub: 'Active schedule',
      raw: data?.metrics.totalFlights ?? 0,
      currency: false,
      tone: 'text-slate-900 dark:text-slate-100',
    },
    {
      label: 'Total Passengers',
      sub: 'Manifested',
      raw: data?.metrics.totalPassengers ?? 0,
      currency: false,
      tone: 'text-slate-900 dark:text-slate-100',
    },
    {
      label: 'Confirmed Bookings',
      sub: 'Verified',
      raw: data?.metrics.confirmedBookings ?? 0,
      currency: false,
      tone: 'text-slate-900 dark:text-slate-100',
    },
    {
      label: 'Total Payments',
      sub: 'Settled revenue',
      raw: data?.metrics.totalPaymentAmount ?? 0,
      currency: true,
      tone: 'text-blue-700 dark:text-blue-400',
    },
    {
      label: 'Scheduled Flights',
      sub: 'On-time queue',
      raw: data?.metrics.scheduledFlights ?? 0,
      currency: false,
      tone: 'text-emerald-700 dark:text-emerald-400',
    },
    {
      label: 'Delayed Flights',
      sub: 'Needs attention',
      raw: data?.metrics.delayedFlights ?? 0,
      currency: false,
      tone: 'text-amber-600 dark:text-amber-400',
    },
  ];

  const recentBookings = (data?.recentBookings ?? []).slice(0, 5);
  const upcomingFlights = (data?.upcomingFlights ?? []).slice(0, 5);

  return (
    <div className="flex flex-1 flex-col bg-[#F7F8FA] dark:bg-[#0B0F17]">
      <PageHeader
        title="Dashboard"
        section="Overview"
        onOpenMobileMenu={openMobileMenu}
        action={
          <button
            type="button"
            onClick={() => void loadDashboard(true)}
            aria-label="Refresh dashboard"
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
            <span className="hidden sm:inline">Refresh</span>
          </button>
        }
      />

      <main className="mx-auto w-full max-w-7xl space-y-6 p-4 lg:p-8">
        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Hero Panel: MNL Hub Corridor with Curved Dotted Flight Paths */}
        <RouteNetworkHero
          totalFlights={data?.metrics.totalFlights ?? 0}
          scheduledFlights={data?.metrics.scheduledFlights ?? 0}
          delayedFlights={data?.metrics.delayedFlights ?? 0}
        />

        {/* Single Clean Stat Strip with All 6 Count-Up Values */}
        <section
          aria-label="Operational Summary Metrics"
          className="overflow-hidden rounded-2xl border border-slate-200/85 bg-white dark:border-slate-800 dark:bg-[#111722]"
        >
          {loading && !data ? (
            <AviationLoader label="Loading operational metrics..." size="sm" />
          ) : (
            <div className="grid grid-cols-2 gap-px bg-slate-200/80 sm:grid-cols-3 lg:grid-cols-6 dark:bg-slate-800">
              {kpis.map((item) => (
                <div key={item.label} className="bg-white px-5 py-4 dark:bg-[#111722]">
                  <p className="text-xs font-normal text-slate-500 dark:text-slate-400">{item.label}</p>
                  <p className={`mt-2 text-2xl font-light tracking-tight tabular-nums sm:text-[28px] ${item.tone}`}>
                    <AnimatedStatValue value={item.raw} currency={item.currency} enabled={statsReady} />
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">{item.sub}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Combined Chart & Status Summary Panel */}
        <FlightStatusCombinedPanel
          statusBreakdown={data?.statusBreakdown ?? []}
          scheduledFlights={data?.metrics.scheduledFlights ?? 0}
          delayedFlights={data?.metrics.delayedFlights ?? 0}
          cancelledFlights={data?.metrics.cancelledFlights ?? 0}
          loading={loading && !data}
        />

        {/* 5-Row Tables: Recent Bookings & Upcoming Flights */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Recent Bookings */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/85 bg-white dark:border-slate-800 dark:bg-[#111722]">
            <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-800">
              <h2 className="text-base font-medium text-slate-900 dark:text-slate-100">Recent Bookings</h2>
              <Link
                to="/bookings"
                className="rounded-lg px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-500/10"
              >
                View all
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-[#0D131D] dark:text-slate-400">
                    <th className="px-5 py-3">Passenger</th>
                    <th className="px-4 py-3">Flight</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/75 dark:divide-slate-800/80">
                  {loading && !data ? (
                    <tr>
                      <td colSpan={4}>
                        <AviationLoader label="Loading bookings..." size="sm" />
                      </td>
                    </tr>
                  ) : recentBookings.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                        No recent bookings found.
                      </td>
                    </tr>
                  ) : (
                    recentBookings.map((b) => (
                      <tr key={b.booking_id} className="transition-colors duration-150 hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                        <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                          {b.passenger_name}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                          {b.flight_number}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {b.booking_date}
                        </td>
                        <td className="px-5 py-3">
                          <StatusBadge status={b.booking_status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Upcoming Flights with Mini Route Progress Tracks */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/85 bg-white dark:border-slate-800 dark:bg-[#111722]">
            <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-800">
              <h2 className="text-base font-medium text-slate-900 dark:text-slate-100">Upcoming Flights</h2>
              <Link
                to="/flights"
                className="rounded-lg px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-500/10"
              >
                View all
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-[#0D131D] dark:text-slate-400">
                    <th className="px-5 py-3">Flight</th>
                    <th className="px-4 py-3">Route</th>
                    <th className="px-4 py-3">Departure</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/75 dark:divide-slate-800/80">
                  {loading && !data ? (
                    <tr>
                      <td colSpan={4}>
                        <AviationLoader label="Loading flight schedule..." size="sm" />
                      </td>
                    </tr>
                  ) : upcomingFlights.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                        No upcoming flights scheduled.
                      </td>
                    </tr>
                  ) : (
                    upcomingFlights.map((f) => (
                      <tr key={f.flight_id} className="transition-colors duration-150 hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                        <td className="px-5 py-3 font-mono font-medium text-slate-900 dark:text-slate-100">
                          {f.flight_number}
                        </td>
                        <td className="px-4 py-3">
                          <RouteProgressTrack
                            departure={f.departure_code}
                            destination={f.destination_code}
                            status={f.flight_status}
                          />
                        </td>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {f.flight_date} · {f.departure_time}
                        </td>
                        <td className="px-5 py-3">
                          <StatusBadge status={f.flight_status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
