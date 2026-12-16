'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Box,
  CreditCard,
  IndianRupee,
  PackagePlus,
  Plus,
  ReceiptIndianRupee,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Users,
  WalletCards,
} from 'lucide-react';
import { QueryError, StatusBadge } from '@/components/shared';
import { BrandEmblem } from '@/components/brand-emblem';
import { Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Skeleton, StatCard, Table, type TableColumn } from '@/components/ui';
import { dashboardService, reportService } from '@/lib/services';
import { cn, formatCurrency, formatDate, formatNumber, getId, toDateInput } from '@/lib/utils';
import { useStore } from '@/lib/store';
import type { Item, Purchase, Sale } from '@/lib/types';

function RevenueChart({ data }: { data: Array<{ label: string; revenue: number; profit?: number }> }) {
  if (!data.length) {
    return (
      <EmptyState
        compact
        title="No revenue trend yet"
        description="Completed sales will build your revenue and profit trend."
      />
    );
  }
  const width = 680;
  const height = 210;
  const padX = 48;
  const padTop = 26;
  const padBottom = 34;
  const max = Math.max(...data.map((row) => row.revenue), 1);
  const x = (index: number) => padX + index * ((width - padX - 24) / Math.max(data.length - 1, 1));
  const y = (value: number) => height - padBottom - (value / max) * (height - padTop - padBottom);
  const points = data.map((row, index) => `${x(index)},${y(row.revenue)}`).join(' ');
  const profitPoints = data.map((row, index) => `${x(index)},${y(Math.max(0, row.profit || 0))}`).join(' ');

  return (
    <div>
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[480px]" role="img" aria-label="Revenue and profit trend">
          <defs>
            <linearGradient id="glassBlueArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0066CC" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#0066CC" stopOpacity="0.0" />
            </linearGradient>
          </defs>
          {[0.25, 0.55, 0.9].map((tick) => (
            <g key={tick}>
              <line
                x1={padX}
                x2={width - 20}
                y1={y(max * tick)}
                y2={y(max * tick)}
                stroke="currentColor"
                className="text-light-outline-variant/60 dark:text-dark-outline-variant/40"
                strokeDasharray="4 6"
              />
              <text
                x={4}
                y={y(max * tick) + 4}
                fill="currentColor"
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                fontSize="11"
                fontFamily="Spline Sans Mono, monospace"
              >
                {formatCurrency(max * tick, true)}
              </text>
            </g>
          ))}
          <polygon
            points={`${x(0)},${height - padBottom} ${points} ${x(data.length - 1)},${height - padBottom}`}
            fill="url(#glassBlueArea)"
          />
          <polyline
            points={points}
            fill="none"
            stroke="currentColor"
            className="text-light-primary dark:text-dark-primary"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points={profitPoints}
            fill="none"
            stroke="#047857"
            strokeWidth="2"
            strokeDasharray="5 4"
            strokeLinecap="round"
          />
          {data.map((row, index) => (
            <g key={`${row.label}-${index}`}>
              <circle
                cx={x(index)}
                cy={y(row.revenue)}
                r="4.5"
                className="fill-white dark:fill-dark-surface-container-low stroke-light-primary dark:stroke-dark-primary"
                strokeWidth="2.5"
              />
              <text
                x={x(index)}
                y={height - 10}
                textAnchor="middle"
                fill="currentColor"
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                fontSize="11"
                fontFamily="Instrument Sans, sans-serif"
              >
                {row.label}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <div className="mt-2 flex items-center justify-center gap-gutter-lg">
        <span className="flex items-center gap-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <span className="h-2.5 w-2.5 rounded-full bg-light-primary dark:bg-dark-primary" />
          Revenue
        </span>
        <span className="flex items-center gap-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <span className="h-2.5 w-2.5 rounded-full bg-success" />
          Gross profit
        </span>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const user = useStore((state) => state.user);
  const shop = useStore((state) => state.shop);
  const [pulseWindow, setPulseWindow] = useState<'7d' | '30d'>('7d');

  const query = useQuery({ queryKey: ['dashboard'], queryFn: () => dashboardService.get() });

  const thirtyDayRange = useMemo(() => {
    const end = new Date();
    const start = new Date(end);
    start.setDate(start.getDate() - 29);
    return { from: toDateInput(start), to: toDateInput(end) };
  }, []);

  const periodQuery = useQuery({
    queryKey: ['dashboard', '30d', thirtyDayRange],
    queryFn: () => reportService.dashboard(thirtyDayRange),
    enabled: pulseWindow === '30d',
  });

  const firstName = user?.name?.trim().split(/\s+/)[0] || 'there';
  const data = query.data || {};
  const recent = data.recentSales || [];
  const recentPurchases = data.recentPurchases || [];
  const lowStock = data.lowStockItems || [];
  const cycleLabel = useMemo(
    () => new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' }).format(new Date()),
    [],
  );

  const recentColumns: TableColumn<Sale>[] = [
    {
      key: 'invoice',
      header: 'Invoice',
      cell: (sale) => (
        <Link href={`/sales/${getId(sale)}`} className="font-mono text-mono-sm text-light-primary dark:text-dark-primary hover:underline tabular-nums">
          {sale.invoiceNumber}
        </Link>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      cell: (sale) => (
        <div>
          <p className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
            {sale.customer?.name || sale.customerName || 'Walk-in customer'}
          </p>
          <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {formatDate(sale.invoiceDate)}
          </p>
        </div>
      ),
    },
    { key: 'status', header: 'Status', cell: (sale) => <StatusBadge status={sale.status} /> },
    {
      key: 'total',
      header: 'Amount',
      headerClassName: 'text-right',
      className: 'text-right font-mono text-mono-sm font-semibold tabular-nums',
      cell: (sale) => formatCurrency(sale.grandTotal ?? sale.totalAmount),
    },
    ...(user?.role === 'OWNER'
      ? [
          {
            key: 'grossProfit',
            header: 'Bill profit',
            headerClassName: 'text-right',
            className: 'text-right font-mono text-mono-sm text-success dark:text-emerald-400 tabular-nums',
            cell: (sale: Sale) => formatCurrency(sale.grossProfit ?? 0),
          },
        ] satisfies TableColumn<Sale>[]
      : []),
  ];

  const purchaseColumns: TableColumn<Purchase>[] = [
    {
      key: 'bill',
      header: 'Bill',
      cell: (purchase) => (
        <Link
          href={`/purchases/${getId(purchase)}`}
          className="font-mono text-mono-sm text-light-primary dark:text-dark-primary hover:underline tabular-nums"
        >
          {purchase.supplierInvoiceNumber || purchase.billNumber}
        </Link>
      ),
    },
    {
      key: 'supplier',
      header: 'Supplier',
      cell: (purchase) => (
        <div>
          <p className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
            {purchase.supplier?.name || 'Supplier'}
          </p>
          <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {formatDate(purchase.invoiceDate)}
          </p>
        </div>
      ),
    },
    { key: 'status', header: 'Status', cell: (purchase) => <StatusBadge status={purchase.status} /> },
    {
      key: 'total',
      header: 'Amount',
      headerClassName: 'text-right',
      className: 'text-right font-mono text-mono-sm font-semibold tabular-nums',
      cell: (purchase) => formatCurrency(purchase.grandTotal ?? purchase.totalAmount),
    },
  ];

  const activeSeries =
    pulseWindow === '7d'
      ? (data.revenueSeries || []).slice(-7)
      : periodQuery.data?.revenueSeries || data.revenueSeries || [];

  return (
    <div className="flex flex-col gap-gutter-md lg:gap-gutter-lg">
      {/* Hero Liquid Glass Welcome Banner */}
      <section
        aria-label={`Welcome ${firstName}`}
        className="glass-panel relative overflow-hidden p-gutter-lg sm:p-gutter-xl"
      >
        <div className="flex flex-col justify-between gap-gutter-lg md:flex-row md:items-end">
          <div className="max-w-2xl">
            <div className="mb-gutter-sm inline-flex items-center gap-2 rounded-full bg-light-surface-container-lowest/70 dark:bg-dark-surface-container-high/55 border border-light-outline-variant/60 dark:border-dark-on-surface/15 px-3 py-1">
              <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
              <span className="font-label text-label-sm uppercase text-light-primary dark:text-dark-primary">
                Business command centre
              </span>
            </div>
            <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
              Good to see you, {firstName}.
            </h1>
            <p className="mt-gutter-sm font-body text-body-md sm:text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose">
              Here is the live pulse of {shop?.name || 'Power Point Electricals'}—GST sales, inventory health, and receivables that need attention today.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
            <div className="glass-tile px-gutter-md py-3">
              <p className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                GST Filing Cycle
              </p>
              <p className="mt-0.5 font-title text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {cycleLabel} · Active
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-2">
              <Link href="/items/new">
                <Button variant="secondary" leftIcon={<PackagePlus className="h-4 w-4" />}>
                  Add item
                </Button>
              </Link>
              <Link href="/sales/new">
                <Button leftIcon={<Plus className="h-4 w-4" />}>New invoice</Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {query.error ? (
        <Card>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </Card>
      ) : (
        <>
          {/* 6 KPI Liquid Glass Tiles */}
          <section
            aria-label="Key business metrics"
            className="grid grid-cols-2 gap-gutter-sm sm:gap-gutter-md xl:grid-cols-3 items-stretch"
          >
            {[
              {
                title: "Today's sales",
                href: '/sales',
                value: formatCurrency(data.todaySales),
                icon: <IndianRupee className="h-5 w-5" />,
                accent: 'gold' as const,
                trendLabel: `${formatNumber(data.salesCount)} invoices recorded`,
              },
              {
                title: 'Monthly revenue',
                href: '/sales',
                value: formatCurrency(data.monthlyRevenue),
                icon: <TrendingUp className="h-5 w-5" />,
                accent: 'gold' as const,
                trendLabel: 'Across completed sales',
              },
              {
                title: "Today's purchases",
                href: '/purchases',
                value: formatCurrency(data.todayPurchases),
                icon: <ShoppingBag className="h-5 w-5" />,
                accent: 'blue' as const,
                trendLabel: 'Completed supplier bills',
              },
              {
                title: 'Gross profit',
                href: '/reports',
                value: formatCurrency(data.monthlyProfit ?? data.todayProfit),
                icon: <WalletCards className="h-5 w-5" />,
                accent: 'green' as const,
                trendLabel: 'After cost of goods',
              },
              {
                title: 'Receivables',
                href: '/customers',
                value: formatCurrency(data.totalReceivables),
                icon: <CreditCard className="h-5 w-5" />,
                accent: 'red' as const,
                trendLabel: 'Customer outstanding',
              },
              {
                title: 'Payables',
                href: '/suppliers',
                value: formatCurrency(data.totalPayables),
                icon: <WalletCards className="h-5 w-5" />,
                accent: 'blue' as const,
                trendLabel: 'Supplier outstanding',
              },
            ].map((stat) => (
              <Link
                key={stat.title}
                href={stat.href}
                className="block h-full rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary dark:focus-visible:outline-dark-primary"
              >
                <StatCard {...stat} loading={query.isLoading} />
              </Link>
            ))}
          </section>

          {/* Revenue Pulse + Quick Actions Row */}
          <section className="grid grid-cols-1 gap-gutter-lg xl:grid-cols-[1.65fr_1fr] items-stretch">
            {/* Revenue Pulse Card */}
            <Card className="flex flex-col justify-between p-gutter-lg h-full">
              <header className="flex flex-wrap items-center justify-between gap-gutter-md mb-gutter-md">
                <div>
                  <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                    Revenue pulse
                  </h2>
                  <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Revenue and gross profit across completed GST invoices
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div
                    role="tablist"
                    aria-label="Reporting period"
                    className="inline-flex items-center gap-1 rounded-full bg-light-surface-container-low/80 dark:bg-dark-surface-container/60 backdrop-blur-xl border border-light-outline-variant/60 dark:border-dark-on-surface/15 p-1"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={pulseWindow === '7d'}
                      onClick={() => setPulseWindow('7d')}
                      className={cn(
                        'rounded-full px-3.5 py-1.5 font-label text-label-lg transition-colors duration-state-change',
                        pulseWindow === '7d'
                          ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-sm'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface',
                      )}
                    >
                      7 Days
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={pulseWindow === '30d'}
                      onClick={() => setPulseWindow('30d')}
                      className={cn(
                        'rounded-full px-3.5 py-1.5 font-label text-label-lg transition-colors duration-state-change',
                        pulseWindow === '30d'
                          ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-sm'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface',
                      )}
                    >
                      30 Days
                    </button>
                  </div>

                  <Link
                    href="/reports"
                    className="hidden sm:inline-flex items-center gap-1 font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline"
                  >
                    Full report
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </header>

              {query.isLoading || (pulseWindow === '30d' && periodQuery.isLoading) ? (
                <Skeleton className="h-56 w-full" />
              ) : (
                <RevenueChart data={activeSeries} />
              )}
            </Card>

            {/* Quick Actions Glass Card */}
            <Card className="flex flex-col justify-between p-gutter-lg h-full">
              <header className="flex items-center justify-between mb-gutter-md">
                <div>
                  <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                    Quick actions
                  </h2>
                  <p className="font-label text-label-sm uppercase text-light-primary dark:text-dark-primary mt-0.5">
                    Shortcuts
                  </p>
                </div>
                <BrandEmblem alt="Power Point Electricals" width={30} height={30} className="h-7 w-7 rounded-sm object-cover" />
              </header>

              <div className="grid grid-cols-2 gap-gutter-sm sm:gap-gutter-md flex-1">
                {[
                  {
                    label: 'Create sale',
                    note: 'Fast GST billing',
                    href: '/sales/new',
                    icon: ShoppingCart,
                    tone: 'bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary',
                  },
                  {
                    label: 'New purchase',
                    note: 'Restock inventory',
                    href: '/purchases/new',
                    icon: ShoppingBag,
                    tone: 'bg-light-secondary/10 dark:bg-dark-secondary/15 text-light-secondary dark:text-dark-secondary',
                  },
                  {
                    label: 'Add customer',
                    note: 'Credit & GSTIN',
                    href: '/customers?new=1',
                    icon: Users,
                    tone: 'bg-success/10 text-success dark:text-emerald-400',
                  },
                  {
                    label: 'Record expense',
                    note: 'Shop overheads',
                    href: '/expenses?new=1',
                    icon: ReceiptIndianRupee,
                    tone: 'bg-warning/10 text-warning dark:text-amber-400',
                  },
                ].map(({ label, note, href, icon: Icon, tone }) => (
                  <Link
                    key={href}
                    href={href}
                    className="glass-tile flex flex-col justify-between p-gutter-md hover:-translate-y-0.5 hover:bg-light-surface-container-lowest/75 dark:hover:bg-dark-surface-container-high/60"
                  >
                    <span className={cn('flex h-10 w-10 items-center justify-center rounded-full', tone)}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="mt-gutter-md">
                      <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">{label}</p>
                      <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {note}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </Card>
          </section>

          {/* Recent Sales Table + Low Stock Alert Row */}
          <section className="grid grid-cols-1 gap-gutter-lg xl:grid-cols-[1.65fr_1fr] items-stretch">
            <Card className="flex flex-col overflow-hidden h-full">
              <CardHeader>
                <div>
                  <CardTitle>Recent sales</CardTitle>
                  <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Latest completed &amp; credit GST invoices
                  </p>
                </div>
                <Link href="/sales" className="font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline">
                  View all
                </Link>
              </CardHeader>
              <Table
                columns={recentColumns}
                data={recent}
                keyExtractor={getId}
                loading={query.isLoading}
                minWidth={540}
                empty={
                  <EmptyState
                    compact
                    title="No sales recorded"
                    description="Create your first invoice to see it here."
                    action={
                      <Link href="/sales/new">
                        <Button size="sm">Create sale</Button>
                      </Link>
                    }
                  />
                }
              />
            </Card>

            <Card className="flex flex-col justify-between p-gutter-lg h-full">
              <div>
                <header className="flex items-center justify-between mb-gutter-md">
                  <div>
                    <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                      Low stock alert
                    </h2>
                    <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {data.lowStockCount ?? lowStock.length} products below threshold
                    </p>
                  </div>
                  <Link
                    href="/purchase-orders/new"
                    className="inline-flex items-center gap-1.5 rounded-full bg-light-error/10 dark:bg-dark-error/15 px-3 py-1 font-label text-label-sm text-light-error dark:text-dark-error hover:brightness-110"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Create PO
                  </Link>
                </header>

                <div className="flex flex-col gap-gutter-sm">
                  {query.isLoading ? (
                    Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)
                  ) : lowStock.length ? (
                    lowStock.slice(0, 5).map((item: Item) => (
                      <Link
                        href={`/items/${getId(item)}/edit`}
                        key={getId(item)}
                        className="glass-tile flex items-center justify-between gap-3 p-3 hover:bg-light-surface-container-lowest/75 dark:hover:bg-dark-surface-container-high/60"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary">
                            <Box className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                              {item.name}
                            </p>
                            <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {item.sku || item.hsnCode || 'No SKU'}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-title-md font-semibold text-light-error dark:text-dark-error tabular-nums">
                            {formatNumber(item.stock)}
                          </p>
                          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {item.unit} left
                          </p>
                        </div>
                      </Link>
                    ))
                  ) : (
                    <EmptyState
                      compact
                      title="Stock looks healthy"
                      description="No items are below their minimum stock threshold."
                    />
                  )}
                </div>
              </div>
            </Card>
          </section>

          {/* Recent Purchases Card */}
          <Card className="overflow-hidden">
            <CardHeader>
              <div>
                <CardTitle>Recent purchases</CardTitle>
                <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Latest inward stock &amp; supplier bills
                </p>
              </div>
              <Link href="/purchases" className="font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline">
                View all
              </Link>
            </CardHeader>
            <Table
              columns={purchaseColumns}
              data={recentPurchases}
              keyExtractor={getId}
              loading={query.isLoading}
              minWidth={650}
              empty={
                <EmptyState
                  compact
                  title="No purchases recorded"
                  description="Supplier bills will appear here."
                  action={
                    <Link href="/purchases/new">
                      <Button size="sm">Record purchase</Button>
                    </Link>
                  }
                />
              }
            />
          </Card>
        </>
      )}
    </div>
  );
}
