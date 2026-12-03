import { getStatusTone } from '../utils/formatters';

interface StatusBadgeProps {
  status: string;
}

const TONE_CLASSES: Record<'green' | 'amber' | 'red' | 'neutral', string> = {
  green:
    'bg-emerald-50/90 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/25',
  amber:
    'bg-amber-50/90 text-amber-700 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-500/25',
  red: 'bg-red-50/90 text-red-700 ring-1 ring-inset ring-red-600/20 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-500/25',
  neutral:
    'bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-500/15 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const tone = getStatusTone(status);
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-md px-2.5 py-0.5 text-xs font-medium ${TONE_CLASSES[tone]}`}
    >
      {status}
    </span>
  );
}
