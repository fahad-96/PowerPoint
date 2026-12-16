'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, Download, FileText, WalletCards } from 'lucide-react';
import { PageHeader, QueryError } from '@/components/shared';
import { Button, Card, CardContent, EmptyState, Input, Select, StatCard, Table, type TableColumn } from '@/components/ui';
import { reportService } from '@/lib/services';
import { asNumber, downloadBlob, formatCurrency, formatDate, toDateInput } from '@/lib/utils';
import { downloadTablePdf } from '@/lib/pdf';
import { useStore } from '@/lib/store';
import { getErrorMessage } from '@/lib/errors';
import type { CashBookEntry, PaymentMode } from '@/lib/types';

function monthStart() {
  const now = new Date();
  return toDateInput(new Date(now.getFullYear(), now.getMonth(), 1));
}

export default function CashBookPage() {
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(toDateInput());
  const [paymentMode, setPaymentMode] = useState('');
  const { shop, notify } = useStore();
  const params = { from, to, paymentMode: paymentMode || undefined };
  const query = useQuery({ queryKey: ['reports', 'cashbook', params], queryFn: () => reportService.cashBook(params) });
  const entries = query.data?.entries ?? [];
  const columns: TableColumn<CashBookEntry>[] = useMemo(() => [
    { key: 'date', header: 'Date', cell: (row) => <span className="whitespace-nowrap">{formatDate(row.date)}</span> },
    { key: 'particulars', header: 'Particulars', cell: (row) => <div><p className="font-medium">{row.particulars}</p><p className="mt-1 text-[10px] text-[var(--muted)]">{row.kind === 'EXPENSE' ? 'Expense' : row.direction === 'RECEIPT' ? 'Receipt' : 'Payment'}</p></div> },
    { key: 'mode', header: 'Mode', cell: (row) => row.paymentMode.replaceAll('_', ' ') },
    { key: 'reference', header: 'Reference', cell: (row) => <span className="font-mono text-[10px]">{row.reference || '—'}</span> },
    { key: 'in', header: 'Receipts', headerClassName: 'text-right', className: 'text-right font-mono text-emerald-500', cell: (row) => row.direction === 'RECEIPT' ? formatCurrency(row.amount) : '—' },
    { key: 'out', header: 'Payments', headerClassName: 'text-right', className: 'text-right font-mono text-red-400', cell: (row) => row.direction === 'PAYMENT' ? formatCurrency(row.amount) : '—' },
    { key: 'balance', header: 'Movement balance', headerClassName: 'text-right', className: 'text-right font-mono font-semibold', cell: (row) => formatCurrency(row.movementBalance) },
  ], []);

  const exportCsv = () => {
    const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [['Date', 'Particulars', 'Type', 'Mode', 'Reference', 'Receipts', 'Payments', 'Movement balance'], ...entries.map((row) => [toDateInput(row.date), row.particulars, row.kind, row.paymentMode, row.reference, row.direction === 'RECEIPT' ? row.amount : '', row.direction === 'PAYMENT' ? row.amount : '', row.movementBalance])];
    downloadBlob(new Blob([`\uFEFF${rows.map((row) => row.map(escape).join(',')).join('\n')}`], { type: 'text/csv;charset=utf-8' }), `cash-book-${from}-${to}.csv`);
  };

  const exportPdf = async () => {
    if (!query.data) return;
    try {
      await downloadTablePdf({
        title: 'Cash book', subtitle: `${formatDate(from)} - ${formatDate(to)} · ${query.data.basis}`,
        shop, filename: `cash-book-${from}-${to}`,
        headers: ['Date', 'Particulars', 'Mode', 'Reference', 'Receipts', 'Payments', 'Movement balance'],
        rows: entries.map((row) => [toDateInput(row.date), row.particulars, row.paymentMode, row.reference, row.direction === 'RECEIPT' ? formatCurrency(row.amount) : '—', row.direction === 'PAYMENT' ? formatCurrency(row.amount) : '—', formatCurrency(row.movementBalance)]),
        summary: [['Receipts', formatCurrency(query.data.totals.receipts)], ['Payments', formatCurrency(query.data.totals.payments)], ['Net movement', formatCurrency(query.data.totals.netMovement)]],
      });
    } catch (error) {
      notify({ title: 'Cash book PDF export failed', message: getErrorMessage(error), type: 'error' });
    }
  };

  return <>
    <PageHeader eyebrow="Accounting" title="Cash book" description="Recorded receipts, supplier payments and expenses from your actual shop transactions." actions={<div className="flex gap-2"><Button variant="outline" size="sm" onClick={exportCsv} disabled={!entries.length} leftIcon={<Download className="h-3.5 w-3.5" />}>Export CSV</Button><Button variant="outline" size="sm" onClick={() => void exportPdf()} disabled={!entries.length} leftIcon={<FileText className="h-3.5 w-3.5" />}>Export PDF</Button></div>} />
    <div className="mb-5 grid gap-3 rounded-2xl border border-light-on-surface/10 dark:border-dark-on-surface/10 bg-light-surface-container-low/40 dark:bg-dark-surface-container-low/40 p-4 sm:grid-cols-3 sm:items-end">
      <Input label="From" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
      <Input label="To" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
      <Select label="Payment mode" value={paymentMode} onChange={(event) => setPaymentMode(event.target.value)} options={[{ value: '', label: 'All modes' }, ...(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'CHEQUE', 'OTHER'] as PaymentMode[]).map((mode) => ({ value: mode, label: mode.replaceAll('_', ' ') }))]} />
    </div>
    {query.error ? <Card><QueryError error={query.error} onRetry={() => void query.refetch()} /></Card> : <>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard title="Receipts" value={formatCurrency(query.data?.totals.receipts)} icon={<ArrowDownLeft className="h-5 w-5" />} accent="green" loading={query.isLoading} />
        <StatCard title="Payments" value={formatCurrency(query.data?.totals.payments)} icon={<ArrowUpRight className="h-5 w-5" />} accent="red" loading={query.isLoading} />
        <StatCard title="Net movement" value={formatCurrency(query.data?.totals.netMovement)} icon={<WalletCards className="h-5 w-5" />} accent={asNumber(query.data?.totals.netMovement) >= 0 ? 'green' : 'red'} loading={query.isLoading} trendLabel={`${query.data?.totals.count ?? 0} recorded entries`} />
      </div>
      <p className="my-4 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">Movement balance starts at zero for this date range. Opening cash and bank balances are not configured. Unpaid invoices are excluded.</p>
      <Card className="overflow-hidden"><Table columns={columns} data={entries} keyExtractor={(row) => row.id} loading={query.isLoading} minWidth={960} empty={<EmptyState compact title="No recorded movements" description="Receipts, supplier payments, and expenses for this date range will appear here." />} /></Card>
    </>}
  </>;
}
