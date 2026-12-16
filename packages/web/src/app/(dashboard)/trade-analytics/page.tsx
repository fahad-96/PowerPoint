'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText, ShoppingBag, ShoppingCart, Users } from 'lucide-react';
import { PageHeader, QueryError } from '@/components/shared';
import { Button, Card, CardHeader, EmptyState, Input, StatCard, Table, Tabs, type TableColumn } from '@/components/ui';
import { reportService } from '@/lib/services';
import { downloadBlob, formatCurrency, formatNumber, toDateInput } from '@/lib/utils';
import { downloadTablePdf } from '@/lib/pdf';
import { useStore } from '@/lib/store';
import { getErrorMessage } from '@/lib/errors';
import type { TradeAnalyticsSide } from '@/lib/types';

type AnalyticsRow = TradeAnalyticsSide['parties'][number];
type ItemRow = TradeAnalyticsSide['items'][number];
const monthStart = () => toDateInput(new Date(new Date().getFullYear(), new Date().getMonth(), 1));

export default function TradeAnalyticsPage() {
  const [tab, setTab] = useState<'sales' | 'purchases'>('sales');
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(toDateInput());
  const { shop, notify } = useStore();
  const query = useQuery({ queryKey: ['reports', 'sales-purchases', from, to], queryFn: () => reportService.salesPurchases({ from, to }) });
  const data = tab === 'sales' ? query.data?.sales : query.data?.purchases;
  const partyLabel = tab === 'sales' ? 'Customer' : 'Supplier';
  const partyColumns = useMemo<TableColumn<AnalyticsRow>[]>(() => [
    { key: 'name', header: partyLabel, cell: (row) => <span className="font-semibold">{row.name}</span> },
    { key: 'count', header: 'Documents', className: 'text-right font-mono', headerClassName: 'text-right', cell: (row) => formatNumber(row.documents) },
    { key: 'value', header: 'Document value', className: 'text-right font-mono font-semibold', headerClassName: 'text-right', cell: (row) => formatCurrency(row.value) },
    { key: 'outstanding', header: 'Outstanding', className: 'text-right font-mono', headerClassName: 'text-right', cell: (row) => formatCurrency(row.outstanding) },
  ], [partyLabel]);
  const itemColumns = useMemo<TableColumn<ItemRow>[]>(() => [
    { key: 'name', header: 'Item', cell: (row) => <span className="font-semibold">{row.name}</span> },
    { key: 'quantity', header: 'Quantity', className: 'text-right font-mono', headerClassName: 'text-right', cell: (row) => formatNumber(row.quantity) },
    { key: 'value', header: 'Value', className: 'text-right font-mono font-semibold', headerClassName: 'text-right', cell: (row) => formatCurrency(row.value) },
  ], []);

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ['Section', 'Name', 'Documents', 'Quantity', 'Value', 'Outstanding'],
      ...data.parties.map((row) => ['Party', row.name, row.documents, '', row.value, row.outstanding]),
      ...data.items.map((row) => ['Item', row.name, '', row.quantity, row.value, '']),
    ];
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    downloadBlob(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }), `${tab}-analytics-${from}-${to}.csv`);
  };
  const exportPdf = async () => {
    if (!data) return;
    try {
      await downloadTablePdf({
        title: `${tab === 'sales' ? 'Sales' : 'Purchase'} analytics`,
        subtitle: `${from} to ${to} · completed documents only`, shop,
        filename: `${tab}-analytics-${from}-${to}`,
        headers: ['Party', 'Documents', 'Value', 'Outstanding'],
        rows: data.parties.map((row) => [row.name, String(row.documents), formatCurrency(row.value), formatCurrency(row.outstanding)]),
        summary: [['Documents', String(data.totals.documents)], ['Document value', formatCurrency(data.totals.value)], ['Taxable value', formatCurrency(data.totals.taxable)], ['GST', formatCurrency(data.totals.tax)], ['Paid', formatCurrency(data.totals.paid)], ['Outstanding', formatCurrency(data.totals.outstanding)]],
      });
    } catch (error) {
      notify({ title: 'Analytics PDF export failed', message: getErrorMessage(error), type: 'error' });
    }
  };

  return <>
    <PageHeader eyebrow="Business intelligence" title="Sales & purchase analytics" description="Compare completed sales and purchases using records from your shop." actions={<div className="flex gap-2"><Button size="sm" variant="outline" onClick={exportCsv} disabled={!data}><Download className="mr-1.5 h-3.5 w-3.5" />CSV</Button><Button size="sm" variant="outline" onClick={() => void exportPdf()} disabled={!data}><FileText className="mr-1.5 h-3.5 w-3.5" />PDF</Button></div>} />
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <Tabs value={tab} onChange={(value) => setTab(value as 'sales' | 'purchases')} items={[{ value: 'sales', label: 'Sales', icon: <ShoppingCart className="h-3.5 w-3.5" /> }, { value: 'purchases', label: 'Purchases', icon: <ShoppingBag className="h-3.5 w-3.5" /> }]} />
      <Card className="flex gap-2 p-2"><Input type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} aria-label="From date" /><Input type="date" value={to} min={from} max={toDateInput()} onChange={(event) => setTo(event.target.value)} aria-label="To date" /></Card>
    </div>
    {query.error ? <Card><QueryError error={query.error} onRetry={() => void query.refetch()} /></Card> : <>
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Completed documents" value={formatNumber(data?.totals.documents)} icon={<FileText className="h-5 w-5" />} loading={query.isLoading} />
        <StatCard title="Document value" value={formatCurrency(data?.totals.value)} icon={tab === 'sales' ? <ShoppingCart className="h-5 w-5" /> : <ShoppingBag className="h-5 w-5" />} loading={query.isLoading} />
        <StatCard title="Paid" value={formatCurrency(data?.totals.paid)} icon={<Users className="h-5 w-5" />} accent="green" loading={query.isLoading} />
        <StatCard title="Outstanding" value={formatCurrency(data?.totals.outstanding)} icon={<Users className="h-5 w-5" />} accent="red" loading={query.isLoading} />
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="overflow-hidden"><CardHeader>{partyLabel} totals</CardHeader>{data?.parties.length ? <Table columns={partyColumns} data={data.parties} keyExtractor={(row) => `${row.name}-${row.documents}-${row.value}`} loading={query.isLoading} minWidth={560} /> : <EmptyState compact title={`No ${tab} in this period`} description="Completed documents will appear here when recorded." />}</Card>
        <Card className="overflow-hidden"><CardHeader>Top items</CardHeader>{data?.items.length ? <Table columns={itemColumns} data={data.items} keyExtractor={(row) => `${row.name}-${row.quantity}-${row.value}`} loading={query.isLoading} minWidth={420} /> : <EmptyState compact title="No item totals" description="Item-level totals from completed documents will appear here." />}</Card>
      </div>
      {query.data?.basis && <p className="mt-3 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">{query.data.basis}</p>}
    </>}
  </>;
}
