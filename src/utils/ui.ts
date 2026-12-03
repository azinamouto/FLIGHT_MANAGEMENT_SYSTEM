export const UI = {
  pageShell: 'flex flex-1 flex-col bg-[#F7F8FA] dark:bg-[#0B0F17]',
  filterCard:
    'rounded-2xl border border-slate-200/85 bg-white p-4 dark:border-slate-800 dark:bg-[#111722]',
  panelCard:
    'overflow-hidden rounded-2xl border border-slate-200/85 bg-white dark:border-slate-800 dark:bg-[#111722]',
  input:
    'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700/90 dark:bg-[#0D131D] dark:text-slate-100 dark:placeholder:text-slate-500',
  searchInput:
    'w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700/90 dark:bg-[#0D131D] dark:text-slate-100 dark:placeholder:text-slate-500',
  select:
    'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700/90 dark:bg-[#0D131D] dark:text-slate-200',
  filterSelect:
    'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700/90 dark:bg-[#0D131D] dark:text-slate-200',
  inlineSelect:
    'rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 dark:border-slate-700 dark:bg-[#0D131D] dark:text-slate-200',
  primaryBtn:
    'inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500 whitespace-nowrap shrink-0',
  secondaryBtn:
    'rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-transparent dark:text-slate-200 dark:hover:bg-slate-800/60',
  iconBtn:
    'inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100',
  editBtn:
    'inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-blue-400',
  deleteBtn:
    'inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400',
  label: 'mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300',
  errorBanner:
    'rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300',
  modalFooter:
    'flex justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800',
  tablist:
    'inline-flex rounded-xl border border-slate-200/85 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-[#111722]',
  tabBtn: (active: boolean) =>
    `rounded-lg px-4 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
      active
        ? 'bg-white text-slate-900 dark:bg-slate-800 dark:text-slate-100'
        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
    }`,
} as const;
