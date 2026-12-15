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
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold-soft text-sm font-bold text-gold">{initials(user?.name)}</span>
        <div className="min-w-0 flex-1"><p className="truncate font-semibold text-[var(--text-primary)]">{user?.name || 'Shop user'}</p><p className="mt-0.5 truncate text-xs text-[var(--muted)]">{shop?.name || 'Business profile'} · {user?.role || 'User'}</p></div>
        <Link href="/settings?tab=users" aria-label="Open profile settings" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[var(--muted)] transition hover:bg-raised hover:text-[var(--text-primary)]"><UserRound className="h-4 w-4" /></Link>
        <Link href="/settings" aria-label="Open business settings" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[var(--muted)] transition hover:bg-raised hover:text-[var(--text-primary)]"><Settings className="h-4 w-4" /></Link>
      </CardContent></Card>

      {sections.map((section) => <section key={section.title} aria-label={section.title}>
        <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-[.16em] text-[var(--muted)]">{section.title}</h2>
        <Card><CardContent className="divide-y divide-line p-1 sm:p-2">
          {section.links.map((item) => <Link key={item.href} href={item.href} className="group flex min-h-14 items-center gap-3 rounded-xl px-3 transition-colors hover:bg-raised focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--text-tertiary)]">
            <item.icon aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-[var(--muted)] transition-colors group-hover:text-gold" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--text-primary)]">{item.label}</span>
            <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--muted)] opacity-60" />
          </Link>)}
        </CardContent></Card>
      </section>)}

      <Button variant="danger" className="w-full justify-center" onClick={() => setConfirmOpen(true)} leftIcon={<LogOut className="h-4 w-4" />}>Sign out</Button>
    </div>
    <ConfirmDialog open={confirmOpen} onClose={() => setConfirmOpen(false)} onConfirm={() => void signOut()} loading={pending} title="Sign out of this device?" description="You will need to sign in again to access this business workspace." confirmLabel="Sign out" />
  </>;
}
