'use client';

import { BrandEmblem } from './brand-emblem';

import { ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, Bell, CheckCircle2, ChevronRight, Info, RefreshCw, Search, Trash2, X, XCircle } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Button, Input, Modal, Skeleton } from './ui';
import { cn, titleCase } from '@/lib/utils';
import { useStore } from '@/lib/store';
import { getErrorMessage } from '@/lib/errors';
import type { BadgeVariant } from './ui';
import { Badge } from './ui';

export function Logo({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  const shop = useStore((state) => state.shop);
  return <Link href="/dashboard" className="flex items-center gap-3"><span className="relative flex h-10 w-10 shrink-0 animate-breathe items-center justify-center overflow-hidden rounded-xl bg-gold-gradient text-[#211804] shadow-gold"><BrandEmblem alt={`${shop?.name || 'Power Point Electricals'} logo`} width={40} height={40} className="h-full w-full object-cover" /><span className="absolute inset-x-1 top-0 h-px bg-white/70" /></span>{!compact && <span><span className={cn('display-title block text-xl leading-none', light && 'text-[#f4efe3]')}>POWER <span className="gold-text">POINT</span></span><span className={cn('mt-1 block text-[8px] font-bold uppercase tracking-[.28em] text-[var(--muted)]', light && 'text-[#aaa28f]')}>Electricals</span></span>}</Link>;
}
export function AnimatedBrandMark({ size = 112, loop = true }: { size?: number; loop?: boolean }) {
  const reduceMotion = useReducedMotion();
  return <motion.div initial={reduceMotion ? false : { opacity: 0, scale: 0.72, rotate: -12 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ duration: reduceMotion ? 0 : 0.32, ease: 'easeOut' }} className="brand-intro-mark relative grid shrink-0 place-items-center rounded-full" style={{ width: size, height: size }}>
    <motion.span aria-hidden="true" className="absolute inset-0 rounded-full border border-gold/40" animate={reduceMotion ? undefined : { rotate: 360 }} transition={reduceMotion ? undefined : loop ? { duration: 8, repeat: Infinity, ease: 'linear' } : { duration: 0.48, ease: 'easeOut' }} />
    <span aria-hidden="true" className="absolute inset-[7%] rounded-full border border-dashed border-gold/30" />
    <BrandEmblem alt="Power Point Electricals" width={size} height={size} className="relative z-10 h-[78%] w-[78%] rounded-full object-cover shadow-glow" />
  </motion.div>;
}
export function PageHeader({ title, description, eyebrow, actions, children }: { title: string; description?: string; eyebrow?: string; actions?: ReactNode; children?: ReactNode }) {
  const pathname = usePathname(), router = useRouter();
  const detailRoute = /^\/(sales|purchases|payments|customers|suppliers|sales-orders|purchase-orders)\/[^/]+(?:\/edit)?$/.test(pathname);
  const backPath = detailRoute ? `/${pathname.split('/')[1]}` : '';
  return <div className="page-header mb-5 animate-slide-up">{detailRoute && <button type="button" className="page-header-back mb-2 inline-flex h-9 items-center gap-2 rounded-lg px-2 text-xs font-semibold text-[var(--muted)] transition hover:bg-gold/10 hover:text-gold" onClick={() => router.push(backPath)} aria-label={`Back to ${backPath.slice(1)}`}><span aria-hidden="true">←</span><span>Back</span></button>}<div className="page-header-content flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div className="min-w-0">{eyebrow && <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[.18em] text-gold">{eyebrow}</p>}<h1 className="display-title text-2xl leading-tight sm:text-4xl">{title}</h1>{description && <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--muted)]">{description}</p>}</div>{actions && <div className="page-header-actions flex flex-wrap items-center gap-2">{actions}</div>}</div>{children}</div>;
}
export function SearchInput({ value, onChange, placeholder = 'Search…', className }: { value: string; onChange: (value: string) => void; placeholder?: string; className?: string }) {
  return <Input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} leftIcon={<Search className="h-4 w-4" />} rightElement={value ? <button type="button" onClick={() => onChange('')} aria-label="Clear search" className="rounded p-1 text-[var(--muted)] hover:text-[var(--text)]"><X className="h-3.5 w-3.5" /></button> : undefined} containerClassName={cn('w-full sm:w-64', className)} />;
}
export function ConfirmDialog({ open, onClose, onConfirm, title = 'Are you sure?', description, confirmLabel = 'Confirm', loading = false, danger = true }: { open: boolean; onClose: () => void; onConfirm: () => void; title?: string; description: string; confirmLabel?: string; loading?: boolean; danger?: boolean }) {
  return <Modal open={open} onClose={onClose} title={title} size="sm" footer={<><Button variant="ghost" onClick={onClose}>Keep record</Button><Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm} leftIcon={danger ? <Trash2 className="h-4 w-4" /> : undefined}>{confirmLabel}</Button></>}><div className="flex gap-3"><div className={cn('rounded-xl p-2.5', danger ? 'bg-red-500/10 text-red-500' : 'bg-gold/10 text-gold')}><AlertTriangle className="h-5 w-5" /></div><p className="text-sm leading-6 text-[var(--muted)]">{description}</p></div></Modal>;
}
export function Notifications() {
  const { notifications, dismissNotification } = useStore();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const icons = { success: CheckCircle2, error: XCircle, warning: AlertTriangle, info: Info };
  const colors = { success: 'text-emerald-500', error: 'text-red-500', warning: 'text-amber-500', info: 'text-blue-500' };
  if (!mounted) return null;
  return createPortal(<div aria-live="polite" className="toast-container pointer-events-none fixed right-4 top-4 z-[2147483000] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2" style={{ zIndex: 2147483000 }}><AnimatePresence>{notifications.map((notification) => { const Icon = icons[notification.type]; return <motion.div key={notification.id} drag="y" dragSnapToOrigin dragElastic={{ top: .82, bottom: .08 }} onDragEnd={(_, info) => { if (info.offset.y < -42 || info.velocity.y < -480) dismissNotification(notification.id); }} whileDrag={{ scale: .98 }} initial={{ opacity: 0, x: 40, scale: .97 }} animate={{ opacity: 1, x: 0, y: 0, scale: 1 }} exit={{ opacity: 0, y: -48, scale: .96, transition: { duration: .18 } }} className="pointer-events-auto flex touch-pan-x cursor-grab items-start gap-3 rounded-xl border border-line bg-surface p-4 shadow-2xl active:cursor-grabbing"><Icon className={cn('mt-0.5 h-5 w-5 shrink-0', colors[notification.type])} /><div className="min-w-0 flex-1"><p className="text-sm font-bold">{notification.title}</p>{notification.message && <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{notification.message}</p>}</div><button onClick={() => dismissNotification(notification.id)} className="text-[var(--muted)] hover:text-[var(--text)]" aria-label="Dismiss notification"><X className="h-4 w-4" /></button></motion.div>; })}</AnimatePresence></div>, document.body);
}
export function QueryError({ error, onRetry, title = 'Couldn’t load this data' }: { error: unknown; onRetry?: () => void; title?: string }) {
  return <div className="flex flex-col items-center px-5 py-12 text-center"><XCircle className="mb-3 h-7 w-7 text-red-500" /><h3 className="font-bold">{title}</h3><p className="mt-2 max-w-md text-xs leading-5 text-[var(--muted)]">{getErrorMessage(error)}</p>{onRetry && <Button className="mt-4" variant="outline" size="sm" onClick={onRetry} leftIcon={<RefreshCw className="h-3.5 w-3.5" />}>Try again</Button>}</div>;
}
export function PageLoader({ label = 'Loading workspace…' }: { label?: string }) {
  return <div className="brand-loader-screen flex min-h-[100svh] flex-col items-center justify-center gap-6" role="status" aria-live="polite"><AnimatedBrandMark size={136} loop /><div className="brand-loader-copy text-center"><p className="display-title text-2xl font-semibold tracking-tight text-[var(--text-primary)]">Power Point Electricals</p><p className="mt-2 text-base font-medium text-[var(--text-secondary)]">{label}</p></div><span className="brand-loader-progress" aria-hidden="true" /></div>;
}
export function TableSkeleton() { return <div className="space-y-3 p-5">{Array.from({ length: 6 }).map((_, index) => <div className="flex gap-4" key={index}><Skeleton className="h-10 w-10" /><Skeleton className="h-10 flex-1" /><Skeleton className="h-10 w-24" /></div>)}</div>; }
export function StatusBadge({ status }: { status?: string }) {
  const value = (status || 'ACTIVE').toUpperCase();
  const variants: Record<string, BadgeVariant> = { COMPLETED: 'success', ACTIVE: 'success', PAID: 'success', RECEIVED: 'success', DRAFT: 'default', PENDING: 'warning', CREDIT: 'warning', PARTIAL: 'warning', CANCELLED: 'danger', INACTIVE: 'danger', OVERDUE: 'danger', CASH: 'info', PAID_OUT: 'info' };
  return <Badge variant={variants[value] || 'default'} dot>{titleCase(value)}</Badge>;
}
export function Breadcrumbs({ items }: { items: Array<{ label: string; href?: string }> }) {
  return <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-xs text-[var(--muted)]">{items.map((item, index) => <span key={`${item.label}-${index}`} className="flex min-w-0 items-center gap-1.5">{index > 0 && <ChevronRight className="h-3 w-3 shrink-0" />}{item.href ? <Link href={item.href} className="truncate transition hover:text-gold">{item.label}</Link> : <span className="truncate font-medium text-[var(--text)]">{item.label}</span>}</span>)}</nav>;
}
export function Can({ roles, children, fallback = null }: { roles: string[]; children: ReactNode; fallback?: ReactNode }) {
  const role = useStore((state) => state.user?.role);
  return roles.includes((role || '').toUpperCase()) ? children : fallback;
}
export function NotificationBell() {
  const [open, setOpen] = useState(false); const { notifications } = useStore();
  return <div className="relative"><Button variant="ghost" size="icon" onClick={() => setOpen(!open)} aria-label="Recent notifications" className="relative"><Bell className="h-[18px] w-[18px]" />{notifications.length > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-gold ring-2 ring-surface" />}</Button><AnimatePresence>{open && <motion.div initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute right-0 top-12 z-50 w-72 rounded-xl border border-line bg-surface p-2 shadow-xl"><div className="flex items-center justify-between px-2 py-2"><p className="text-xs font-bold">Activity</p><button onClick={() => setOpen(false)}><X className="h-3.5 w-3.5" /></button></div>{notifications.length ? notifications.slice().reverse().map((item) => <div key={item.id} className="rounded-lg px-2 py-2.5 hover:bg-gold/5"><p className="text-xs font-semibold">{item.title}</p>{item.message && <p className="mt-1 line-clamp-2 text-[11px] text-[var(--muted)]">{item.message}</p>}</div>) : <p className="px-2 py-6 text-center text-xs text-[var(--muted)]">No recent activity</p>}</motion.div>}</AnimatePresence></div>;
}
