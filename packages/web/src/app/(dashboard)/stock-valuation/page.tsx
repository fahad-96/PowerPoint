'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText, PackageSearch, TrendingUp, Warehouse } from 'lucide-react';
import { PageHeader, QueryError, SearchInput } from '@/components/shared';
import { Button, Card, CardHeader, EmptyState, FilterPopover, Select, StatCard, Table, type TableColumn } from '@/components/ui';
import { reportService } from '@/lib/services';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { useDebouncedValue } from '@/lib/hooks';
import { downloadBlob } from '@/lib/utils';
import { downloadTablePdf } from '@/lib/pdf';
import { useStore } from '@/lib/store';
import { getErrorMessage } from '@/lib/errors';
import type { StockReportRow } from '@/lib/types';

export default function StockValuationPage() {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const debouncedSearch = useDebouncedValue(search);
  const { shop, notify } = useStore();
  const query = useQuery({ queryKey: ['reports', 'stock-valuation', debouncedSearch], queryFn: () => reportService.stockValuation(debouncedSearch) });
  const items = useMemo(() => [...(query.data?.items ?? [])].sort((a, b) => sortBy === 'stock-high' ? b.closingStock - a.closingStock : sortBy === 'stock-low' ? a.closingStock - b.closingStock : sortBy === 'value-high' ? b.stockValue - a.stockValue : a.item.name.localeCompare(b.item.name)), [query.data?.items, sortBy]);
  const columns: TableColumn<StockReportRow>[] = useMemo(() => [
    { key: 'item', header: 'Item', cell: (row) => <div><p className="font-semibold">{row.item.name}</p><p className="mt-1 font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">{row.item.sku || row.item.hsnCode || 'No SKU'}</p></div> },
    { key: 'stock', header: 'Closing stock', headerClassName: 'text-right', className: 'text-right font-mono', cell: (row) => `${formatNumber(row.closingStock)} ${row.item.unit}` },
    { key: 'cost', header: 'Purchase rate', headerClassName: 'text-right', className: 'text-right font-mono', cell: (row) => formatCurrency(row.item.purchasePrice) },
    { key: 'value', header: 'Stock at cost', headerClassName: 'text-right', className: 'text-right font-mono font-semibold', cell: (row) => formatCurrency(row.stockValue) },
    { key: 'retail', header: 'Potential retail value', headerClassName: 'text-right', className: 'text-right font-mono', cell: (row) => formatCurrency(row.retailValue) },
    { key: 'low', header: 'Stock status', className: 'text-right', cell: (row) => row.item.stock <= (row.item.lowStockThreshold ?? 0) ? <span className="text-amber-500">Low stock</span> : <span className="text-emerald-500">In stock</span> },
  ], []);

  const exportCsv = () => {
    const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [['SKU', 'Item', 'Quantity', 'Unit', 'Purchase rate', 'Stock at cost', 'Potential retail value', 'Status'], ...items.map((row) => [row.item.sku, row.item.name, row.closingStock, row.item.unit, row.item.purchasePrice, row.stockValue, row.retailValue, row.item.stock <= (row.item.lowStockThreshold ?? 0) ? 'Low stock' : 'In stock'])];
    downloadBlob(new Blob([`\uFEFF${rows.map((row) => row.map(escape).join(',')).join('\n')}`], { type: 'text/csv;charset=utf-8' }), 'stock-valuation.csv');
  };

  const exportPdf = async () => {
    if (!query.data) return;
    try {
      await downloadTablePdf({
        title: 'Inventory valuation', subtitle: 'Current stock valued at recorded purchase and retail prices', shop, filename: 'stock-valuation',
        headers: ['SKU', 'Item', 'Qty', 'Unit', 'Purchase rate', 'Stock at cost', 'Retail value'],
        rows: items.map((row) => [row.item.sku || '—', row.item.name, formatNumber(row.closingStock), row.item.unit, formatCurrency(row.item.purchasePrice), formatCurrency(row.stockValue), formatCurrency(row.retailValue)]),
        summary: [['Items', String(query.data.totalItems)], ['Stock at cost', formatCurrency(query.data.totalStockValue)], ['Potential retail value', formatCurrency(query.data.totalRetailValue)]],
      });
    } catch (error) {
      notify({ title: 'Valuation PDF export failed', message: getErrorMessage(error), type: 'error' });
    }
  };

  return <>
    <PageHeader eyebrow="Inventory" title="Stock valuation" description="See current inventory at recorded purchase cost and potential retail value." actions={<div className="flex gap-2"><Button variant="outline" size="sm" onClick={exportCsv} disabled={!items.length} leftIcon={<Download className="h-3.5 w-3.5" />}>Export CSV</Button><Button variant="outline" size="sm" onClick={() => void exportPdf()} disabled={!items.length} leftIcon={<FileText className="h-3.5 w-3.5" />}>Export PDF</Button></div>} />
    {query.error ? <Card><QueryError error={query.error} onRetry={() => void query.refetch()} /></Card> : <>
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Catalog items" value={formatNumber(query.data?.totalItems)} icon={<PackageSearch className="h-5 w-5" />} loading={query.isLoading} />
        <StatCard title="Inventory at cost" value={formatCurrency(query.data?.totalStockValue)} icon={<Warehouse className="h-5 w-5" />} loading={query.isLoading} />
        <StatCard title="Potential retail value" value={formatCurrency(query.data?.totalRetailValue)} icon={<TrendingUp className="h-5 w-5" />} accent="green" loading={query.isLoading} />
        <StatCard title="Low stock items" value={formatNumber(query.data?.lowStockCount)} icon={<PackageSearch className="h-5 w-5" />} accent="red" loading={query.isLoading} />
      </div>
      <Card className="overflow-hidden"><CardHeader><div className="flex w-full min-w-0 items-center gap-2"><SearchInput value={search} onChange={setSearch} placeholder="Search item, SKU, HSN or barcode…" className="min-w-0 flex-1 sm:w-80" /><FilterPopover activeCount={Number(sortBy !== 'name')}><Select value={sortBy} onChange={(event) => setSortBy(event.target.value)} options={[{ value: 'name', label: 'Name A–Z' }, { value: 'stock-high', label: 'Most stock' }, { value: 'stock-low', label: 'Least stock' }, { value: 'value-high', label: 'Highest value' }]} /></FilterPopover></div></CardHeader><Table columns={columns} data={items} keyExtractor={(row) => row.item.id} loading={query.isLoading} minWidth={880} empty={<EmptyState compact title="No inventory items" description="Items and their current valuation will appear here." />} /></Card>
      <p className="mt-3 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">Valuation uses each item’s current stock quantity and stored purchase price. It does not include batch costs, landed costs, or historical price changes.</p>
    </>}
  </>;
}
