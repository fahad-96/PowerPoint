'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Download, FileText, Search } from 'lucide-react';
import { PageHeader, QueryError, SearchInput } from '@/components/shared';
import { Button, Card, CardHeader, EmptyState, Input, StatCard, Table, type TableColumn } from '@/components/ui';
import { reportService } from '@/lib/services';
import { downloadBlob, formatDate, formatNumber, toDateInput } from '@/lib/utils';
import { downloadTablePdf } from '@/lib/pdf';
import { useStore } from '@/lib/store';
import { getErrorMessage } from '@/lib/errors';
import { useDebouncedValue } from '@/lib/hooks';
import type { StockMovementEntry } from '@/lib/types';

const monthStart = () => toDateInput(new Date(new Date().getFullYear(), new Date().getMonth(), 1));

export default function StockMovementsPage() {
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(toDateInput());
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const { shop, notify } = useStore();
  const query = useQuery({ queryKey: ['reports', 'stock-movements', from, to, debouncedSearch], queryFn: () => reportService.stockMovements({ from, to, search: debouncedSearch || undefined }) });
  const entries = query.data?.entries ?? [];
  const columns = useMemo<TableColumn<StockMovementEntry>[]>(() => [
    { key: 'date', header: 'Date', className: 'whitespace-nowrap', cell: (row) => formatDate(row.date) },
    { key: 'item', header: 'Item', cell: (row) => <div><p className="font-semibold">{row.itemName}</p><p className="mt-1 font-mono text-[9px] text-[var(--muted)]">{row.sku || row.barcode || 'No SKU'}</p></div> },
    { key: 'source', header: 'Movement', cell: (row) => <span className="rounded-lg border border-line px-2 py-1 text-[10px] font-bold uppercase tracking-wide">{row.source}</span> },
    { key: 'reference', header: 'Reference', className: 'font-mono text-xs', cell: (row) => row.reference },
    { key: 'quantity', header: 'Quantity', headerClassName: 'text-right', className: 'text-right font-mono font-semibold', cell: (row) => <span className={row.direction === 'IN' ? 'text-emerald-500' : 'text-rose-500'}>{row.direction === 'IN' ? '+' : '−'}{formatNumber(row.quantity)} {row.unit}</span> },
  ], []);
  const exportCsv = () => {
    const rows = [['Date', 'Item', 'SKU', 'Movement', 'Reference', 'Party', 'Direction', 'Quantity', 'Unit'], ...entries.map((row) => [row.date, row.itemName, row.sku || '', row.source, row.reference, row.party, row.direction, row.quantity, row.unit])];
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    downloadBlob(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }), `stock-movements-${from}-${to}.csv`);
  };
  const exportPdf = async () => {
    if (!query.data) return;
    try {
      await downloadTablePdf({ title: 'Stock movement history', subtitle: `${from} to ${to}`, shop, filename: `stock-movements-${from}-${to}`,
        headers: ['Date', 'Item', 'Movement', 'Reference', 'Quantity'],
        rows: entries.map((row) => [formatDate(row.date), row.itemName, row.source, row.reference, `${row.direction === 'IN' ? '+' : '−'}${formatNumber(row.quantity)} ${row.unit}`]),
        summary: [['Stock in', formatNumber(query.data.totals.stockIn)], ['Stock out', formatNumber(query.data.totals.stockOut)], ['Net movement', formatNumber(query.data.totals.netMovement)], ['Entries', String(query.data.totals.count)]],
      });
    } catch (error) { notify({ title: 'Stock movement PDF export failed', message: getErrorMessage(error), type: 'error' }); }
  };

  return <>
    <PageHeader eyebrow="Inventory" title="Stock movements" description="Trace item quantities through completed purchase bills and sales invoices." actions={<div className="flex gap-2"><Button size="sm" variant="outline" onClick={exportCsv} disabled={!entries.length} leftIcon={<Download className="h-3.5 w-3.5" />}>CSV</Button><Button size="sm" variant="outline" onClick={() => void exportPdf()} disabled={!query.data || !entries.length} leftIcon={<FileText className="h-3.5 w-3.5" />}>PDF</Button></div>} />
    <div className="mb-5 flex flex-wrap items-center gap-2"><Card className="flex gap-2 p-2"><Input type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} aria-label="From date" /><Input type="date" value={to} min={from} max={toDateInput()} onChange={(event) => setTo(event.target.value)} aria-label="To date" /></Card><SearchInput value={search} onChange={setSearch} placeholder="Search item, SKU, barcode or invoice…" className="sm:w-80" /></div>
    {query.error ? <Card><QueryError error={query.error} onRetry={() => void query.refetch()} /></Card> : <>
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Stock received" value={formatNumber(query.data?.totals.stockIn)} icon={<ArrowDownLeft className="h-5 w-5" />} accent="green" loading={query.isLoading} />
        <StatCard title="Stock sold" value={formatNumber(query.data?.totals.stockOut)} icon={<ArrowUpRight className="h-5 w-5" />} accent="red" loading={query.isLoading} />
        <StatCard title="Net movement" value={formatNumber(query.data?.totals.netMovement)} icon={<ArrowLeftRight className="h-5 w-5" />} loading={query.isLoading} />
        <StatCard title="Movement lines" value={formatNumber(query.data?.totals.count)} icon={<Search className="h-5 w-5" />} loading={query.isLoading} />
      </div>
      <Card className="overflow-hidden"><CardHeader><p className="text-xs text-[var(--muted)]">{from} – {to}</p></CardHeader>{entries.length ? <Table columns={columns} data={entries} keyExtractor={(row) => row.id} loading={query.isLoading} minWidth={760} /> : <EmptyState compact title="No stock movements" description="Completed purchases and sales for the selected period will appear here." />}</Card>
      {query.data?.basis && <p className="mt-3 text-xs text-[var(--muted)]">{query.data.basis}</p>}
    </>}
  </>;
}
