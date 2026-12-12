'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ClipboardList, Eye, Plus } from 'lucide-react';
import { PageHeader, QueryError, SearchInput, StatusBadge } from './shared';
import { Button, Card, EmptyState, Pagination, Select, Table, type TableColumn } from './ui';
import { orderService, type BusinessOrder, type OrderMode } from '@/lib/orders';
import { formatCurrency, formatDate, getId } from '@/lib/utils';
import { useDebouncedValue } from '@/lib/hooks';

export function OrderList({ mode }: { mode: OrderMode }) {
  const isSale = mode === 'sale';
  const basePath = isSale ? '/sales-orders' : '/purchase-orders';
  const title = isSale ? 'Sales orders' : 'Purchase orders';
  const router = useRouter();
  const [search, setSearch] = useState(''), [status, setStatus] = useState(''), [page, setPage] = useState(1);
  const debounced = useDebouncedValue(search);
  const params = { page, limit: 20, search: debounced || undefined, status: status || undefined };
  const query = useQuery({ queryKey: [basePath, params], queryFn: () => orderService.list(mode, params), placeholderData: (previous) => previous });
  const columns: TableColumn<BusinessOrder>[] = [
    { key: 'order', header: 'Order', cell: (order) => <button onClick={() => router.push(`${basePath}/${order.id}`)} className="text-left"><span className="font-mono text-xs font-semibold text-gold hover:underline">{order.orderNumber}</span><span className="mt-1 block text-[10px] text-[var(--muted)]">{formatDate(order.orderDate)}</span></button> },
    { key: 'party', header: isSale ? 'Customer' : 'Supplier', cell: (order) => <div><p className="max-w-56 truncate font-medium">{isSale ? order.customer?.name || 'Walk-in customer' : order.supplier?.name || 'Unknown supplier'}</p><p className="mt-0.5 text-[10px] text-[var(--muted)]">{(isSale ? order.customer?.phone : order.supplier?.phone) || 'No phone'}</p></div> },
    { key: 'expected', header: 'Expected', cell: (order) => <span className="text-xs">{order.expectedDate ? formatDate(order.expectedDate) : 'Not scheduled'}</span> },
    { key: 'status', header: 'Status', cell: (order) => <StatusBadge status={order.status} /> },
    { key: 'total', header: 'Total', headerClassName: 'text-right', className: 'text-right font-mono font-bold', cell: (order) => formatCurrency(order.grandTotal) },
    { key: 'actions', header: '', headerClassName: 'w-12', cell: (order) => <Button variant="ghost" size="icon" aria-label={`View ${order.orderNumber}`} onClick={() => router.push(`${basePath}/${order.id}`)}><Eye className="h-4 w-4" /></Button> },
  ];
  return <>
    <PageHeader eyebrow={isSale ? 'Sales workflow' : 'Purchase workflow'} title={title} description={`Plan ${isSale ? 'customer sales' : 'supplier replenishment'} without affecting stock until an order is explicitly converted.`} actions={<Link href={`${basePath}/new`}><Button leftIcon={<Plus className="h-4 w-4" />}>New {isSale ? 'sales' : 'purchase'} order</Button></Link>} />
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center"><SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder={`Order number, ${isSale ? 'customer' : 'supplier'}, contact or item…`} className="lg:w-80" /><Select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} options={[{ value: '', label: 'All statuses' }, { value: 'DRAFT', label: 'Draft' }, { value: 'CONFIRMED', label: 'Confirmed' }, { value: 'PARTIALLY_FULFILLED', label: 'Partially fulfilled' }, { value: 'FULFILLED', label: 'Fulfilled' }, { value: 'CANCELLED', label: 'Cancelled' }]} /><span className="whitespace-nowrap font-mono text-[10px] text-[var(--muted)] lg:ml-auto">{query.data?.total || 0} orders</span></div>
      {query.error ? <QueryError error={query.error} onRetry={() => query.refetch()} /> : <><Table columns={columns} data={query.data?.items || []} keyExtractor={getId} loading={query.isLoading} minWidth={850} onRowClick={(order) => router.push(`${basePath}/${order.id}`)} empty={<EmptyState icon={<ClipboardList className="h-6 w-6" />} title={debounced || status ? 'No matching orders' : `Create your first ${isSale ? 'sales' : 'purchase'} order`} description={debounced || status ? 'Try a different search or clear the status filter.' : 'Draft and confirmed orders do not change stock. Conversion is always explicit.'} action={!debounced && !status ? <Link href={`${basePath}/new`}><Button size="sm" leftIcon={<Plus className="h-4 w-4" />}>New order</Button></Link> : undefined} />} /><Pagination page={page} totalPages={query.data?.totalPages || 1} total={query.data?.total || 0} onPageChange={setPage} /></>}
    </Card>
  </>;
}
