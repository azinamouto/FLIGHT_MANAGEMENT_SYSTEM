import { useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Briefcase,
  Building2,
  ClipboardCheck,
  CreditCard,
  DoorOpen,
  FileText,
  LayoutDashboard,
  Luggage,
  MapPin,
  Menu,
  Moon,
  Plane,
  PlaneTakeoff,
  Sun,
  Ticket,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    heading: 'Overview',
    items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    heading: 'Flight Operations',
    items: [
      { to: '/flights', label: 'Flights', icon: PlaneTakeoff },
      { to: '/airlines', label: 'Airlines', icon: Building2 },
      { to: '/aircraft', label: 'Aircraft', icon: Plane },
      { to: '/airports', label: 'Airports', icon: MapPin },
      { to: '/terminals-gates', label: 'Terminals & Gates', icon: DoorOpen },
    ],
  },
  {
    heading: 'Passenger Management',
    items: [
      { to: '/passengers', label: 'Passengers', icon: Users },
      { to: '/bookings', label: 'Bookings', icon: Briefcase },
      { to: '/tickets', label: 'Tickets', icon: Ticket },
      { to: '/baggage', label: 'Baggage', icon: Luggage },
      { to: '/checkin-boarding', label: 'Check-in & Boarding', icon: ClipboardCheck },
    ],
  },
  {
    heading: 'Personnel',
    items: [
      { to: '/crew', label: 'Crew Members', icon: UserCheck },
      { to: '/flight-assignments', label: 'Flight Assignments', icon: FileText },
    ],
  },
  {
    heading: 'Finance',
    items: [{ to: '/payments', label: 'Payments', icon: CreditCard }],
  },
  {
    heading: 'Reports',
    items: [
      { to: '/reports/flights', label: 'Flight Reports', icon: BarChart3 },
      { to: '/reports/passengers', label: 'Passenger Reports', icon: Users },
      { to: '/reports/payments', label: 'Payment Reports', icon: CreditCard },
    ],
  },
];

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopExpanded, setDesktopExpanded] = useState(false);
  const location = useLocation();
  const reducedMotion = usePrefersReducedMotion();

  const renderSidebarContent = (expanded: boolean, isMobile = false) => (
    <div className="flex h-full flex-col bg-white dark:bg-[#0F141E]">
      {/* Brand Row */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200/80 px-3 dark:border-slate-800">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white dark:bg-blue-600">
            <Plane className="h-[18px] w-[18px]" strokeWidth={1.5} />
          </div>
          <div
            className={`min-w-0 transition-opacity duration-150 ${
              expanded || isMobile ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          >
            <span className="block truncate text-sm font-medium tracking-tight text-slate-900 dark:text-slate-100">
              AeroOps FMS
            </span>
            <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
              Flight Operations
            </span>
          </div>
        </div>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" strokeWidth={1.5} />
          </button>
        )}
      </div>

      {/* Navigation List */}
      <nav
        className="flex-1 space-y-3 overflow-x-hidden overflow-y-auto px-3 py-3"
        aria-label="Primary Navigation"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.heading}>
            <p
              className={`px-2.5 pb-1 text-[11px] font-medium text-slate-400 transition-opacity duration-150 dark:text-slate-500 ${
                expanded || isMobile ? 'opacity-100' : 'sr-only'
              }`}
            >
              {group.heading}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === '/'}
                      title={expanded || isMobile ? undefined : item.label}
                      aria-label={item.label}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex h-9 items-center gap-3 rounded-xl px-2.5 text-[13px] whitespace-nowrap ${
                          isActive
                            ? 'bg-blue-50 font-medium text-blue-700 ring-1 ring-inset ring-blue-700/10 dark:bg-blue-500/10 dark:text-blue-400 dark:ring-blue-500/20'
                            : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                        }`
                      }
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.5} />
                      <span
                        className={`truncate transition-opacity duration-150 ${
                          expanded || isMobile ? 'opacity-100' : 'opacity-0'
                        }`}
                      >
                        {item.label}
                      </span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Quiet Schema Label */}
      <div className="border-t border-slate-200/80 px-4 py-2.5 text-[11px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
        <span
          className={`block truncate transition-opacity duration-150 ${
            expanded || isMobile ? 'opacity-100' : 'opacity-0'
          }`}
        >
          15-table relational schema
        </span>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100 lg:flex">
      {/* Desktop Icon-Only Sidebar that Expands on Hover / Keyboard Focus */}
      <aside
        onMouseEnter={() => setDesktopExpanded(true)}
        onMouseLeave={() => setDesktopExpanded(false)}
        onFocusCapture={() => setDesktopExpanded(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setDesktopExpanded(false);
          }
        }}
        className={`hidden overflow-hidden border-r border-slate-200/85 bg-white transition-[width] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] dark:border-slate-800 dark:bg-[#0F141E] lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block ${
          desktopExpanded ? 'lg:w-64' : 'lg:w-16'
        }`}
      >
        {renderSidebarContent(desktopExpanded, false)}
      </aside>

      {/* Responsive Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <motion.div
              initial={reducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reducedMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] dark:bg-black/65"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <motion.aside
              initial={reducedMotion ? false : { x: '-100%' }}
              animate={{ x: 0 }}
              exit={reducedMotion ? undefined : { x: '-100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-50 w-72 max-w-[85vw] border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F141E]"
            >
              {renderSidebarContent(true, true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area offset cleanly for the 64px collapsed rail */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-16">
        <motion.div
          key={location.pathname}
          initial={reducedMotion ? false : { opacity: 0.9, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-1 flex-col"
        >
          <Outlet context={{ openMobileMenu: () => setMobileOpen(true) }} />
        </motion.div>
      </div>
    </div>
  );
}

interface PageHeaderProps {
  title: string;
  section?: string;
  action?: ReactNode;
  onOpenMobileMenu: () => void;
}

export function PageHeader({ title, section, action, onOpenMobileMenu }: PageHeaderProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/85 bg-white/95 px-4 backdrop-blur-xs dark:border-slate-800 dark:bg-[#0B0F17]/95 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800/60 lg:hidden"
        >
          <Menu className="h-5 w-5" strokeWidth={1.5} />
        </button>
        <div className="min-w-0">
          {section && (
            <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500">{section}</p>
          )}
          <h1 className="truncate text-base font-medium tracking-tight text-slate-900 dark:text-slate-100 sm:text-lg">
            {title}
          </h1>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-[#111722] dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-slate-100"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4" strokeWidth={1.5} />
          ) : (
            <Moon className="h-4 w-4" strokeWidth={1.5} />
          )}
        </button>
        {action}
      </div>
    </header>
  );
}
