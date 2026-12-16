'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ClipboardList, Eye, Plus } from 'lucide-react';
import { PageHeader, QueryError, SearchInput, StatusBadge } from './shared';
import { Button, Card, EmptyState, Pagination, Select, Table, Tabs, type TableColumn } from './ui';
import { orderService, type BusinessOrder, type OrderMode } from '@/lib/orders';
import { formatCurrency, formatDate, getId } from '@/lib/utils';
import { useDebouncedValue } from '@/lib/hooks';

export function OrderList({ mode }: { mode: OrderMode }) {
  const isSale = mode === 'sale';
  const basePath = isSale ? '/sales-orders' : '/purchase-orders';
  const title = isSale ? 'Sales orders & quotations' : 'Purchase orders';
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const debounced = useDebouncedValue(search);
  const params = { page, limit: 20, search: debounced || undefined, status: status || undefined };
  const query = useQuery({
    queryKey: [basePath, params],
    queryFn: () => orderService.list(mode, params),
    placeholderData: (previous) => previous,
  });

  const orders = query.data?.items || [];
  const openTotal = orders
    .filter((o) => ['DRAFT', 'CONFIRMED', 'PARTIALLY_FULFILLED'].includes(o.status))
    .reduce((sum, o) => sum + o.grandTotal, 0);
  const readyCount = orders.filter((o) => o.status === 'CONFIRMED').length;
  const draftCount = orders.filter((o) => o.status === 'DRAFT').length;

  const columns: TableColumn<BusinessOrder>[] = [
    {
      key: 'order',
      header: isSale ? 'Order / Quote' : 'Order',
      cell: (order) => (
        <button onClick={() => router.push(`${basePath}/${order.id}`)} className="text-left">
          <span className="font-mono text-mono-sm font-medium text-light-primary dark:text-dark-primary hover:underline tabular-nums">
            {order.orderNumber}
          </span>
          <span className="mt-0.5 block font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {formatDate(order.orderDate)}
          </span>
        </button>
      ),
    },
    {
      key: 'party',
      header: isSale ? 'Customer' : 'Supplier',
      cell: (order) => (
        <div>
          <p className="max-w-56 truncate font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
            {isSale ? order.customer?.name || 'Walk-in customer' : order.supplier?.name || 'Unknown supplier'}
          </p>
          <p className="mt-0.5 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {(isSale ? order.customer?.phone : order.supplier?.phone) || 'No phone'}
          </p>
        </div>
      ),
    },
    {
      key: 'expected',
      header: 'Expected',
      cell: (order) => (
        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {order.expectedDate ? formatDate(order.expectedDate) : 'Not scheduled'}
        </span>
      ),
    },
    { key: 'status', header: 'Status', cell: (order) => <StatusBadge status={order.status} /> },
    {
      key: 'total',
      header: 'Amount',
      headerClassName: 'text-right',
      className: 'text-right font-mono text-mono-sm font-semibold tabular-nums',
      cell: (order) => formatCurrency(order.grandTotal),
    },
    {
      key: 'actions',
      header: '',
      headerClassName: 'w-28',
      cell: (order) => (
        <Button
          variant={order.status === 'CONFIRMED' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => router.push(`${basePath}/${order.id}`)}
          leftIcon={<Eye className="h-3.5 w-3.5" />}
        >
          {order.status === 'CONFIRMED' ? 'Convert' : 'View'}
        </Button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-gutter-md lg:gap-gutter-lg">
      <PageHeader
        eyebrow="Order pipeline"
        title={title}
        description={`Track ${isSale ? 'contractor estimates, reserve workflows, and convert confirmed orders into GST invoices' : 'supplier replenishment orders without changing stock until fulfilled'}.`}
        actions={
          <Link href={`${basePath}/new`}>
            <Button leftIcon={<Plus className="h-4 w-4" />}>New {isSale ? 'sales' : 'purchase'} order</Button>
          </Link>
        }
      />

      {/* KPI Summary Strip */}
      <section aria-label="Order metrics" className="grid grid-cols-2 gap-gutter-sm sm:gap-gutter-md xl:grid-cols-4">
        <div className="glass-card p-gutter-md sm:p-gutter-lg">
          <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Open pipeline
          </span>
          <p className="mt-1 font-headline text-headline-lg-mobile sm:text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {formatCurrency(openTotal)}
          </p>
        </div>
        <div className="glass-card p-gutter-md sm:p-gutter-lg">
          <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Confirmed ready
          </span>
          <p className="mt-1 font-headline text-headline-lg-mobile sm:text-headline-md text-light-primary dark:text-dark-primary tabular-nums">
            {readyCount} orders
          </p>
        </div>
        <div className="glass-card p-gutter-md sm:p-gutter-lg">
          <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Drafts / quotes
          </span>
          <p className="mt-1 font-headline text-headline-lg-mobile sm:text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {draftCount} pending
          </p>
        </div>
        <div className="glass-card p-gutter-md sm:p-gutter-lg">
          <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Total records
          </span>
          <p className="mt-1 font-headline text-headline-lg-mobile sm:text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {query.data?.total || 0}
          </p>
        </div>
      </section>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-light-surface-container-lowest/45 dark:border-dark-on-surface/10 p-gutter-md lg:flex-row lg:items-center lg:justify-between">
          <Tabs
            value={status || 'ALL'}
            onChange={(value) => {
              setStatus(value === 'ALL' ? '' : value);
              setPage(1);
            }}
            items={[
              { value: 'ALL', label: 'All' },
              { value: 'CONFIRMED', label: 'Confirmed' },
              { value: 'DRAFT', label: 'Drafts' },
              { value: 'PARTIALLY_FULFILLED', label: 'Partial' },
              { value: 'FULFILLED', label: 'Fulfilled' },
            ]}
          />

          <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
            <SearchInput
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              placeholder={`Order #, ${isSale ? 'customer' : 'supplier'}, or item…`}
              className="min-w-0 flex-1 lg:max-w-xs"
            />
            <Select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              containerClassName="hidden sm:block sm:w-44"
              options={[
                { value: '', label: 'All statuses' },
                { value: 'DRAFT', label: 'Draft' },
                { value: 'CONFIRMED', label: 'Confirmed' },
                { value: 'PARTIALLY_FULFILLED', label: 'Partially fulfilled' },
                { value: 'FULFILLED', label: 'Fulfilled' },
                { value: 'CANCELLED', label: 'Cancelled' },
              ]}
            />
          </div>
        </div>

        {query.error ? (
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        ) : (
          <>
            <Table
              columns={columns}
              data={orders}
              keyExtractor={getId}
              loading={query.isLoading}
              minWidth={820}
              onRowClick={(order) => router.push(`${basePath}/${order.id}`)}
              empty={
                <EmptyState
                  icon={<ClipboardList className="h-6 w-6" />}
                  title={debounced || status ? 'No matching orders' : `Create your first ${isSale ? 'sales' : 'purchase'} order`}
                  description={
                    debounced || status
                      ? 'Try a different search or clear the status filter.'
                      : 'Draft and confirmed orders do not change stock. Conversion is always explicit.'
                  }
                  action={
                    !debounced && !status ? (
                      <Link href={`${basePath}/new`}>
                        <Button size="sm" leftIcon={<Plus className="h-4 w-4" />}>
                          New order
                        </Button>
                      </Link>
                    ) : undefined
                  }
                />
              }
            />
            <Pagination
              page={page}
              totalPages={query.data?.totalPages || 1}
              total={query.data?.total || 0}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>
    </div>
  );
}
