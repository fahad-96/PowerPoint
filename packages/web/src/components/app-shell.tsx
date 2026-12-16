'use client';

import { ReactNode, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  BookOpenCheck,
  Box,
  ChevronDown,
  ClipboardList,
  FileBarChart,
  LayoutDashboard,
  LogOut,
  Menu,
  Monitor,
  MonitorSmartphone,
  Moon,
  PackageCheck,
  Plus,
  ReceiptIndianRupee,
  Search,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Sun,
  Truck,
  UserRound,
  Users,
  WalletCards,
  X,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { ConfirmDialog, Logo, NotificationBell, PageLoader } from './shared';
import { LiquidBackdrop } from './liquid-backdrop';
import { DashboardSearch } from './dashboard-search';
import { Button, DropdownMenu, Modal } from './ui';
import { useStore, type Theme } from '@/lib/store';
import { authService } from '@/lib/services';
import { cn, getId, hasRole, initials } from '@/lib/utils';
import { BrandEmblem } from './brand-emblem';

export const workspaceNav = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'MANAGER', 'STAFF', 'ACCOUNTANT'], primary: true },
  { label: 'POS / Sales', href: '/sales', icon: ShoppingCart, roles: ['ADMIN', 'MANAGER', 'STAFF'], primary: true },
  { label: 'Sales orders', href: '/sales-orders', icon: ClipboardList, roles: ['ADMIN', 'MANAGER', 'STAFF'], primary: true },
  { label: 'Purchases', href: '/purchases', icon: ShoppingBag, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'], primary: true },
  { label: 'Purchase orders', href: '/purchase-orders', icon: PackageCheck, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'], primary: false },
  { label: 'Suppliers', href: '/suppliers', icon: Truck, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'], primary: false },
  { label: 'Inventory', href: '/items', icon: Box, roles: ['ADMIN', 'MANAGER', 'STAFF', 'ACCOUNTANT'], primary: true },
  { label: 'Customers', href: '/customers', icon: Users, roles: ['ADMIN', 'MANAGER', 'STAFF', 'ACCOUNTANT'], primary: true },
  { label: 'Payments', href: '/payments', icon: WalletCards, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'], primary: true },
  { label: 'Cash book', href: '/cashbook', icon: BookOpen, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'], primary: false },
  { label: 'Day book', href: '/daybook', icon: BookOpenCheck, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'], primary: false },
  { label: 'Stock valuation', href: '/stock-valuation', icon: FileBarChart, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'], primary: false },
  { label: 'Stock movements', href: '/stock-movements', icon: ArrowLeftRight, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'], primary: false },
  { label: 'Trade analytics', href: '/trade-analytics', icon: BarChart3, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'], primary: false },
  { label: 'Active devices', href: '/sessions', icon: MonitorSmartphone, roles: ['ADMIN', 'MANAGER', 'STAFF', 'ACCOUNTANT'], primary: false },
  { label: 'Expenses', href: '/expenses', icon: ReceiptIndianRupee, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'], primary: false },
  { label: 'Reports & GST', href: '/reports', icon: FileBarChart, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'], primary: true },
  { label: 'Settings', href: '/settings', icon: Settings, roles: ['ADMIN', 'MANAGER', 'ACCOUNTANT'], primary: true },
];

const mobileNav = [
  { label: 'Home', href: '/dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'MANAGER', 'STAFF', 'ACCOUNTANT'] },
  { label: 'Sales', href: '/sales', icon: ShoppingCart, roles: ['ADMIN', 'MANAGER', 'STAFF'] },
  { label: 'Items', href: '/items', icon: Box, roles: ['ADMIN', 'MANAGER', 'STAFF', 'ACCOUNTANT'] },
  { label: 'Parties', href: '/customers', icon: Users, roles: ['ADMIN', 'MANAGER', 'STAFF', 'ACCOUNTANT'] },
];

const labels: Record<string, string> = {
  dashboard: 'Dashboard',
  more: 'More',
  sales: 'POS & Sales',
  'sales-orders': 'Sales orders',
  purchases: 'Purchases',
  'purchase-orders': 'Purchase orders',
  suppliers: 'Suppliers',
  items: 'Inventory',
  customers: 'Customers',
  payments: 'Payments',
  cashbook: 'Cash book',
  daybook: 'Day book',
  sessions: 'Active devices',
  'stock-valuation': 'Stock valuation',
  'stock-movements': 'Stock movements',
  'trade-analytics': 'Trade analytics',
  expenses: 'Expenses',
  reports: 'Reports & GST',
  settings: 'Settings',
  new: 'New entry',
  edit: 'Edit',
};

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { token, user, shop, logout, sidebarOpen, setSidebarOpen, theme, designTheme, setTheme, updateUser, updateShop } =
    useStore();
  const [hydrated, setHydrated] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [logoutPending, setLogoutPending] = useState(false);

  useEffect(() => {
    setHydrated(useStore.persist.hasHydrated());
    return useStore.persist.onFinishHydration(() => setHydrated(true));
  }, []);

  useEffect(() => {
    setSidebarOpen(false);
    setMobileSearchOpen(false);
  }, [pathname, setSidebarOpen]);

  useEffect(() => {
    document.body.style.overflow = sidebarOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [sidebarOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'F2' && !pathname.startsWith('/sales/new')) {
        event.preventDefault();
        router.push('/sales/new');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pathname, router]);

  useEffect(() => {
    let frame = 0;
    const syncBrowserTheme = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const root = document.documentElement;
        const dark = root.classList.contains('dark');
        const color = dark ? '#10131A' : '#F9F9FF';
        document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
          meta.setAttribute('content', color);
          meta.removeAttribute('media');
        });
        document
          .querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-status-bar-style"]')
          ?.setAttribute('content', 'black-translucent');
      });
    };
    syncBrowserTheme();
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
    if (theme === 'system') systemTheme.addEventListener('change', syncBrowserTheme);
    return () => {
      cancelAnimationFrame(frame);
      systemTheme.removeEventListener('change', syncBrowserTheme);
    };
  }, [theme, designTheme]);

  const sessionQuery = useQuery({
    queryKey: ['session'],
    queryFn: authService.me,
    enabled: hydrated,
    staleTime: 30000,
    retry: false,
  });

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

  const crumbs = useMemo(
    () =>
      pathname
        .split('/')
        .filter(Boolean)
        .map((part, index, parts) => ({
          label: labels[part] || (/^[a-f\d]{24}$/i.test(part) ? 'Details' : part),
          href:
            index < parts.length - 1 && !/^[a-f\d]{24}$/i.test(part) ? `/${parts.slice(0, index + 1).join('/')}` : undefined,
        })),
    [pathname],
  );

  const allowedNav = workspaceNav.filter((item) => hasRole(user?.role, item.roles));
  const railPrimaryNav = allowedNav.filter((item) => item.primary);

  if (!hydrated || (!token && (sessionQuery.isLoading || !sessionQuery.isError))) {
    return (
      <div className="relative min-h-screen">
        <LiquidBackdrop />
        <PageLoader label="Restoring your workspace…" />
      </div>
    );
  }

  if (!token && sessionQuery.isError && (sessionQuery.error as { response?: { status?: number } } | null)?.response?.status !== 401) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
        <LiquidBackdrop />
        <div className="glass-panel max-w-md p-6">
          <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">Could not verify your session</p>
          <p className="mt-1 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Check that the API is available, then try again.
          </p>
          <Button className="mt-4" variant="outline" onClick={() => void sessionQuery.refetch()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const doLogout = async () => {
    setLogoutPending(true);
    try {
      await authService.logout();
    } catch {
      /* Local credentials must still be cleared if the server is unreachable. */
    } finally {
      logout();
      setSidebarOpen(false);
      router.replace('/login');
    }
  };

  const pageTitle = pathname === '/dashboard' ? 'Power Point' : crumbs.at(-1)?.label || 'Workspace';
  const isNewSaleMobile = pathname === '/sales/new';

  return (
    <div className="dashboard-shell relative isolate min-h-screen">
      <LiquidBackdrop />

      {/* Slide-over Full Workspace Drawer (accessible on all viewports via Menu / All tools) */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.button
            aria-label="Close navigation"
            className="fixed inset-0 z-[105] bg-black/50 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>
      <aside
        aria-label="All app sections"
        aria-hidden={!sidebarOpen}
        className={cn(
          'mobile-section-drawer fixed inset-y-0 right-0 z-[110] flex h-[100dvh] w-full max-w-md flex-col bg-light-surface-container-lowest/85 dark:bg-dark-surface-container-low/90 backdrop-blur-2xl border-l border-light-surface-container-lowest/60 dark:border-dark-on-surface/15 text-light-on-surface dark:text-dark-on-surface shadow-2xl transition-transform duration-300 will-change-transform',
          sidebarOpen ? 'translate-x-0' : 'translate-x-full',
        )}
      >
        <div className="flex h-[calc(64px+env(safe-area-inset-top))] shrink-0 items-center justify-between border-b border-light-surface-container-lowest/50 dark:border-dark-on-surface/10 px-5 pt-[env(safe-area-inset-top)]">
          <Logo />
          <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(false)} aria-label="Close navigation">
            <X className="h-5 w-5" />
          </Button>
        </div>
        <nav className="scrollbar-none flex-1 space-y-1 overflow-y-auto overscroll-contain px-4 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="mb-3 flex items-center gap-3 rounded-lg glass-tile px-4 py-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-light-primary/85 dark:bg-dark-primary/90 font-label text-label-lg text-light-on-primary dark:text-dark-on-primary">
              {initials(user?.name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                {user?.name || 'Shop admin'}
              </p>
              <p className="mt-0.5 truncate font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {shop?.name || 'Power Point Electricals'} · {user?.role || 'Admin'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                router.push('/settings');
              }}
              className="rounded-full p-2 text-light-on-surface-variant dark:text-dark-on-surface-variant transition hover:bg-light-primary/10 hover:text-light-primary dark:hover:text-dark-primary"
              aria-label="Business profile settings"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>

          <p className="px-3 pb-1 font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            All Workspace Modules
          </p>
          {allowedNav.map((item) => {
            const active = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  'flex min-h-11 items-center gap-3 rounded-full px-4 py-2.5 font-label text-label-lg transition-all duration-state-change',
                  active
                    ? 'bg-light-primary/85 dark:bg-dark-primary/90 text-light-on-primary dark:text-dark-on-primary shadow-sm'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-lowest/55 dark:hover:bg-dark-surface-container-high/55 hover:text-light-on-surface dark:hover:text-dark-on-surface',
                )}
              >
                <item.icon className="h-[18px] w-[18px] shrink-0" />
                <span className="truncate">{item.label}</span>
                {item.href === '/sales' && (
                  <span className="ml-auto rounded-full bg-light-surface-container-lowest/75 dark:bg-dark-surface-container-high/70 px-2 py-0.5 font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                    F2
                  </span>
                )}
              </Link>
            );
          })}

          <button
            onClick={() => setLogoutConfirmOpen(true)}
            className="mt-4 flex min-h-11 w-full items-center gap-3 rounded-full border border-light-error/25 dark:border-dark-error/25 bg-light-error/10 dark:bg-dark-error/15 px-4 font-label text-label-lg text-light-error dark:text-dark-error transition hover:bg-light-error/20"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </nav>
      </aside>

      {/* Main Centered Liquid Glass Container (max-w-[1440px]) */}
      <div className="mobile-safe-area-shell mx-auto flex min-h-screen max-w-[1440px] gap-gutter-lg p-gutter-md lg:p-gutter-lg">
        {/* Floating Liquid Glass Desktop Navigation Rail */}
        <aside
          aria-label="Workspace navigation"
          className="dashboard-sidebar hidden lg:flex w-64 shrink-0 flex-col justify-between rounded-xl bg-light-surface-container-lowest/30 dark:bg-dark-surface-container-low/45 backdrop-blur-2xl border border-light-surface-container-lowest/55 dark:border-dark-on-surface/15 p-gutter-md shadow-glass-rail dark:shadow-glass-rail-dark sticky top-6 self-start min-h-[calc(100vh-48px)]"
        >
          <div className="flex flex-col gap-gutter-lg">
            {/* Brand Header */}
            <div className="px-2 pt-1">
              <Logo />
            </div>

            {/* Primary Navigation */}
            <nav className="flex flex-col gap-gutter-xs" aria-label="Primary sections">
              <span className="px-3 pb-1 font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Workspace
              </span>

              {railPrimaryNav.map((item) => {
                const active =
                  pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex items-center justify-between rounded-full px-4 py-2.5 transition-all duration-state-change active:scale-95',
                      active
                        ? 'bg-light-primary/85 dark:bg-dark-primary/90 backdrop-blur-xl border border-light-surface-container-lowest/45 dark:border-dark-on-surface/20 text-light-on-primary dark:text-dark-on-primary shadow-sm'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-lowest/45 dark:hover:bg-dark-surface-container-high/45 hover:text-light-on-surface dark:hover:text-dark-on-surface',
                    )}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                      <span className="truncate font-label text-label-lg">{item.label}</span>
                    </span>
                    {item.href === '/sales' && (
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 font-mono text-mono-sm',
                          active
                            ? 'bg-light-surface-container-lowest/85 text-light-primary'
                            : 'bg-light-surface-container-low/80 dark:bg-dark-surface-container-high/60 text-light-on-surface-variant dark:text-dark-on-surface-variant',
                        )}
                      >
                        F2
                      </span>
                    )}
                  </Link>
                );
              })}

              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="mt-1 flex items-center justify-between rounded-full px-4 py-2.5 text-light-on-surface-variant dark:text-dark-on-surface-variant transition-colors duration-state-change hover:bg-light-surface-container-lowest/45 dark:hover:bg-dark-surface-container-high/45 hover:text-light-on-surface dark:hover:text-dark-on-surface"
              >
                <span className="flex items-center gap-3">
                  <Menu className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  <span className="font-label text-label-lg">All tools</span>
                </span>
                <span className="font-mono text-mono-sm opacity-70">{allowedNav.length}</span>
              </button>
            </nav>
          </div>

          {/* Shop Owner Profile Pill */}
          <button
            type="button"
            onClick={() => router.push('/settings?tab=users')}
            className="mt-gutter-lg flex w-full items-center gap-3 rounded-lg bg-light-surface-container-lowest/45 dark:bg-dark-surface-container/50 backdrop-blur-xl border border-light-outline-variant/50 dark:border-dark-on-surface/15 p-3 text-left transition hover:bg-light-surface-container-lowest/75 dark:hover:bg-dark-surface-container-high/60"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-light-primary/85 dark:bg-dark-primary/90 backdrop-blur-xl border border-light-surface-container-lowest/45 dark:border-dark-on-surface/20 text-light-on-primary dark:text-dark-on-primary">
              <span className="font-label text-label-lg">{initials(user?.name)}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                {user?.name || 'Owner'}
              </p>
              <p className="truncate font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {user?.role || 'Admin'} · {shop?.city || 'Main Branch'}
              </p>
            </div>
          </button>
        </aside>

        {/* Main Liquid Glass Workspace */}
        <div className="flex min-w-0 flex-1 flex-col gap-gutter-md lg:gap-gutter-lg">
          {/* Desktop Floating Top Glass Toolbar */}
          <header className="dashboard-topbar no-print sticky top-6 z-30 hidden md:flex items-center justify-between gap-gutter-md rounded-full bg-light-surface-container-lowest/35 dark:bg-dark-surface-container-low/50 backdrop-blur-2xl border border-light-surface-container-lowest/60 dark:border-dark-on-surface/15 px-gutter-lg py-2.5 shadow-glass-bar dark:shadow-glass-rail-dark">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden h-9 w-9"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </Button>
              <DashboardSearch inline />
            </div>

            <div className="flex shrink-0 items-center gap-gutter-sm">
              <NotificationBell />

              <DropdownMenu
                label="Choose color theme"
                trigger={
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-light-surface-container-lowest/75 dark:bg-dark-surface-container-high/55 backdrop-blur-xl border border-light-outline-variant/80 dark:border-dark-on-surface/15 text-light-on-surface dark:text-dark-on-surface shadow-sm transition hover:bg-light-surface-container-lowest">
                    {theme === 'light' ? (
                      <Sun className="h-[18px] w-[18px]" />
                    ) : theme === 'dark' ? (
                      <Moon className="h-[18px] w-[18px]" />
                    ) : (
                      <Monitor className="h-[18px] w-[18px]" />
                    )}
                  </span>
                }
                items={(['light', 'dark', 'system'] as Theme[]).map((value) => ({
                  label: `${value[0].toUpperCase()}${value.slice(1)}${theme === value ? ' ✓' : ''}`,
                  icon:
                    value === 'light' ? (
                      <Sun className="h-4 w-4" />
                    ) : value === 'dark' ? (
                      <Moon className="h-4 w-4" />
                    ) : (
                      <Monitor className="h-4 w-4" />
                    ),
                  onClick: () => setTheme(value),
                }))}
              />

              {hasRole(user?.role, ['ADMIN', 'MANAGER']) && (
                <Button variant="secondary" className="hidden xl:inline-flex" onClick={() => router.push('/items/new')}>
                  Add item
                </Button>
              )}

              {hasRole(user?.role, ['ADMIN', 'MANAGER', 'STAFF']) && (
                <Button
                  variant="primary"
                  onClick={() => router.push('/sales/new')}
                  leftIcon={<Plus className="h-4 w-4" />}
                >
                  New invoice
                </Button>
              )}

              <DropdownMenu
                label="Account menu"
                trigger={
                  <span className="ml-0.5 flex items-center gap-1.5 rounded-full p-1 transition hover:bg-light-surface-container-lowest/45 dark:hover:bg-dark-surface-container-high/45">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-light-primary/85 dark:bg-dark-primary/90 font-label text-label-sm text-light-on-primary dark:text-dark-on-primary">
                      {initials(user?.name)}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
                  </span>
                }
                items={[
                  { label: 'More sections', icon: <Menu className="h-4 w-4" />, onClick: () => router.push('/more') },
                  { label: 'Shop settings', icon: <Settings className="h-4 w-4" />, onClick: () => router.push('/settings') },
                  {
                    label: 'My profile',
                    icon: <UserRound className="h-4 w-4" />,
                    onClick: () => router.push('/settings?tab=users'),
                  },
                  {
                    label: 'Sign out',
                    icon: <LogOut className="h-4 w-4" />,
                    onClick: () => setLogoutConfirmOpen(true),
                    danger: true,
                  },
                ]}
              />
            </div>
          </header>

          {/* Floating Liquid Glass Mobile Header */}
          <header className="dashboard-topbar dashboard-mobile-topbar no-print sticky top-3 z-30 flex items-center justify-between gap-2 rounded-full bg-light-surface-container-lowest/70 dark:bg-dark-surface-container-low/65 backdrop-blur-2xl border border-light-outline-variant/60 dark:border-dark-on-surface/15 px-3 py-2 shadow-glass-bar dark:shadow-glass-rail-dark md:hidden">
            <div className="flex min-w-0 items-center gap-2.5">
              {pathname === '/dashboard' ? (
                <button
                  type="button"
                  aria-label="Business profile settings"
                  onClick={() => router.push('/settings')}
                  className="shrink-0"
                >
                  <BrandEmblem
                    alt={shop?.name || 'Power Point Electricals'}
                    width={32}
                    height={32}
                    className="h-8 w-8 rounded-full object-cover"
                  />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (window.history.length > 1) router.back();
                    else router.push('/dashboard');
                  }}
                  aria-label="Go back"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-light-surface-container-lowest/55 dark:bg-dark-surface-container-high/55 border border-light-surface-container-lowest/60 dark:border-dark-on-surface/15 text-light-on-surface dark:text-dark-on-surface"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              <span className="truncate font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                {pageTitle}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                aria-label="Search workspace"
                onClick={() => setMobileSearchOpen(true)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-light-surface-container-lowest/75 dark:bg-dark-surface-container-high/55 border border-light-outline-variant/70 dark:border-dark-on-surface/15 text-light-on-surface dark:text-dark-on-surface"
              >
                <Search className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Toggle color theme"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-light-surface-container-lowest/75 dark:bg-dark-surface-container-high/55 border border-light-outline-variant/70 dark:border-dark-on-surface/15 text-light-on-surface dark:text-dark-on-surface"
              >
                {theme === 'dark' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </button>
              {hasRole(user?.role, ['ADMIN', 'MANAGER', 'STAFF']) && !isNewSaleMobile && (
                <Link
                  href="/sales/new"
                  className="inline-flex items-center justify-center gap-1 rounded-full bg-light-primary/85 dark:bg-dark-primary/90 backdrop-blur-xl border border-light-surface-container-lowest/45 dark:border-dark-on-surface/20 text-light-on-primary dark:text-dark-on-primary px-3.5 py-2 shadow-sm"
                >
                  <Plus className="h-4 w-4" />
                  <span className="font-label text-label-lg">Sale</span>
                </Link>
              )}
            </div>
          </header>

          <main className="dashboard-page min-w-0 flex-1 pb-28 lg:pb-6">{children}</main>
        </div>
      </div>

      {/* Floating Liquid Glass Mobile Bottom Tab Bar */}
      {!isNewSaleMobile && (
        <nav
          aria-label="Primary navigation"
          className="mobile-bottom-nav no-print fixed bottom-4 inset-x-4 mx-auto max-w-md z-40 flex items-center justify-around rounded-full bg-light-surface-container-lowest/55 dark:bg-dark-surface-container-low/65 backdrop-blur-2xl border border-light-surface-container-lowest/65 dark:border-dark-on-surface/15 px-2 py-1.5 shadow-glass-dock dark:shadow-glass-rail-dark lg:hidden"
        >
          {mobileNav
            .filter((item) => hasRole(user?.role, item.roles))
            .map((item) => {
              const active =
                pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex flex-col items-center gap-0.5 rounded-full px-3.5 py-1.5 transition-all duration-state-change',
                    active
                      ? 'bg-light-primary/85 dark:bg-dark-primary/90 backdrop-blur-xl border border-light-surface-container-lowest/45 dark:border-dark-on-surface/20 text-light-on-primary dark:text-dark-on-primary shadow-sm'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant',
                  )}
                >
                  <item.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  <span className="font-label text-label-sm">{item.label}</span>
                </Link>
              );
            })}
          <Link
            href="/more"
            aria-current={pathname === '/more' ? 'page' : undefined}
            className={cn(
              'flex flex-col items-center gap-0.5 rounded-full px-3.5 py-1.5 transition-all duration-state-change',
              pathname === '/more'
                ? 'bg-light-primary/85 dark:bg-dark-primary/90 backdrop-blur-xl border border-light-surface-container-lowest/45 dark:border-dark-on-surface/20 text-light-on-primary dark:text-dark-on-primary shadow-sm'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant',
            )}
            aria-label="More sections"
          >
            <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="font-label text-label-sm">More</span>
          </Link>
        </nav>
      )}

      {/* Mobile Search Modal */}
      <Modal open={mobileSearchOpen} onClose={() => setMobileSearchOpen(false)} title="Search workspace" size="sm">
        <DashboardSearch />
      </Modal>

      <ConfirmDialog
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={() => void doLogout()}
        loading={logoutPending}
        title="Sign out of this device?"
        description="You will need to sign in again to access this business workspace."
        confirmLabel="Sign out"
      />
    </div>
  );
}
