'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Barcode, CalendarDays, Camera, Check, FileText, Loader2, PackageSearch, Plus, Printer, Save, Search, Trash2, UserRound, X } from 'lucide-react';
import { Alert, Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Switch, Textarea } from '@/components/ui';
import { CustomItemModal } from './custom-item-modal';
import { PageHeader, QueryError } from '@/components/shared';
import { customerService, itemService, purchaseService, saleService, supplierService } from '@/lib/services';
import { asNumber, calculateBill, cn, formatCurrency, formatNumber, getId, safeJsonParse, toDateInput, transactionLines } from '@/lib/utils';
import type { BillLine } from '@/lib/utils';
import type { Item, Purchase, PurchasePayload, Sale, SalePayload } from '@/lib/types';
import { useStore } from '@/lib/store';
import { BrandEmblem } from './brand-emblem';
import { getErrorMessage } from '@/lib/errors';
import { printInvoicePdf } from '@/lib/pdf';
import { useDebouncedValue } from '@/lib/hooks';
import { playBarcodeBeep, prepareBarcodeAudio, startBarcodeCameraScan } from '@/lib/barcode-scanner';

const schema = z.object({
  customerId: z.string().optional(), customCustomerName: z.string().max(200).optional(), customCustomerPhone: z.string().max(20).optional(), supplierId: z.string().optional(), customSupplierName: z.string().max(200).optional(), customSupplierPhone: z.string().max(20).optional(), billNumber: z.string().optional(),
  invoiceDate: z.string().min(1, 'Invoice date is required'), dueDate: z.string().optional(),
  gstType: z.enum(['INTRA_STATE', 'INTER_STATE']), paymentType: z.enum(['CASH', 'CREDIT']),
  paymentMode: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'CHEQUE', 'OTHER']).optional(),
  paidAmount: z.coerce.number().min(0, 'Paid amount cannot be negative').optional(),
  discount: z.coerce.number().min(0, 'Discount cannot be negative').default(0), notes: z.string().max(1000).optional(),
});
type FormInput = z.input<typeof schema>;
type FormValues = z.output<typeof schema>;
type Intent = 'DRAFT' | 'COMPLETED' | 'PRINT';
const blankLine = (item: Item, mode: 'sale' | 'purchase'): BillLine => ({ itemId: getId(item), name: item.name, hsnCode: item.hsnCode || '', unit: item.unit || 'PCS', quantity: 1, rate: mode === 'sale' ? asNumber(item.sellingPrice) : asNumber(item.purchasePrice), discount: 0, gstRate: asNumber(item.gstRate), stock: asNumber(item.stock) });

export function TransactionForm({ mode, id }: { mode: 'sale' | 'purchase'; id?: string }) {
  const isSale = mode === 'sale', router = useRouter(), searchParams = useSearchParams(), queryClient = useQueryClient();
  const requestedCustomerId = isSale && !id ? searchParams.get('customerId') || '' : '';
  const { notify, shop, cart, setCart, clearCart } = useStore();
  const [lines, setLines] = useState<BillLine[]>(isSale && !id ? cart : []);
  const [itemSearch, setItemSearch] = useState(''), [searchOpen, setSearchOpen] = useState(false), [customerSearch, setCustomerSearch] = useState(''), [customerOpen, setCustomerOpen] = useState(false), [lineError, setLineError] = useState(''), [saving, setSaving] = useState<Intent | ''>(''), [paidTouched, setPaidTouched] = useState(false);
  const [customItemOpen, setCustomItemOpen] = useState(false), [gstEnabled, setGstEnabled] = useState(false), [barcodeValue, setBarcodeValue] = useState(''), [barcodeBusy, setBarcodeBusy] = useState(false), [cameraOn, setCameraOn] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null), barcodeRef = useRef<HTMLInputElement>(null), cameraVideoRef = useRef<HTMLVideoElement>(null), catalogRef = useRef<HTMLDivElement>(null), initialized = useRef<string>('new');
  const lookupBarcodeRef = useRef<(code: string) => Promise<void>>(async () => {});
  const debouncedSearch = useDebouncedValue(itemSearch), debouncedCustomerSearch = useDebouncedValue(customerSearch);
  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<FormInput, any, FormValues>({ resolver: zodResolver(schema), defaultValues: { customerId: '', customCustomerName: '', customCustomerPhone: '', supplierId: '', customSupplierName: '', customSupplierPhone: '', billNumber: '', invoiceDate: toDateInput(), dueDate: '', gstType: 'INTRA_STATE', paymentType: 'CASH', paymentMode: 'CASH', paidAmount: 0, discount: 0, notes: '' } });
  const values = watch(); const discount = asNumber(values.discount), paymentType = values.paymentType;
  const detailQuery = useQuery<Sale | Purchase>({ queryKey: [isSale ? 'sale-edit' : 'purchase-edit', id], queryFn: () => isSale ? saleService.get(id!) : purchaseService.get(id!), enabled: !!id });
  const itemsQuery = useQuery({ queryKey: ['items', 'transaction', debouncedSearch], queryFn: () => itemService.list({ limit: 50, status: 'ACTIVE', search: debouncedSearch.trim() || undefined }), enabled: searchOpen, staleTime: 60000, placeholderData: (previous) => previous });
  const customersQuery = useQuery({ queryKey: ['customers', 'options', debouncedCustomerSearch], queryFn: () => customerService.list({ limit: 30, status: 'ACTIVE', search: debouncedCustomerSearch.trim() || undefined }), enabled: isSale && customerOpen, staleTime: 60000, placeholderData: (previous) => previous });
  const requestedCustomerQuery = useQuery({ queryKey: ['customers', 'invoice-prefill', requestedCustomerId], queryFn: () => customerService.get(requestedCustomerId), enabled: !!requestedCustomerId, staleTime: 60000 });
  const suppliersQuery = useQuery({ queryKey: ['suppliers', 'options'], queryFn: () => supplierService.list({ limit: 100, status: 'ACTIVE' }), enabled: !isSale, staleTime: 60000 });
  const items = useMemo(() => itemsQuery.data?.items || [], [itemsQuery.data]);
  useEffect(() => {
    if (!id || !detailQuery.data || initialized.current === id) return;
    const record = detailQuery.data as Sale | Purchase;
    const sale = record as Sale;
    reset({ customerId: isSale ? sale.customerName && !sale.customerId ? '__custom__' : sale.customerId || getId(sale.customer) : '', customCustomerName: isSale ? sale.customerName || '' : '', customCustomerPhone: isSale ? sale.customerPhone || '' : '', supplierId: !isSale ? (record as Purchase).supplierId || getId((record as Purchase).supplier) : '', billNumber: !isSale ? (record as Purchase).supplierInvoiceNumber || (record as Purchase).billNumber : '', invoiceDate: toDateInput(record.invoiceDate), dueDate: toDateInput(record.dueDate), gstType: record.gstType, paymentType: record.paymentType, paymentMode: record.paymentMode || 'CASH', paidAmount: record.status === 'DRAFT' && record.paymentType === 'CASH' ? record.grandTotal ?? record.totalAmount : record.paidAmount || 0, discount: record.discount || 0, notes: record.notes || '' });
    setLines(transactionLines(record.items).map((line) => ({ ...line, stock: line.custom ? undefined : items.find((item) => getId(item) === line.itemId)?.stock })));
    setGstEnabled(record.items.some((line) => asNumber(line.gstRate) > 0));
    initialized.current = id; setPaidTouched(true);
  }, [id, detailQuery.data, reset, isSale, items]);
  useEffect(() => {
    if (id || typeof window === 'undefined') return;
    const draft = safeJsonParse<{ form: FormValues; lines: BillLine[] } | null>(localStorage.getItem(`electric-shop-${mode}-draft`), null);
    if (!draft?.lines?.length) return;
    reset(draft.form); setLines(draft.lines); setPaidTouched(true);
  }, [id, mode, reset]);
  useEffect(() => {
    if (!requestedCustomerId || !requestedCustomerQuery.data) return;
    setValue('customerId', requestedCustomerId, { shouldDirty: false });
    setCustomerSearch(requestedCustomerQuery.data.name);
    setCustomerOpen(false);
  }, [requestedCustomerId, requestedCustomerQuery.data, setValue]);
  useEffect(() => { if (isSale && !id) setCart(lines); }, [lines, isSale, id, setCart]);
  const billingLines = useMemo(() => gstEnabled ? lines : lines.map((line) => ({ ...line, gstRate: 0 })), [lines, gstEnabled]);
  const totals = useMemo(() => calculateBill(billingLines, values.gstType, discount), [billingLines, values.gstType, discount]);
  useEffect(() => {
    if (paymentType === 'CREDIT') setValue('paidAmount', 0);
    else if (!id && !paidTouched) setValue('paidAmount', calculateBill(billingLines, values.gstType, discount).grandTotal);
  }, [paymentType, billingLines, discount, values.gstType, id, paidTouched, setValue]);
  useEffect(() => { const listener = (event: KeyboardEvent) => { if (event.key === 'F2') { event.preventDefault(); searchRef.current?.focus(); } }; window.addEventListener('keydown', listener); return () => window.removeEventListener('keydown', listener); }, []);
  useEffect(() => {
    const pointer = (event: PointerEvent) => { if (catalogRef.current && !catalogRef.current.contains(event.target as Node)) setSearchOpen(false); };
    const keyboard = (event: KeyboardEvent) => { if (event.key === 'Escape') setSearchOpen(false); };
    document.addEventListener('pointerdown', pointer); document.addEventListener('keydown', keyboard);
    return () => { document.removeEventListener('pointerdown', pointer); document.removeEventListener('keydown', keyboard); };
  }, []);
  const filteredItems = useMemo(() => {
    return items.slice(0, 8);
  }, [items]);
  const addItem = (item: Item) => {
    const itemId = getId(item); setLines((current) => { const existing = current.find((line) => line.itemId === itemId); return existing ? current.map((line) => line.itemId === itemId ? { ...line, quantity: line.quantity + 1 } : line) : [...current, blankLine(item, mode)]; });
    setItemSearch(''); setSearchOpen(false); setLineError(''); searchRef.current?.focus();
  };
  const lookupBarcode = async () => {
    const code = barcodeValue.trim();
    if (!code || barcodeBusy) return;
    await lookupBarcodeRef.current(code);
  };
  lookupBarcodeRef.current = async (code: string) => {
    setBarcodeValue(code); setBarcodeBusy(true); setLineError('');
    try {
      const result = await itemService.list({ search: code, limit: 20, status: 'ACTIVE' });
      const normalizedCode = code.trim().toLowerCase();
      const match = result.items.find((item) => item.barcode?.trim().toLowerCase() === normalizedCode)
        || result.items.find((item) => item.sku?.trim().toLowerCase() === normalizedCode)
        || (result.items.length === 1 ? result.items[0] : undefined);
      if (!match) { setLineError(`No active item found for barcode “${code}”. Check the code or add it to the item record.`); return; }
      addItem(match); playBarcodeBeep(); setBarcodeValue(''); setSearchOpen(false); barcodeRef.current?.focus();
    } catch (error) { setLineError(getErrorMessage(error, 'Could not look up this barcode.')); }
    finally { setBarcodeBusy(false); }
  };
  useEffect(() => {
    if (!cameraOn) return;
    let active = true, stop: (() => void) | undefined;
    const video = cameraVideoRef.current;
    if (!video) return;
    void startBarcodeCameraScan(video, (code) => { if (!active) return; void lookupBarcodeRef.current(code); }).then((stopScanner) => { if (active) stop = stopScanner; else stopScanner(); }).catch((error) => { if (active) { setLineError(getErrorMessage(error, 'Could not start barcode camera.')); setCameraOn(false); } });
    return () => { active = false; stop?.(); video.srcObject = null; };
  }, [cameraOn]);
  const updateLine = (itemId: string, patch: Partial<BillLine>) => setLines((current) => current.map((line) => line.itemId === itemId ? { ...line, ...patch } : line));
  const removeLine = (itemId: string) => setLines((current) => current.filter((line) => line.itemId !== itemId));
  const onSave = async (form: FormValues, intent: Intent) => {
    setLineError('');
    if (!lines.length) { setLineError('Add at least one item to this transaction.'); return; }
    if (!isSale && !form.supplierId) { setLineError('Select a supplier for this purchase.'); return; }
    if (!isSale && form.supplierId === '__custom__' && !form.customSupplierName?.trim()) { setLineError('Enter the custom supplier name, or choose a saved supplier.'); return; }
    if (isSale && form.customerId === '__custom__' && !form.customCustomerName?.trim()) { setLineError('Enter the custom customer name, or choose a saved customer.'); return; }
    if (lines.some((line) => !line.itemId || line.quantity <= 0 || line.rate < 0 || line.discount < 0 || line.discount > line.quantity * line.rate)) { setLineError('Check quantities, rates and discounts. Each quantity must be positive and discounts cannot exceed the line value.'); return; }
    if (isSale && intent !== 'DRAFT') { const stockIssue = lines.find((line) => line.stock !== undefined && line.quantity > line.stock); if (stockIssue) { setLineError(`${stockIssue.name} has only ${formatNumber(stockIssue.stock)} ${stockIssue.unit} available. Reduce its quantity or save as draft.`); return; } }
    if (intent === 'DRAFT' && id && detailQuery.data?.status === 'CANCELLED') { setLineError('Cancelled transactions cannot be edited.'); return; }
    const paidAmount = form.paymentType === 'CASH' && intent !== 'DRAFT' ? Math.min(asNumber(form.paidAmount), totals.grandTotal) : 0;
    if (form.paymentType === 'CASH' && intent !== 'DRAFT' && paidAmount <= 0) { setLineError(`Enter the amount received for this cash ${mode}.`); return; }
    const baseItems = lines.map((line) => ({ itemId: line.itemId, quantity: asNumber(line.quantity), rate: asNumber(line.rate), discount: asNumber(line.discount), gstRate: gstEnabled ? asNumber(line.gstRate) : 0 }));
    const saleItems = lines.map((line) => {
      const common = { quantity: asNumber(line.quantity), rate: asNumber(line.rate), discount: asNumber(line.discount), gstRate: gstEnabled ? asNumber(line.gstRate) : 0 };
      if (line.custom) return { ...common, custom: true, name: line.name, description: line.description, hsnCode: line.hsnCode, unit: line.unit, purchasePrice: line.purchasePrice ?? 0 };
      return { ...common, itemId: line.itemId };
    });
    setSaving(intent);
    try {
      if (intent === 'DRAFT') {
        // Keep a device recovery copy as well as the authoritative server draft.
        localStorage.setItem(`electric-shop-${mode}-draft`, JSON.stringify({ form, lines, savedAt: new Date().toISOString() }));
      }
      if (isSale) {
        const payload: SalePayload = { customerId: form.customerId === '__custom__' ? null : form.customerId || undefined, customerName: form.customerId === '__custom__' ? form.customCustomerName?.trim() : undefined, customerPhone: form.customerId === '__custom__' ? form.customCustomerPhone?.trim() || undefined : undefined, invoiceDate: form.invoiceDate, dueDate: form.dueDate || undefined, gstType: form.gstType, paymentType: form.paymentType, paymentMode: form.paymentType === 'CASH' ? form.paymentMode : undefined, paidAmount, discount: asNumber(form.discount), notes: form.notes || undefined, status: intent === 'DRAFT' ? 'DRAFT' : 'COMPLETED', items: saleItems };
        // The backend records the initial payment atomically with a cash invoice.
        const saved: Sale = id ? await saleService.update(id, payload) : await saleService.create(payload);
        void queryClient.invalidateQueries({ queryKey: ['sales'] }); void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        localStorage.removeItem('electric-shop-sale-draft');
        if (isSale && !id) clearCart();
        notify({ title: intent === 'DRAFT' ? 'Draft saved to sales register' : 'Sale saved', message: `${saved.invoiceNumber || 'Invoice'} is now in your sales register.`, type: 'success' });
        if (intent === 'PRINT') {
          const selectedCustomer = customersQuery.data?.items.find((customer) => getId(customer) === form.customerId);
          const printable: Sale = { ...saved, customer: saved.customer || selectedCustomer, items: saved.items?.length ? saved.items.map((line) => { const local = lines.find((candidate) => candidate.itemId === line.itemId || candidate.itemId === getId(line.item)); return local ? { ...line, item: { ...(line.item || {}), id: line.itemId, name: local.name, hsnCode: local.hsnCode, unit: local.unit, gstRate: local.gstRate } as Item } : line; }) : lines.map((line) => ({ itemId: line.itemId, item: { id: line.itemId, name: line.name, hsnCode: line.hsnCode, unit: line.unit, gstRate: line.gstRate } as Item, quantity: line.quantity, rate: line.rate, discount: line.discount, gstRate: line.gstRate })) };
          try { await printInvoicePdf(printable, shop); } catch (error) { notify({ title: 'Print notice', message: getErrorMessage(error), type: 'warning' }); }
        }
        router.push(`/sales/${getId(saved) || id || ''}`);
      } else {
        let supplierId = form.supplierId!;
        if (supplierId === '__custom__') {
          const supplier = await supplierService.create({ name: form.customSupplierName!.trim(), phone: form.customSupplierPhone?.trim() || undefined, status: 'ACTIVE' });
          supplierId = getId(supplier);
          void queryClient.invalidateQueries({ queryKey: ['suppliers'] });
        }
        const payload: PurchasePayload = { supplierId, supplierInvoiceNumber: form.billNumber || undefined, billNumber: form.billNumber || undefined, invoiceDate: form.invoiceDate, dueDate: form.dueDate || undefined, gstType: form.gstType, paymentType: form.paymentType, paymentMode: form.paymentType === 'CASH' ? form.paymentMode : undefined, paidAmount, discount: asNumber(form.discount), notes: form.notes || undefined, status: intent === 'DRAFT' ? 'DRAFT' : 'COMPLETED', items: baseItems };
        // Cash purchases also create their initial ledger payment in the same backend transaction.
        const saved: Purchase = id ? await purchaseService.update(id, payload) : await purchaseService.create(payload);
        void queryClient.invalidateQueries({ queryKey: ['purchases'] }); void queryClient.invalidateQueries({ queryKey: ['items'] });
        localStorage.removeItem('electric-shop-purchase-draft');
        notify({ title: intent === 'DRAFT' ? 'Draft saved to purchase register' : 'Purchase saved', message: `${saved.billNumber || 'Purchase bill'} has been recorded.`, type: 'success' }); router.push(`/purchases/${getId(saved) || id || ''}`);
      }
    } catch (error) { setLineError(getErrorMessage(error, `Could not save this ${mode}.`)); notify({ title: `Could not save ${mode}`, message: getErrorMessage(error), type: 'error' }); }
    finally { setSaving(''); }
  };
  const submitIntent = (intent: Intent) => handleSubmit((form) => onSave(form, intent))();
  if (id && detailQuery.isLoading) return <div className="grid place-items-center py-32"><Loader2 className="h-7 w-7 animate-spin text-gold" /></div>;
  if (detailQuery.error) return <Card><QueryError error={detailQuery.error} onRetry={() => detailQuery.refetch()} /></Card>;
  const partyOptions = isSale ? customersQuery.data?.items || [] : suppliersQuery.data?.items || [];
  return <><PageHeader eyebrow={isSale ? 'Point of sale' : 'Inventory purchase'} title={`${id ? 'Edit' : 'New'} ${mode}`} description={isSale ? 'Build a GST-ready invoice with live totals and instant payment recording.' : 'Record supplier bills, taxes and payments while updating incoming stock.'} actions={<Button variant="ghost" onClick={() => router.back()} leftIcon={<ArrowLeft className="h-4 w-4" />}>Back</Button>} />
    <form onSubmit={(event) => event.preventDefault()} className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-5"><Card><CardHeader><CardTitle className="display-title text-lg">{isSale ? 'Customer & invoice' : 'Supplier & bill'}</CardTitle><Badge variant="primary">{id ? 'Editing' : 'New entry'}</Badge></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-1">{isSale ? <div className="relative"><Input label="Customer (walk-in allowed)" value={customerSearch} onChange={(event) => { setCustomerSearch(event.target.value); setValue('customerId', ''); setCustomerOpen(true); }} onFocus={() => setCustomerOpen(true)} placeholder="Search name, phone, email or GSTIN…" autoComplete="off" />{customerOpen && <div className="absolute inset-x-0 top-full z-40 mt-1 max-h-64 overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-2xl">{customersQuery.isFetching && !customersQuery.data && <p className="px-3 py-2 text-[10px] text-[var(--muted)]">Searching customers…</p>}<button type="button" className="block w-full rounded-lg px-3 py-2.5 text-left text-xs hover:bg-gold/10" onClick={() => { setValue('customerId', ''); setCustomerSearch(''); setCustomerOpen(false); }}>Walk-in customer</button><button type="button" className="block w-full rounded-lg px-3 py-2.5 text-left text-xs text-gold hover:bg-gold/10" onClick={() => { setValue('customerId', '__custom__'); setCustomerSearch(''); setCustomerOpen(false); }}>＋ Custom customer — enter name</button>{partyOptions.map((customer) => <button type="button" key={getId(customer)} className="block w-full rounded-lg px-3 py-2.5 text-left hover:bg-gold/10" onClick={() => { setValue('customerId', getId(customer)); setCustomerSearch(customer.name); setCustomerOpen(false); }}><span className="block truncate text-xs font-semibold">{customer.name}</span><span className="mt-1 block truncate text-[10px] text-[var(--muted)]">{[customer.phone, customer.email, customer.gstin].filter(Boolean).join(' · ') || 'Customer'}</span></button>)}{!customersQuery.isFetching && customerSearch.trim() && !partyOptions.length && <p className="px-3 py-3 text-center text-xs text-[var(--muted)]">No matching customers</p>}</div>}</div> : <Select label="Supplier" required error={lineError.includes('supplier') ? 'Supplier is required' : undefined} {...register('supplierId')}><option value="">Select supplier</option><option value="__custom__">Custom supplier — enter name</option>{partyOptions.map((party) => <option key={getId(party)} value={getId(party)}>{party.name}{party.phone ? ` · ${party.phone}` : ''}</option>)}</Select>}</div>
        {isSale && values.customerId === '__custom__' && <><Input label="Custom customer name" required placeholder="Customer or business name" error={lineError.includes('custom customer') ? lineError : undefined} {...register('customCustomerName')} /><Input label="Customer phone (optional)" type="tel" placeholder="For WhatsApp sharing" {...register('customCustomerPhone')} /></>}
        {!isSale && values.supplierId === '__custom__' && <><Input label="Custom supplier name" required placeholder="Supplier or business name" error={lineError.includes('custom supplier') ? lineError : undefined} {...register('customSupplierName')} /><Input label="Supplier phone (optional)" type="tel" placeholder="Supplier contact number" {...register('customSupplierPhone')} /></>}
        {!isSale && <Input label="Supplier bill no." placeholder="BILL-001" {...register('billNumber')} />}<Input label="Invoice date" type="date" required error={errors.invoiceDate?.message} {...register('invoiceDate')} /><Input label="Due date (optional)" type="date" min={values.invoiceDate} {...register('dueDate')} /><Select label="GST treatment" {...register('gstType')} options={[{ value: 'INTRA_STATE', label: 'Intra-state · CGST + SGST' }, { value: 'INTER_STATE', label: 'Inter-state · IGST' }]} /><div className="flex h-10 items-center self-end rounded-xl border border-line bg-raised/35 px-3"><Switch checked={gstEnabled} onChange={setGstEnabled} label="Apply GST" /></div><Select label="Payment type" {...register('paymentType')} options={[{ value: 'CASH', label: 'Cash / immediate payment' }, { value: 'CREDIT', label: 'Credit / pay later' }]} />
      </CardContent></Card>
        <Card className="relative z-10 overflow-visible"><CardHeader><div><CardTitle className="display-title text-lg">Items</CardTitle><p className="mt-1 text-xs text-[var(--muted)]">Search by name, SKU, HSN or barcode · F2 to focus</p></div><div className="flex items-center gap-2">{isSale && <Button size="sm" variant="outline" onClick={() => setCustomItemOpen(true)} leftIcon={<Plus className="h-3.5 w-3.5" />}>Custom item</Button>}<Badge>{lines.length} lines</Badge></div></CardHeader><CardContent className="relative z-10 pb-3"><div className="mb-3 flex flex-col gap-2 sm:flex-row"><div className="relative min-w-0 flex-1"><Barcode className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--muted)]" /><input ref={barcodeRef} value={barcodeValue} onChange={(event) => setBarcodeValue(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void lookupBarcode(); } }} placeholder="Scan barcode to add item" aria-label="Scan an item barcode" className="h-10 w-full rounded-xl border border-line bg-surface pl-9 pr-3 text-sm focus-ring" /></div><Button type="button" variant="outline" className="shrink-0" loading={barcodeBusy} onClick={() => void lookupBarcode()} leftIcon={!barcodeBusy && <Barcode className="h-4 w-4" />}>Add by barcode</Button><Button type="button" variant="outline" className="shrink-0" onClick={() => { setLineError(''); if (!cameraOn) prepareBarcodeAudio(); setCameraOn((active) => !active); }} leftIcon={<Camera className="h-4 w-4" />}>{cameraOn ? 'Stop camera' : 'Use camera'}</Button></div>{cameraOn && <div className="barcode-camera-view mb-3"><video ref={cameraVideoRef} autoPlay muted playsInline className="scanner-camera-video" /><span className="scanner-target" aria-hidden="true" /><p className="scanner-camera-hint">Scanner stays open · remove each barcode from view before the next scan</p></div>}<div className="relative" ref={catalogRef}><Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[var(--muted)]" /><input ref={searchRef} value={itemSearch} onChange={(event) => { setItemSearch(event.target.value); setSearchOpen(true); }} onFocus={() => setSearchOpen(true)} placeholder="Search inventory by name, SKU, or barcode…" className="h-11 w-full rounded-xl border border-gold/35 bg-raised/30 pl-10 pr-10 text-sm focus-ring" />{itemSearch && <button onClick={() => setItemSearch('')} className="absolute right-3 top-3 p-1 text-[var(--muted)]"><X className="h-4 w-4" /></button>}{searchOpen && <div data-testid="inventory-results" className="absolute inset-x-0 top-[calc(100%+7px)] z-40 max-h-80 overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-2xl">{itemsQuery.isLoading ? <p className="p-5 text-center text-xs text-[var(--muted)]"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Loading inventory…</p> : filteredItems.length ? filteredItems.map((item) => <button type="button" key={getId(item)} onClick={() => addItem(item)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-gold/10"><span className="rounded-lg bg-gold/10 p-2 text-gold"><PackageSearch className="h-4 w-4" /></span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{item.name}</span><span className="mt-1 block font-mono text-[9px] text-[var(--muted)]">{item.sku || item.hsnCode || 'NO SKU'} · {formatNumber(item.stock)} {item.unit} in stock</span></span><span className="text-right"><span className="block font-mono text-xs font-bold">{formatCurrency(isSale ? item.sellingPrice : item.purchasePrice)}</span><span className="mt-1 block text-[9px] text-[var(--muted)]">GST {item.gstRate}%</span></span><span className="text-[10px] font-bold text-gold">Add</span><Plus className="h-4 w-4 text-gold" /></button>) : <div className="p-5 text-center"><p className="text-xs font-semibold">No matching inventory</p><Link href="/items/new" className="mt-2 inline-block text-xs text-gold hover:underline">Create a new item</Link></div>}</div>}</div></CardContent>
        <div className="overflow-x-auto"><table className="transaction-lines-table w-full min-w-[850px] text-left text-xs"><thead><tr className="border-y border-line bg-raised/45 text-[9px] uppercase tracking-wider text-[var(--muted)]"><th className="px-4 py-3">Item</th><th className="w-24 px-2 py-3">Qty</th><th className="w-32 px-2 py-3">Rate</th><th className="w-28 px-2 py-3">Discount</th><th className="w-24 px-2 py-3">GST %</th><th className="w-28 px-3 py-3 text-right">Amount</th><th className="w-10" /></tr></thead><tbody className="divide-y divide-line">{lines.map((line) => { const computed = totals.lines.find((entry) => entry.itemId === line.itemId); const stockExceeded = isSale && line.stock !== undefined && line.quantity > line.stock; return <tr key={line.itemId} className="align-top"><td className="px-4 py-3"><div className="flex max-w-56 items-center gap-2"><p className="truncate font-semibold">{line.name}</p>{line.custom && <Badge variant="primary">Custom</Badge>}</div><p className="mt-1 font-mono text-[9px] text-[var(--muted)]">{line.hsnCode || 'No HSN'} · {line.unit}</p>{stockExceeded && <p className="mt-1 text-[9px] font-medium text-red-500">Only {line.stock} available</p>}</td><td className="px-2 py-3"><Input type="number" min="0.01" step="any" value={line.quantity} onChange={(event) => updateLine(line.itemId, { quantity: asNumber(event.target.value) })} className="h-9 px-2 font-mono" aria-label={`Quantity for ${line.name}`} /></td><td className="px-2 py-3"><Input type="number" min="0" step="any" value={line.rate} onChange={(event) => updateLine(line.itemId, { rate: asNumber(event.target.value) })} className="h-9 px-2 font-mono" aria-label={`Rate for ${line.name}`} /></td><td className="px-2 py-3"><Input type="number" min="0" step="any" value={line.discount} onChange={(event) => updateLine(line.itemId, { discount: asNumber(event.target.value) })} className="h-9 px-2 font-mono" aria-label={`Discount for ${line.name}`} /></td><td className="px-2 py-3"><Select value={line.gstRate} disabled={isSale && !gstEnabled} onChange={(event) => updateLine(line.itemId, { gstRate: asNumber(event.target.value) })} className="h-9 px-2 font-mono" options={[0, 5, 12, 18, 28].map((rate) => ({ value: rate, label: `${rate}%` }))} /></td><td className="px-3 py-5 text-right font-mono font-bold">{formatCurrency(computed?.amount)}</td><td className="px-2 py-4"><button type="button" onClick={() => removeLine(line.itemId)} className="rounded-lg p-2 text-[var(--muted)] transition hover:bg-red-500/10 hover:text-red-500" aria-label={`Remove ${line.name}`}><Trash2 className="h-4 w-4" /></button></td></tr>; })}{!lines.length && <tr><td colSpan={7} className="px-4 py-12 text-center"><PackageSearch className="mx-auto h-7 w-7 text-gold" /><p className="mt-3 font-semibold">Your bill is empty</p><p className="mt-1 text-[var(--muted)]">Search above or scan a barcode to add products.</p></td></tr>}</tbody></table></div></Card>
        <Card className="relative z-0"><CardContent><Textarea label="Notes / terms (optional)" placeholder="Warranty notes, delivery details or invoice terms…" {...register('notes')} /></CardContent></Card>
      </div>
      <div className="space-y-5 xl:sticky xl:top-24"><Card className="overflow-hidden"><CardHeader className="bg-raised/35"><CardTitle className="display-title flex items-center gap-2 text-lg"><BrandEmblem alt="" width={16} height={16} className="h-4 w-4 rounded object-cover" />Live bill summary</CardTitle><span className="font-mono text-[9px] text-emerald-500">REAL-TIME</span></CardHeader><CardContent className="space-y-3 text-xs"><div className="flex justify-between text-[var(--muted)]"><span>Gross subtotal</span><span className="font-mono text-[var(--text)]">{formatCurrency(totals.subTotal)}</span></div><div className="flex justify-between text-[var(--muted)]"><span>Line discounts</span><span className="font-mono text-emerald-500">− {formatCurrency(totals.lineDiscount)}</span></div><Input label="Additional bill discount" type="number" min="0" max={totals.subTotal - totals.lineDiscount} step="any" error={errors.discount?.message || (discount > totals.subTotal - totals.lineDiscount ? 'Discount exceeds taxable value' : undefined)} {...register('discount')} /><div className="flex justify-between border-t border-line pt-3 text-[var(--muted)]"><span>Taxable amount</span><span className="font-mono text-[var(--text)]">{formatCurrency(totals.taxableAmount)}</span></div>{values.gstType === 'INTRA_STATE' ? <><div className="flex justify-between text-[var(--muted)]"><span>CGST</span><span className="font-mono text-[var(--text)]">{formatCurrency(totals.cgst)}</span></div><div className="flex justify-between text-[var(--muted)]"><span>SGST</span><span className="font-mono text-[var(--text)]">{formatCurrency(totals.sgst)}</span></div></> : <div className="flex justify-between text-[var(--muted)]"><span>IGST</span><span className="font-mono text-[var(--text)]">{formatCurrency(totals.igst)}</span></div>}<div className="flex justify-between text-[var(--muted)]"><span>Round off</span><span className="font-mono text-[var(--text)]">{totals.roundOff >= 0 ? '+' : ''}{formatCurrency(totals.roundOff)}</span></div><div className="rounded-xl bg-[#17130a] p-4 text-[#f4efe3] dark:bg-gold-gradient dark:text-[#17130a]"><p className="text-[9px] font-bold uppercase tracking-widest opacity-70">Grand total</p><p className="mt-1 font-mono text-2xl font-bold">{formatCurrency(totals.grandTotal)}</p><p className="mt-1 text-[9px] opacity-65">Including {formatCurrency(totals.totalGst)} GST</p></div></CardContent></Card>
      <Card><CardHeader><CardTitle className="display-title text-lg">Payment</CardTitle></CardHeader><CardContent className="space-y-4">{paymentType === 'CASH' ? <><Select label="Payment mode" {...register('paymentMode')} options={[{ value: 'CASH', label: 'Cash' }, { value: 'UPI', label: 'UPI' }, { value: 'CARD', label: 'Card' }, { value: 'BANK_TRANSFER', label: 'Bank transfer' }, { value: 'CHEQUE', label: 'Cheque' }, { value: 'OTHER', label: 'Other' }]} /><Input label={isSale ? 'Amount received' : 'Amount paid'} type="number" min="0" max={totals.grandTotal} step="any" error={errors.paidAmount?.message} {...register('paidAmount', { onChange: () => setPaidTouched(true) })} hint="The backend records this payment atomically with the completed bill." /><div className="flex justify-between rounded-lg bg-amber-500/10 p-3 text-xs"><span className="text-[var(--muted)]">Balance due</span><span className="font-mono font-bold text-amber-500">{formatCurrency(Math.max(0, totals.grandTotal - asNumber(values.paidAmount)))}</span></div></> : <Alert variant="warning" title="Credit transaction">No payment will be recorded. The full balance will be added to the {isSale ? 'customer receivable' : 'supplier payable'} ledger.</Alert>}</CardContent></Card>
      {lineError && <Alert variant="danger" onClose={() => setLineError('')}>{lineError}</Alert>}
      <div className="grid gap-2"><Button size="lg" loading={saving === 'COMPLETED'} disabled={!!saving} onClick={() => submitIntent('COMPLETED')} leftIcon={<Check className="h-4 w-4" />}>{id ? `Save ${mode}` : `Complete ${mode}`}</Button>{isSale && <Button size="lg" variant="outline" loading={saving === 'PRINT'} disabled={!!saving} onClick={() => submitIntent('PRINT')} leftIcon={<Printer className="h-4 w-4" />}>Save & print</Button>}{(!id || detailQuery.data?.status === 'DRAFT') && <Button variant="ghost" loading={saving === 'DRAFT'} disabled={!!saving} onClick={() => submitIntent('DRAFT')} leftIcon={<Save className="h-4 w-4" />}>Save as draft</Button>}<p className="text-center text-[9px] leading-4 text-[var(--muted)]">Server drafts appear in the register and do not update stock or record payments.</p></div></div>
    </form>{isSale && <CustomItemModal open={customItemOpen} onClose={() => setCustomItemOpen(false)} gstEnabled={gstEnabled} onAdd={async (line) => { const savedItem = await itemService.create({ name: line.name, description: line.description || undefined, hsnCode: line.hsnCode || undefined, unit: line.unit || 'PCS', purchasePrice: 0, sellingPrice: line.rate, gstRate: line.gstRate, stock: 0, lowStockThreshold: 0, status: 'ACTIVE' }); setLines((current) => [...current, line]); void queryClient.invalidateQueries({ queryKey: ['items'] }); setLineError(''); notify({ title: 'Catalogue item saved', message: savedItem.name + ' is saved to Items and added to this invoice.', type: 'success' }); }} />}</>;
}
