'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BookOpenCheck, Download, FileText, ReceiptText, Wallet } from 'lucide-react';
import { PageHeader, QueryError } from '@/components/shared';
import { Button, Card, CardHeader, EmptyState, Input, StatCard, Table, type TableColumn } from '@/components/ui';
import { reportService } from '@/lib/services';
import { downloadBlob, formatCurrency, formatDate, formatNumber, toDateInput } from '@/lib/utils';
import { downloadTablePdf } from '@/lib/pdf';
import { useStore } from '@/lib/store';
import { getErrorMessage } from '@/lib/errors';
import type { DayBookEntry } from '@/lib/types';

const monthStart = () => toDateInput(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
const title = (value: string) => value.toLowerCase().replace(/(^|_)([a-z])/g, (_, prefix: string, char: string) => `${prefix ? ' ' : ''}${char.toUpperCase()}`);

export default function DayBookPage() {
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(toDateInput());
  const { shop, notify } = useStore();
  const query = useQuery({ queryKey: ['reports', 'daybook', from, to], queryFn: () => reportService.dayBook({ from, to }) });
  const entries = query.data?.entries ?? [];
  const totals = query.data?.totals ?? {};
  const columns = useMemo<TableColumn<DayBookEntry>[]>(() => [
    { key: 'date', header: 'Date', className: 'whitespace-nowrap', cell: (row) => formatDate(row.date) },
    { key: 'type', header: 'Entry', cell: (row) => <span className="rounded-lg border border-light-on-surface/15 dark:border-dark-on-surface/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wide">{title(row.type)}</span> },
    { key: 'party', header: 'Particulars', cell: (row) => <div><p className="font-semibold">{row.party}</p><p className="mt-1 font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">{row.reference || 'No reference'}{row.paymentMode ? ` · ${title(row.paymentMode)}` : ''}</p></div> },
    { key: 'amount', header: 'Amount', headerClassName: 'text-right', className: 'text-right font-mono font-semibold', cell: (row) => formatCurrency(row.amount) },
  ], []);
  const exportCsv = () => {
    const rows = [['Date', 'Entry', 'Particulars', 'Reference', 'Payment mode', 'Amount'], ...entries.map((row) => [row.date, title(row.type), row.party, row.reference || '', row.paymentMode || '', row.amount])];
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    downloadBlob(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }), `day-book-${from}-${to}.csv`);
  };
  const exportPdf = async () => {
    if (!query.data) return;
    try {
      await downloadTablePdf({
        title: 'Day book', subtitle: `${from} to ${to}`, shop, filename: `day-book-${from}-${to}`,
        headers: ['Date', 'Entry', 'Particulars', 'Reference', 'Amount'],
        rows: entries.map((row) => [formatDate(row.date), title(row.type), row.party, row.reference || '—', formatCurrency(row.amount)]),
        summary: [['Sales', formatCurrency(totals.sales)], ['Purchases', formatCurrency(totals.purchases)], ['Receipts', formatCurrency(totals.receipts)], ['Payments', formatCurrency(totals.payments)], ['Expenses', formatCurrency(totals.expenses)], ['Adjustments', formatCurrency(totals.adjustments)]],
      });
    } catch (error) {
      notify({ title: 'Day book PDF export failed', message: getErrorMessage(error), type: 'error' });
    }
  };

  return <>
    <PageHeader eyebrow="Accounting register" title="Day book" description="Chronological view of invoices, bills, receipts, payments, and expenses." actions={<div className="flex gap-2"><Button size="sm" variant="outline" onClick={exportCsv} disabled={!entries.length}><Download className="mr-1.5 h-3.5 w-3.5" />CSV</Button><Button size="sm" variant="outline" onClick={() => void exportPdf()} disabled={!query.data}><FileText className="mr-1.5 h-3.5 w-3.5" />PDF</Button></div>} />
    <div className="mb-5 flex flex-wrap gap-2"><Card className="flex gap-2 p-2"><Input type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} aria-label="From date" /><Input type="date" value={to} min={from} max={toDateInput()} onChange={(event) => setTo(event.target.value)} aria-label="To date" /></Card></div>
    {query.error ? <Card><QueryError error={query.error} onRetry={() => void query.refetch()} /></Card> : <>
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard title="Sales invoices" value={formatCurrency(totals.sales)} icon={<ReceiptText className="h-5 w-5" />} loading={query.isLoading} />
        <StatCard title="Purchase bills" value={formatCurrency(totals.purchases)} icon={<BookOpenCheck className="h-5 w-5" />} loading={query.isLoading} />
        <StatCard title="Receipts recorded" value={formatCurrency(totals.receipts)} icon={<Wallet className="h-5 w-5" />} accent="green" loading={query.isLoading} />
        <StatCard title="Payments recorded" value={formatCurrency(totals.payments)} icon={<Wallet className="h-5 w-5" />} accent="red" loading={query.isLoading} />
        <StatCard title="Expenses" value={formatCurrency(totals.expenses)} icon={<ReceiptText className="h-5 w-5" />} accent="red" loading={query.isLoading} />
        <StatCard title="Entries" value={formatNumber(entries.length)} icon={<BookOpenCheck className="h-5 w-5" />} loading={query.isLoading} />
      </div>
      <Card className="overflow-hidden"><CardHeader><p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">{from} – {to}</p></CardHeader>{entries.length ? <Table columns={columns} data={entries} keyExtractor={(row) => `${row.type}-${row.id}`} loading={query.isLoading} minWidth={700} /> : <EmptyState compact title="No entries in this period" description="Completed invoices, bills, and recorded finance events will appear here." />}</Card>
      {query.data?.basis && <p className="mt-3 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">{query.data.basis}</p>}
    </>}
  </>;
}
