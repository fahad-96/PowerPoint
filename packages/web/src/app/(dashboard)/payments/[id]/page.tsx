'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Download, MessageCircle, Printer, ReceiptText } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle, Skeleton } from '@/components/ui';
import { PageHeader, QueryError, StatusBadge } from '@/components/shared';
import { paymentService } from '@/lib/services';
import { downloadPaymentReceiptPdf, printPaymentReceiptPdf, sharePaymentReceiptViaWhatsApp } from '@/lib/pdf';
import { formatCurrency, formatDate, getId } from '@/lib/utils';
import { useStore } from '@/lib/store';
import { getErrorMessage } from '@/lib/errors';

export default function PaymentReceiptPage() {
  const { id } = useParams<{ id: string }>();
  const { shop, notify } = useStore();
  const query = useQuery({ queryKey: ['payment', id], queryFn: () => paymentService.get(id) });
  const payment = query.data;
  const exportReceipt = async (print: boolean) => {
    if (!payment) return;
    try {
      if (print) await printPaymentReceiptPdf(payment, shop);
      else await downloadPaymentReceiptPdf(payment, shop);
    } catch (error) {
      notify({ title: 'Could not prepare payment receipt', message: getErrorMessage(error), type: 'error' });
    }
  };
  const shareReceipt = async () => {
    if (!payment) return;
    try { const result = await sharePaymentReceiptViaWhatsApp(payment, shop); if (result === 'shared') notify({ title: 'Share sheet closed', message: 'Check WhatsApp to confirm whether the receipt was sent.', type: 'info' }); else if (result === 'downloaded') notify({ title: 'Receipt PDF downloaded', message: 'WhatsApp opened. Attach the downloaded PDF before sending.', type: 'info' }); }
    catch (error) { notify({ title: 'Could not share receipt', message: getErrorMessage(error), type: 'error' }); }
  };
  if (query.isLoading) return <div className="space-y-4"><Skeleton className="h-20 w-full" /><Skeleton className="h-80 w-full" /></div>;
  if (query.error || !payment) return <Card><QueryError error={query.error} onRetry={() => query.refetch()} /></Card>;
  const party = payment.customer || payment.supplier;
  const receiptNo = payment.paymentNumber || `PAY-${getId(payment).slice(-8).toUpperCase()}`;
  return <>
    <PageHeader eyebrow={payment.type === 'RECEIVED' ? 'Customer receipt' : 'Supplier payment'} title={receiptNo} description={`Payment dated ${formatDate(payment.paymentDate)}`} actions={<div className="no-print flex flex-wrap gap-2"><Button variant="outline" onClick={() => void exportReceipt(false)} leftIcon={<Download className="h-4 w-4" />}>Download PDF</Button><Button variant="outline" onClick={() => void shareReceipt()} leftIcon={<MessageCircle className="h-4 w-4" />}>WhatsApp</Button><Button onClick={() => void exportReceipt(true)} leftIcon={<Printer className="h-4 w-4" />}>Print receipt</Button></div>} />
    <Card className="print-sheet mx-auto max-w-3xl overflow-hidden border border-light-on-surface/15 dark:border-dark-on-surface/15 bg-light-surface-container-lowest/80 dark:bg-dark-surface-container-low/75 backdrop-blur-2xl shadow-[0_24px_60px_-15px_rgba(0,27,62,0.15)]"><div className="h-1.5 bg-gradient-to-r from-light-primary via-sky-500 to-light-secondary dark:from-dark-primary dark:to-dark-secondary" /><CardHeader className="border-b border-light-on-surface/10 dark:border-dark-on-surface/10 p-6 sm:p-8"><div className="flex items-start justify-between gap-4"><div className="flex items-center gap-3"><ReceiptText className="h-9 w-9 text-light-primary dark:text-dark-primary" /><div><CardTitle className="font-headline text-xl font-bold tracking-tight">{shop?.name || 'Power Point Electricals'}</CardTitle><p className="mt-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">{shop?.address || ''}{shop?.phone ? ` · ${shop.phone}` : ''}</p></div></div><div className="text-right"><p className="font-headline text-xl font-extrabold tracking-tight text-light-primary dark:text-dark-primary">{payment.type === 'RECEIVED' ? 'RECEIPT' : 'PAYMENT'}</p><p className="mt-1 font-mono text-sm font-bold">{receiptNo}</p></div></div></CardHeader>
      <CardContent className="space-y-6 p-6 sm:p-8"><div className="grid gap-5 border-b border-light-on-surface/10 dark:border-dark-on-surface/10 pb-6 sm:grid-cols-2"><Detail label={payment.type === 'RECEIVED' ? 'Received from' : 'Paid to'} value={party?.name || 'Unallocated payment'} /><Detail label="Date" value={formatDate(payment.paymentDate)} /><div><p className="text-[10px] font-bold uppercase tracking-widest text-light-primary dark:text-dark-primary">Payment mode</p><div className="mt-2"><StatusBadge status={payment.paymentMode} /></div></div><Detail label="Reference" value={payment.reference || '—'} /></div><div className="grid gap-4 sm:grid-cols-2"><Detail label="Against" value={payment.sale?.invoiceNumber || payment.purchase?.billNumber || 'General ledger'} /><Detail label="Contact" value={party?.phone || party?.email || '—'} /></div>{payment.notes && <div><p className="text-[10px] font-bold uppercase tracking-widest text-light-primary dark:text-dark-primary">Notes</p><p className="mt-2 whitespace-pre-wrap text-sm">{payment.notes}</p></div>}<div className="flex items-center justify-between rounded-xl bg-light-primary/90 dark:bg-dark-primary/90 p-5 text-light-on-primary dark:text-dark-on-primary shadow-md"><span className="text-xs font-bold uppercase tracking-wider">{payment.type === 'RECEIVED' ? 'Amount received' : 'Amount paid'}</span><span className="font-mono text-xl font-bold">{formatCurrency(payment.amount)}</span></div><div className="ml-auto mt-10 max-w-xs border-t border-light-on-surface/10 dark:border-dark-on-surface/10 pt-2 text-right text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Authorised signature for {shop?.name || 'Power Point Electricals'}</div></CardContent>
    </Card>
    <style jsx global>{`@media print { .no-print { display: none !important; } .print-sheet { box-shadow: none !important; border: 0 !important; } }`}</style>
  </>;
}

function Detail({ label, value }: { label: string; value: string }) { return <div><p className="text-[10px] font-bold uppercase tracking-widest text-light-primary dark:text-dark-primary">{label}</p><p className="mt-2 text-sm font-semibold">{value}</p></div>; }
