'use client';

import { BrandEmblem } from './brand-emblem';
import { ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, Bell, CheckCircle2, ChevronRight, Info, RefreshCw, Search, Trash2, X, XCircle } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Badge, Button, Input, Modal, Skeleton, type BadgeVariant } from './ui';
import { cn, titleCase } from '@/lib/utils';
import { useStore } from '@/lib/store';
import { getErrorMessage } from '@/lib/errors';

export function Logo({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  const shop = useStore((state) => state.shop);
  return (
    <Link href="/dashboard" className="flex items-center gap-3">
      <BrandEmblem
        alt={`${shop?.name || 'Power Point Electricals'} logo`}
        width={40}
        height={40}
        className="h-10 w-10 shrink-0 rounded-md object-cover shadow-sm"
      />
      {!compact && (
        <span className="min-w-0">
          <span
            className={cn(
              'block truncate font-title text-title-md',
              light ? 'text-white' : 'text-light-on-surface dark:text-dark-on-surface',
            )}
          >
            Power Point
          </span>
          <span
            className={cn(
              'block truncate font-label text-label-sm',
              light ? 'text-white/75' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant',
            )}
          >
            Electricals · GST
          </span>
        </span>
      )}
    </Link>
  );
}

export function AnimatedBrandMark({ size = 112, loop = true }: { size?: number; loop?: boolean }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: reduceMotion ? 0 : 0.32, ease: 'easeOut' }}
      className="brand-intro-mark relative grid shrink-0 place-items-center rounded-full"
      style={{ width: size, height: size }}
    >
      <motion.span
        aria-hidden="true"
        className="absolute inset-0 rounded-full border border-light-primary/35 dark:border-dark-primary/35"
        animate={reduceMotion ? undefined : { rotate: 360 }}
        transition={reduceMotion ? undefined : loop ? { duration: 10, repeat: Infinity, ease: 'linear' } : { duration: 0.48, ease: 'easeOut' }}
      />
      <BrandEmblem
        alt="Power Point Electricals"
        width={size}
        height={size}
        className="relative z-10 h-[82%] w-[82%] rounded-full object-cover shadow-md"
      />
    </motion.div>
  );
}

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  children,
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const detailRoute = /^\/(sales|purchases|payments|customers|suppliers|sales-orders|purchase-orders)\/[^/]+(?:\/edit)?$/.test(pathname);
  const backPath = detailRoute ? `/${pathname.split('/')[1]}` : '';
  return (
    <section className="glass-panel mb-5 p-5 sm:p-gutter-xl">
      {detailRoute && (
        <button
          type="button"
          className="mb-3 inline-flex h-9 items-center gap-2 rounded-full bg-light-surface-container-lowest/45 dark:bg-dark-surface-container-high/55 border border-light-surface-container-lowest/60 dark:border-dark-on-surface/15 px-3.5 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface transition hover:bg-light-surface-container-lowest/75"
          onClick={() => router.push(backPath)}
          aria-label={`Back to ${backPath.slice(1)}`}
        >
          <span aria-hidden="true">←</span>
          <span>Back</span>
        </button>
      )}
      <div className="flex flex-col justify-between gap-gutter-md md:flex-row md:items-end">
        <div className="min-w-0">
          {eyebrow && (
            <div className="mb-gutter-xs inline-flex items-center gap-2 rounded-full bg-light-surface-container-lowest/45 dark:bg-dark-surface-container-high/55 backdrop-blur-xl border border-light-surface-container-lowest/60 dark:border-dark-on-surface/15 px-3 py-1">
              <span className="font-label text-label-sm uppercase text-light-primary dark:text-dark-primary">{eyebrow}</span>
            </div>
          )}
          <h1 className="font-display text-headline-lg-mobile sm:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            {title}
          </h1>
          {description && (
            <p className="mt-1 max-w-2xl font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search…',
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <Input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className="rounded-full"
      leftIcon={<Search className="h-4 w-4" />}
      rightElement={
        value ? (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Clear search"
            className="rounded-full p-1 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : undefined
      }
      containerClassName={cn('w-full sm:w-72', className)}
    />
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Are you sure?',
  description,
  confirmLabel = 'Confirm',
  loading = false,
  danger = true,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  description: string;
  confirmLabel?: string;
  loading?: boolean;
  danger?: boolean;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Keep record
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            loading={loading}
            onClick={onConfirm}
            leftIcon={danger ? <Trash2 className="h-4 w-4" /> : undefined}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex gap-3">
        <div
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
            danger ? 'bg-light-error/10 text-light-error dark:text-dark-error' : 'bg-light-primary/10 text-light-primary dark:text-dark-primary',
          )}
        >
          <AlertTriangle className="h-5 w-5" />
        </div>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{description}</p>
      </div>
    </Modal>
  );
}

export function Notifications() {
  const { notifications, dismissNotification } = useStore();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const icons = { success: CheckCircle2, error: XCircle, warning: AlertTriangle, info: Info };
  const colors = {
    success: 'text-success dark:text-emerald-400',
    error: 'text-light-error dark:text-dark-error',
    warning: 'text-warning dark:text-amber-400',
    info: 'text-light-primary dark:text-dark-primary',
  };
  if (!mounted) return null;
  return createPortal(
    <div
      aria-live="polite"
      className="toast-container pointer-events-none fixed right-4 top-4 z-[2147483000] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
      style={{ zIndex: 2147483000 }}
    >
      <AnimatePresence>
        {notifications.map((notification) => {
          const Icon = icons[notification.type];
          return (
            <motion.div
              key={notification.id}
              drag="y"
              dragSnapToOrigin
              dragElastic={{ top: 0.82, bottom: 0.08 }}
              onDragEnd={(_, info) => {
                if (info.offset.y < -42 || info.velocity.y < -480) dismissNotification(notification.id);
              }}
              whileDrag={{ scale: 0.98 }}
              initial={{ opacity: 0, x: 40, scale: 0.97 }}
              animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -48, scale: 0.96, transition: { duration: 0.18 } }}
              className="pointer-events-auto flex touch-pan-x cursor-grab items-start gap-3 rounded-lg bg-light-surface-container-lowest/85 dark:bg-dark-surface-container-low/90 backdrop-blur-2xl border border-light-surface-container-lowest/75 dark:border-dark-on-surface/20 p-4 shadow-2xl active:cursor-grabbing"
            >
              <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', colors[notification.type])} />
              <div className="min-w-0 flex-1">
                <p className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                  {notification.title}
                </p>
                {notification.message && (
                  <p className="mt-1 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {notification.message}
                  </p>
                )}
              </div>
              <button
                onClick={() => dismissNotification(notification.id)}
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>,
    document.body,
  );
}

export function QueryError({ error, onRetry, title = 'Couldn’t load this data' }: { error: unknown; onRetry?: () => void; title?: string }) {
  return (
    <div className="flex flex-col items-center px-5 py-12 text-center">
      <XCircle className="mb-3 h-7 w-7 text-light-error dark:text-dark-error" />
      <h3 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">{title}</h3>
      <p className="mt-2 max-w-md font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        {getErrorMessage(error)}
      </p>
      {onRetry && (
        <Button className="mt-4" variant="outline" size="sm" onClick={onRetry} leftIcon={<RefreshCw className="h-3.5 w-3.5" />}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function PageLoader({ label = 'Loading workspace…' }: { label?: string }) {
  return (
    <div className="brand-loader-screen flex min-h-[100svh] flex-col items-center justify-center gap-6" role="status" aria-live="polite">
      <AnimatedBrandMark size={124} loop />
      <div className="text-center px-5">
        <p className="font-display text-headline-lg-mobile text-light-on-surface dark:text-dark-on-surface">
          Power Point Electricals
        </p>
        <p className="mt-2 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{label}</p>
      </div>
      <span className="brand-loader-progress" aria-hidden="true" />
    </div>
  );
}

export function TableSkeleton() {
  return (
    <div className="space-y-3 p-5">
      {Array.from({ length: 6 }).map((_, index) => (
        <div className="flex gap-4" key={index}>
          <Skeleton className="h-10 w-10" />
          <Skeleton className="h-10 flex-1" />
          <Skeleton className="h-10 w-24" />
        </div>
      ))}
    </div>
  );
}

export function StatusBadge({ status }: { status?: string }) {
  const value = (status || 'ACTIVE').toUpperCase();
  const variants: Record<string, BadgeVariant> = {
    COMPLETED: 'success',
    ACTIVE: 'success',
    PAID: 'success',
    RECEIVED: 'success',
    FULFILLED: 'success',
    CONFIRMED: 'info',
    DRAFT: 'default',
    PENDING: 'warning',
    CREDIT: 'warning',
    PARTIAL: 'warning',
    PARTIALLY_FULFILLED: 'warning',
    CANCELLED: 'danger',
    INACTIVE: 'danger',
    OVERDUE: 'danger',
    CASH: 'success',
    PAID_OUT: 'info',
  };
  return (
    <Badge variant={variants[value] || 'default'} dot>
      {titleCase(value)}
    </Badge>
  );
}

export function Breadcrumbs({ items }: { items: Array<{ label: string; href?: string }> }) {
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
      {items.map((item, index) => (
        <span key={`${item.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
          {index > 0 && <ChevronRight className="h-3 w-3 shrink-0" />}
          {item.href ? (
            <Link href={item.href} className="truncate transition hover:text-light-primary dark:hover:text-dark-primary">
              {item.label}
            </Link>
          ) : (
            <span className="truncate font-semibold text-light-on-surface dark:text-dark-on-surface">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

export function Can({ roles, children, fallback = null }: { roles: string[]; children: ReactNode; fallback?: ReactNode }) {
  const role = useStore((state) => state.user?.role);
  return roles.includes((role || '').toUpperCase()) ? children : fallback;
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const { notifications } = useStore();
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label="Notifications"
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-light-surface-container-lowest/75 dark:bg-dark-surface-container-high/55 backdrop-blur-xl border border-light-outline-variant/80 dark:border-dark-on-surface/15 text-light-on-surface dark:text-dark-on-surface shadow-sm transition hover:bg-light-surface-container-lowest"
      >
        <Bell className="h-[18px] w-[18px]" />
        {notifications.length > 0 && (
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-light-primary dark:bg-dark-primary ring-2 ring-white dark:ring-dark-surface" />
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute right-0 top-12 z-50 w-72 rounded-lg bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/95 backdrop-blur-2xl border border-light-surface-container-lowest/75 dark:border-dark-on-surface/15 p-2 shadow-2xl"
          >
            <div className="flex items-center justify-between px-2 py-2">
              <p className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">Activity</p>
              <button onClick={() => setOpen(false)} aria-label="Close activity">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {notifications.length ? (
              notifications
                .slice()
                .reverse()
                .map((item) => (
                  <div key={item.id} className="rounded-sm px-2.5 py-2 hover:bg-light-primary/10 dark:hover:bg-dark-primary/10">
                    <p className="font-label text-label-sm font-semibold">{item.title}</p>
                    {item.message && (
                      <p className="mt-1 line-clamp-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {item.message}
                      </p>
                    )}
                  </div>
                ))
            ) : (
              <p className="px-2 py-6 text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No recent activity
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
