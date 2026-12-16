'use client';

import { useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, Download, Edit3, Eye, FileText, Mail, MapPin, MessageCircle, MoreHorizontal, Phone, Plus, ReceiptText, SlidersHorizontal, UserRound, WalletCards } from 'lucide-react';
import { PageHeader, QueryError, StatusBadge } from '@/components/shared';
import { PartyFormModal } from '@/components/party-forms';
import { PaymentFormModal } from '@/components/payment-form';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, DropdownMenu, EmptyState, Input, Modal, Pagination, Select, Table, Tabs, Textarea, type TableColumn } from '@/components/ui';
import { customerLedgerService, customerService, paymentService, saleService } from '@/lib/services';
import { asNumber, downloadBlob, formatCurrency, formatDate, getId, hasRole, toDateInput } from '@/lib/utils';
import { createTablePdf, downloadPdfDocument, downloadTablePdf, emailDraftUrl, sharePaymentReceiptViaWhatsApp, sharePdfViaWhatsApp, type TablePdfOptions } from '@/lib/pdf';
import { useStore } from '@/lib/store';
import { getErrorMessage } from '@/lib/errors';
import type { Payment, Sale } from '@/lib/types';

interface LedgerRow { id: string; date: string; description: string; reference?: string; debit: number; credit: number; balance?: number }
const adjustSchema = z.object({ type: z.enum(['DEBIT', 'CREDIT']), amount: z.coerce.number().positive('Enter an amount greater than zero'), date: z.string().min(1, 'Date is required'), notes: z.string().trim().min(3, 'Explain why this adjustment is needed') });
type AdjustInput = z.input<typeof adjustSchema>;
type AdjustValues = z.output<typeof adjustSchema>;
export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>(), router = useRouter(), queryClient = useQueryClient(), notify = useStore((state) => state.notify), shop = useStore((state) => state.shop), user = useStore((state) => state.user);
  const canCreateInvoice = hasRole(user?.role, ['ADMIN', 'MANAGER', 'STAFF']);
  const [tab, setTab] = useState('sales'), [editOpen, setEditOpen] = useState(false), [paymentOpen, setPaymentOpen] = useState(false), [adjustOpen, setAdjustOpen] = useState(false), [salesPage, setSalesPage] = useState(1), [paymentsPage, setPaymentsPage] = useState(1);
  const customerQuery = useQuery({ queryKey: ['customers', id], queryFn: () => customerService.get(id) });
  const ledgerQuery = useQuery({ queryKey: ['customers', id, 'statement'], queryFn: () => customerLedgerService.get(id), enabled: tab === 'statement' });
  const salesQuery = useQuery({ queryKey: ['sales', 'customer', id, salesPage], queryFn: () => saleService.list({ customerId: id, page: salesPage, limit: 20 }), enabled: tab === 'sales' || (tab === 'statement' && !!ledgerQuery.isError), placeholderData: (previous) => previous });
  const paymentsQuery = useQuery({ queryKey: ['payments', 'customer', id, paymentsPage], queryFn: () => paymentService.list({ customerId: id, page: paymentsPage, limit: 20 }), enabled: tab === 'payments' || (tab === 'statement' && !!ledgerQuery.isError), placeholderData: (previous) => previous });
  const adjustForm = useForm<AdjustInput, any, AdjustValues>({ resolver: zodResolver(adjustSchema), defaultValues: { type: 'DEBIT', amount: 0, date: toDateInput(), notes: '' } });
  const adjustMutation = useMutation({ mutationFn: (values: AdjustValues) => customerLedgerService.adjustCredit(id, values), onSuccess: () => { notify({ title: 'Credit adjustment posted', message: 'The customer statement has been updated.', type: 'success' }); setAdjustOpen(false); adjustForm.reset(); queryClient.invalidateQueries({ queryKey: ['customers', id] }); }, onError: (error) => notify({ title: 'Adjustment failed', message: getErrorMessage(error), type: 'error' }) });
  const customer = customerQuery.data, balance = customer?.outstandingBalance ?? customer?.balance ?? 0;
  const shareReceiptWhatsApp = async (payment: Payment) => {
    try {
      const result = await sharePaymentReceiptViaWhatsApp(payment, shop, { name: customer?.name, phone: customer?.phone });
      if (result === 'shared') notify({ title: 'Share sheet closed', message: 'Check WhatsApp to confirm whether the receipt was sent.', type: 'info' });
      else if (result === 'downloaded') notify({ title: 'Receipt PDF downloaded', message: 'WhatsApp opened. Attach the downloaded PDF before sending.', type: 'info' });
    } catch (error) { notify({ title: 'Could not share receipt', message: getErrorMessage(error), type: 'error' }); }
  };
  const ledger = useMemo<LedgerRow[]>(() => {
    if (ledgerQuery.data?.length) return ledgerQuery.data;
    const saleRows: LedgerRow[] = (salesQuery.data?.items || []).filter((sale) => sale.status === 'COMPLETED').map((sale) => ({ id: `sale-${getId(sale)}`, date: sale.invoiceDate, description: 'Sale invoice', reference: sale.invoiceNumber, debit: sale.grandTotal ?? sale.totalAmount, credit: 0 }));
    const paymentRows: LedgerRow[] = (paymentsQuery.data?.items || []).map((payment) => ({ id: `payment-${getId(payment)}`, date: payment.paymentDate, description: 'Payment received', reference: payment.reference || payment.paymentNumber, debit: 0, credit: payment.amount }));
    return [...saleRows, ...paymentRows].sort((a, b) => a.date.localeCompare(b.date));
  }, [ledgerQuery.data, salesQuery.data, paymentsQuery.data]);
  let running = asNumber(customer?.openingBalance);
  const ledgerWithBalance = ledger.map((row) => { running += asNumber(row.debit) - asNumber(row.credit); return { ...row, running: row.balance ?? running }; });
  const saleColumns: TableColumn<Sale>[] = [
    { key: 'invoice', header: 'Invoice', cell: (sale) => <button onClick={() => router.push(`/sales/${getId(sale)}`)} className="font-mono text-xs font-semibold text-light-primary dark:text-dark-primary hover:underline">{sale.invoiceNumber}</button> },
    { key: 'date', header: 'Date', cell: (sale) => formatDate(sale.invoiceDate) },
    { key: 'status', header: 'Status', cell: (sale) => <StatusBadge status={sale.status} /> },
    { key: 'total', header: 'Invoice total', headerClassName: 'text-right', className: 'text-right font-mono font-semibold', cell: (sale) => formatCurrency(sale.grandTotal ?? sale.totalAmount) },
    { key: 'balance', header: 'Balance', headerClassName: 'text-right', className: 'text-right font-mono text-warning', cell: (sale) => formatCurrency(sale.balanceAmount) },
  ];
  const paymentColumns: TableColumn<Payment>[] = [
    { key: 'date', header: 'Date / receipt', cell: (payment) => <div><p>{formatDate(payment.paymentDate)}</p><button type="button" onClick={() => router.push(`/payments/${getId(payment)}`)} className="mt-1 font-mono text-[10px] text-light-primary dark:text-dark-primary hover:underline">{payment.paymentNumber || getId(payment).slice(-8)}</button></div> },
    { key: 'mode', header: 'Mode', cell: (payment) => <StatusBadge status={payment.paymentMode} /> },
    { key: 'reference', header: 'Reference', cell: (payment) => <span className="font-mono text-[10px]">{payment.reference || payment.sale?.invoiceNumber || 'General receipt'}</span> },
    { key: 'amount', header: 'Received', headerClassName: 'text-right', className: 'text-right font-mono font-bold text-success', cell: (payment) => formatCurrency(payment.amount) },
    { key: 'actions', header: '', cell: (payment) => <DropdownMenu trigger={<span className="flex h-8 w-8 items-center justify-center rounded-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-primary/10 dark:hover:bg-dark-primary/15"><MoreHorizontal className="h-4 w-4" /></span>} items={[{ label: 'Open receipt', icon: <Eye className="h-4 w-4" />, onClick: () => router.push(`/payments/${getId(payment)}`) }, { label: 'Share receipt on WhatsApp', icon: <MessageCircle className="h-4 w-4" />, onClick: () => void shareReceiptWhatsApp(payment) }]} /> },
  ];
  const ledgerColumns: TableColumn<LedgerRow & { running: number }>[] = [
    { key: 'date', header: 'Date', cell: (row) => <span className="whitespace-nowrap">{formatDate(row.date)}</span> },
    { key: 'description', header: 'Particulars', cell: (row) => <div><p className="font-medium">{row.description}</p>{row.reference && <p className="mt-1 font-mono text-[10px] text-light-primary dark:text-dark-primary">{row.reference}</p>}</div> },
    { key: 'debit', header: 'Debit (Dr)', headerClassName: 'text-right', className: 'text-right font-mono', cell: (row) => row.debit ? formatCurrency(row.debit) : '—' },
    { key: 'credit', header: 'Credit (Cr)', headerClassName: 'text-right', className: 'text-right font-mono text-success', cell: (row) => row.credit ? formatCurrency(row.credit) : '—' },
    { key: 'balance', header: 'Running balance', headerClassName: 'text-right', className: 'text-right', cell: (row) => <span className={`font-mono font-bold ${row.running > 0 ? 'text-warning' : 'text-success'}`}>{formatCurrency(Math.abs(row.running))} {row.running >= 0 ? 'Dr' : 'Cr'}</span> },
  ];
  const exportStatement = () => {
    const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [['Date', 'Particulars', 'Reference', 'Debit', 'Credit', 'Running Balance'], ...ledgerWithBalance.map((row) => [toDateInput(row.date), row.description, row.reference, row.debit, row.credit, row.running])];
    downloadBlob(new Blob([`\uFEFF${rows.map((row) => row.map(escape).join(',')).join('\n')}`], { type: 'text/csv;charset=utf-8' }), `${customer?.name || 'customer'}-statement.csv`);
  };
  const customerStatementPdfOptions = (): TablePdfOptions => ({
    title: 'Customer statement', subtitle: `${customer?.name || 'Customer'} · ${customer?.phone || 'No phone'} · Generated ${formatDate(new Date())}`,
    shop, filename: `${customer?.name || 'customer'}-statement`,
    headers: ['Date', 'Particulars', 'Reference', 'Debit (Dr)', 'Credit (Cr)', 'Balance'],
    rows: ledgerWithBalance.map((row) => [toDateInput(row.date), row.description, row.reference, row.debit ? formatCurrency(row.debit) : '—', row.credit ? formatCurrency(row.credit) : '—', `${formatCurrency(Math.abs(row.running))} ${row.running >= 0 ? 'Dr' : 'Cr'}`]),
    summary: [['Opening balance', `${formatCurrency(customer?.openingBalance)} Dr`], ['Closing balance', `${formatCurrency(Math.abs(ledgerWithBalance.at(-1)?.running ?? balance))} ${(ledgerWithBalance.at(-1)?.running ?? balance) >= 0 ? 'Dr' : 'Cr'}`]],
  });
  const exportStatementPdf = () => downloadTablePdf(customerStatementPdfOptions()).catch((error) => notify({ title: 'Statement PDF export failed', message: getErrorMessage(error), type: 'error' }));
  const shareStatement = async (channel: 'whatsapp' | 'email') => {
    if (!customer) return;
    const target = window.open('about:blank', '_blank');
    try {
      const doc = await createTablePdf(customerStatementPdfOptions());
      if (channel === 'whatsapp' && customer.phone) {
        const result = await sharePdfViaWhatsApp(doc, `${customer.name}-statement`, customer.phone, `Hello ${customer.name}, please find your account statement.`, target);
        if (result === 'shared') notify({ title: 'Share sheet closed', message: 'Check WhatsApp to confirm whether the statement was sent.', type: 'info' });
        else if (result === 'downloaded') notify({ title: 'Statement PDF downloaded', message: 'WhatsApp opened. Attach the downloaded PDF before sending.', type: 'info' });
      } else if (channel === 'email' && customer.email) {
        const attachmentNote = 'The statement PDF has been downloaded. Please attach it before sending.';
        downloadPdfDocument(doc, `${customer.name}-statement`);
        if (target) target.location.href = emailDraftUrl(customer.email, `Account statement - ${customer.name}`, `Hello ${customer.name},\n\nPlease find your account statement. ${attachmentNote}\n\nRegards,\n${shop?.name || 'Power Point Electricals'}`);
      } else {
        target?.close();
        notify({ title: channel === 'email' ? 'No customer email address' : 'No customer phone number', message: 'Add the customer contact in their profile to use this option.', type: 'warning' });
      }
    } catch (error) { target?.close(); notify({ title: 'Statement sharing failed', message: getErrorMessage(error), type: 'error' }); }
  };
  if (customerQuery.error) return <Card><QueryError error={customerQuery.error} onRetry={() => customerQuery.refetch()} /></Card>;
  return <><PageHeader eyebrow="Customer account" title={customer?.name || 'Customer ledger'} description="Sales, collections and a complete running account statement." actions={<>{canCreateInvoice && <Button variant="outline" onClick={() => router.push(`/sales/new?customerId=${encodeURIComponent(id)}`)} leftIcon={<ReceiptText className="h-4 w-4" />}>Create invoice</Button>}<Button variant="outline" onClick={() => setEditOpen(true)} leftIcon={<Edit3 className="h-4 w-4" />}>Edit</Button><Button onClick={() => setPaymentOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>Record receipt</Button></>} />
    <div className="mb-5 grid gap-5 lg:grid-cols-[1.4fr_1fr]"><Card><CardContent className="flex flex-col gap-5 sm:flex-row sm:items-center"><div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-light-primary dark:bg-dark-primary font-display text-xl text-light-on-primary dark:text-dark-on-primary shadow-md">{customer?.name?.slice(0, 2).toUpperCase() || <UserRound />}</div><div className="grid flex-1 gap-3 text-xs sm:grid-cols-2"><p className="flex items-center gap-2"><Phone className="h-4 w-4 text-light-primary dark:text-dark-primary" />{customer?.phone || '—'}</p><p className="flex items-center gap-2 truncate"><Mail className="h-4 w-4 text-light-primary dark:text-dark-primary" />{customer?.email || 'No email'}</p><p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-light-primary dark:text-dark-primary" />{[customer?.city, customer?.state].filter(Boolean).join(', ') || 'No address'}</p><p className="font-mono text-[10px]">GSTIN: {customer?.gstin || 'Unregistered'}</p></div><StatusBadge status={customer?.status} /></CardContent></Card><Card className="bg-gradient-to-br from-light-primary/10 dark:from-dark-primary/10 to-transparent"><CardContent className="flex items-center justify-between"><div><p className="text-[10px] font-bold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">Outstanding receivable</p><p className={`mt-2 font-mono text-3xl font-bold ${balance > 0 ? 'text-warning' : 'text-success'}`}>{formatCurrency(balance)}</p><p className="mt-2 text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Credit limit: {customer?.creditLimit ? formatCurrency(customer.creditLimit) : 'Not set'}</p></div><Button variant="outline" size="sm" onClick={() => setAdjustOpen(true)} leftIcon={<SlidersHorizontal className="h-4 w-4" />}>Adjust credit</Button></CardContent></Card></div>
    <Tabs className="mb-5 w-fit" value={tab} onChange={setTab} items={[{ value: 'sales', label: 'Sales', icon: <ReceiptText className="h-3.5 w-3.5" />, count: salesQuery.data?.total }, { value: 'payments', label: 'Payments', icon: <WalletCards className="h-3.5 w-3.5" />, count: paymentsQuery.data?.total }, { value: 'statement', label: 'Statement', icon: <FileText className="h-3.5 w-3.5" /> }]} />
    <Card className="overflow-hidden">{tab === 'sales' && <>{salesQuery.error ? <QueryError error={salesQuery.error} onRetry={() => salesQuery.refetch()} /> : <><Table columns={saleColumns} data={salesQuery.data?.items || []} keyExtractor={getId} loading={salesQuery.isLoading} minWidth={720} empty={<EmptyState compact title="No customer sales" description="Invoices for this customer will appear here." />} /><Pagination page={salesPage} totalPages={salesQuery.data?.totalPages || 1} total={salesQuery.data?.total || 0} onPageChange={setSalesPage} /></>}</>}{tab === 'payments' && <>{paymentsQuery.error ? <QueryError error={paymentsQuery.error} onRetry={() => paymentsQuery.refetch()} /> : <><Table columns={paymentColumns} data={paymentsQuery.data?.items || []} keyExtractor={getId} loading={paymentsQuery.isLoading} minWidth={680} empty={<EmptyState compact title="No receipts recorded" description="Record a receipt to reduce this customer’s balance." action={<Button size="sm" onClick={() => setPaymentOpen(true)}>Record receipt</Button>} />} /><Pagination page={paymentsPage} totalPages={paymentsQuery.data?.totalPages || 1} total={paymentsQuery.data?.total || 0} onPageChange={setPaymentsPage} /></>}</>}{tab === 'statement' && <><div className="flex flex-col gap-3 border-b border-light-on-surface/10 dark:border-dark-on-surface/10 p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs font-bold">Running Dr / Cr ledger</p><p className="mt-1 text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Opening balance {formatCurrency(customer?.openingBalance)} Dr</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={exportStatement} disabled={!ledger.length} leftIcon={<Download className="h-3.5 w-3.5" />}>Export CSV</Button><Button variant="outline" size="sm" onClick={() => void shareStatement('whatsapp')} disabled={!ledger.length || !customer?.phone} leftIcon={<MessageCircle className="h-3.5 w-3.5" />}>WhatsApp PDF</Button><Button variant="outline" size="sm" onClick={() => void shareStatement('email')} disabled={!ledger.length || !customer?.email} leftIcon={<Mail className="h-3.5 w-3.5" />}>Email PDF</Button><Button variant="primary" size="sm" onClick={() => void exportStatementPdf()} disabled={!ledger.length} leftIcon={<FileText className="h-3.5 w-3.5" />}>Download PDF</Button></div></div>{ledgerQuery.error && <div className="p-4 text-xs text-warning">Statement endpoint unavailable; showing entries derived from live sales and payments.</div>}<Table columns={ledgerColumns} data={ledgerWithBalance} keyExtractor={(row) => row.id} loading={ledgerQuery.isLoading} minWidth={760} empty={<EmptyState compact title="No ledger entries" description="Completed sales and receipts will form the customer statement." />} /><div className="flex justify-end border-t border-light-on-surface/10 dark:border-dark-on-surface/10 bg-light-surface-container-low/40 dark:bg-dark-surface-container-low/40 p-4 text-sm"><span className="mr-4 text-light-on-surface-variant dark:text-dark-on-surface-variant">Closing balance</span><span className="font-mono font-bold text-light-primary dark:text-dark-primary">{formatCurrency(Math.abs(ledgerWithBalance.at(-1)?.running ?? balance))} {(ledgerWithBalance.at(-1)?.running ?? balance) >= 0 ? 'Dr' : 'Cr'}</span></div></>}</Card>
    <PartyFormModal type="customer" open={editOpen} onClose={() => { setEditOpen(false); customerQuery.refetch(); }} party={customer || null} /><PaymentFormModal open={paymentOpen} onClose={() => { setPaymentOpen(false); paymentsQuery.refetch(); ledgerQuery.refetch(); customerQuery.refetch(); }} fixedType="RECEIVED" customerId={id} maxAmount={balance > 0 ? balance : undefined} />
    <Modal open={adjustOpen} onClose={() => setAdjustOpen(false)} title="Adjust customer credit" description="Post a manual debit or credit with an audit note." size="sm" footer={<><Button variant="ghost" onClick={() => setAdjustOpen(false)}>Cancel</Button><Button loading={adjustMutation.isPending} onClick={adjustForm.handleSubmit((values) => adjustMutation.mutate(values))}>Post adjustment</Button></>}><form className="space-y-4"><Select label="Adjustment direction" {...adjustForm.register('type')} options={[{ value: 'DEBIT', label: 'Debit · customer owes more' }, { value: 'CREDIT', label: 'Credit · customer owes less' }]} /><Input label="Amount (₹)" type="number" min="0.01" step="any" error={adjustForm.formState.errors.amount?.message} {...adjustForm.register('amount')} /><Input label="Adjustment date" type="date" error={adjustForm.formState.errors.date?.message} {...adjustForm.register('date')} /><Textarea label="Reason" placeholder="e.g. Credit note for returned material…" error={adjustForm.formState.errors.notes?.message} {...adjustForm.register('notes')} /></form></Modal>
  </>;
}
