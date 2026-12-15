'use client';

import { ReactNode, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowLeftRight, BarChart3, BookOpen, BookOpenCheck, Box, ChevronDown, ClipboardList, CreditCard, FileBarChart, LayoutDashboard, LogOut, Menu, Monitor, MonitorSmartphone, Moon, PackageCheck, Plus, ReceiptIndianRupee, Settings, ShoppingBag, ShoppingCart, Sun, Truck, Users, UserRound, WalletCards, X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { ConfirmDialog, Logo, PageLoader } from './shared';
import { FloatingBolts } from './FloatingBolts';
import { Button, DropdownMenu } from './ui';
import { useStore, type Theme } from '@/lib/store';
import { authService } from '@/lib/services';
import { cn, getId, hasRole, initials } from '@/lib/utils';
import { BrandEmblem } from './brand-emblem';

export const workspaceNav = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'MANAGER', 'STAFF', 'ACCOUNTANT'] },
  { label: 'POS / Sales', href: '/sales', icon: ShoppingCart, roles: ['ADMIN', 'MANAGER', 'STAFF'] },
  { label: 'Sales orders', href: '/sales-orders', icon: ClipboardList, roles: ['ADMIN', 'MANAGER', 'STAFF'] },
  { label: 'Purchases', href: '/purchases', icon: ShoppingBag, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'] },
  { label: 'Purchase orders', href: '/purchase-orders', icon: PackageCheck, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'] },
  { label: 'Suppliers', href: '/suppliers', icon: Truck, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'] },
  { label: 'Items', href: '/items', icon: Box, roles: ['ADMIN', 'MANAGER', 'STAFF', 'ACCOUNTANT'] },
  { label: 'Customers', href: '/customers', icon: Users, roles: ['ADMIN', 'MANAGER', 'STAFF', 'ACCOUNTANT'] },
  { label: 'Payments', href: '/payments', icon: WalletCards, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'] },
  { label: 'Cash book', href: '/cashbook', icon: BookOpen, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'] },
  { label: 'Day book', href: '/daybook', icon: BookOpenCheck, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'] },
  { label: 'Stock valuation', href: '/stock-valuation', icon: FileBarChart, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'] },
  { label: 'Stock movements', href: '/stock-movements', icon: ArrowLeftRight, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'] },
  { label: 'Trade analytics', href: '/trade-analytics', icon: BarChart3, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'] },
  { label: 'Active devices', href: '/sessions', icon: MonitorSmartphone, roles: ['ADMIN', 'MANAGER', 'STAFF', 'ACCOUNTANT'] },
  { label: 'Expenses', href: '/expenses', icon: ReceiptIndianRupee, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'] },
  { label: 'Reports', href: '/reports', icon: FileBarChart, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'] },
  { label: 'Settings', href: '/settings', icon: Settings, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'] },
];
const mobileNav = [workspaceNav[0], workspaceNav[1], workspaceNav[6], workspaceNav[7]];
const labels: Record<string, string> = { dashboard: 'Dashboard', more: 'More', sales: 'POS / Sales', 'sales-orders': 'Sales orders', purchases: 'Purchases', 'purchase-orders': 'Purchase orders', suppliers: 'Suppliers', items: 'Inventory', customers: 'Customers', payments: 'Payments', cashbook: 'Cash book', daybook: 'Day book', sessions: 'Active devices', 'stock-valuation': 'Stock valuation', 'stock-movements': 'Stock movements', 'trade-analytics': 'Trade analytics', expenses: 'Expenses', reports: 'Reports', settings: 'Settings', new: 'Create new', edit: 'Edit' };
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname(), router = useRouter();
  const { token, user, shop, logout, sidebarOpen, setSidebarOpen, theme, designTheme, setTheme, updateUser, updateShop } = useStore();
  const [hydrated, setHydrated] = useState(false);
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [logoutPending, setLogoutPending] = useState(false);
  useEffect(() => {
    setHydrated(useStore.persist.hasHydrated());
    return useStore.persist.onFinishHydration(() => setHydrated(true));
  }, []);
  useEffect(() => setSidebarOpen(false), [pathname, setSidebarOpen]);
  useEffect(() => {
    document.body.style.overflow = sidebarOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [sidebarOpen]);
  useEffect(() => {
    let frame = 0;
    const updateScrollState = (event?: Event) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const eventScrollTop = event?.target instanceof HTMLElement ? event.target.scrollTop : 0;
        const scrollTop = Math.max(window.scrollY, document.documentElement.scrollTop, document.body.scrollTop, document.scrollingElement?.scrollTop || 0, eventScrollTop);
        setHeaderScrolled(scrollTop > 8);
      });
    };
    updateScrollState();
    window.addEventListener('scroll', updateScrollState, { passive: true });
    document.addEventListener('scroll', updateScrollState, { passive: true, capture: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', updateScrollState);
      document.removeEventListener('scroll', updateScrollState, true);
    };
  }, []);
  useEffect(() => {
    let frame = 0;
    const syncBrowserTheme = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const root = document.documentElement;
        const background = getComputedStyle(root).getPropertyValue('--bg-secondary').trim();
        const color = background || (root.classList.contains('dark') ? '#0b0a08' : '#faf6ea');
        document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
          meta.setAttribute('content', color);
          meta.removeAttribute('media');
        });
        document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-status-bar-style"]')?.setAttribute('content', 'black-translucent');
      });
    };
    syncBrowserTheme();
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
    if (theme === 'system') systemTheme.addEventListener('change', syncBrowserTheme);
    return () => { cancelAnimationFrame(frame); systemTheme.removeEventListener('change', syncBrowserTheme); };
  }, [theme, designTheme]);
  const sessionQuery = useQuery({ queryKey: ['session'], queryFn: authService.me, enabled: hydrated, staleTime: 30000, retry: false });
  useEffect(() => {
    if (!sessionQuery.data || sessionQuery.isFetching) return;
    useStore.getState().setAuth(sessionQuery.data.token, sessionQuery.data.user, sessionQuery.data.shop);
    updateUser(sessionQuery.data.user);
    updateShop(sessionQuery.data.shop);
  }, [sessionQuery.data, sessionQuery.isFetching, updateUser, updateShop]);
  useEffect(() => {
    const status = (sessionQuery.error as { response?: { status?: number } } | null)?.response?.status;
    if (sessionQuery.isError && status === 401 && hydrated) {
      logout();
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [sessionQuery.isError, sessionQuery.error, hydrated, logout, router, pathname]);
  const crumbs = useMemo(() => pathname.split('/').filter(Boolean).map((part, index, parts) => ({ label: labels[part] || (/^[a-f\d]{24}$/i.test(part) ? 'Details' : part), href: index < parts.length - 1 && !/^[a-f\d]{24}$/i.test(part) ? `/${parts.slice(0, index + 1).join('/')}` : undefined })), [pathname]);
  const allowedNav = workspaceNav.filter((item) => hasRole(user?.role, item.roles));
  if (!hydrated || (!token && (sessionQuery.isLoading || !sessionQuery.isError))) return <PageLoader label="Restoring your workspace…" />;
  if (!token && sessionQuery.isError && (sessionQuery.error as { response?: { status?: number } } | null)?.response?.status !== 401) return <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--bg)] p-6 text-center"><p className="text-sm font-semibold">Could not verify your session</p><p className="max-w-md text-xs text-[var(--muted)]">Check that the API is available, then try again.</p><Button variant="outline" onClick={() => void sessionQuery.refetch()}>Try again</Button></div>;
  const doLogout = async () => {
    setLogoutPending(true);
    try { await authService.logout(); } catch { /* Local credentials must still be cleared if the server is unreachable. */ }
    finally { logout(); setSidebarOpen(false); router.replace('/login'); }
  };
  return <div className="dashboard-shell relative isolate min-h-screen">
    <div className="hero-glow" aria-hidden="true" />
    <FloatingBolts count={20} />
    <AnimatePresence>{sidebarOpen && <motion.button aria-label="Close navigation" className="fixed inset-0 z-[105] bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSidebarOpen(false)} />}</AnimatePresence>
    <aside aria-label="All app sections" aria-hidden={!sidebarOpen} className={cn('dashboard-sidebar mobile-section-drawer fixed inset-0 z-[110] flex h-[100dvh] w-screen flex-col border-line bg-[var(--bg-card)] text-[var(--text-primary)] transition-transform duration-300 will-change-transform', sidebarOpen ? 'translate-x-0' : 'translate-x-full')}>
      <div className="flex h-[calc(60px+env(safe-area-inset-top))] shrink-0 items-center justify-between border-b border-line px-5 pt-[env(safe-area-inset-top)]"><Logo /><Button variant="ghost" size="icon" className="text-[var(--muted)] hover:text-[var(--text-primary)]" onClick={() => setSidebarOpen(false)} aria-label="Close navigation"><X className="h-5 w-5" /></Button></div>
      <nav className="scrollbar-none mx-auto grid min-h-0 w-full max-w-4xl flex-1 content-start grid-cols-1 gap-1 overflow-y-auto overscroll-contain px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:grid-cols-2 sm:gap-2 sm:px-6">
        <div className="mobile-drawer-account col-span-full mb-2 flex items-center gap-3 rounded-2xl border border-line bg-raised/60 px-4 py-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-gradient text-xs font-bold text-[#211804]">{initials(user?.name)}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{user?.name || 'Shop admin'}</p><p className="mt-0.5 truncate text-[10px] font-medium uppercase tracking-[.14em] text-[var(--muted)]">{shop?.name || 'Power Point Electricals'} · {user?.role || 'Admin'}</p></div><button type="button" onClick={() => { setSidebarOpen(false); router.push('/settings'); }} className="rounded-xl p-2 text-[var(--muted)] transition hover:bg-gold/10 hover:text-gold" aria-label="Business profile settings"><Settings className="h-4 w-4" /></button></div>
        <p className="col-span-full mb-1 px-3 text-[9px] font-bold uppercase tracking-[.2em] text-[var(--muted)]">Workspace</p>{allowedNav.map((item) => { const active = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`)); return <Link key={item.href} href={item.href} onClick={() => setSidebarOpen(false)} className={cn('group relative flex min-h-12 items-center gap-3 rounded-xl px-4 text-sm font-semibold transition-all', active ? 'bg-gold/12 text-gold' : 'text-[var(--text-secondary)] hover:bg-raised hover:text-[var(--text-primary)]')}>{active && <motion.span layoutId="nav-active" className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-gold-gradient" />}<item.icon className={cn('h-[18px] w-[18px]', active ? 'text-gold' : 'text-[var(--muted)] group-hover:text-gold')} />{item.label}{item.label === 'POS / Sales' && <span className="ml-auto rounded bg-gold/10 px-1.5 py-0.5 font-mono text-[8px] text-gold">F2</span>}</Link>; })}
        <button onClick={() => setLogoutConfirmOpen(true)} className="col-span-full mt-3 flex min-h-11 w-full items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/8 px-4 text-sm font-semibold text-red-500 transition hover:bg-red-500/15" aria-label="Sign out"><LogOut className="h-4 w-4" />Sign out</button>
      </nav>
    </aside>
    <div className="min-h-screen">
      <header className={cn('dashboard-topbar sticky top-0 z-30 grid h-14 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-b border-line px-2.5 text-[var(--text-primary)] backdrop-blur-xl sm:h-[73px] sm:gap-3 sm:px-5 lg:px-8', headerScrolled && 'is-scrolled')}>
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Button variant="ghost" size="icon" className="hidden md:inline-flex" onClick={() => setSidebarOpen(true)} aria-label="Open navigation"><Menu className="h-5 w-5" /></Button>
          {pathname === '/dashboard' ? <button type="button" className="mobile-profile-button md:hidden" aria-label="Business profile settings" title="Business profile settings" onClick={() => router.push('/settings')}><BrandEmblem alt={shop?.name || 'Power Point Electricals'} width={36} height={36} className="h-9 w-9 rounded-xl object-cover" /></button> : <Button variant="ghost" size="icon" className="mobile-back-button md:hidden" onClick={() => { if (window.history.length > 1) router.back(); else router.push('/dashboard'); }} aria-label="Go back"><ArrowLeft className="h-5 w-5" /></Button>}
          <div className="hidden min-w-0 items-center gap-2 text-xs md:flex">{crumbs.map((crumb, index) => <span key={index} className="flex min-w-0 items-center gap-2">{index > 0 && <span className="text-line">/</span>}{crumb.href ? <Link href={crumb.href} className="truncate text-[var(--muted)] hover:text-gold">{crumb.label}</Link> : <span className="max-w-40 truncate font-semibold">{crumb.label}</span>}</span>)}</div>
          <span className="mobile-header-title min-w-0 flex-1 truncate text-sm md:hidden">{pathname === '/dashboard' ? 'Dashboard' : crumbs.at(-1)?.label || 'Workspace'}</span>
        </div>
        <div className="dashboard-shop-title hidden max-w-[34vw] truncate px-2 text-center md:block" title={shop?.name || 'Your Shop'}>{shop?.name || 'Your Shop'}</div>
        <div className="hidden shrink-0 items-center justify-self-end gap-1 sm:gap-1.5 md:flex">{hasRole(user?.role, ['ADMIN', 'MANAGER', 'STAFF']) && <><Button variant="primary" size="sm" className="mr-1 hidden lg:inline-flex" onClick={() => router.push('/sales/new')} leftIcon={<Plus className="h-4 w-4" />}>New sale</Button><Button variant="primary" size="icon" className="h-9 w-9 lg:hidden" aria-label="New sale" onClick={() => router.push('/sales/new')}><Plus className="h-4 w-4" /></Button></>}<DropdownMenu label="Choose color theme" trigger={<span className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--muted)] transition hover:bg-gold/10 hover:text-gold">{theme === 'light' ? <Sun className="h-[18px] w-[18px]" /> : theme === 'dark' ? <Moon className="h-[18px] w-[18px]" /> : <Monitor className="h-[18px] w-[18px]" />}</span>} items={(['light', 'dark', 'system'] as Theme[]).map((value) => ({ label: `${value[0].toUpperCase()}${value.slice(1)}${theme === value ? ' ✓' : ''}`, icon: value === 'light' ? <Sun className="h-4 w-4" /> : value === 'dark' ? <Moon className="h-4 w-4" /> : <Monitor className="h-4 w-4" />, onClick: () => setTheme(value) }))} /><DropdownMenu label="Account menu" trigger={<span className="ml-1 flex items-center gap-2 rounded-xl p-1 transition hover:bg-gold/10"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gold-gradient text-[10px] font-bold text-[#211804]">{initials(user?.name)}</span><ChevronDown className="hidden h-3.5 w-3.5 text-[var(--muted)] sm:block" /></span>} items={[{ label: 'More sections', icon: <Menu className="h-4 w-4" />, onClick: () => router.push('/more') }, { label: 'Shop settings', icon: <Settings className="h-4 w-4" />, onClick: () => router.push('/settings') }, { label: 'My profile', icon: <UserRound className="h-4 w-4" />, onClick: () => router.push('/settings?tab=users') }, { label: 'Sign out', icon: <LogOut className="h-4 w-4" />, onClick: () => setLogoutConfirmOpen(true), danger: true }]} /></div>
        <div className="mobile-header-actions flex items-center justify-self-end gap-1 md:hidden">
          <button type="button" className="mobile-header-icon" aria-label="Toggle color theme" title="Toggle color theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}</button>
        </div>
      </header>
      <main className="dashboard-page mx-auto w-full max-w-[1600px] p-3 pb-28 sm:p-6 sm:pb-28 md:pb-6 lg:p-8">{children}</main>
    </div>
    <nav aria-label="Primary navigation" className="mobile-bottom-nav md:hidden">
      {mobileNav.filter((item) => hasRole(user?.role, item.roles)).map((item) => {
        const active = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`));
        return <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined} className={cn('mobile-nav-item', active && 'is-active')}><item.icon aria-hidden="true" /><span>{item.label === 'Dashboard' ? 'Home' : item.label === 'POS / Sales' ? 'Sales' : item.label}</span></Link>;
      })}
      <Link href="/more" aria-current={pathname === '/more' ? 'page' : undefined} className={cn('mobile-nav-item', pathname === '/more' && 'is-active')} aria-label="More sections"><Menu aria-hidden="true" /><span>More</span></Link>
    </nav>
    <ConfirmDialog open={logoutConfirmOpen} onClose={() => setLogoutConfirmOpen(false)} onConfirm={() => void doLogout()} loading={logoutPending} title="Sign out of this device?" description="You will need to sign in again to access this business workspace." confirmLabel="Sign out" />
  </div>;
}
