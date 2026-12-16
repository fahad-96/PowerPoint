'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, PackageSearch, Plus, Save, Search, Trash2, X } from 'lucide-react';
import { PageHeader, QueryError } from './shared';
import { Alert, Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Skeleton, Textarea } from './ui';
import { customerService, itemService, supplierService } from '@/lib/services';
import { orderService, type OrderMode, type OrderPayload } from '@/lib/orders';
import { asNumber, calculateBill, formatCurrency, formatNumber, getId, toDateInput } from '@/lib/utils';
import type { BillLine } from '@/lib/utils';
import type { Item } from '@/lib/types';
import { useDebouncedValue } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import { getErrorMessage } from '@/lib/errors';

export function OrderForm({ mode, orderId }: { mode: OrderMode; orderId?: string }) {
  const isSale = mode === 'sale';
  const basePath = isSale ? '/sales-orders' : '/purchase-orders';
  const router = useRouter(), queryClient = useQueryClient(), notify = useStore((state) => state.notify);
  const [partyId, setPartyId] = useState(''), [orderDate, setOrderDate] = useState(toDateInput()), [expectedDate, setExpectedDate] = useState(''), [status, setStatus] = useState<'DRAFT' | 'CONFIRMED'>('DRAFT'), [gstType, setGstType] = useState<'INTRA_STATE' | 'INTER_STATE'>('INTRA_STATE');
  const [discount, setDiscount] = useState(0), [notes, setNotes] = useState(''), [lines, setLines] = useState<BillLine[]>([]), [itemSearch, setItemSearch] = useState(''), [searchOpen, setSearchOpen] = useState(false), [error, setError] = useState('');
  const catalogRef = useRef<HTMLDivElement>(null);
  const debouncedSearch = useDebouncedValue(itemSearch);
  const orderQuery = useQuery({ queryKey: [basePath, orderId], queryFn: () => orderService.get(mode, orderId!), enabled: !!orderId });
  const itemsQuery = useQuery({ queryKey: ['items', 'order-form', debouncedSearch], queryFn: () => itemService.list({ limit: 30, status: 'ACTIVE', search: debouncedSearch.trim() || undefined }), enabled: searchOpen, staleTime: 60000 });
  const customersQuery = useQuery({ queryKey: ['customers', 'order-form'], queryFn: () => customerService.list({ limit: 100, status: 'ACTIVE' }), enabled: isSale, staleTime: 60000 });
  const suppliersQuery = useQuery({ queryKey: ['suppliers', 'order-form'], queryFn: () => supplierService.list({ limit: 100, status: 'ACTIVE' }), enabled: !isSale, staleTime: 60000 });
  const items = useMemo(() => itemsQuery.data?.items || [], [itemsQuery.data]);
  const parties = isSale ? customersQuery.data?.items || [] : suppliersQuery.data?.items || [];
  const currentParty = isSale ? orderQuery.data?.customer : orderQuery.data?.supplier;
  useEffect(() => {
    const order = orderQuery.data;
    if (!orderId || !order) return;
    setPartyId((isSale ? order.customerId : order.supplierId) || '');
    setOrderDate(toDateInput(order.orderDate));
    setExpectedDate(toDateInput(order.expectedDate));
    setStatus(order.status === 'DRAFT' ? 'DRAFT' : 'CONFIRMED');
    setGstType(order.gstType);
    setDiscount(asNumber(order.orderDiscount));
    setNotes(order.notes || '');
    setLines(order.items.map((line, index) => ({ itemId: line.itemId || `custom-order-${index}`, name: line.itemName, hsnCode: line.hsnCode || '', unit: line.unit, quantity: line.quantity, rate: line.rate, discount: line.discount, gstRate: line.gstRate, stock: line.item?.stock, custom: !line.itemId })));
  }, [orderId, orderQuery.data, isSale]);
  const totals = useMemo(() => calculateBill(lines, gstType, discount), [lines, gstType, discount]);
  const filteredItems = useMemo(() => {
    return items.slice(0, 8);
  }, [items]);

  useEffect(() => {
    const pointer = (event: PointerEvent) => { if (catalogRef.current && !catalogRef.current.contains(event.target as Node)) setSearchOpen(false); };
    const keyboard = (event: KeyboardEvent) => { if (event.key === 'Escape') setSearchOpen(false); };
    document.addEventListener('pointerdown', pointer);
    document.addEventListener('keydown', keyboard);
    return () => { document.removeEventListener('pointerdown', pointer); document.removeEventListener('keydown', keyboard); };
  }, []);

  const addItem = (item: Item) => {
    const itemId = getId(item);
    setLines((current) => {
      const existing = current.find((line) => line.itemId === itemId);
      if (existing) return current.map((line) => line.itemId === itemId ? { ...line, quantity: line.quantity + 1 } : line);
      return [...current, { itemId, name: item.name, hsnCode: item.hsnCode || '', unit: item.unit || 'PCS', quantity: 1, rate: asNumber(isSale ? item.sellingPrice : item.purchasePrice), discount: 0, gstRate: asNumber(item.gstRate), stock: asNumber(item.stock) }];
    });
    setItemSearch(''); setSearchOpen(false); setError('');
  };
  const updateLine = (itemId: string, patch: Partial<BillLine>) => setLines((current) => current.map((line) => line.itemId === itemId ? { ...line, ...patch } : line));
  const removeLine = (itemId: string) => setLines((current) => current.filter((line) => line.itemId !== itemId));

  const mutation = useMutation({
    mutationFn: (payload: OrderPayload) => orderId ? orderService.update(mode, orderId, payload) : orderService.create(mode, payload),
    onSuccess: async (order) => {
      await queryClient.invalidateQueries({ queryKey: [basePath] });
      await queryClient.invalidateQueries({ queryKey: [basePath, order.id] });
      notify({ title: `${isSale ? 'Sales' : 'Purchase'} order ${orderId ? 'updated' : 'created'}`, message: `${order.orderNumber} is saved as ${order.status.toLowerCase()}. Stock has not changed.`, type: 'success' });
      router.push(`${basePath}/${order.id}`);
    },
    onError: (cause) => { setError(getErrorMessage(cause, 'Could not create this order.')); },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!isSale && !partyId) { setError('Select a supplier for this purchase order.'); return; }
    if (!lines.length) { setError('Add at least one inventory item to this order.'); return; }
    if (lines.some((line) => line.quantity <= 0 || line.rate < 0 || line.discount < 0 || line.discount > line.quantity * line.rate)) { setError('Check quantities, rates and discounts on every order line.'); return; }
    if (discount < 0 || discount > totals.subTotal - totals.lineDiscount) { setError('The order discount cannot exceed the merchandise value.'); return; }
    const payload: OrderPayload = {
      ...(isSale ? { customerId: partyId || null } : { supplierId: partyId }),
      orderDate,
      expectedDate: expectedDate || undefined,
      status,
      gstType,
      discount: asNumber(discount),
      notes: notes.trim() || undefined,
      items: lines.map((line) => line.custom ? ({ custom: true, name: line.name, description: line.description, hsnCode: line.hsnCode, unit: line.unit, quantity: asNumber(line.quantity), rate: asNumber(line.rate), discount: asNumber(line.discount), gstRate: asNumber(line.gstRate), purchasePrice: asNumber(line.purchasePrice) }) : ({ itemId: line.itemId, quantity: asNumber(line.quantity), rate: asNumber(line.rate), discount: asNumber(line.discount), gstRate: asNumber(line.gstRate) })),
    };
    mutation.mutate(payload);
  };

  if (orderId && orderQuery.isLoading) return <div className="space-y-4"><Skeleton className="h-20 w-full" /><Skeleton className="h-96 w-full" /></div>;
  if (orderId && (orderQuery.error || !orderQuery.data)) return <Card><QueryError error={orderQuery.error} onRetry={() => orderQuery.refetch()} /></Card>;
  return <>
    <PageHeader eyebrow={isSale ? 'Sales workflow' : 'Purchase workflow'} title={`${orderId ? 'Edit' : 'New'} ${isSale ? 'sales' : 'purchase'} order${orderId ? ` · ${orderQuery.data?.orderNumber || ''}` : ''}`} description="Build an order with live GST totals. Stock changes only after a confirmed order is converted." actions={<Button variant="ghost" onClick={() => router.back()} leftIcon={<ArrowLeft className="h-4 w-4" />}>Back</Button>} />
    <form onSubmit={submit} className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-5">
        <Card><CardHeader><CardTitle className="font-headline text-lg font-bold tracking-tight">{isSale ? 'Customer & order' : 'Supplier & order'}</CardTitle><Badge variant="primary">New entry</Badge></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Select name={isSale ? 'customerId' : 'supplierId'} label={isSale ? 'Customer (walk-in allowed)' : 'Supplier'} required={!isSale} value={partyId} onChange={(event) => setPartyId(event.target.value)}><option value="">{isSale ? 'Walk-in customer' : 'Select supplier'}</option>{currentParty && !parties.some((party) => getId(party) === getId(currentParty)) && <option value={getId(currentParty)}>{currentParty.name}{currentParty.phone ? ` · ${currentParty.phone}` : ''}</option>}{parties.map((party) => <option key={getId(party)} value={getId(party)}>{party.name}{party.phone ? ` · ${party.phone}` : ''}</option>)}</Select>
          <Input label="Order date" type="date" required value={orderDate} max={toDateInput()} onChange={(event) => setOrderDate(event.target.value)} />
          <Input label="Expected date (optional)" type="date" min={orderDate} value={expectedDate} onChange={(event) => setExpectedDate(event.target.value)} />
          <Select label="Order status" value={status} onChange={(event) => setStatus(event.target.value as 'DRAFT' | 'CONFIRMED')} options={[{ value: 'DRAFT', label: 'Draft — review later' }, { value: 'CONFIRMED', label: 'Confirmed — ready to convert' }]} />
          <Select label="GST treatment" value={gstType} onChange={(event) => setGstType(event.target.value as 'INTRA_STATE' | 'INTER_STATE')} options={[{ value: 'INTRA_STATE', label: 'Intra-state · CGST + SGST' }, { value: 'INTER_STATE', label: 'Inter-state · IGST' }]} />
        </CardContent></Card>

        <Card className="relative z-10 overflow-visible"><CardHeader><div><CardTitle className="font-headline text-lg font-bold tracking-tight">Items</CardTitle><p className="mt-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">Search by name, SKU, HSN or barcode</p></div><Badge>{lines.length} lines</Badge></CardHeader><CardContent className="relative z-10 pb-3">
          <div className="relative" ref={catalogRef}><Search className="absolute left-3.5 top-3.5 h-4 w-4 text-light-on-surface-variant dark:text-dark-on-surface-variant" /><input value={itemSearch} onChange={(event) => { setItemSearch(event.target.value); setSearchOpen(true); }} onFocus={() => setSearchOpen(true)} placeholder="Search inventory…" aria-label="Search order inventory" className="glass-input h-11 w-full rounded-xl pl-10 pr-10 text-sm focus-ring" />{itemSearch && <button type="button" onClick={() => setItemSearch('')} aria-label="Clear inventory search" className="absolute right-3 top-3 p-1 text-light-on-surface-variant dark:text-dark-on-surface-variant"><X className="h-4 w-4" /></button>}{searchOpen && <div className="glass-panel absolute inset-x-0 top-[calc(100%+7px)] z-40 max-h-80 overflow-y-auto rounded-xl p-1.5 shadow-2xl">{itemsQuery.isLoading ? <p className="p-5 text-center text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">Loading inventory…</p> : filteredItems.length ? filteredItems.map((item) => <button type="button" key={getId(item)} onClick={() => addItem(item)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-light-primary/10 dark:hover:bg-dark-primary/15"><span className="rounded-lg bg-light-primary/10 dark:bg-dark-primary/15 p-2 text-light-primary dark:text-dark-primary"><PackageSearch className="h-4 w-4" /></span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{item.name}</span><span className="mt-1 block font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">{item.sku || item.hsnCode || 'NO SKU'} · {formatNumber(item.stock)} {item.unit} in stock</span></span><span className="text-right"><span className="block font-mono text-xs font-bold">{formatCurrency(isSale ? item.sellingPrice : item.purchasePrice)}</span><span className="mt-1 block text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">GST {item.gstRate}%</span></span><Plus className="h-4 w-4 text-light-primary dark:text-dark-primary" /></button>) : <p className="p-5 text-center text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">No matching inventory</p>}</div>}</div>
        </CardContent>
        <div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-xs"><thead><tr className="border-y border-light-on-surface/10 dark:border-dark-on-surface/10 bg-light-surface-container-low/50 dark:bg-dark-surface-container-low/40 text-[10px] font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant"><th className="px-4 py-3">Item</th><th className="w-24 px-2 py-3">Qty</th><th className="w-32 px-2 py-3">Rate</th><th className="w-28 px-2 py-3">Discount</th><th className="w-24 px-2 py-3">GST %</th><th className="w-28 px-3 py-3 text-right">Amount</th><th className="w-10" /></tr></thead><tbody className="divide-y divide-light-on-surface/10 dark:divide-dark-on-surface/10">{lines.map((line) => { const computed = totals.lines.find((entry) => entry.itemId === line.itemId); return <tr key={line.itemId}><td className="px-4 py-3"><p className="max-w-56 truncate font-semibold">{line.name}</p><p className="mt-1 font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">{line.hsnCode || 'No HSN'} · {line.unit}</p></td><td className="px-2 py-3"><Input type="number" min="0.01" step="any" value={line.quantity} onChange={(event) => updateLine(line.itemId, { quantity: asNumber(event.target.value) })} className="h-9 px-2 font-mono" aria-label={`Quantity for ${line.name}`} /></td><td className="px-2 py-3"><Input type="number" min="0" step="any" value={line.rate} onChange={(event) => updateLine(line.itemId, { rate: asNumber(event.target.value) })} className="h-9 px-2 font-mono" aria-label={`Rate for ${line.name}`} /></td><td className="px-2 py-3"><Input type="number" min="0" step="any" value={line.discount} onChange={(event) => updateLine(line.itemId, { discount: asNumber(event.target.value) })} className="h-9 px-2 font-mono" aria-label={`Discount for ${line.name}`} /></td><td className="px-2 py-3"><Select value={line.gstRate} onChange={(event) => updateLine(line.itemId, { gstRate: asNumber(event.target.value) })} className="h-9 px-2 font-mono" options={[0, 5, 12, 18, 28].map((rate) => ({ value: rate, label: `${rate}%` }))} /></td><td className="px-3 py-5 text-right font-mono font-bold">{formatCurrency(computed?.amount)}</td><td className="px-2 py-4"><button type="button" onClick={() => removeLine(line.itemId)} className="rounded-lg p-2 text-light-on-surface-variant dark:text-dark-on-surface-variant transition hover:bg-red-500/10 hover:text-red-500" aria-label={`Remove ${line.name}`}><Trash2 className="h-4 w-4" /></button></td></tr>; })}{!lines.length && <tr><td colSpan={7} className="px-4 py-12 text-center"><PackageSearch className="mx-auto h-7 w-7 text-light-primary dark:text-dark-primary" /><p className="mt-3 font-semibold">Your order is empty</p><p className="mt-1 text-light-on-surface-variant dark:text-dark-on-surface-variant">Search above to add inventory items.</p></td></tr>}</tbody></table></div></Card>
        <Card><CardContent><Textarea label="Notes / terms (optional)" placeholder="Delivery instructions, expected quantities or order terms…" value={notes} onChange={(event) => setNotes(event.target.value)} /></CardContent></Card>
      </div>

      <div className="space-y-5 xl:sticky xl:top-24">
        <Card><CardHeader className="bg-light-surface-container-low/40 dark:bg-dark-surface-container-low/40"><CardTitle className="font-headline text-lg font-bold tracking-tight">Live order summary</CardTitle><span className="font-mono text-[10px] font-bold text-success">NO STOCK EFFECT</span></CardHeader><CardContent className="space-y-3 text-xs"><div className="flex justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant"><span>Gross subtotal</span><span className="font-mono">{formatCurrency(totals.subTotal)}</span></div><div className="flex justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant"><span>Line discounts</span><span className="font-mono text-success">− {formatCurrency(totals.lineDiscount)}</span></div><Input label="Additional order discount" type="number" min="0" step="any" value={discount} onChange={(event) => setDiscount(asNumber(event.target.value))} /><div className="flex justify-between border-t border-light-on-surface/10 dark:border-dark-on-surface/10 pt-3 text-light-on-surface-variant dark:text-dark-on-surface-variant"><span>Taxable amount</span><span className="font-mono">{formatCurrency(totals.taxableAmount)}</span></div>{gstType === 'INTRA_STATE' ? <><div className="flex justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant"><span>CGST</span><span className="font-mono">{formatCurrency(totals.cgst)}</span></div><div className="flex justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant"><span>SGST</span><span className="font-mono">{formatCurrency(totals.sgst)}</span></div></> : <div className="flex justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant"><span>IGST</span><span className="font-mono">{formatCurrency(totals.igst)}</span></div>}<div className="rounded-lg bg-light-primary/90 dark:bg-dark-primary/90 p-4 text-light-on-primary dark:text-dark-on-primary shadow-md"><p className="text-[10px] font-bold uppercase tracking-widest opacity-80">Order total</p><p className="mt-1 font-mono text-2xl font-bold">{formatCurrency(totals.grandTotal)}</p><p className="mt-1 text-[10px] opacity-75">Including {formatCurrency(totals.totalGst)} GST</p></div></CardContent></Card>
        {error && <Alert variant="danger" onClose={() => setError('')}>{error}</Alert>}
        <div className="grid gap-2"><Button type="submit" size="lg" loading={mutation.isPending} leftIcon={status === 'DRAFT' ? <Save className="h-4 w-4" /> : <Check className="h-4 w-4" />}>{orderId ? 'Save order changes' : status === 'DRAFT' ? 'Save draft order' : 'Create confirmed order'}</Button><p className="text-center text-[10px] leading-4 text-light-on-surface-variant dark:text-dark-on-surface-variant">Draft and confirmed orders do not update inventory or party balances.</p></div>
      </div>
    </form>
  </>;
}
