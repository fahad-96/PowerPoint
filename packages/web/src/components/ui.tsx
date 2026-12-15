'use client';

import React, { ButtonHTMLAttributes, forwardRef, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, AlertTriangle, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Info, Loader2, Search, SlidersHorizontal, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant; size?: 'sm' | 'md' | 'lg' | 'icon'; loading?: boolean; leftIcon?: ReactNode; rightIcon?: ReactNode;
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ className, variant = 'primary', size = 'md', loading, leftIcon, rightIcon, children, disabled, type = 'button', ...props }, ref) {
  const variants: Record<ButtonVariant, string> = {
    primary: 'bg-gold-gradient text-[#211804] border border-[#c79a22]/40 shadow-gold hover:brightness-105 hover:-translate-y-px active:translate-y-0',
    secondary: 'bg-raised text-[var(--text)] border border-line hover:border-gold/60 hover:bg-gold/10',
    outline: 'bg-transparent text-[var(--text)] border border-gold/55 hover:bg-gold/10 hover:border-gold',
    ghost: 'bg-transparent text-[var(--muted)] border border-transparent hover:bg-gold/10 hover:text-[var(--text)]',
    danger: 'bg-red-600 text-white border border-red-600 hover:bg-red-700 shadow-sm',
    success: 'bg-emerald-600 text-white border border-emerald-600 hover:bg-emerald-700 shadow-sm',
  };
  const sizes = { sm: 'h-8 px-3 text-xs rounded-lg gap-1.5', md: 'h-10 px-4 text-sm rounded-xl gap-2', lg: 'h-12 px-6 text-sm rounded-xl gap-2', icon: 'h-10 w-10 rounded-xl' };
  return <button ref={ref} type={type} disabled={disabled || loading} className={cn('inline-flex shrink-0 items-center justify-center font-semibold transition-all duration-200 focus-ring disabled:pointer-events-none disabled:opacity-50', variants[variant], sizes[size], className)} {...props}>
    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : leftIcon}{children}{!loading && rightIcon}
  </button>;
});

interface FieldBase { label?: string; error?: string; hint?: string; containerClassName?: string; required?: boolean }
export interface InputProps extends InputHTMLAttributes<HTMLInputElement>, FieldBase { leftIcon?: ReactNode; rightElement?: ReactNode }
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ label, error, hint, containerClassName, className, leftIcon, rightElement, required, id, ...props }, ref) {
  const generated = useId(); const inputId = id || generated;
  return <div className={cn('min-w-0 w-full', containerClassName)}>
    {label && <label htmlFor={inputId} className="mb-1.5 block text-xs font-semibold text-[var(--text)]">{label}{required && <span className="ml-1 text-red-500">*</span>}</label>}
    <div className="relative">
      {leftIcon && <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[var(--muted)]">{leftIcon}</span>}
      <input ref={ref} id={inputId} required={required} aria-invalid={!!error} aria-describedby={error ? `${inputId}-error` : undefined} className={cn('block h-10 min-w-0 max-w-full box-border w-full rounded-xl border bg-surface px-3 text-sm text-[var(--text)] placeholder:text-[var(--muted)]/70 focus-ring disabled:cursor-not-allowed disabled:opacity-60', leftIcon && 'pl-9', rightElement && 'pr-10', error ? 'border-red-500 focus:ring-red-500/25' : 'border-line', className)} {...props} />
      {rightElement && <span className="absolute inset-y-0 right-2 flex items-center">{rightElement}</span>}
    </div>
    {error ? <p id={`${inputId}-error`} className="mt-1.5 flex items-center gap-1 text-xs text-red-500"><AlertCircle className="h-3 w-3 shrink-0" />{error}</p> : hint && <p className="mt-1.5 text-xs text-[var(--muted)]">{hint}</p>}
  </div>;
});
export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement>, FieldBase { options?: Array<{ value: string | number; label: string; disabled?: boolean }> }
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select({ label, error, hint, containerClassName, className, options, children, required, id, ...props }, ref) {
  const generated = useId(); const selectId = id || generated;
  return <div className={cn('min-w-0 w-full', containerClassName)}>
    {label && <label htmlFor={selectId} className="mb-1.5 block text-xs font-semibold">{label}{required && <span className="ml-1 text-red-500">*</span>}</label>}
    <div className="relative">
      <select ref={ref} id={selectId} required={required} aria-invalid={!!error} aria-describedby={error ? `${selectId}-error` : undefined} className={cn('h-10 w-full appearance-none rounded-xl border bg-surface px-3 pr-9 text-sm text-[var(--text)] focus-ring disabled:opacity-60', error ? 'border-red-500' : 'border-line', className)} {...props}>
        {options?.map((option) => <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>)}{children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-[var(--muted)]" />
    </div>
    {error ? <p id={`${selectId}-error`} className="mt-1.5 flex items-center gap-1 text-xs text-red-500"><AlertCircle className="h-3 w-3" />{error}</p> : hint && <p className="mt-1.5 text-xs text-[var(--muted)]">{hint}</p>}
  </div>;
});
export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, FieldBase {}
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ label, error, hint, containerClassName, className, required, id, ...props }, ref) {
  const generated = useId(); const inputId = id || generated;
  return <div className={cn('w-full', containerClassName)}>
    {label && <label htmlFor={inputId} className="mb-1.5 block text-xs font-semibold">{label}{required && <span className="ml-1 text-red-500">*</span>}</label>}
    <textarea ref={ref} id={inputId} required={required} aria-invalid={!!error} aria-describedby={error ? `${inputId}-error` : undefined} className={cn('min-h-24 w-full resize-y rounded-xl border bg-surface px-3 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)]/70 focus-ring', error ? 'border-red-500' : 'border-line', className)} {...props} />
    {error ? <p id={`${inputId}-error`} className="mt-1.5 text-xs text-red-500">{error}</p> : hint && <p className="mt-1.5 text-xs text-[var(--muted)]">{hint}</p>}
  </div>;
});

export function Card({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) { return <div className={cn('surface card-hover rounded-2xl', className)} {...props}>{children}</div>; }
export function CardHeader({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) { return <div className={cn('flex items-start justify-between gap-4 border-b border-line px-5 py-4', className)} {...props}>{children}</div>; }
export function CardTitle({ className, children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) { return <h3 className={cn('text-sm font-bold tracking-tight', className)} {...props}>{children}</h3>; }
export function CardContent({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) { return <div className={cn('p-5', className)} {...props}>{children}</div>; }
export function CardFooter({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) { return <div className={cn('flex items-center justify-end gap-3 border-t border-line px-5 py-4', className)} {...props}>{children}</div>; }

export type BadgeVariant = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info';
export function Badge({ children, variant = 'default', className, dot = false }: { children: ReactNode; variant?: BadgeVariant; className?: string; dot?: boolean }) {
  const variants = { default: 'bg-raised text-[var(--muted)] border-line', primary: 'bg-gold/15 text-[#8b6710] dark:text-gold border-gold/25', success: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25', warning: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25', danger: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/25', info: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/25' };
  return <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider', variants[variant], className)}>{dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}{children}</span>;
}

export interface TableColumn<T> { key: string; header: ReactNode; cell: (row: T, index: number) => ReactNode; className?: string; headerClassName?: string }
export function FilterPopover({ children, label = 'Filters', activeCount = 0 }: { children: ReactNode; label?: string; activeCount?: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
    const closeEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', closeOutside); document.addEventListener('keydown', closeEscape);
    return () => { document.removeEventListener('pointerdown', closeOutside); document.removeEventListener('keydown', closeEscape); };
  }, [open]);
  return <div ref={ref} className="relative z-20 shrink-0">
    <button type="button" aria-label={label} aria-expanded={open} onClick={() => setOpen((value) => !value)} className="mobile-filter-trigger inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-line bg-card px-3 text-[var(--text-secondary)] transition hover:border-gold/50 hover:text-gold">
      <SlidersHorizontal className="h-4 w-4" /><span className="hidden text-xs font-semibold sm:inline">{label}</span>{activeCount > 0 && <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[9px] font-bold text-[#211804]">{activeCount}</span>}
    </button>
    {open && <div className="mobile-filter-popover absolute right-0 top-full z-50 mt-2 grid w-[min(19rem,calc(100vw-2rem))] gap-3 rounded-2xl border border-line bg-card p-4 shadow-xl">{children}<Button size="sm" variant="secondary" onClick={() => setOpen(false)}>Done</Button></div>}
  </div>;
}
export function Table<T>({ columns, data, keyExtractor, loading = false, empty, minWidth = 760, onRowClick, skeletonRows = 6, selectedKeys, onSelectionChange, mobilePriority }: { columns: TableColumn<T>[]; data: T[]; keyExtractor: (row: T) => string; loading?: boolean; empty?: ReactNode; minWidth?: number; onRowClick?: (row: T) => void; skeletonRows?: number; selectedKeys?: string[]; onSelectionChange?: (keys: string[]) => void; mobilePriority?: string[] }) {
  const [selectionMode, setSelectionMode] = useState(false);
  const [expandedDesktop, setExpandedDesktop] = useState<string[]>([]);
  const canSelect = !!selectedKeys && !!onSelectionChange;
  const selectable = canSelect && selectionMode;
  const pageKeys = data.map(keyExtractor);
  const selectedOnPage = pageKeys.filter((key) => selectedKeys?.includes(key));
  const allSelected = pageKeys.length > 0 && selectedOnPage.length === pageKeys.length;
  const actionColumns = columns.filter((column) => !column.header || (typeof column.header === 'string' && !column.header.trim()));
  const detailColumns = columns.filter((column) => column !== columns[0] && !actionColumns.includes(column));
  const keyRank = (key: string) => ['status', 'total', 'amount', 'balance', 'stock', 'selling', 'payment', 'date'].indexOf(key);
  const rankedDesktopSummary = detailColumns.filter((column) => keyRank(column.key) >= 0).sort((a, b) => keyRank(a.key) - keyRank(b.key));
  const desktopSummaryColumns = [...new Set([columns[0], ...(rankedDesktopSummary.length ? rankedDesktopSummary.slice(0, 2) : detailColumns.slice(0, 1)), ...actionColumns].filter(Boolean))] as TableColumn<T>[];
  const hiddenDesktopColumns = columns.filter((column) => !desktopSummaryColumns.includes(column));
  const toggleDesktopDetails = (key: string) => setExpandedDesktop((current) => current.includes(key) ? current.filter((value) => value !== key) : [...current, key]);
  const orderedMobileColumns = mobilePriority?.length ? [...detailColumns].sort((a, b) => {
    const rank = (key: string) => { const priority = mobilePriority.indexOf(key); return priority < 0 ? mobilePriority.length + detailColumns.findIndex((column) => column.key === key) : priority; };
    return rank(a.key) - rank(b.key);
  }) : detailColumns;
  const toggleAll = () => onSelectionChange?.(allSelected ? selectedKeys!.filter((key) => !pageKeys.includes(key)) : [...new Set([...selectedKeys!, ...pageKeys])]);
  return <div className="w-full">
    {canSelect && <div className="flex items-center justify-between border-b border-line px-3 py-1.5"><span className="text-[10px] text-[var(--muted)]">{selectionMode ? `${selectedOnPage.length} selected on this page` : ''}</span><div className="flex items-center gap-1.5">{selectionMode && <Button size="sm" variant="ghost" className="md:hidden" onClick={toggleAll}>{allSelected ? 'Clear page' : 'Select all'}</Button>}<Button size="sm" variant="ghost" onClick={() => { if (selectionMode) onSelectionChange?.([]); setSelectionMode((value) => !value); }}>{selectionMode ? 'Done' : 'Select'}</Button></div></div>}
    <div className="mobile-record-list md:hidden">
      {loading ? <div className="space-y-3">{Array.from({ length: Math.min(skeletonRows, 5) }).map((_, index) => <div key={index} className="rounded-2xl border border-line bg-card p-4"><Skeleton className="h-5 w-2/3" /><Skeleton className="mt-4 h-4 w-full" /><Skeleton className="mt-2 h-4 w-1/2" /></div>)}</div>
        : data.length ? <div className="space-y-3">{data.map((row, index) => {
          const key = keyExtractor(row), selected = selectedKeys?.includes(key) || false;
          return <article key={key} role={onRowClick ? 'button' : undefined} tabIndex={onRowClick ? 0 : undefined} onClick={onRowClick ? () => onRowClick(row) : undefined} onKeyDown={onRowClick ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onRowClick(row); } } : undefined} className={cn('mobile-record-card relative rounded-2xl border border-line bg-card p-4 shadow-sm', onRowClick && 'cursor-pointer', selected && 'border-gold/60 bg-gold/5')}>
            <div className="flex min-w-0 items-start gap-3"><div className="min-w-0 flex-1 text-sm font-semibold">{columns[0]?.cell(row, index)}</div>{selectable && <input type="checkbox" aria-label={`Select row ${key}`} checked={selected} onClick={(event) => event.stopPropagation()} onChange={() => onSelectionChange!(selected ? selectedKeys!.filter((value) => value !== key) : [...selectedKeys!, key])} className="mt-1 h-5 w-5 shrink-0 accent-amber-500" />}</div>
            {!!actionColumns.length && <div className="mobile-record-actions flex items-center gap-1">{actionColumns.map((column) => <div key={column.key} onClick={(event) => event.stopPropagation()}>{column.cell(row, index)}</div>)}</div>}
            {!!orderedMobileColumns.length && <div className="mt-3 border-t border-line/70 pt-3"><dl className="grid grid-cols-2 gap-x-4 gap-y-3">{orderedMobileColumns.slice(0, 2).map((column) => <div key={column.key} className="min-w-0 break-words"><dt className="mb-1 text-[9px] font-bold uppercase tracking-[.12em] text-[var(--muted)]">{column.header || 'Details'}</dt><dd className={cn('min-w-0 text-xs text-[var(--text)]', column.className)}>{column.cell(row, index)}</dd></div>)}</dl>
              {orderedMobileColumns.length > 2 && <details className="mobile-record-more" onClick={(event) => event.stopPropagation()}><summary>Show details <span className="font-normal text-[var(--muted)]">({orderedMobileColumns.length - 2})</span></summary><dl className="grid grid-cols-2 gap-x-4 gap-y-3">{orderedMobileColumns.slice(2).map((column) => <div key={column.key} className="min-w-0 break-words"><dt className="mb-1 text-[9px] font-bold uppercase tracking-[.12em] text-[var(--muted)]">{column.header || 'Details'}</dt><dd className={cn('min-w-0 text-xs text-[var(--text)]', column.className)}>{column.cell(row, index)}</dd></div>)}</dl></details>}
            </div>}
          </article>;
        })}</div> : <div className="rounded-2xl border border-dashed border-line bg-card/60 px-4 py-8 text-center">{empty || <EmptyState compact />}</div>}
    </div>
    <div className="hidden w-full overflow-x-auto md:block">
      <table className="w-full border-collapse whitespace-nowrap text-left text-sm" style={{ minWidth: hiddenDesktopColumns.length ? Math.min(minWidth, 820) : minWidth }}>
        <thead><tr className="border-b border-line bg-raised/55">{selectable && <th className="px-3 py-3"><label className="flex items-center gap-1.5 text-[9px] font-semibold text-[var(--muted)]"><input type="checkbox" aria-label="Select all rows on this page" checked={allSelected} onChange={toggleAll} className="h-4 w-4 accent-amber-500" />All</label></th>}{desktopSummaryColumns.map((column) => <th key={column.key} className={cn('whitespace-nowrap px-4 py-3 text-[10px] font-bold uppercase tracking-[.12em] text-[var(--muted)]', column.headerClassName)}>{column.header}</th>)}{hiddenDesktopColumns.length > 0 && <th className="w-12 px-2 py-3" aria-label="Expand row details" />}</tr></thead>
        <tbody className="divide-y divide-line">
          {loading ? Array.from({ length: skeletonRows }).map((_, row) => <tr key={row}>{selectable && <td className="px-3 py-4"><Skeleton className="h-4 w-4" /></td>}{desktopSummaryColumns.map((column) => <td key={column.key} className="px-4 py-4"><Skeleton className="h-4 w-4/5" /></td>)}{hiddenDesktopColumns.length > 0 && <td />}</tr>) : data.length ? data.map((row, index) => {
            const key = keyExtractor(row), expanded = expandedDesktop.includes(key);
            return <React.Fragment key={key}><tr onClick={() => onRowClick?.(row)} className={cn('table-row', onRowClick && 'cursor-pointer', selectedKeys?.includes(key) && 'bg-gold/5')}>
              {selectable && <td className="px-3 py-3.5" onClick={(event) => event.stopPropagation()}><input type="checkbox" aria-label={'Select row ' + key} checked={selectedKeys!.includes(key)} onChange={() => onSelectionChange!(selectedKeys!.includes(key) ? selectedKeys!.filter((value) => value !== key) : [...selectedKeys!, key])} className="h-4 w-4 accent-amber-500" /></td>}
              {desktopSummaryColumns.map((column) => <td key={column.key} className={cn('px-4 py-3.5 align-middle', column.className)}>{column.cell(row, index)}</td>)}
              {hiddenDesktopColumns.length > 0 && <td className="px-2 py-2" onClick={(event) => event.stopPropagation()}><button type="button" aria-label={expanded ? 'Hide row details' : 'Show row details'} aria-expanded={expanded} onClick={() => toggleDesktopDetails(key)} className="rounded-lg px-2 py-1 text-xs font-semibold text-gold hover:bg-gold/10">{expanded ? 'Less' : 'More'}</button></td>}
            </tr>{expanded && hiddenDesktopColumns.length > 0 && <tr className="bg-raised/30"><td colSpan={desktopSummaryColumns.length + (selectable ? 2 : 1)} className="px-5 py-4"><dl className="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4">{hiddenDesktopColumns.map((column) => <div key={column.key} className="min-w-0 whitespace-normal"><dt className="mb-1 text-[9px] font-bold uppercase tracking-[.12em] text-[var(--muted)]">{column.header || 'Details'}</dt><dd className={cn('min-w-0 text-xs text-[var(--text)]', column.className)}>{column.cell(row, index)}</dd></div>)}</dl></td></tr>}</React.Fragment>;
          }) : <tr><td colSpan={desktopSummaryColumns.length + (selectable ? 1 : 0) + (hiddenDesktopColumns.length ? 1 : 0)}>{empty || <EmptyState compact />}</td></tr>}
        </tbody>
      </table>
    </div>
  </div>;
}

export function BulkActionBar({ count, onClear, children }: { count: number; onClear: () => void; children: ReactNode }) {
  if (!count) return null;
  return <div className="flex flex-col gap-3 border-b border-line bg-gold/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs font-semibold">{count} selected on this page</p><div className="flex flex-wrap items-center gap-2">{children}<Button size="sm" variant="ghost" onClick={onClear}>Clear selection</Button></div></div>;
}

export function Modal({ open, onClose, title, description, children, footer, size = 'md' }: { open: boolean; onClose: () => void; title: ReactNode; description?: string; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl' | 'full' }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose); closeRef.current = onClose;
  const [portalReady, setPortalReady] = useState(false);
  const titleId = useId(), descriptionId = useId();
  useEffect(() => { setPortalReady(true); }, []);
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    const frame = requestAnimationFrame(() => dialogRef.current?.focus());
    const listener = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); closeRef.current(); return; }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter((element) => element.offsetParent !== null);
      if (!focusable.length) { event.preventDefault(); dialogRef.current.focus(); return; }
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', listener);
    return () => {
      cancelAnimationFrame(frame); document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', listener); previousFocus?.focus();
    };
  }, [open]);
  const sizes = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl', full: 'max-w-[95vw]' };
  return portalReady ? createPortal(<AnimatePresence>{open && <motion.div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
    <button tabIndex={-1} aria-hidden="true" className="absolute inset-0 cursor-default bg-black/65 backdrop-blur-sm" onClick={onClose} />
    <motion.div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined} className={cn('relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-2xl border border-gold/25 bg-surface shadow-2xl outline-none', sizes[size])} initial={{ opacity: 0, y: 20, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: .98 }} transition={{ duration: .22, ease: 'easeOut' }}>
      <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4"><div><h2 id={titleId} className="display-title text-xl">{title}</h2>{description && <p id={descriptionId} className="mt-1 text-xs text-[var(--muted)]">{description}</p>}</div><Button variant="ghost" size="icon" className="-mr-2 -mt-2 h-9 w-9" onClick={onClose} aria-label="Close"><X className="h-4 w-4" /></Button></div>
      <div className="overflow-y-auto p-5">{children}</div>{footer && <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line bg-raised/30 px-5 py-4">{footer}</div>}
    </motion.div>
  </motion.div>}</AnimatePresence>, document.body) : null;
}

export interface DropdownItem { label: string; icon?: ReactNode; onClick?: () => void; danger?: boolean; disabled?: boolean; hidden?: boolean }
export function DropdownMenu({ trigger, items, align = 'right', label = 'Actions' }: { trigger: ReactNode; items: DropdownItem[]; align?: 'left' | 'right'; label?: string }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const updatePosition = useCallback(() => {
    const anchor = triggerRef.current?.getBoundingClientRect();
    if (!anchor) return;
    const menu = menuRef.current?.getBoundingClientRect();
    const menuWidth = menu?.width || 176;
    const menuHeight = menu?.height || Math.min(items.filter((item) => !item.hidden).length * 36 + 12, window.innerHeight - 16);
    let top = anchor.bottom + 6;
    if (top + menuHeight > window.innerHeight - 8) top = Math.max(8, anchor.top - menuHeight - 6);
    let left = align === 'right' ? anchor.right - menuWidth : anchor.left;
    left = Math.max(8, Math.min(left, window.innerWidth - menuWidth - 8));
    setPosition({ top, left });
  }, [align, items]);
  useEffect(() => {
    const close = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!ref.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    };
    const keyboard = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', keyboard);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', keyboard); };
  }, []);
  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => { window.removeEventListener('resize', updatePosition); window.removeEventListener('scroll', updatePosition, true); };
  }, [open, updatePosition]);
  return <div className="relative inline-flex" ref={ref}><button ref={triggerRef} type="button" aria-label={label} aria-expanded={open} onClick={(event) => { event.stopPropagation(); setOpen((value) => !value); }} className="inline-flex">{trigger}</button>{typeof document !== 'undefined' && createPortal(<AnimatePresence>{open && <motion.div ref={menuRef} style={{ top: position.top, left: position.left }} initial={{ opacity: 0, y: -5, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -5, scale: .98 }} transition={{ duration: .15 }} className="fixed z-[1100] min-w-44 overflow-hidden rounded-xl border border-line bg-surface p-1.5 shadow-xl" onClick={(event) => event.stopPropagation()}>
    {items.filter((item) => !item.hidden).map((item) => <button type="button" key={item.label} disabled={item.disabled} onClick={() => { setOpen(false); item.onClick?.(); }} className={cn('flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition hover:bg-gold/10 disabled:opacity-40', item.danger ? 'text-red-500 hover:bg-red-500/10' : 'text-[var(--text)]')}>{item.icon}{item.label}</button>)}
  </motion.div>}</AnimatePresence>, document.body)}</div>;
}

export function Tabs({ items, value, onChange, className, onPrefetch }: { items: Array<{ value: string; label: string; count?: number; icon?: ReactNode }>; value: string; onChange: (value: string) => void; className?: string; onPrefetch?: (value: string) => void }) {
  return <div role="tablist" className={cn('scrollbar-none flex gap-1 overflow-x-auto rounded-xl border border-line bg-raised/45 p-1', className)}>{items.map((item) => <button type="button" role="tab" aria-selected={value === item.value} key={item.value} onPointerEnter={() => onPrefetch?.(item.value)} onPointerDown={() => onPrefetch?.(item.value)} onFocus={() => onPrefetch?.(item.value)} onClick={() => onChange(item.value)} className={cn('relative flex h-9 shrink-0 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition', value === item.value ? 'bg-surface text-[var(--text)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--text)]')}>{value === item.value && <motion.span layoutId="active-tab" className="absolute inset-x-3 -bottom-1 h-0.5 rounded-full bg-gold" />}{item.icon}{item.label}{item.count !== undefined && <span className="rounded-full bg-gold/15 px-1.5 py-0.5 font-mono text-[9px]">{item.count}</span>}</button>)}</div>;
}
export function Pagination({ page, totalPages, total, limit = 20, onPageChange }: { page: number; totalPages: number; total: number; limit?: number; onPageChange: (page: number) => void }) {
  if (totalPages <= 1 && total <= limit) return null;
  const start = Math.max(1, Math.min(page - 2, totalPages - 4)); const end = Math.min(totalPages, Math.max(5, page + 2));
  const pages = Array.from({ length: Math.max(0, end - start + 1) }, (_, i) => start + i);
  return <div className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 sm:flex-row"><p className="text-xs text-[var(--muted)]">Showing <span className="font-semibold text-[var(--text)]">{total ? (page - 1) * limit + 1 : 0}–{Math.min(page * limit, total)}</span> of <span className="font-semibold text-[var(--text)]">{total}</span></p><div className="flex items-center gap-1"><Button variant="ghost" size="icon" className="h-8 w-8" disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></Button>{pages.map((number) => <button key={number} onClick={() => onPageChange(number)} className={cn('h-8 min-w-8 rounded-lg px-2 font-mono text-xs transition', number === page ? 'bg-gold-gradient font-bold text-[#211804]' : 'text-[var(--muted)] hover:bg-gold/10')}>{number}</button>)}<Button variant="ghost" size="icon" className="h-8 w-8" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></Button></div></div>;
}

export function StatCard({ title, value, icon, trend, trendLabel, className, accent = 'gold', loading = false }: { title: string; value: ReactNode; icon: ReactNode; trend?: number; trendLabel?: string; className?: string; accent?: 'gold' | 'green' | 'red' | 'blue'; loading?: boolean }) {
  const colors = { gold: 'bg-gold/15 text-[#a2760e] dark:text-gold', green: 'bg-emerald-500/10 text-emerald-600', red: 'bg-red-500/10 text-red-500', blue: 'bg-blue-500/10 text-blue-500' };
  return <Card className={cn('card-hover relative overflow-hidden p-4 sm:p-5', className)}><div className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gold/5 blur-xl" /><div className="relative flex min-w-0 items-start justify-between gap-2 sm:gap-3"><div className="min-w-0 flex-1"><p className="text-[10px] font-bold uppercase tracking-[.13em] text-[var(--muted)]">{title}</p>{loading ? <Skeleton className="mt-3 h-8 w-28" /> : <p className="mt-2 whitespace-normal break-words font-mono text-[clamp(1rem,4.4vw,1.5rem)] font-bold leading-tight tracking-tight sm:text-2xl" style={{ overflowWrap: 'anywhere', fontVariantNumeric: 'tabular-nums' }}>{value}</p>}{trendLabel && <p className="mt-2 text-xs text-[var(--muted)]">{trend !== undefined && <span className={cn('mr-1 font-semibold', trend >= 0 ? 'text-emerald-500' : 'text-red-500')}>{trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%</span>}{trendLabel}</p>}</div><div className={cn('rounded-xl p-2.5', colors[accent])}>{icon}</div></div></Card>;
}
export function EmptyState({ icon, title = 'Nothing here yet', description = 'Records will appear here once they are added.', action, compact = false }: { icon?: ReactNode; title?: string; description?: string; action?: ReactNode; compact?: boolean }) {
  return <div className={cn('flex flex-col items-center justify-center px-5 text-center', compact ? 'py-10' : 'py-16')}><div className="mb-4 rounded-2xl border border-gold/20 bg-gold/10 p-3 text-gold">{icon || <Search className="h-6 w-6" />}</div><h3 className="display-title text-xl">{title}</h3><p className="mt-2 max-w-sm text-xs leading-5 text-[var(--muted)]">{description}</p>{action && <div className="mt-5">{action}</div>}</div>;
}
export function Skeleton({ className }: { className?: string }) { return <div className={cn('skeleton rounded-lg', className)} />; }
export function Tooltip({ label, children, side = 'top' }: { label: string; children: ReactNode; side?: 'top' | 'bottom' }) {
  return <span className="group/tooltip relative inline-flex">{children}<span role="tooltip" className={cn('pointer-events-none absolute left-1/2 z-[80] -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#17130a] px-2.5 py-1.5 text-[10px] font-medium text-[#f4efe3] opacity-0 shadow-lg transition-opacity group-hover/tooltip:opacity-100 group-focus-within/tooltip:opacity-100 dark:bg-[#f4efe3] dark:text-[#17130a]', side === 'top' ? 'bottom-[calc(100%+7px)]' : 'top-[calc(100%+7px)]')}>{label}</span></span>;
}
export function Alert({ children, title, variant = 'info', className, onClose }: { children: ReactNode; title?: string; variant?: 'info' | 'success' | 'warning' | 'danger'; className?: string; onClose?: () => void }) {
  const config = { info: { style: 'border-blue-500/25 bg-blue-500/10 text-blue-800 dark:text-blue-300', Icon: Info }, success: { style: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300', Icon: CheckCircle2 }, warning: { style: 'border-amber-500/25 bg-amber-500/10 text-amber-800 dark:text-amber-300', Icon: AlertTriangle }, danger: { style: 'border-red-500/25 bg-red-500/10 text-red-800 dark:text-red-300', Icon: AlertCircle } }[variant];
  return <div className={cn('flex items-start gap-3 rounded-xl border p-3.5 text-xs leading-5', config.style, className)}><config.Icon className="mt-0.5 h-4 w-4 shrink-0" /><div className="flex-1">{title && <p className="mb-0.5 font-bold">{title}</p>}{children}</div>{onClose && <button onClick={onClose} aria-label="Dismiss"><X className="h-4 w-4" /></button>}</div>;
}
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (checked: boolean) => void; label?: string; disabled?: boolean }) {
  return <label className={cn('inline-flex items-center gap-2.5', disabled ? 'opacity-50' : 'cursor-pointer')}><button type="button" role="switch" aria-checked={checked} aria-label={label || 'Toggle'} disabled={disabled} onClick={() => onChange(!checked)} className={cn('relative h-6 w-11 rounded-full border transition-colors focus-ring', checked ? 'border-gold bg-gold-gradient' : 'border-line bg-raised')}><span className={cn('absolute top-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[21px]' : 'translate-x-0.5')}>{checked && <Check className="h-3 w-3 text-[#6f5108]" />}</span></button>{label && <span className="text-xs font-medium">{label}</span>}</label>;
}
