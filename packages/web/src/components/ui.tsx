'use client';

import React, {
  ButtonHTMLAttributes,
  forwardRef,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Info,
  Loader2,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg' | 'icon';
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'primary', size = 'md', loading, leftIcon, rightIcon, children, disabled, type = 'button', ...props },
  ref,
) {
  const variants: Record<ButtonVariant, string> = {
    primary:
      'bg-light-primary/85 dark:bg-dark-primary/90 backdrop-blur-xl border border-light-surface-container-lowest/45 dark:border-dark-on-surface/20 text-light-on-primary dark:text-dark-on-primary shadow-sm hover:bg-light-primary-container dark:hover:bg-dark-primary hover:-translate-y-px active:scale-95',
    secondary:
      'bg-light-surface-container-lowest/65 dark:bg-dark-surface-container-high/55 backdrop-blur-xl border border-light-outline-variant/80 dark:border-dark-on-surface/15 text-light-on-surface dark:text-dark-on-surface shadow-sm hover:bg-light-surface-container-lowest/90 dark:hover:bg-dark-surface-container-high/80 active:scale-95',
    outline:
      'bg-light-surface-container-lowest/40 dark:bg-dark-surface-container-high/45 backdrop-blur-xl border border-light-surface-container-lowest/65 dark:border-dark-on-surface/20 text-light-on-surface dark:text-dark-on-surface shadow-sm hover:bg-light-surface-container-lowest/75 dark:hover:bg-dark-surface-container-high/75 active:scale-95',
    ghost:
      'bg-transparent border border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-lowest/45 dark:hover:bg-dark-surface-container-high/45 hover:text-light-on-surface dark:hover:text-dark-on-surface active:scale-95',
    danger:
      'bg-light-error/90 dark:bg-dark-error/90 backdrop-blur-xl border border-light-surface-container-lowest/35 text-light-on-error dark:text-dark-on-error shadow-sm hover:brightness-110 active:scale-95',
    success:
      'bg-success/90 backdrop-blur-xl border border-light-surface-container-lowest/40 text-on-success shadow-sm hover:brightness-110 active:scale-95',
  };
  const sizes = {
    sm: 'h-8 px-3.5 text-label-sm rounded-full gap-1.5',
    md: 'h-10 px-5 text-label-lg rounded-full gap-2',
    lg: 'h-12 px-6 text-label-lg rounded-full gap-2',
    icon: 'h-10 w-10 rounded-full',
  };
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex shrink-0 items-center justify-center font-label font-semibold transition-all duration-state-change ease-state-change focus-ring disabled:pointer-events-none disabled:opacity-50',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : leftIcon}
      {children}
      {!loading && rightIcon}
    </button>
  );
});

interface FieldBase {
  label?: string;
  error?: string;
  hint?: string;
  containerClassName?: string;
  required?: boolean;
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement>, FieldBase {
  leftIcon?: ReactNode;
  rightElement?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, containerClassName, className, leftIcon, rightElement, required, id, ...props },
  ref,
) {
  const generated = useId();
  const inputId = id || generated;
  return (
    <div className={cn('min-w-0 w-full', containerClassName)}>
      {label && (
        <label
          htmlFor={inputId}
          className="mb-1.5 block font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant"
        >
          {label}
          {required && <span className="ml-1 text-light-error dark:text-dark-error">*</span>}
        </label>
      )}
      <div className="relative">
        {leftIcon && (
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {leftIcon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={!!error}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={cn(
            'block h-10 min-w-0 max-w-full box-border w-full rounded-lg bg-light-surface-container-lowest/45 dark:bg-dark-surface-container/60 backdrop-blur-xl border px-3.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/75 dark:placeholder:text-dark-on-surface-variant/70 focus-ring disabled:cursor-not-allowed disabled:opacity-60',
            leftIcon && 'pl-10',
            rightElement && 'pr-10',
            error
              ? 'border-light-error dark:border-dark-error focus:ring-light-error/25'
              : 'border-light-surface-container-lowest/65 dark:border-dark-on-surface/15',
            className,
          )}
          {...props}
        />
        {rightElement && <span className="absolute inset-y-0 right-2 flex items-center">{rightElement}</span>}
      </div>
      {error ? (
        <p id={`${inputId}-error`} className="mt-1.5 flex items-center gap-1 text-body-sm text-light-error dark:text-dark-error">
          <AlertCircle className="h-3 w-3 shrink-0" />
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{hint}</p>
      )}
    </div>
  );
});

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement>, FieldBase {
  options?: Array<{ value: string | number; label: string; disabled?: boolean }>;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, error, hint, containerClassName, className, options, children, required, id, ...props },
  ref,
) {
  const generated = useId();
  const selectId = id || generated;
  return (
    <div className={cn('min-w-0 w-full', containerClassName)}>
      {label && (
        <label
          htmlFor={selectId}
          className="mb-1.5 block font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant"
        >
          {label}
          {required && <span className="ml-1 text-light-error dark:text-dark-error">*</span>}
        </label>
      )}
      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          required={required}
          aria-invalid={!!error}
          aria-describedby={error ? `${selectId}-error` : undefined}
          className={cn(
            'h-10 w-full appearance-none rounded-lg bg-light-surface-container-lowest/45 dark:bg-dark-surface-container/60 backdrop-blur-xl border px-3.5 pr-9 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus-ring disabled:opacity-60',
            error ? 'border-light-error dark:border-dark-error' : 'border-light-surface-container-lowest/65 dark:border-dark-on-surface/15',
            className,
          )}
          {...props}
        >
          {options?.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled} className="bg-light-surface-bright dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface">
              {option.label}
            </option>
          ))}
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
      </div>
      {error ? (
        <p id={`${selectId}-error`} className="mt-1.5 flex items-center gap-1 text-body-sm text-light-error dark:text-dark-error">
          <AlertCircle className="h-3 w-3" />
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{hint}</p>
      )}
    </div>
  );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, FieldBase {}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, hint, containerClassName, className, required, id, ...props },
  ref,
) {
  const generated = useId();
  const inputId = id || generated;
  return (
    <div className={cn('w-full', containerClassName)}>
      {label && (
        <label
          htmlFor={inputId}
          className="mb-1.5 block font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant"
        >
          {label}
          {required && <span className="ml-1 text-light-error dark:text-dark-error">*</span>}
        </label>
      )}
      <textarea
        ref={ref}
        id={inputId}
        required={required}
        aria-invalid={!!error}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={cn(
          'min-h-24 w-full resize-y rounded-lg bg-light-surface-container-lowest/45 dark:bg-dark-surface-container/60 backdrop-blur-xl border px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/75 dark:placeholder:text-dark-on-surface-variant/70 focus-ring',
          error ? 'border-light-error dark:border-dark-error' : 'border-light-surface-container-lowest/65 dark:border-dark-on-surface/15',
          className,
        )}
        {...props}
      />
      {error ? (
        <p id={`${inputId}-error`} className="mt-1.5 text-body-sm text-light-error dark:text-dark-error">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{hint}</p>
      )}
    </div>
  );
});

export function Card({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('glass-card', className)} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex items-start justify-between gap-4 border-b border-light-surface-container-lowest/45 dark:border-dark-on-surface/10 px-5 py-4 sm:px-6', className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardTitle({ className, children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3 className={cn('font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface', className)} {...props}>
      {children}
    </h3>
  );
}

export function CardContent({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('p-5 sm:p-6', className)} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex items-center justify-end gap-3 border-t border-light-surface-container-lowest/45 dark:border-dark-on-surface/10 px-5 py-4 sm:px-6', className)}
      {...props}
    >
      {children}
    </div>
  );
}

export type BadgeVariant = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info';
export function Badge({
  children,
  variant = 'default',
  className,
  dot = false,
}: {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
  dot?: boolean;
}) {
  const variants: Record<BadgeVariant, string> = {
    default:
      'bg-light-surface-container-lowest/55 dark:bg-dark-surface-container-high/65 border-light-surface-container-lowest/65 dark:border-dark-on-surface/15 text-light-on-surface dark:text-dark-on-surface',
    primary:
      'bg-light-primary/85 dark:bg-dark-primary/90 border-light-surface-container-lowest/45 dark:border-dark-on-surface/20 text-light-on-primary dark:text-dark-on-primary',
    success:
      'bg-success/90 border-light-surface-container-lowest/40 text-on-success',
    warning:
      'bg-light-secondary/95 dark:bg-dark-secondary/95 border-light-surface-container-lowest/40 text-light-on-secondary dark:text-dark-on-secondary',
    danger:
      'bg-light-error/90 dark:bg-dark-error/90 border-light-surface-container-lowest/40 text-light-on-error dark:text-dark-on-error',
    info:
      'bg-light-primary-container/90 border-light-surface-container-lowest/40 text-light-on-primary-container',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border backdrop-blur-md px-2.5 py-0.5 font-label text-label-sm',
        variants[variant],
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export interface TableColumn<T> {
  key: string;
  header: ReactNode;
  cell: (row: T, index: number) => ReactNode;
  className?: string;
  headerClassName?: string;
}

export function FilterPopover({ children, label = 'Filters', activeCount = 0 }: { children: ReactNode; label?: string; activeCount?: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeEscape);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative z-20 shrink-0">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="mobile-filter-trigger inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-light-surface-container-lowest/50 dark:bg-dark-surface-container-high/55 backdrop-blur-xl border border-light-surface-container-lowest/65 dark:border-dark-on-surface/15 px-3.5 text-light-on-surface dark:text-dark-on-surface shadow-sm transition hover:bg-light-surface-container-lowest/80 dark:hover:bg-dark-surface-container-high/80"
      >
        <SlidersHorizontal className="h-4 w-4" />
        <span className="hidden font-label text-label-lg sm:inline">{label}</span>
        {activeCount > 0 && (
          <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-light-primary dark:bg-dark-primary px-1 text-[10px] font-bold text-light-on-primary dark:text-dark-on-primary">
            {activeCount}
          </span>
        )}
      </button>
      {open && (
        <div className="mobile-filter-popover absolute right-0 top-full z-50 mt-2 grid w-[min(19rem,calc(100vw-2rem))] gap-3 rounded-lg bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/95 backdrop-blur-2xl border border-light-surface-container-lowest/75 dark:border-dark-on-surface/15 p-4 shadow-2xl">
          {children}
          <Button size="sm" variant="secondary" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      )}
    </div>
  );
}

export function Table<T>({
  columns,
  data,
  keyExtractor,
  loading = false,
  empty,
  minWidth = 760,
  onRowClick,
  skeletonRows = 6,
  selectedKeys,
  onSelectionChange,
  mobilePriority,
}: {
  columns: TableColumn<T>[];
  data: T[];
  keyExtractor: (row: T) => string;
  loading?: boolean;
  empty?: ReactNode;
  minWidth?: number;
  onRowClick?: (row: T) => void;
  skeletonRows?: number;
  selectedKeys?: string[];
  onSelectionChange?: (keys: string[]) => void;
  mobilePriority?: string[];
}) {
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
  const desktopSummaryColumns = [
    ...new Set([columns[0], ...(rankedDesktopSummary.length ? rankedDesktopSummary.slice(0, 3) : detailColumns.slice(0, 2)), ...actionColumns].filter(Boolean)),
  ] as TableColumn<T>[];
  const hiddenDesktopColumns = columns.filter((column) => !desktopSummaryColumns.includes(column));
  const toggleDesktopDetails = (key: string) =>
    setExpandedDesktop((current) => (current.includes(key) ? current.filter((value) => value !== key) : [...current, key]));
  const orderedMobileColumns = mobilePriority?.length
    ? [...detailColumns].sort((a, b) => {
        const rank = (key: string) => {
          const priority = mobilePriority.indexOf(key);
          return priority < 0 ? mobilePriority.length + detailColumns.findIndex((column) => column.key === key) : priority;
        };
        return rank(a.key) - rank(b.key);
      })
    : detailColumns;
  const toggleAll = () =>
    onSelectionChange?.(
      allSelected ? selectedKeys!.filter((key) => !pageKeys.includes(key)) : [...new Set([...selectedKeys!, ...pageKeys])],
    );

  return (
    <div className="w-full">
      {canSelect && (
        <div className="flex items-center justify-between border-b border-light-surface-container-lowest/45 dark:border-dark-on-surface/10 px-4 py-2">
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {selectionMode ? `${selectedOnPage.length} selected on this page` : ''}
          </span>
          <div className="flex items-center gap-1.5">
            {selectionMode && (
              <Button size="sm" variant="ghost" className="md:hidden" onClick={toggleAll}>
                {allSelected ? 'Clear page' : 'Select all'}
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (selectionMode) onSelectionChange?.([]);
                setSelectionMode((value) => !value);
              }}
            >
              {selectionMode ? 'Done' : 'Select'}
            </Button>
          </div>
        </div>
      )}

      {/* Mobile Glass Card List */}
      <div className="mobile-record-list md:hidden p-3">
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: Math.min(skeletonRows, 5) }).map((_, index) => (
              <div key={index} className="glass-tile p-4">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="mt-4 h-4 w-full" />
                <Skeleton className="mt-2 h-4 w-1/2" />
              </div>
            ))}
          </div>
        ) : data.length ? (
          <div className="space-y-2.5">
            {data.map((row, index) => {
              const key = keyExtractor(row);
              const selected = selectedKeys?.includes(key) || false;
              return (
                <article
                  key={key}
                  role={onRowClick ? 'button' : undefined}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={
                    onRowClick
                      ? (event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onRowClick(row);
                          }
                        }
                      : undefined
                  }
                  className={cn(
                    'mobile-record-card glass-tile relative p-3.5',
                    onRowClick && 'cursor-pointer hover:bg-light-surface-container-lowest/45 dark:hover:bg-dark-surface-container-high/60',
                    selected && 'ring-2 ring-light-primary dark:ring-dark-primary',
                  )}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="min-w-0 flex-1 pr-8 text-body-md font-medium">{columns[0]?.cell(row, index)}</div>
                    {selectable && (
                      <input
                        type="checkbox"
                        aria-label={`Select row ${key}`}
                        checked={selected}
                        onClick={(event) => event.stopPropagation()}
                        onChange={() =>
                          onSelectionChange!(
                            selected ? selectedKeys!.filter((value) => value !== key) : [...selectedKeys!, key],
                          )
                        }
                        className="mt-1 h-5 w-5 shrink-0 rounded-sm border-light-outline text-light-primary"
                      />
                    )}
                  </div>
                  {!!actionColumns.length && (
                    <div className="mobile-record-actions absolute right-2.5 top-2.5 flex items-center gap-1">
                      {actionColumns.map((column) => (
                        <div key={column.key} onClick={(event) => event.stopPropagation()}>
                          {column.cell(row, index)}
                        </div>
                      ))}
                    </div>
                  )}
                  {!!orderedMobileColumns.length && (
                    <div className="mt-3 border-t border-light-surface-container-lowest/45 dark:border-dark-on-surface/10 pt-2.5">
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                        {orderedMobileColumns.slice(0, 2).map((column) => (
                          <div key={column.key} className="min-w-0 break-words">
                            <dt className="mb-0.5 font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {column.header || 'Details'}
                            </dt>
                            <dd className={cn('min-w-0 text-body-sm text-light-on-surface dark:text-dark-on-surface', column.className)}>
                              {column.cell(row, index)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                      {orderedMobileColumns.length > 2 && (
                        <details className="mobile-record-more mt-2 border-t border-light-surface-container-lowest/40 dark:border-dark-on-surface/10 pt-2" onClick={(event) => event.stopPropagation()}>
                          <summary className="cursor-pointer font-label text-label-sm text-light-primary dark:text-dark-primary">
                            Show details <span className="font-normal text-light-on-surface-variant dark:text-dark-on-surface-variant">({orderedMobileColumns.length - 2})</span>
                          </summary>
                          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2.5">
                            {orderedMobileColumns.slice(2).map((column) => (
                              <div key={column.key} className="min-w-0 break-words">
                                <dt className="mb-0.5 font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                  {column.header || 'Details'}
                                </dt>
                                <dd className={cn('min-w-0 text-body-sm text-light-on-surface dark:text-dark-on-surface', column.className)}>
                                  {column.cell(row, index)}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </details>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-light-outline-variant/60 dark:border-dark-on-surface/20 px-4 py-8 text-center">
            {empty || <EmptyState compact />}
          </div>
        )}
      </div>

      {/* Desktop Glass Table */}
      <div className="hidden w-full overflow-x-auto md:block">
        <table
          className="w-full border-collapse whitespace-nowrap text-left"
          style={{ minWidth: hiddenDesktopColumns.length ? Math.min(minWidth, 780) : minWidth }}
        >
          <thead>
            <tr className="border-b border-light-surface-container-lowest/50 dark:border-dark-on-surface/15 bg-light-surface-container-lowest/25 dark:bg-dark-surface-container/45">
              {selectable && (
                <th className="px-4 py-3">
                  <label className="flex items-center gap-1.5 font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <input
                      type="checkbox"
                      aria-label="Select all rows on this page"
                      checked={allSelected}
                      onChange={toggleAll}
                      className="h-4 w-4 rounded-sm border-light-outline text-light-primary"
                    />
                    All
                  </label>
                </th>
              )}
              {desktopSummaryColumns.map((column) => (
                <th
                  key={column.key}
                  className={cn(
                    'whitespace-nowrap px-4 py-3 font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant',
                    column.headerClassName,
                  )}
                >
                  {column.header}
                </th>
              ))}
              {hiddenDesktopColumns.length > 0 && <th className="w-14 px-2 py-3" aria-label="Expand row details" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-light-surface-container-lowest/40 dark:divide-dark-on-surface/10">
            {loading ? (
              Array.from({ length: skeletonRows }).map((_, row) => (
                <tr key={row}>
                  {selectable && (
                    <td className="px-4 py-4">
                      <Skeleton className="h-4 w-4" />
                    </td>
                  )}
                  {desktopSummaryColumns.map((column) => (
                    <td key={column.key} className="px-4 py-4">
                      <Skeleton className="h-4 w-4/5" />
                    </td>
                  ))}
                  {hiddenDesktopColumns.length > 0 && <td />}
                </tr>
              ))
            ) : data.length ? (
              data.map((row, index) => {
                const key = keyExtractor(row);
                const expanded = expandedDesktop.includes(key);
                return (
                  <React.Fragment key={key}>
                    <tr
                      onClick={() => onRowClick?.(row)}
                      className={cn(
                        'table-row',
                        onRowClick && 'cursor-pointer',
                        selectedKeys?.includes(key) && 'bg-light-primary/10 dark:bg-dark-primary/10',
                      )}
                    >
                      {selectable && (
                        <td className="px-4 py-3.5" onClick={(event) => event.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={'Select row ' + key}
                            checked={selectedKeys!.includes(key)}
                            onChange={() =>
                              onSelectionChange!(
                                selectedKeys!.includes(key)
                                  ? selectedKeys!.filter((value) => value !== key)
                                  : [...selectedKeys!, key],
                              )
                            }
                            className="h-4 w-4 rounded-sm border-light-outline text-light-primary"
                          />
                        </td>
                      )}
                      {desktopSummaryColumns.map((column) => (
                        <td key={column.key} className={cn('px-4 py-3.5 align-middle', column.className)}>
                          {column.cell(row, index)}
                        </td>
                      ))}
                      {hiddenDesktopColumns.length > 0 && (
                        <td className="px-2 py-2 text-right" onClick={(event) => event.stopPropagation()}>
                          <button
                            type="button"
                            aria-label={expanded ? 'Hide row details' : 'Show row details'}
                            aria-expanded={expanded}
                            onClick={() => toggleDesktopDetails(key)}
                            className="rounded-full px-2.5 py-1 font-label text-label-sm text-light-primary dark:text-dark-primary hover:bg-light-primary/10 dark:hover:bg-dark-primary/10"
                          >
                            {expanded ? 'Less' : 'More'}
                          </button>
                        </td>
                      )}
                    </tr>
                    {expanded && hiddenDesktopColumns.length > 0 && (
                      <tr className="bg-light-surface-container-lowest/20 dark:bg-dark-surface-container/40">
                        <td colSpan={desktopSummaryColumns.length + (selectable ? 2 : 1)} className="px-5 py-4">
                          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4">
                            {hiddenDesktopColumns.map((column) => (
                              <div key={column.key} className="min-w-0 whitespace-normal">
                                <dt className="mb-1 font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                  {column.header || 'Details'}
                                </dt>
                                <dd className={cn('min-w-0 text-body-sm text-light-on-surface dark:text-dark-on-surface', column.className)}>
                                  {column.cell(row, index)}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            ) : (
              <tr>
                <td
                  colSpan={
                    desktopSummaryColumns.length + (selectable ? 1 : 0) + (hiddenDesktopColumns.length ? 1 : 0)
                  }
                >
                  {empty || <EmptyState compact />}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function BulkActionBar({ count, onClear, children }: { count: number; onClear: () => void; children: ReactNode }) {
  if (!count) return null;
  return (
    <div className="flex flex-col gap-3 border-b border-light-surface-container-lowest/45 dark:border-dark-on-surface/10 bg-light-primary/10 dark:bg-dark-primary/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">{count} selected on this page</p>
      <div className="flex flex-wrap items-center gap-2">
        {children}
        <Button size="sm" variant="ghost" onClick={onClear}>
          Clear selection
        </Button>
      </div>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [portalReady, setPortalReady] = useState(false);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => {
    setPortalReady(true);
  }, []);
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    const frame = requestAnimationFrame(() => dialogRef.current?.focus());
    const listener = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
      if (!focusable.length) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', listener);
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', listener);
      previousFocus?.focus();
    };
  }, [open]);

  const sizes = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl', full: 'max-w-[95vw]' };
  return portalReady
    ? createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              className="fixed inset-0 z-[1000] flex items-center justify-center p-4 sm:p-6"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <button
                tabIndex={-1}
                aria-hidden="true"
                className="absolute inset-0 cursor-default bg-black/55 backdrop-blur-md"
                onClick={onClose}
              />
              <motion.div
                ref={dialogRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={description ? descriptionId : undefined}
                className={cn(
                  'relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-xl bg-light-surface-container-lowest/85 dark:bg-dark-surface-container-low/90 backdrop-blur-2xl border border-light-surface-container-lowest/75 dark:border-dark-on-surface/20 shadow-2xl outline-none',
                  sizes[size],
                )}
                initial={{ opacity: 0, y: 20, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.98 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
              >
                <div className="flex items-start justify-between gap-4 border-b border-light-surface-container-lowest/55 dark:border-dark-on-surface/10 px-6 py-4">
                  <div>
                    <h2 id={titleId} className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                      {title}
                    </h2>
                    {description && (
                      <p id={descriptionId} className="mt-1 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {description}
                      </p>
                    )}
                  </div>
                  <Button variant="ghost" size="icon" className="-mr-2 -mt-1 h-9 w-9" onClick={onClose} aria-label="Close">
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <div className="overflow-y-auto p-6">{children}</div>
                {footer && (
                  <div className="flex flex-wrap items-center justify-end gap-3 border-t border-light-surface-container-lowest/55 dark:border-dark-on-surface/10 bg-light-surface-container-lowest/35 dark:bg-dark-surface-container/50 px-6 py-4">
                    {footer}
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )
    : null;
}

export interface DropdownItem {
  label: string;
  icon?: ReactNode;
  onClick?: () => void;
  danger?: boolean;
  disabled?: boolean;
  hidden?: boolean;
}

export function DropdownMenu({
  trigger,
  items,
  align = 'right',
  label = 'Actions',
}: {
  trigger: ReactNode;
  items: DropdownItem[];
  align?: 'left' | 'right';
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const updatePosition = useCallback(() => {
    const anchor = triggerRef.current?.getBoundingClientRect();
    if (!anchor) return;
    const menu = menuRef.current?.getBoundingClientRect();
    const menuWidth = menu?.width || 192;
    const menuHeight = menu?.height || Math.min(items.filter((item) => !item.hidden).length * 38 + 14, window.innerHeight - 16);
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
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', keyboard);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', keyboard);
    };
  }, []);
  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);
  return (
    <div className="relative inline-flex" ref={ref}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((value) => !value);
        }}
        className="inline-flex"
      >
        {trigger}
      </button>
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={menuRef}
                style={{ top: position.top, left: position.left }}
                initial={{ opacity: 0, y: -5, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -5, scale: 0.98 }}
                transition={{ duration: 0.14 }}
                className="fixed z-[1100] min-w-48 overflow-hidden rounded-lg bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/95 backdrop-blur-2xl border border-light-surface-container-lowest/75 dark:border-dark-on-surface/15 p-1.5 shadow-2xl"
                onClick={(event) => event.stopPropagation()}
              >
                {items
                  .filter((item) => !item.hidden)
                  .map((item) => (
                    <button
                      type="button"
                      key={item.label}
                      disabled={item.disabled}
                      onClick={() => {
                        setOpen(false);
                        item.onClick?.();
                      }}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-sm px-3 py-2 text-left font-body text-body-sm font-medium transition hover:bg-light-primary/10 dark:hover:bg-dark-primary/15 disabled:opacity-40',
                        item.danger
                          ? 'text-light-error dark:text-dark-error hover:bg-light-error/10 dark:hover:bg-dark-error/15'
                          : 'text-light-on-surface dark:text-dark-on-surface',
                      )}
                    >
                      {item.icon}
                      {item.label}
                    </button>
                  ))}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}

export function Tabs({
  items,
  value,
  onChange,
  className,
  onPrefetch,
}: {
  items: Array<{ value: string; label: string; count?: number; icon?: ReactNode }>;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  onPrefetch?: (value: string) => void;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        'scrollbar-none inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-light-surface-container-low/75 dark:bg-dark-surface-container/60 backdrop-blur-xl border border-light-outline-variant/60 dark:border-dark-on-surface/15 p-1',
        className,
      )}
    >
      {items.map((item) => {
        const active = value === item.value;
        return (
          <button
            type="button"
            role="tab"
            aria-selected={active}
            key={item.value}
            onPointerEnter={() => onPrefetch?.(item.value)}
            onPointerDown={() => onPrefetch?.(item.value)}
            onFocus={() => onPrefetch?.(item.value)}
            onClick={() => onChange(item.value)}
            className={cn(
              'relative flex h-9 shrink-0 items-center gap-2 rounded-full px-4 font-label text-label-lg transition-all duration-state-change',
              active
                ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-sm'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface',
            )}
          >
            {item.icon}
            {item.label}
            {item.count !== undefined && (
              <span className="rounded-full bg-light-primary/15 dark:bg-dark-primary/15 px-1.5 py-0.5 font-mono text-[10px] text-light-primary dark:text-dark-primary">
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  total,
  limit = 20,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  limit?: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1 && total <= limit) return null;
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const end = Math.min(totalPages, Math.max(5, page + 2));
  const pages = Array.from({ length: Math.max(0, end - start + 1) }, (_, i) => start + i);
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-light-surface-container-lowest/45 dark:border-dark-on-surface/10 px-5 py-3 sm:flex-row">
      <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
        Showing{' '}
        <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">
          {total ? (page - 1) * limit + 1 : 0}–{Math.min(page * limit, total)}
        </span>{' '}
        of <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">{total}</span>
      </p>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" className="h-8 w-8" disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        {pages.map((number) => (
          <button
            key={number}
            onClick={() => onPageChange(number)}
            className={cn(
              'h-8 min-w-8 rounded-full px-2.5 font-mono text-mono-sm transition',
              number === page
                ? 'bg-light-primary/85 dark:bg-dark-primary/90 font-semibold text-light-on-primary dark:text-dark-on-primary shadow-sm'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-lowest/45 dark:hover:bg-dark-surface-container-high/45',
            )}
          >
            {number}
          </button>
        ))}
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export function StatCard({
  title,
  value,
  icon,
  trend,
  trendLabel,
  className,
  accent = 'gold',
  loading = false,
}: {
  title: string;
  value: ReactNode;
  icon: ReactNode;
  trend?: number;
  trendLabel?: string;
  className?: string;
  accent?: 'gold' | 'green' | 'red' | 'blue';
  loading?: boolean;
}) {
  const colors = {
    gold: 'bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary',
    green: 'bg-success/10 text-success dark:text-emerald-400',
    red: 'bg-light-error/10 dark:bg-dark-error/15 text-light-error dark:text-dark-error',
    blue: 'bg-light-secondary/10 dark:bg-dark-secondary/15 text-light-secondary dark:text-dark-secondary',
  };
  return (
    <Card className={cn('card-hover flex flex-col justify-between p-5 sm:p-6 h-full', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">{title}</span>
        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full', colors[accent])}>{icon}</span>
      </div>
      <div className="mt-4">
        {loading ? (
          <Skeleton className="h-9 w-32" />
        ) : (
          <p
            className="font-headline text-headline-lg-mobile sm:text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums break-words"
            style={{ overflowWrap: 'anywhere', fontVariantNumeric: 'tabular-nums' }}
          >
            {value}
          </p>
        )}
        {trendLabel && (
          <p className="mt-1 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {trend !== undefined && (
              <span className={cn('mr-1 font-semibold', trend >= 0 ? 'text-success dark:text-emerald-400' : 'text-light-error dark:text-dark-error')}>
                {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%
              </span>
            )}
            {trendLabel}
          </p>
        )}
      </div>
    </Card>
  );
}

export function EmptyState({
  icon,
  title = 'Nothing here yet',
  description = 'Records will appear here once they are added.',
  action,
  compact = false,
}: {
  icon?: ReactNode;
  title?: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-5 text-center', compact ? 'py-10' : 'py-16')}>
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary">
        {icon || <Search className="h-5 w-5" />}
      </div>
      <h3 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">{title}</h3>
      <p className="mt-1.5 max-w-sm font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-lg', className)} />;
}

export function Tooltip({ label, children, side = 'top' }: { label: string; children: ReactNode; side?: 'top' | 'bottom' }) {
  return (
    <span className="group/tooltip relative inline-flex">
      {children}
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute left-1/2 z-[80] -translate-x-1/2 whitespace-nowrap rounded-full bg-light-inverse-surface dark:bg-dark-inverse-surface px-3 py-1 font-label text-label-sm text-light-inverse-on-surface dark:text-dark-inverse-on-surface opacity-0 shadow-lg transition-opacity group-hover/tooltip:opacity-100 group-focus-within/tooltip:opacity-100',
          side === 'top' ? 'bottom-[calc(100%+7px)]' : 'top-[calc(100%+7px)]',
        )}
      >
        {label}
      </span>
    </span>
  );
}

export function Alert({
  children,
  title,
  variant = 'info',
  className,
  onClose,
}: {
  children: ReactNode;
  title?: string;
  variant?: 'info' | 'success' | 'warning' | 'danger';
  className?: string;
  onClose?: () => void;
}) {
  const config = {
    info: {
      style: 'border-light-primary/30 dark:border-dark-primary/30 bg-light-primary/10 dark:bg-dark-primary/15 text-light-on-surface dark:text-dark-on-surface',
      Icon: Info,
    },
    success: {
      style: 'border-success/30 bg-success/15 text-light-on-surface dark:text-dark-on-surface',
      Icon: CheckCircle2,
    },
    warning: {
      style: 'border-warning/35 bg-warning/15 text-light-on-surface dark:text-dark-on-surface',
      Icon: AlertTriangle,
    },
    danger: {
      style: 'border-light-error/35 dark:border-dark-error/35 bg-light-error/10 dark:bg-dark-error/15 text-light-error dark:text-dark-error',
      Icon: AlertCircle,
    },
  }[variant];
  return (
    <div className={cn('flex items-start gap-3 rounded-lg border backdrop-blur-xl p-3.5 font-body text-body-sm leading-5', config.style, className)}>
      <config.Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1">
        {title && <p className="mb-0.5 font-semibold">{title}</p>}
        {children}
      </div>
      {onClose && (
        <button onClick={onClose} aria-label="Dismiss" className="rounded-full p-0.5 hover:bg-black/5 dark:hover:bg-white/10">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <label className={cn('inline-flex items-center gap-2.5', disabled ? 'opacity-50' : 'cursor-pointer')}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label || 'Toggle'}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative h-6 w-11 rounded-full border transition-colors focus-ring',
          checked
            ? 'border-light-primary bg-light-primary dark:border-dark-primary dark:bg-dark-primary'
            : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-high',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-[21px]' : 'translate-x-0.5',
          )}
        >
          {checked && <Check className="h-3 w-3 text-light-primary" />}
        </span>
      </button>
      {label && <span className="font-body text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface">{label}</span>}
    </label>
  );
}
