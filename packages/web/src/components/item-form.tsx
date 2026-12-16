'use client';

import { useEffect, useRef, useState, type FocusEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Box, Camera, Save, ScanBarcode } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Modal, Select, Textarea } from '@/components/ui';
import { PageHeader, QueryError } from '@/components/shared';
import { itemService } from '@/lib/services';
import { asNumber, getId } from '@/lib/utils';
import { getApiErrorDetails, getErrorMessage } from '@/lib/errors';
import { useStore } from '@/lib/store';
import { startBarcodeCameraScan } from '@/lib/barcode-scanner';

const schema = z.object({ name: z.string().trim().min(2, 'Item name is required'), sku: z.string().optional(), barcode: z.string().optional(), description: z.string().max(1000).optional(), hsnCode: z.string().trim().regex(/^\d{4,8}$/, 'HSN must contain 4–8 digits').or(z.literal('')), unit: z.string().min(1, 'Select a unit'), purchasePrice: z.coerce.number().min(0, 'Cannot be negative'), sellingPrice: z.coerce.number().min(0, 'Cannot be negative'), mrp: z.coerce.number().min(0).optional(), wholesalePrice: z.coerce.number().min(0).optional(), gstRate: z.coerce.number().min(0).max(100), stock: z.coerce.number().min(0, 'Stock cannot be negative'), minStock: z.coerce.number().min(0).default(0), category: z.string().optional(), brand: z.string().optional(), location: z.string().optional(), status: z.enum(['ACTIVE', 'INACTIVE']) }).refine((data) => !data.mrp || data.sellingPrice <= data.mrp, { message: 'Selling price cannot exceed MRP', path: ['sellingPrice'] });
type FormInput = z.input<typeof schema>;
type Values = z.output<typeof schema>;
const defaults: Values = { name: '', sku: '', barcode: '', description: '', hsnCode: '', unit: 'PCS', purchasePrice: 0, sellingPrice: 0, mrp: 0, wholesalePrice: 0, gstRate: 0, stock: 0, minStock: 5, category: '', brand: '', location: '', status: 'ACTIVE' };
export function ItemForm({ id }: { id?: string }) {
  const router = useRouter(), queryClient = useQueryClient(), notify = useStore((state) => state.notify);
  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<FormInput, any, Values>({ resolver: zodResolver(schema), defaultValues: defaults });
  const [cameraOn, setCameraOn] = useState(false); const cameraVideoRef = useRef<HTMLVideoElement>(null);
  const [duplicateBarcode, setDuplicateBarcode] = useState<{ itemId: string; itemName: string; barcode: string } | null>(null);
  const [barcodeChecking, setBarcodeChecking] = useState(false);
  const barcodeRequest = useRef(0);
  const barcodeValue = watch('barcode') || '';
  useEffect(() => {
    const barcode = barcodeValue.trim();
    const requestId = ++barcodeRequest.current;
    if (!barcode) { setBarcodeChecking(false); setDuplicateBarcode(null); return; }
    setBarcodeChecking(true);
    const timer = window.setTimeout(async () => {
      try {
        const existing = await itemService.findByBarcode(barcode);
        if (requestId !== barcodeRequest.current) return;
        const existingId = existing ? getId(existing) : '';
        setDuplicateBarcode(existing && existingId !== id ? { itemId: existingId, itemName: existing.name, barcode: existing.barcode || barcode } : null);
      } catch {
        if (requestId === barcodeRequest.current) setDuplicateBarcode(null);
      } finally { if (requestId === barcodeRequest.current) setBarcodeChecking(false); }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [barcodeValue, id]);
  const detail = useQuery({ queryKey: ['items', id], queryFn: () => itemService.get(id!), enabled: !!id });
  useEffect(() => { const item = detail.data; if (item) reset({ name: item.name, sku: item.sku || '', barcode: item.barcode || '', description: item.description || '', hsnCode: item.hsnCode || '', unit: item.unit || 'PCS', purchasePrice: item.purchasePrice, sellingPrice: item.sellingPrice, mrp: item.mrp || 0, wholesalePrice: item.wholesalePrice || 0, gstRate: item.gstRate, stock: item.stock, minStock: item.minStock ?? item.lowStockThreshold ?? 0, category: typeof item.category === 'string' ? item.category : item.category?.name || '', brand: typeof item.brand === 'string' ? item.brand : item.brand?.name || '', location: item.location || '', status: item.status || 'ACTIVE' }); }, [detail.data, reset]);
  useEffect(() => {
    if (!cameraOn) return;
    let active = true, stop: (() => void) | undefined;
    const video = cameraVideoRef.current;
    if (!video) return;
    void startBarcodeCameraScan(video, (barcode) => { if (!active) return; setValue('barcode', barcode, { shouldDirty: true, shouldValidate: true }); setCameraOn(false); }).then((stopScanner) => { if (active) stop = stopScanner; else stopScanner(); }).catch((error) => { if (active) { notify({ title: 'Barcode camera unavailable', message: getErrorMessage(error), type: 'warning' }); setCameraOn(false); } });
    return () => { active = false; stop?.(); video.srcObject = null; };
  }, [cameraOn, notify, setValue]);
  const mutation = useMutation({ mutationFn: (values: Values) => { const payload = { ...values, purchasePrice: asNumber(values.purchasePrice), sellingPrice: asNumber(values.sellingPrice), gstRate: asNumber(values.gstRate), stock: asNumber(values.stock), minStock: asNumber(values.minStock), lowStockThreshold: asNumber(values.minStock) }; return id ? itemService.update(id, payload) : itemService.create(payload); }, onSuccess: (item) => { notify({ title: `Item ${id ? 'updated' : 'created'}`, message: `${item.name} is ready for billing.`, type: 'success' }); queryClient.invalidateQueries({ queryKey: ['items'] }); router.push('/items'); }, onError: (error) => { const details = getApiErrorDetails(error); if (details && typeof details.itemId === 'string' && typeof details.itemName === 'string') setDuplicateBarcode({ itemId: details.itemId, itemName: details.itemName, barcode: String(details.barcode || '') }); notify({ title: 'Could not save item', message: getErrorMessage(error), type: 'error' }); } });
  const purchase = asNumber(watch('purchasePrice')), selling = asNumber(watch('sellingPrice')); const margin = selling > 0 ? ((selling - purchase) / selling) * 100 : 0;
  const suggestGst = async (event: FocusEvent<HTMLInputElement>) => {
    const hsnCode = event.target.value.trim();
    if (!/^\d{4,8}$/.test(hsnCode)) return;
    try {
      const suggestion = await itemService.suggestHsn(hsnCode);
      notify({ title: `${suggestion.gstRate}% GST suggestion`, message: `${suggestion.description} GST stays at 0% by default; select a rate manually if it applies.`, type: 'info' });
    } catch (error) { notify({ title: 'HSN suggestion unavailable', message: getErrorMessage(error), type: 'warning' }); }
  };
  if (id && detail.isLoading) return <div className="glass-card h-96 animate-pulse rounded-xl" />;
  if (detail.error) return <Card><QueryError error={detail.error} onRetry={() => detail.refetch()} /></Card>;
    return <><PageHeader eyebrow="Inventory master" title={id ? 'Edit item' : 'Add inventory item'} description="Define pricing, tax, identification and stock rules for accurate billing." actions={<Button variant="ghost" onClick={() => router.back()} leftIcon={<ArrowLeft className="h-4 w-4" />}>Back</Button>} /><form onSubmit={handleSubmit((values) => mutation.mutate(values))} className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]"><div className="space-y-5"><Card><CardHeader><CardTitle className="font-headline text-lg font-bold tracking-tight">Product identity</CardTitle><ScanBarcode className="h-5 w-5 text-light-primary dark:text-dark-primary" /></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Input label="Item name" required placeholder="e.g. 16A Modular Switch" containerClassName="sm:col-span-2" error={errors.name?.message} {...register('name')} /><Input label="HSN code" placeholder="8536" maxLength={8} hint="4–8 digits. GST rates remain 0% until you select one." error={errors.hsnCode?.message} {...register('hsnCode', { onBlur: suggestGst })} /><Input label="SKU / item code" placeholder="SW-16A-001" error={errors.sku?.message} {...register('sku')} /><div className="space-y-1.5"><label className="text-xs font-semibold">Barcode</label><div className="flex gap-2"><input className="glass-input h-10 min-w-0 flex-1 rounded-xl px-3 text-sm focus-ring" placeholder="Scan or enter barcode" {...register('barcode')} /><Button type="button" variant="outline" size="icon" aria-label="Scan barcode with camera" onClick={() => setCameraOn((value) => !value)}><Camera className="h-4 w-4" /></Button></div>{barcodeChecking && <p className="text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Checking barcode…</p>}{duplicateBarcode && <p className="text-[10px] font-semibold text-light-error dark:text-dark-error">Barcode already belongs to {duplicateBarcode.itemName}.</p>}{errors.barcode?.message && <p className="text-[10px] text-light-error dark:text-dark-error">{errors.barcode.message}</p>}{cameraOn && <div className="barcode-camera-view mt-2"><video ref={cameraVideoRef} autoPlay muted playsInline className="scanner-camera-video" /><span className="scanner-target" aria-hidden="true" /><p className="scanner-camera-hint">Center the barcode in the frame</p></div>}</div><Select label="Unit" required error={errors.unit?.message} {...register('unit')} options={['PCS', 'BOX', 'PACK', 'MTR', 'KG', 'GM', 'LTR', 'SET', 'PAIR', 'DOZEN', 'ROLL'].map((unit) => ({ value: unit, label: unit }))} /><Input label="Category" placeholder="Switches & accessories" error={errors.category?.message} {...register('category')} /><Input label="Brand" placeholder="Anchor, Havells…" error={errors.brand?.message} {...register('brand')} /><Input label="Storage location" placeholder="Rack A · Shelf 2" error={errors.location?.message} {...register('location')} /><Textarea label="Description" placeholder="Specifications, colour, size, warranty…" containerClassName="sm:col-span-2 lg:col-span-3" error={errors.description?.message} {...register('description')} /></CardContent></Card>
    <Card><CardHeader><CardTitle className="font-headline text-lg font-bold tracking-tight">Pricing & taxation</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Input label="Purchase price (₹)" type="number" min="0" step="any" required error={errors.purchasePrice?.message} {...register('purchasePrice')} /><Input label="Selling price (₹)" type="number" min="0" step="any" required error={errors.sellingPrice?.message} {...register('sellingPrice')} /><Input label="MRP (₹)" type="number" min="0" step="any" error={errors.mrp?.message} {...register('mrp')} /><Input label="Wholesale price (₹)" type="number" min="0" step="any" error={errors.wholesalePrice?.message} {...register('wholesalePrice')} /><Select label="GST rate" required error={errors.gstRate?.message} {...register('gstRate')} options={[0, .25, 3, 5, 12, 18, 28].map((rate) => ({ value: rate, label: `${rate}% GST` }))} /></CardContent></Card>
    <Card><CardHeader><CardTitle className="font-headline text-lg font-bold tracking-tight">Stock control</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-3"><Input label={id ? 'Current stock' : 'Opening stock'} type="number" min="0" step="any" required hint={id ? 'Direct edits are audit-sensitive.' : 'Quantity currently on hand.'} error={errors.stock?.message} {...register('stock')} /><Input label="Low-stock alert at" type="number" min="0" step="any" error={errors.minStock?.message} {...register('minStock')} /><Select label="Availability" {...register('status')} options={[{ value: 'ACTIVE', label: 'Active · available for billing' }, { value: 'INACTIVE', label: 'Inactive · hidden from POS' }]} /></CardContent></Card></div>
    <div className="space-y-5 xl:sticky xl:top-24"><Card className="overflow-hidden"><div className="h-1 bg-gradient-to-r from-light-primary via-sky-500 to-light-secondary dark:from-dark-primary dark:to-dark-secondary" /><CardContent><div className="flex h-12 w-12 items-center justify-center rounded-xl bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary"><Box className="h-6 w-6" /></div><h3 className="font-headline mt-4 text-xl font-bold tracking-tight">Margin preview</h3><p className="mt-2 text-xs leading-5 text-light-on-surface-variant dark:text-dark-on-surface-variant">A quick check before this item reaches your POS.</p><div className="mt-5 space-y-3 text-xs"><div className="flex justify-between"><span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Profit per unit</span><span className={`font-mono font-bold ${selling - purchase >= 0 ? 'text-success' : 'text-light-error dark:text-dark-error'}`}>₹{(selling - purchase).toFixed(2)}</span></div><div className="flex justify-between"><span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Margin</span><span className={`font-mono font-bold ${margin >= 0 ? 'text-success' : 'text-light-error dark:text-dark-error'}`}>{margin.toFixed(1)}%</span></div></div></CardContent></Card><Button type="submit" size="lg" className="w-full" loading={mutation.isPending} leftIcon={<Save className="h-4 w-4" />}>{id ? 'Save item changes' : 'Create item'}</Button><Button variant="ghost" className="w-full" onClick={() => router.push('/items')}>Discard & return</Button></div></form><Modal open={!!duplicateBarcode} onClose={() => setDuplicateBarcode(null)} title="Barcode already in use" description="This barcode belongs to an existing item in this shop. Open that record to update it instead of creating another item." footer={<><Button variant="ghost" onClick={() => setDuplicateBarcode(null)}>Close</Button><Button onClick={() => { const duplicate = duplicateBarcode; setDuplicateBarcode(null); if (duplicate) router.push(`/items/${duplicate.itemId}/edit`); }}>Open existing item</Button></>}><div className="glass-tile rounded-xl p-4"><p className="text-sm font-semibold">{duplicateBarcode?.itemName}</p><p className="mt-1 font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">Barcode · {duplicateBarcode?.barcode}</p></div></Modal></>;
}
