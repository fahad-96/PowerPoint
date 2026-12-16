'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, LogOut, Settings, UserRound } from 'lucide-react';
import { ConfirmDialog, PageHeader } from '@/components/shared';
import { Button, Card, CardContent } from '@/components/ui';
import { workspaceNav } from '@/components/app-shell';
import { authService } from '@/lib/services';
import { hasRole, initials } from '@/lib/utils';
import { useStore } from '@/lib/store';

const sectionFor: Record<string, string> = {
  '/sales-orders': 'Sales', '/purchases': 'Purchasing', '/purchase-orders': 'Purchasing',
  '/suppliers': 'Purchasing', '/payments': 'Finance', '/cashbook': 'Finance',
  '/daybook': 'Finance', '/stock-valuation': 'Inventory', '/stock-movements': 'Inventory',
  '/trade-analytics': 'Business', '/sessions': 'Business', '/expenses': 'Finance',
  '/reports': 'Business', '/settings': 'Business',
};

export default function MorePage() {
  const router = useRouter();
  const { user, shop, logout } = useStore();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const sections = useMemo(() => {
    const links = workspaceNav.filter((item) => !['/dashboard', '/sales', '/items', '/customers'].includes(item.href) && hasRole(user?.role, item.roles));
    return ['Inventory', 'Sales', 'Purchasing', 'Finance', 'Business'].map((title) => ({
      title,
      links: links.filter((item) => sectionFor[item.href] === title),
    })).filter((section) => section.links.length > 0);
  }, [user?.role]);

  const signOut = async () => {
    setPending(true);
    try { await authService.logout(); } catch { /* Clear local auth even when the server cannot be reached. */ }
    finally { logout(); router.replace('/login'); }
  };

  return <>
    <PageHeader title="More" description="Business tools, records and account settings." />
    <div className="mx-auto max-w-4xl space-y-5">
      <Card><CardContent className="flex items-center gap-3 p-4 sm:p-5">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-light-primary/10 dark:bg-dark-primary/15 text-sm font-bold text-light-primary dark:text-dark-primary">{initials(user?.name)}</span>
        <div className="min-w-0 flex-1"><p className="truncate font-semibold text-light-on-surface dark:text-dark-on-surface">{user?.name || 'Shop user'}</p><p className="mt-0.5 truncate text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">{shop?.name || 'Business profile'} · {user?.role || 'User'}</p></div>
        <Link href="/settings?tab=users" aria-label="Open profile settings" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-light-on-surface-variant dark:text-dark-on-surface-variant transition hover:bg-light-primary/10 dark:hover:bg-dark-primary/15 hover:text-light-on-surface dark:hover:text-dark-on-surface"><UserRound className="h-4 w-4" /></Link>
        <Link href="/settings" aria-label="Open business settings" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-light-on-surface-variant dark:text-dark-on-surface-variant transition hover:bg-light-primary/10 dark:hover:bg-dark-primary/15 hover:text-light-on-surface dark:hover:text-dark-on-surface"><Settings className="h-4 w-4" /></Link>
      </CardContent></Card>

      {sections.map((section) => <section key={section.title} aria-label={section.title}>
        <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-[.16em] text-light-on-surface-variant dark:text-dark-on-surface-variant">{section.title}</h2>
        <Card><CardContent className="divide-y divide-light-on-surface/10 dark:divide-dark-on-surface/10 p-1 sm:p-2">
          {section.links.map((item) => <Link key={item.href} href={item.href} className="group flex min-h-14 items-center gap-3 rounded-xl px-3 transition-colors hover:bg-light-primary/10 dark:hover:bg-dark-primary/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-light-primary">
            <item.icon aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant transition-colors group-hover:text-light-primary dark:group-hover:text-dark-primary" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-light-on-surface dark:text-dark-on-surface">{item.label}</span>
            <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant opacity-60" />
          </Link>)}
        </CardContent></Card>
      </section>)}

      <Button variant="danger" className="w-full justify-center" onClick={() => setConfirmOpen(true)} leftIcon={<LogOut className="h-4 w-4" />}>Sign out</Button>
    </div>
    <ConfirmDialog open={confirmOpen} onClose={() => setConfirmOpen(false)} onConfirm={() => void signOut()} loading={pending} title="Sign out of this device?" description="You will need to sign in again to access this business workspace." confirmLabel="Sign out" />
  </>;
}
