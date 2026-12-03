import type { ReactNode } from 'react';
import { AviationLoader } from './AviationVisuals';

export interface Column<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  render: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  rowKey: (row: T) => string | number;
  loading?: boolean;
  error?: string | null;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  loading = false,
  error = null,
  emptyTitle = 'No records found',
  emptyDescription = 'Add a new record or adjust your search and filters.',
  emptyAction,
}: DataTableProps<T>) {
  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
        {error}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="overflow-hidden rounded-2xl border border-slate-200/85 bg-white py-8 dark:border-slate-800 dark:bg-[#111722]">
        <AviationLoader label="Fetching records..." />
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200/85 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-[#111722]">
        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{emptyTitle}</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{emptyDescription}</p>
        {emptyAction && <div className="mt-4">{emptyAction}</div>}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200/85 bg-white dark:border-slate-800 dark:bg-[#111722]">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200/85 bg-slate-50/70 dark:border-slate-800 dark:bg-[#0D131D]">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`whitespace-nowrap px-4 py-3 text-xs font-medium text-slate-500 dark:text-slate-400 ${
                  col.align === 'right' ? 'text-right' : 'text-left'
                }`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200/75 dark:divide-slate-800/80">
          {data.map((row) => (
            <tr key={rowKey(row)} className="transition-colors duration-150 hover:bg-slate-50/80 dark:hover:bg-slate-800/35">
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-4 py-3 text-slate-700 dark:text-slate-300 ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
