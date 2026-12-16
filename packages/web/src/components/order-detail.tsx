'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Ban, Check, ClipboardCheck, ExternalLink, FileText, Pencil, Truck } from 'lucide-react';
import { ConfirmDialog, PageHeader, QueryError, StatusBadge } from './shared';
import { Alert, Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Modal, Skeleton } from './ui';
import { orderService, type OrderMode } from '@/lib/orders';
import { asNumber, formatCurrency, formatDate, titleCase } from '@/lib/utils';
import { useStore } from '@/lib/store';
import { getErrorMessage } from '@/lib/errors';

export function OrderDetail({ mode, id }: { mode: OrderMode; id: string }) {
  const isSale = mode === 'sale';
  const basePath = isSale ? '/sales-orders' : '/purchase-orders';
  const router = useRouter(), queryClient = useQueryClient(), notify = useStore((state) => state.notify);
  const [confirmation, setConfirmation] = useState<'cancel' | 'convert' | ''>(''), [fulfillmentOpen, setFulfillmentOpen] = useState(false), [fulfillmentQuantities, setFulfillmentQuantities] = useState<Record<string, string>>({});
  const query = useQuery({ queryKey: [basePath, id], queryFn: () => orderService.get(mode, id) });
  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: [basePath] });
    await queryClient.invalidateQueries({ queryKey: [basePath, id] });
  };
  const statusMutation = useMutation({
    mutationFn: (status: 'CONFIRMED' | 'CANCELLED') => status === 'CANCELLED' ? orderService.cancel(mode, id) : orderService.update(mode, id, { status }),
    onSuccess: async (order) => { await invalidate(); notify({ title: `Order ${order.status === 'CONFIRMED' ? 'confirmed' : 'cancelled'}`, message: `${order.orderNumber} is now ${order.status.toLowerCase()}. Stock has not changed.`, type: 'success' }); setConfirmation(''); },
    onError: (error) => notify({ title: 'Could not update order', message: getErrorMessage(error), type: 'error' }),
  });
  const convertMutation = useMutation({
    mutationFn: () => orderService.convert(mode, id),
    onSuccess: (result) => {
      const document = isSale ? result.sale : result.purchase;
      if (!document) { notify({ title: 'Conversion response was incomplete', message: 'The order was converted, but the linked document could not be opened. Open it from the order detail page.', type: 'warning' }); return; }
      notify({ title: `${isSale ? 'Sale' : 'Purchase'} created`, message: `${result.order.orderNumber} was converted once. Inventory and ${isSale ? 'customer' : 'supplier'} balances were updated atomically.`, type: 'success' });
      router.push(`${isSale ? '/sales' : '/purchases'}/${document.id}`);
    },
    onError: (error) => { setConfirmation(''); notify({ title: 'Could not convert order', message: getErrorMessage(error), type: 'error' }); },
  });
  const fulfillMutation = useMutation({
    mutationFn: (items: Array<{ orderItemId: string; quantity: number }>) => orderService.fulfill(mode, id, { requestId: crypto.randomUUID(), items }),
    onSuccess: async (result) => {
      await invalidate();
      const document = isSale ? result.sale : result.purchase;
      notify({ title: `${isSale ? 'Sale' : 'Purchase'} fulfillment recorded`, message: `${result.order.orderNumber} is now ${result.order.status.toLowerCase()}.${document?.id ? ' Open the linked document from the fulfillment history.' : ''}`, type: 'success' });
      setFulfillmentOpen(false);
    },
    onError: (error) => notify({ title: 'Could not fulfill order quantities', message: getErrorMessage(error), type: 'error' }),
  });

  if (query.isLoading) return <div className="space-y-5"><Skeleton className="h-20 w-full" /><Skeleton className="h-[500px] w-full" /></div>;
  if (query.error || !query.data) return <Card><QueryError error={query.error} onRetry={() => query.refetch()} /></Card>;
  const order = query.data;
  const party = isSale ? order.customer : order.supplier;
  const convertedId = order.convertedSaleId || order.convertedPurchaseId;
  const convertedNumber = order.convertedSale?.invoiceNumber || order.convertedPurchase?.billNumber;
  const busy = statusMutation.isPending || convertMutation.isPending || fulfillMutation.isPending;
  const canFulfill = ['CONFIRMED', 'PARTIALLY_FULFILLED'].includes(order.status);
  const remainingQuantity = (line: typeof order.items[number]) => Math.max(0, line.quantity - (line.fulfilledQuantity || 0));
  const openFulfillment = () => {
    setFulfillmentQuantities(Object.fromEntries(order.items.map((line) => [line.id || '', String(remainingQuantity(line))])));
    setFulfillmentOpen(true);
  };
  const submitFulfillment = () => {
    const items = order.items.map((line) => ({ orderItemId: line.id || '', quantity: asNumber(fulfillmentQuantities[line.id || '']) })).filter((line) => line.quantity > 0);
    if (!items.length) { notify({ title: 'No quantities selected', message: 'Enter a quantity to fulfill for at least one line.', type: 'warning' }); return; }
    fulfillMutation.mutate(items);
  };

  return <>
    <PageHeader eyebrow={isSale ? 'Sales order workflow' : 'Purchase order workflow'} title={order.orderNumber} description={`Ordered ${formatDate(order.orderDate)} · ${titleCase(order.status)}`} actions={<div className="flex flex-wrap gap-2"><Button variant="ghost" onClick={() => router.push(basePath)} leftIcon={<ArrowLeft className="h-4 w-4" />}>Back</Button>{convertedId && <Button variant="outline" onClick={() => router.push(`${isSale ? '/sales' : '/purchases'}/${convertedId}`)} leftIcon={<ExternalLink className="h-4 w-4" />}>{convertedNumber || `Latest ${isSale ? 'invoice' : 'purchase'}`}</Button>}{['DRAFT', 'CONFIRMED'].includes(order.status) && <Button variant="outline" onClick={() => router.push(`${basePath}/${id}/edit`)} leftIcon={<Pencil className="h-4 w-4" />}>Edit order</Button>}{order.status === 'DRAFT' && <Button onClick={() => statusMutation.mutate('CONFIRMED')} loading={statusMutation.isPending} leftIcon={<Check className="h-4 w-4" />}>Confirm order</Button>}{canFulfill && <><Button variant="outline" onClick={openFulfillment} leftIcon={<Truck className="h-4 w-4" />}>Fulfill quantities</Button><Button onClick={() => setConfirmation('convert')} leftIcon={<ClipboardCheck className="h-4 w-4" />}>Fulfill all remaining</Button></>}{['DRAFT', 'CONFIRMED', 'PARTIALLY_FULFILLED'].includes(order.status) && <Button variant="danger" onClick={() => setConfirmation('cancel')} leftIcon={<Ban className="h-4 w-4" />}>{order.status === 'PARTIALLY_FULFILLED' ? 'Cancel remaining' : 'Cancel order'}</Button>}</div>} />
    {order.status === 'CONFIRMED' && <Alert variant="warning" className="mb-5" title="Ready for fulfillment">Fulfill selected quantities in separate documents, or fulfill all remaining items at once. Each document updates stock and balances atomically.</Alert>}
    {order.status === 'PARTIALLY_FULFILLED' && <Alert variant="info" className="mb-5" title="Partially fulfilled">The linked documents are recorded below. You can fulfill the remaining quantities in additional documents.</Alert>}
    {order.status === 'DRAFT' && <Alert variant="info" className="mb-5" title="Draft order">This order has no stock or party-balance effect. Confirm it when it is ready for conversion.</Alert>}
    {order.status === 'CANCELLED' && <Alert variant="danger" className="mb-5" title="Cancelled order">The remaining quantities are cancelled. Any documents from earlier fulfillments remain active and available below.</Alert>}
    {convertedId && <Alert variant="success" className="mb-5" title="Conversion complete">This order is fulfilled and cannot be converted again. The linked financial document is available above.</Alert>}

    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="overflow-hidden"><div className="h-1.5 bg-gradient-to-r from-light-primary via-sky-500 to-light-secondary dark:from-dark-primary dark:to-dark-secondary" /><CardContent className="p-5 sm:p-8">
        <div className="flex flex-col justify-between gap-5 border-b border-light-on-surface/10 dark:border-dark-on-surface/10 pb-6 sm:flex-row"><div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-light-primary dark:text-dark-primary">{isSale ? 'Customer' : 'Supplier'}</p><p className="mt-2 text-lg font-bold">{party?.name || (isSale ? 'Walk-in customer' : 'Unknown supplier')}</p><p className="mt-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">{party?.phone || 'No phone'}{party?.gstin ? ` · ${party.gstin}` : ''}</p></div><div className="sm:text-right"><StatusBadge status={order.status} /><p className="mt-3 font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">Sequence {order.sequence}</p></div></div>
        <div className="-mx-5 mt-4 overflow-x-auto sm:-mx-8"><table className="w-full min-w-[760px] text-left text-xs"><thead><tr className="border-b border-light-on-surface/10 dark:border-dark-on-surface/10 bg-light-surface-container-low/40 dark:bg-dark-surface-container-low/40 text-[10px] font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant"><th className="px-5 py-3 sm:px-8">Description</th><th className="px-3 py-3">HSN</th><th className="px-3 py-3 text-right">Ordered</th><th className="px-3 py-3 text-right">Fulfilled</th><th className="px-3 py-3 text-right">Remaining</th><th className="px-3 py-3 text-right">Rate</th><th className="px-5 py-3 text-right sm:px-8">Amount</th></tr></thead><tbody className="divide-y divide-light-on-surface/10 dark:divide-dark-on-surface/10">{order.items.map((line, index) => <tr key={line.id || `${line.itemId}-${index}`}><td className="px-5 py-4 sm:px-8"><p className="font-semibold">{line.itemName}</p><p className="mt-1 text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">{line.unit} · {line.gstRate}% GST</p></td><td className="px-3 py-4 font-mono text-[10px]">{line.hsnCode || '—'}</td><td className="px-3 py-4 text-right font-mono">{line.quantity}</td><td className="px-3 py-4 text-right font-mono">{line.fulfilledQuantity || 0}</td><td className="px-3 py-4 text-right font-mono font-semibold">{remainingQuantity(line)}</td><td className="px-3 py-4 text-right font-mono">{formatCurrency(line.rate)}</td><td className="px-5 py-4 text-right font-mono font-bold sm:px-8">{formatCurrency(line.totalAmount)}</td></tr>)}</tbody></table></div>
        {order.notes && <div className="mt-6 border-t border-light-on-surface/10 dark:border-dark-on-surface/10 pt-5"><p className="text-[10px] font-bold uppercase tracking-widest text-light-primary dark:text-dark-primary">Notes</p><p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-light-on-surface-variant dark:text-dark-on-surface-variant">{order.notes}</p></div>}
      </CardContent></Card>

      <div className="space-y-5"><Card><CardHeader><CardTitle className="font-headline text-lg font-bold tracking-tight">Order totals</CardTitle><FileText className="h-4 w-4 text-light-primary dark:text-dark-primary" /></CardHeader><CardContent className="space-y-3 text-xs"><Summary label="Gross subtotal" value={formatCurrency(order.subtotal)} /><Summary label="Total discount" value={`− ${formatCurrency(order.discount)}`} /><Summary label="Taxable amount" value={formatCurrency(order.taxableAmount)} />{order.gstType === 'INTRA_STATE' ? <><Summary label="CGST" value={formatCurrency(order.cgstAmount)} /><Summary label="SGST" value={formatCurrency(order.sgstAmount)} /></> : <Summary label="IGST" value={formatCurrency(order.igstAmount)} />}<Summary label="Total GST" value={formatCurrency(order.totalGst)} /><div className="rounded-lg bg-light-primary/90 dark:bg-dark-primary/90 p-4 text-light-on-primary dark:text-dark-on-primary shadow-md"><p className="text-[10px] font-bold uppercase tracking-wider opacity-80">Grand total</p><p className="mt-1 font-mono text-xl font-bold">{formatCurrency(order.grandTotal)}</p></div></CardContent></Card>
        <Card><CardHeader><CardTitle className="font-headline text-lg font-bold tracking-tight">Schedule</CardTitle><Badge variant="primary">{titleCase(order.gstType)}</Badge></CardHeader><CardContent className="space-y-3 text-xs"><Summary label="Order date" value={formatDate(order.orderDate)} /><Summary label="Expected date" value={order.expectedDate ? formatDate(order.expectedDate) : 'Not scheduled'} /><Summary label="Line items" value={String(order.items.length)} /></CardContent></Card>
      </div>
    </div>

    <ConfirmDialog open={confirmation === 'cancel'} onClose={() => setConfirmation('')} onConfirm={() => statusMutation.mutate('CANCELLED')} loading={statusMutation.isPending} title={order.status === 'PARTIALLY_FULFILLED' ? 'Cancel remaining quantities?' : 'Cancel this order?'} description={order.status === 'PARTIALLY_FULFILLED' ? 'The unfulfilled quantities will be cancelled. Previously fulfilled sale/purchase documents and their stock/balance effects remain unchanged.' : `${order.orderNumber} will be retained as cancelled. No stock or party balances will change.`} confirmLabel={order.status === 'PARTIALLY_FULFILLED' ? 'Cancel remaining' : 'Cancel order'} />
    {Boolean(order.fulfillments?.length) && <Card className="mt-5"><CardHeader><CardTitle className="font-headline text-lg font-bold tracking-tight">Fulfillment documents</CardTitle><Badge variant="primary">{order.fulfillments?.length} documents</Badge></CardHeader><CardContent className="divide-y divide-light-on-surface/10 dark:divide-dark-on-surface/10">{order.fulfillments?.map((entry) => <button key={entry.requestId} onClick={() => router.push(`${isSale ? '/sales' : '/purchases'}/${entry.documentId}`)} className="flex w-full items-center justify-between gap-3 py-3 text-left hover:text-light-primary dark:hover:text-dark-primary"><span><span className="block font-mono text-xs font-semibold">{entry.documentNumber}</span><span className="mt-1 block text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">{formatDate(entry.createdAt)} · {entry.items.reduce((sum, line) => sum + line.quantity, 0)} units fulfilled</span></span><ExternalLink className="h-4 w-4" /></button>)}</CardContent></Card>}
    <Modal open={fulfillmentOpen} onClose={() => setFulfillmentOpen(false)} title="Fulfill order quantities" description="Enter what is being delivered now. The remaining quantity stays on this order for a later fulfillment." size="lg" footer={<><Button variant="ghost" onClick={() => setFulfillmentOpen(false)}>Cancel</Button><Button onClick={submitFulfillment} loading={fulfillMutation.isPending} leftIcon={<Truck className="h-4 w-4" />}>Create {isSale ? 'sale' : 'purchase'} document</Button></>}>
      <div className="space-y-3">{order.items.map((line) => { const remaining = remainingQuantity(line); return <div key={line.id} className="glass-tile grid grid-cols-[minmax(0,1fr)_120px] items-center gap-3 rounded-xl p-3"><div className="min-w-0"><p className="truncate text-xs font-semibold">{line.itemName}</p><p className="mt-1 text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Remaining {remaining} {line.unit}</p></div><Input type="number" min="0" max={remaining} step="any" value={fulfillmentQuantities[line.id || ''] || '0'} disabled={!remaining} onChange={(event) => setFulfillmentQuantities((current) => ({ ...current, [line.id || '']: event.target.value }))} aria-label={`Fulfill quantity for ${line.itemName}`} /></div>; })}</div>
    </Modal>
    <ConfirmDialog open={confirmation === 'convert'} onClose={() => setConfirmation('')} onConfirm={() => convertMutation.mutate()} loading={convertMutation.isPending} danger={false} title={`Fulfill all remaining items on ${order.orderNumber}?`} description={`This creates a completed ${isSale ? 'sale' : 'purchase'} document for all outstanding quantities, updates inventory and the ${isSale ? 'customer receivable' : 'supplier payable'} atomically, and keeps any previous fulfillment documents linked.`} confirmLabel="Fulfill all remaining" />
    {busy && confirmation === '' && <span className="sr-only">Updating order</span>}
  </>;
}

function Summary({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-4"><span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">{label}</span><span className="text-right font-mono font-medium">{value}</span></div>;
}
