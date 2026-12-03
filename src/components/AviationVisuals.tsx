import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';

interface AirplaneGlyphProps {
  className?: string;
  size?: number;
}

/**
 * Minimal aircraft silhouette oriented strictly East (+X, 0deg)
 * so SVG animateMotion rotate="auto" always points the nose along travel direction.
 */
export function AirplaneGlyph({ className = '', size = 14 }: AirplaneGlyphProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-10 -10 20 20"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M9 0L2.5 1.5L-2.5 8.5L-4.2 8.5L-1.5 1.8L-6.2 1.2L-7.8 3.6L-9 3.6L-8 0L-9 -3.6L-7.8 -3.6L-6.2 -1.2L-1.5 -1.8L-4.2 -8.5L-2.5 -8.5L2.5 -1.5Z" />
    </svg>
  );
}

interface AviationLoaderProps {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function AviationLoader({ label = 'Loading records...', size = 'md' }: AviationLoaderProps) {
  const reducedMotion = usePrefersReducedMotion();
  const dim = size === 'sm' ? 28 : size === 'lg' ? 52 : 40;
  const planeSize = size === 'sm' ? 10 : size === 'lg' ? 14 : 12;
  const radius = size === 'sm' ? 10 : size === 'lg' ? 20 : 15;

  return (
    <div className="flex flex-col items-center justify-center gap-3 py-8 text-slate-500 dark:text-slate-400" role="status" aria-live="polite">
      <div className="relative flex items-center justify-center" style={{ width: dim, height: dim }}>
        <svg width={dim} height={dim} viewBox={`0 0 ${dim} ${dim}`} className="text-slate-200 dark:text-slate-800" aria-hidden="true">
          <circle
            cx={dim / 2}
            cy={dim / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeDasharray="3 3"
          />
        </svg>
        <div
          className={`absolute inset-0 flex items-start justify-center ${reducedMotion ? '' : 'animate-aero-orbit'}`}
        >
          <span className="-mt-1 text-blue-700 dark:text-blue-400">
            <AirplaneGlyph size={planeSize} />
          </span>
        </div>
      </div>
      {label && <span className="text-xs font-normal tracking-wide text-slate-500 dark:text-slate-400">{label}</span>}
    </div>
  );
}

interface HubRoute {
  code: string;
  city: string;
  x: number;
  y: number;
  cx: number;
  cy: number;
  labelY: number;
  dur: string;
  begin: string;
}

const HUB_START = { x: 108, y: 128 };

const HUB_ROUTES: HubRoute[] = [
  { code: 'HKG', city: 'Hong Kong', x: 320, y: 44, cx: 195, cy: 56, labelY: 26, dur: '9.5s', begin: '0s' },
  { code: 'NRT', city: 'Tokyo', x: 568, y: 54, cx: 345, cy: 68, labelY: 36, dur: '11.5s', begin: '-3.2s' },
  { code: 'CEB', city: 'Cebu', x: 448, y: 128, cx: 280, cy: 112, labelY: 152, dur: '8.8s', begin: '-1.6s' },
  { code: 'SIN', city: 'Singapore', x: 310, y: 204, cx: 195, cy: 194, labelY: 226, dur: '10.4s', begin: '-5.4s' },
  { code: 'DVO', city: 'Davao', x: 556, y: 196, cx: 340, cy: 196, labelY: 218, dur: '11s', begin: '-7.1s' },
];

function midpointAndAngle(p0x: number, p0y: number, cx: number, cy: number, p1x: number, p1y: number) {
  const x = 0.25 * p0x + 0.5 * cx + 0.25 * p1x;
  const y = 0.25 * p0y + 0.5 * cy + 0.25 * p1y;
  const dx = p1x - p0x;
  const dy = p1y - p0y;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  return { x, y, angle };
}

interface RouteNetworkHeroProps {
  totalFlights: number;
  scheduledFlights: number;
  delayedFlights: number;
}

export function RouteNetworkHero({ totalFlights, scheduledFlights, delayedFlights }: RouteNetworkHeroProps) {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <section
      aria-label="Manila Hub Route Network"
      className="rounded-2xl border border-slate-200/85 bg-white p-6 dark:border-slate-800 dark:bg-[#111722]"
    >
      <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-4">
          <div>
            <p className="text-xs font-medium text-blue-700 dark:text-blue-400">Manila Hub Corridor</p>
            <h2 className="mt-1.5 text-xl font-light tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
              Regional Route Network
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              Active passenger corridors originating from Ninoy Aquino International Airport (MNL) across domestic and Asian destinations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-200/80 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span className="tabular-nums">
              <strong className="font-medium text-slate-900 dark:text-slate-200">{totalFlights}</strong> active flights
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              <strong className="font-medium text-slate-900 dark:text-slate-200">{scheduledFlights}</strong> scheduled
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              <strong className="font-medium text-amber-600 dark:text-amber-400">{delayedFlights}</strong> delayed
            </span>
          </div>

          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            Route paths are decorative schedule previews and do not represent live radar positions.
          </p>
        </div>

        <div className="lg:col-span-8">
          <div className="relative overflow-hidden rounded-xl border border-slate-200/70 bg-[#FAFBFD] px-2 py-2 dark:border-slate-800/90 dark:bg-[#0D131D]">
            <svg
              viewBox="0 0 640 246"
              className="h-auto w-full select-none"
              role="img"
              aria-label="Curved dotted flight paths from Manila MNL to Hong Kong, Tokyo, Cebu, Singapore, and Davao"
            >
              {/* Concentric horizon arcs anchored at MNL */}
              <circle
                cx={HUB_START.x}
                cy={HUB_START.y}
                r="130"
                fill="none"
                className="stroke-slate-200/80 dark:stroke-slate-800/80"
                strokeWidth="0.75"
              />
              <circle
                cx={HUB_START.x}
                cy={HUB_START.y}
                r="260"
                fill="none"
                className="stroke-slate-200/60 dark:stroke-slate-800/60"
                strokeWidth="0.75"
              />
              <circle
                cx={HUB_START.x}
                cy={HUB_START.y}
                r="390"
                fill="none"
                className="stroke-slate-200/45 dark:stroke-slate-800/45"
                strokeWidth="0.75"
              />

              {/* Curved dotted flight corridors + gliding planes */}
              {HUB_ROUTES.map((route) => {
                const pathD = `M ${HUB_START.x} ${HUB_START.y} Q ${route.cx} ${route.cy} ${route.x} ${route.y}`;
                const staticPose = midpointAndAngle(HUB_START.x, HUB_START.y, route.cx, route.cy, route.x, route.y);

                return (
                  <g key={route.code}>
                    <path
                      d={pathD}
                      fill="none"
                      className="stroke-slate-300 dark:stroke-slate-700"
                      strokeWidth="1.25"
                      strokeDasharray="3 5"
                      strokeLinecap="round"
                    />

                    {/* Destination node */}
                    <circle
                      cx={route.x}
                      cy={route.y}
                      r="3.2"
                      className="fill-white stroke-blue-700 dark:fill-[#111722] dark:stroke-blue-400"
                      strokeWidth="1.5"
                    />

                    <text
                      x={route.x}
                      y={route.labelY}
                      textAnchor="middle"
                      className="fill-slate-800 font-mono text-[11.5px] font-medium dark:fill-slate-200"
                    >
                      {route.code}
                      <tspan className="fill-slate-400 font-sans text-[10.5px] font-normal dark:fill-slate-500">
                        {' '}
                        · {route.city}
                      </tspan>
                    </text>

                    {/* Small airplane gliding along curved dotted path pointing in travel direction */}
                    {reducedMotion ? (
                      <g
                        transform={`translate(${staticPose.x}, ${staticPose.y}) rotate(${staticPose.angle})`}
                        className="text-blue-700 dark:text-blue-400"
                      >
                        <path
                          d="M6.5 0L1.8 1.1L-1.8 6.2L-3 6.2L-1.1 1.3L-4.5 0.9L-5.6 2.6L-6.5 2.6L-5.8 0L-6.5 -2.6L-5.6 -2.6L-4.5 -0.9L-1.1 -1.3L-3 -6.2L-1.8 -6.2L1.8 -1.1Z"
                          fill="currentColor"
                        />
                      </g>
                    ) : (
                      <g className="text-blue-700 dark:text-blue-400">
                        <path
                          d="M6.5 0L1.8 1.1L-1.8 6.2L-3 6.2L-1.1 1.3L-4.5 0.9L-5.6 2.6L-6.5 2.6L-5.8 0L-6.5 -2.6L-5.6 -2.6L-4.5 -0.9L-1.1 -1.3L-3 -6.2L-1.8 -6.2L1.8 -1.1Z"
                          fill="currentColor"
                        >
                          <animateMotion
                            path={pathD}
                            dur={route.dur}
                            begin={route.begin}
                            repeatCount="indefinite"
                            rotate="auto"
                          />
                        </path>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* MNL Hub Anchor */}
              <circle
                cx={HUB_START.x}
                cy={HUB_START.y}
                r="9"
                className="fill-blue-700/10 dark:fill-blue-400/15"
              />
              <circle
                cx={HUB_START.x}
                cy={HUB_START.y}
                r="4.2"
                className="fill-blue-700 dark:fill-blue-400"
              />
              <text
                x={HUB_START.x}
                y={HUB_START.y + 22}
                textAnchor="middle"
                className="fill-slate-900 font-mono text-[11px] font-medium dark:fill-slate-100"
              >
                MNL
              </text>
              <text
                x={HUB_START.x}
                y={HUB_START.y + 34}
                textAnchor="middle"
                className="fill-slate-400 text-[9.5px] dark:fill-slate-500"
              >
                Manila Hub
              </text>
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
}

interface StatusBreakdownItem {
  status: string;
  count: number;
}

interface FlightStatusPanelProps {
  statusBreakdown: StatusBreakdownItem[];
  scheduledFlights: number;
  delayedFlights: number;
  cancelledFlights: number;
  loading: boolean;
}

const STATUS_BAR_COLOR: Record<string, string> = {
  Scheduled: 'bg-blue-700 dark:bg-blue-500',
  Boarding: 'bg-sky-500 dark:bg-sky-400',
  Delayed: 'bg-amber-600 dark:bg-amber-500',
  Cancelled: 'bg-red-600 dark:bg-red-500',
  Departed: 'bg-emerald-600 dark:bg-emerald-500',
  'In Flight': 'bg-blue-600 dark:bg-blue-400',
  Arrived: 'bg-emerald-700 dark:bg-emerald-400',
};

const STATUS_PLANE_TEXT: Record<string, string> = {
  Scheduled: 'text-blue-700 dark:text-blue-400',
  Boarding: 'text-sky-600 dark:text-sky-400',
  Delayed: 'text-amber-600 dark:text-amber-400',
  Cancelled: 'text-red-600 dark:text-red-400',
  Departed: 'text-emerald-600 dark:text-emerald-400',
  'In Flight': 'text-blue-600 dark:text-blue-400',
  Arrived: 'text-emerald-700 dark:text-emerald-400',
};

export function FlightStatusCombinedPanel({
  statusBreakdown,
  scheduledFlights,
  delayedFlights,
  cancelledFlights,
  loading,
}: FlightStatusPanelProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [grown, setGrown] = useState(reducedMotion);

  useEffect(() => {
    if (reducedMotion) {
      setGrown(true);
      return;
    }
    if (loading || statusBreakdown.length === 0) {
      setGrown(false);
      return;
    }
    const raf = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(raf);
  }, [loading, statusBreakdown.length, reducedMotion]);

  const maxCount = Math.max(1, ...statusBreakdown.map((s) => s.count));

  return (
    <section
      aria-label="Flight Status Overview and Summary"
      className="rounded-2xl border border-slate-200/85 bg-white dark:border-slate-800 dark:bg-[#111722]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Slim Horizontal Bar Chart with Riding Airplanes */}
        <div className="p-6 lg:col-span-8">
          <div className="mb-6 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-medium text-slate-900 dark:text-slate-100">Flight Status Overview</h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Distribution across FlightTable records
              </p>
            </div>
            <Link
              to="/flights"
              className="rounded-lg px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-500/10 whitespace-nowrap"
            >
              View all flights
            </Link>
          </div>

          {loading ? (
            <AviationLoader label="Loading flight distribution..." />
          ) : statusBreakdown.length === 0 ? (
            <div className="flex h-48 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              No flight records available.
            </div>
          ) : (
            <div className="space-y-4">
              {statusBreakdown.map((item, idx) => {
                const ratio = Math.max(0.06, item.count / maxCount);
                const pct = Math.round(ratio * 100);
                const barBg = STATUS_BAR_COLOR[item.status] ?? 'bg-blue-700 dark:bg-blue-500';
                const planeColor = STATUS_PLANE_TEXT[item.status] ?? 'text-blue-700 dark:text-blue-400';
                const delayMs = reducedMotion ? 0 : idx * 65;

                return (
                  <div key={item.status} className="grid grid-cols-[100px_1fr_36px] items-center gap-3 sm:grid-cols-[112px_1fr_44px]">
                    <span className="truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                      {item.status}
                    </span>

                    <div className="relative flex h-5 items-center pr-3">
                      <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800/90">
                        <div
                          className={`h-full w-full rounded-full ${barBg}`}
                          style={{
                            transformOrigin: 'left center',
                            transform: `scaleX(${grown ? ratio : 0})`,
                            transition: reducedMotion
                              ? 'none'
                              : `transform 680ms cubic-bezier(0.16, 1, 0.3, 1) ${delayMs}ms`,
                          }}
                        />
                      </div>
                      <div
                        className="pointer-events-none absolute inset-y-0 left-0 right-3 flex items-center"
                        style={{
                          transform: `translateX(${grown ? pct : 0}%)`,
                          transition: reducedMotion
                            ? 'none'
                            : `transform 680ms cubic-bezier(0.16, 1, 0.3, 1) ${delayMs}ms`,
                        }}
                      >
                        <span className={`-translate-x-1/2 ${planeColor}`}>
                          <AirplaneGlyph size={12} />
                        </span>
                      </div>
                    </div>

                    <span className="text-right font-mono text-sm font-light tabular-nums text-slate-900 dark:text-slate-100">
                      {item.count}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Integrated Status Summary & Quick Actions */}
        <div className="flex flex-col justify-between border-t border-slate-200/80 p-6 dark:border-slate-800 lg:col-span-4 lg:border-l lg:border-t-0">
          <div>
            <h3 className="text-base font-medium text-slate-900 dark:text-slate-100">Status Summary</h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Operational queue breakdown
            </p>

            <dl className="mt-5 divide-y divide-slate-200/75 dark:divide-slate-800">
              <div className="flex items-center justify-between py-2.5 text-sm">
                <dt className="text-slate-600 dark:text-slate-400">Scheduled Flights</dt>
                <dd className="font-mono text-base font-light tabular-nums text-slate-900 dark:text-slate-100">
                  {scheduledFlights}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5 text-sm">
                <dt className="text-slate-600 dark:text-slate-400">Delayed Flights</dt>
                <dd className="font-mono text-base font-light tabular-nums text-amber-600 dark:text-amber-400">
                  {delayedFlights}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5 text-sm">
                <dt className="text-slate-600 dark:text-slate-400">Cancelled Flights</dt>
                <dd className="font-mono text-base font-light tabular-nums text-red-600 dark:text-red-400">
                  {cancelledFlights}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 space-y-2.5 pt-2">
            <Link
              to="/bookings"
              className="block w-full rounded-xl bg-blue-700 px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Manage Bookings
            </Link>
            <Link
              to="/checkin-boarding"
              className="block w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-center text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-transparent dark:text-slate-200 dark:hover:bg-slate-800/60"
            >
              Check-in & Boarding Desk
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

interface RouteProgressTrackProps {
  departure: string;
  destination: string;
  status: string;
}

/**
 * Mini route progress track (MNL ··✈·· NRT) reflecting flight status without covering text.
 */
export function RouteProgressTrack({ departure, destination, status }: RouteProgressTrackProps) {
  const reducedMotion = usePrefersReducedMotion();
  const isCancelled = status === 'Cancelled';
  const isDelayed = status === 'Delayed';
  const isBoarding = status === 'Boarding';
  const isMoving = status === 'Departed' || status === 'In Flight';
  const isArrived = status === 'Arrived';

  const toneClass = isCancelled
    ? 'text-slate-400 dark:text-slate-600 opacity-50'
    : isDelayed
      ? 'text-amber-600 dark:text-amber-400'
      : isBoarding
        ? 'text-sky-600 dark:text-sky-400'
        : isArrived || isMoving
          ? 'text-emerald-600 dark:text-emerald-400'
          : 'text-blue-700 dark:text-blue-400';

  const staticOffsetClass = isArrived
    ? 'translate-x-[82%]'
    : isCancelled
      ? 'translate-x-[12%]'
      : isBoarding
        ? 'translate-x-[22%]'
        : isDelayed
          ? 'translate-x-[15%]'
          : isMoving
            ? 'translate-x-[54%]'
            : 'translate-x-[10%]';

  return (
    <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300" aria-label={`${departure} to ${destination} (${status})`}>
      <span className="font-mono text-xs font-medium shrink-0">{departure}</span>

      <div className="relative flex h-4 w-20 shrink-0 items-center sm:w-24" aria-hidden="true">
        <div
          className={`w-full border-t border-dotted ${
            isCancelled
              ? 'border-slate-300 dark:border-slate-700'
              : isDelayed
                ? 'border-amber-400/70 dark:border-amber-500/50'
                : 'border-slate-300 dark:border-slate-600'
          }`}
        />

        {isMoving && !reducedMotion ? (
          <div className="pointer-events-none absolute inset-y-0 left-1 right-3 flex items-center">
            <div className="w-full animate-aero-glide">
              <span className={`inline-flex ${toneClass}`}>
                <AirplaneGlyph size={11} />
              </span>
            </div>
          </div>
        ) : (
          <div className="pointer-events-none absolute inset-y-0 left-0 right-2 flex items-center">
            <div className={`w-full ${staticOffsetClass}`}>
              <span
                className={`inline-flex ${toneClass} ${
                  !reducedMotion && (isBoarding || isDelayed) ? 'animate-aero-pulse' : ''
                }`}
              >
                <AirplaneGlyph size={11} />
              </span>
            </div>
          </div>
        )}
      </div>

      <span className="font-mono text-xs font-medium shrink-0">{destination}</span>
    </div>
  );
}
