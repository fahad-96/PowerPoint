'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Barcode,
  Camera,
  Check,
  Loader2,
  Minus,
  PackageSearch,
  Plus,
  Printer,
  Save,
  Search,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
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
  customerId: z.string().optional(),
  customCustomerName: z.string().max(200).optional(),
  customCustomerPhone: z.string().max(20).optional(),
  supplierId: z.string().optional(),
  customSupplierName: z.string().max(200).optional(),
  customSupplierPhone: z.string().max(20).optional(),
  billNumber: z.string().optional(),
  invoiceDate: z.string().min(1, 'Invoice date is required'),
  dueDate: z.string().optional(),
  gstType: z.enum(['INTRA_STATE', 'INTER_STATE']),
  paymentType: z.enum(['CASH', 'CREDIT']),
  paymentMode: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'CHEQUE', 'OTHER']).optional(),
  paidAmount: z.coerce.number().min(0, 'Paid amount cannot be negative').optional(),
  discount: z.coerce.number().min(0, 'Discount cannot be negative').default(0),
  notes: z.string().max(1000).optional(),
});
type FormInput = z.input<typeof schema>;
type FormValues = z.output<typeof schema>;
type Intent = 'DRAFT' | 'COMPLETED' | 'PRINT';

const blankLine = (item: Item, mode: 'sale' | 'purchase'): BillLine => ({
  itemId: getId(item),
  name: item.name,
  hsnCode: item.hsnCode || '',
  unit: item.unit || 'PCS',
  quantity: 1,
  rate: mode === 'sale' ? asNumber(item.sellingPrice) : asNumber(item.purchasePrice),
  discount: 0,
  gstRate: asNumber(item.gstRate),
  stock: asNumber(item.stock),
});

export function TransactionForm({ mode, id }: { mode: 'sale' | 'purchase'; id?: string }) {
  const isSale = mode === 'sale';
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const requestedCustomerId = isSale && !id ? searchParams.get('customerId') || '' : '';
  const { notify, shop, cart, setCart, clearCart } = useStore();
  const [lines, setLines] = useState<BillLine[]>(isSale && !id ? cart : []);
  const [itemSearch, setItemSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerOpen, setCustomerOpen] = useState(false);
  const [lineError, setLineError] = useState('');
  const [saving, setSaving] = useState<Intent | ''>('');
  const [paidTouched, setPaidTouched] = useState(false);
  const [customItemOpen, setCustomItemOpen] = useState(false);
  const [gstEnabled, setGstEnabled] = useState(false);
  const [barcodeValue, setBarcodeValue] = useState('');
  const [barcodeBusy, setBarcodeBusy] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);
  const barcodeRef = useRef<HTMLInputElement>(null);
  const cameraVideoRef = useRef<HTMLVideoElement>(null);
  const catalogRef = useRef<HTMLDivElement>(null);
  const initialized = useRef<string>('new');
  const lookupBarcodeRef = useRef<(code: string) => Promise<void>>(async () => {});
  const debouncedSearch = useDebouncedValue(itemSearch);
  const debouncedCustomerSearch = useDebouncedValue(customerSearch);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormInput, any, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      customerId: '',
      customCustomerName: '',
      customCustomerPhone: '',
      supplierId: '',
      customSupplierName: '',
      customSupplierPhone: '',
      billNumber: '',
      invoiceDate: toDateInput(),
      dueDate: '',
      gstType: 'INTRA_STATE',
      paymentType: 'CASH',
      paymentMode: 'CASH',
      paidAmount: 0,
      discount: 0,
      notes: '',
    },
  });

  const values = watch();
  const discount = asNumber(values.discount);
  const paymentType = values.paymentType;
  const paymentMode = values.paymentMode || 'CASH';

  const detailQuery = useQuery<Sale | Purchase>({
    queryKey: [isSale ? 'sale-edit' : 'purchase-edit', id],
    queryFn: () => (isSale ? saleService.get(id!) : purchaseService.get(id!)),
    enabled: !!id,
  });
  const itemsQuery = useQuery({
    queryKey: ['items', 'transaction', debouncedSearch],
    queryFn: () => itemService.list({ limit: 50, status: 'ACTIVE', search: debouncedSearch.trim() || undefined }),
    enabled: searchOpen,
    staleTime: 60000,
    placeholderData: (previous) => previous,
  });
  const quickItemsQuery = useQuery({
    queryKey: ['items', 'quick-add'],
    queryFn: () => itemService.list({ limit: 4, status: 'ACTIVE' }),
    enabled: isSale,
    staleTime: 60000,
  });
  const customersQuery = useQuery({
    queryKey: ['customers', 'options', debouncedCustomerSearch],
    queryFn: () => customerService.list({ limit: 30, status: 'ACTIVE', search: debouncedCustomerSearch.trim() || undefined }),
    enabled: isSale && customerOpen,
    staleTime: 60000,
    placeholderData: (previous) => previous,
  });
  const requestedCustomerQuery = useQuery({
    queryKey: ['customers', 'invoice-prefill', requestedCustomerId],
    queryFn: () => customerService.get(requestedCustomerId),
    enabled: !!requestedCustomerId,
    staleTime: 60000,
  });
  const suppliersQuery = useQuery({
    queryKey: ['suppliers', 'options'],
    queryFn: () => supplierService.list({ limit: 100, status: 'ACTIVE' }),
    enabled: !isSale,
    staleTime: 60000,
  });

  const items = useMemo(() => itemsQuery.data?.items || [], [itemsQuery.data]);
  const quickItems = useMemo(() => quickItemsQuery.data?.items || [], [quickItemsQuery.data]);

  useEffect(() => {
    if (!id || !detailQuery.data || initialized.current === id) return;
    const record = detailQuery.data as Sale | Purchase;
    const sale = record as Sale;
    reset({
      customerId: isSale ? (sale.customerName && !sale.customerId ? '__custom__' : sale.customerId || getId(sale.customer)) : '',
      customCustomerName: isSale ? sale.customerName || '' : '',
      customCustomerPhone: isSale ? sale.customerPhone || '' : '',
      supplierId: !isSale ? (record as Purchase).supplierId || getId((record as Purchase).supplier) : '',
      billNumber: !isSale ? (record as Purchase).supplierInvoiceNumber || (record as Purchase).billNumber : '',
      invoiceDate: toDateInput(record.invoiceDate),
      dueDate: toDateInput(record.dueDate),
      gstType: record.gstType,
      paymentType: record.paymentType,
      paymentMode: record.paymentMode || 'CASH',
      paidAmount:
        record.status === 'DRAFT' && record.paymentType === 'CASH'
          ? record.grandTotal ?? record.totalAmount
          : record.paidAmount || 0,
      discount: record.discount || 0,
      notes: record.notes || '',
    });
    if (isSale && sale.customer?.name) setCustomerSearch(sale.customer.name);
    setLines(
      transactionLines(record.items).map((line) => ({
        ...line,
        stock: line.custom ? undefined : items.find((item) => getId(item) === line.itemId)?.stock,
      })),
    );
    setGstEnabled(record.items.some((line) => asNumber(line.gstRate) > 0));
    initialized.current = id;
    setPaidTouched(true);
  }, [id, detailQuery.data, reset, isSale, items]);

  useEffect(() => {
    if (id || typeof window === 'undefined') return;
    const draft = safeJsonParse<{ form: FormValues; lines: BillLine[] } | null>(
      localStorage.getItem(`electric-shop-${mode}-draft`),
      null,
    );
    if (!draft?.lines?.length) return;
    reset(draft.form);
    setLines(draft.lines);
    setPaidTouched(true);
  }, [id, mode, reset]);

  useEffect(() => {
    if (!requestedCustomerId || !requestedCustomerQuery.data) return;
    setValue('customerId', requestedCustomerId, { shouldDirty: false });
    setCustomerSearch(requestedCustomerQuery.data.name);
    setCustomerOpen(false);
  }, [requestedCustomerId, requestedCustomerQuery.data, setValue]);

  useEffect(() => {
    if (isSale && !id) setCart(lines);
  }, [lines, isSale, id, setCart]);

  const billingLines = useMemo(
    () => (gstEnabled ? lines : lines.map((line) => ({ ...line, gstRate: 0 }))),
    [lines, gstEnabled],
  );
  const totals = useMemo(
    () => calculateBill(billingLines, values.gstType, discount),
    [billingLines, values.gstType, discount],
  );

  useEffect(() => {
    if (paymentType === 'CREDIT') setValue('paidAmount', 0);
    else if (!id && !paidTouched)
      setValue('paidAmount', calculateBill(billingLines, values.gstType, discount).grandTotal);
  }, [paymentType, billingLines, discount, values.gstType, id, paidTouched, setValue]);

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (event.key === 'F2') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  useEffect(() => {
    const pointer = (event: PointerEvent) => {
      if (catalogRef.current && !catalogRef.current.contains(event.target as Node)) setSearchOpen(false);
    };
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSearchOpen(false);
    };
    document.addEventListener('pointerdown', pointer);
    document.addEventListener('keydown', keyboard);
    return () => {
      document.removeEventListener('pointerdown', pointer);
      document.removeEventListener('keydown', keyboard);
    };
  }, []);

  const filteredItems = useMemo(() => items.slice(0, 8), [items]);

  const addItem = (item: Item) => {
    const itemId = getId(item);
    setLines((current) => {
      const existing = current.find((line) => line.itemId === itemId);
      return existing
        ? current.map((line) => (line.itemId === itemId ? { ...line, quantity: line.quantity + 1 } : line))
        : [...current, blankLine(item, mode)];
    });
    if (asNumber(item.gstRate) > 0 && !gstEnabled) setGstEnabled(true);
    setItemSearch('');
    setSearchOpen(false);
    setLineError('');
    searchRef.current?.focus();
  };

  const lookupBarcode = async () => {
    const code = barcodeValue.trim();
    if (!code || barcodeBusy) return;
    await lookupBarcodeRef.current(code);
  };

  lookupBarcodeRef.current = async (code: string) => {
    setBarcodeValue(code);
    setBarcodeBusy(true);
    setLineError('');
    try {
      const result = await itemService.list({ search: code, limit: 20, status: 'ACTIVE' });
      const normalizedCode = code.trim().toLowerCase();
      const match =
        result.items.find((item) => item.barcode?.trim().toLowerCase() === normalizedCode) ||
        result.items.find((item) => item.sku?.trim().toLowerCase() === normalizedCode) ||
        (result.items.length === 1 ? result.items[0] : undefined);
      if (!match) {
        setLineError(`No active item found for barcode “${code}”. Check the code or add it to the item record.`);
        return;
      }
      addItem(match);
      playBarcodeBeep();
      setBarcodeValue('');
      setSearchOpen(false);
      barcodeRef.current?.focus();
    } catch (error) {
      setLineError(getErrorMessage(error, 'Could not look up this barcode.'));
    } finally {
      setBarcodeBusy(false);
    }
  };

  useEffect(() => {
    if (!cameraOn) return;
    let active = true;
    let stop: (() => void) | undefined;
    const video = cameraVideoRef.current;
    if (!video) return;
    void startBarcodeCameraScan(video, (code) => {
      if (!active) return;
      void lookupBarcodeRef.current(code);
    })
      .then((stopScanner) => {
        if (active) stop = stopScanner;
        else stopScanner();
      })
      .catch((error) => {
        if (active) {
          setLineError(getErrorMessage(error, 'Could not start barcode camera.'));
          setCameraOn(false);
        }
      });
    return () => {
      active = false;
      stop?.();
      video.srcObject = null;
    };
  }, [cameraOn]);

  const updateLine = (itemId: string, patch: Partial<BillLine>) =>
    setLines((current) => current.map((line) => (line.itemId === itemId ? { ...line, ...patch } : line)));
  const removeLine = (itemId: string) => setLines((current) => current.filter((line) => line.itemId !== itemId));

  const onSave = async (form: FormValues, intent: Intent) => {
    setLineError('');
    if (!lines.length) {
      setLineError('Add at least one item to this transaction.');
      return;
    }
    if (!isSale && !form.supplierId) {
      setLineError('Select a supplier for this purchase.');
      return;
    }
    if (!isSale && form.supplierId === '__custom__' && !form.customSupplierName?.trim()) {
      setLineError('Enter the custom supplier name, or choose a saved supplier.');
      return;
    }
    if (isSale && form.customerId === '__custom__' && !form.customCustomerName?.trim()) {
      setLineError('Enter the custom customer name, or choose a saved customer.');
      return;
    }
    if (
      lines.some(
        (line) =>
          !line.itemId ||
          line.quantity <= 0 ||
          line.rate < 0 ||
          line.discount < 0 ||
          line.discount > line.quantity * line.rate,
      )
    ) {
      setLineError(
        'Check quantities, rates and discounts. Each quantity must be positive and discounts cannot exceed the line value.',
      );
      return;
    }
    if (isSale && intent !== 'DRAFT') {
      const stockIssue = lines.find((line) => line.stock !== undefined && line.quantity > line.stock);
      if (stockIssue) {
        setLineError(
          `${stockIssue.name} has only ${formatNumber(stockIssue.stock)} ${stockIssue.unit} available. Reduce its quantity or save as draft.`,
        );
        return;
      }
    }
    if (intent === 'DRAFT' && id && detailQuery.data?.status === 'CANCELLED') {
      setLineError('Cancelled transactions cannot be edited.');
      return;
    }
    const paidAmount =
      form.paymentType === 'CASH' && intent !== 'DRAFT' ? Math.min(asNumber(form.paidAmount), totals.grandTotal) : 0;
    if (form.paymentType === 'CASH' && intent !== 'DRAFT' && paidAmount <= 0) {
      setLineError(`Enter the amount received for this cash ${mode}.`);
      return;
    }

    const baseItems = lines.map((line) => ({
      itemId: line.itemId,
      quantity: asNumber(line.quantity),
      rate: asNumber(line.rate),
      discount: asNumber(line.discount),
      gstRate: gstEnabled ? asNumber(line.gstRate) : 0,
    }));
    const saleItems = lines.map((line) => {
      const common = {
        quantity: asNumber(line.quantity),
        rate: asNumber(line.rate),
        discount: asNumber(line.discount),
        gstRate: gstEnabled ? asNumber(line.gstRate) : 0,
      };
      if (line.custom)
        return {
          ...common,
          custom: true,
          name: line.name,
          description: line.description,
          hsnCode: line.hsnCode,
          unit: line.unit,
          purchasePrice: line.purchasePrice ?? 0,
        };
      return { ...common, itemId: line.itemId };
    });

    setSaving(intent);
    try {
      if (intent === 'DRAFT') {
        localStorage.setItem(
          `electric-shop-${mode}-draft`,
          JSON.stringify({ form, lines, savedAt: new Date().toISOString() }),
        );
      }
      if (isSale) {
        const payload: SalePayload = {
          customerId: form.customerId === '__custom__' ? null : form.customerId || undefined,
          customerName: form.customerId === '__custom__' ? form.customCustomerName?.trim() : undefined,
          customerPhone: form.customerId === '__custom__' ? form.customCustomerPhone?.trim() || undefined : undefined,
          invoiceDate: form.invoiceDate,
          dueDate: form.dueDate || undefined,
          gstType: form.gstType,
          paymentType: form.paymentType,
          paymentMode: form.paymentType === 'CASH' ? form.paymentMode : undefined,
          paidAmount,
          discount: asNumber(form.discount),
          notes: form.notes || undefined,
          status: intent === 'DRAFT' ? 'DRAFT' : 'COMPLETED',
          items: saleItems,
        };
        const saved: Sale = id ? await saleService.update(id, payload) : await saleService.create(payload);
        void queryClient.invalidateQueries({ queryKey: ['sales'] });
        void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        localStorage.removeItem('electric-shop-sale-draft');
        if (isSale && !id) clearCart();
        notify({
          title: intent === 'DRAFT' ? 'Draft saved to sales register' : 'Sale saved',
          message: `${saved.invoiceNumber || 'Invoice'} is now in your sales register.`,
          type: 'success',
        });
        if (intent === 'PRINT') {
          const selectedCustomer = customersQuery.data?.items.find((customer) => getId(customer) === form.customerId);
          const printable: Sale = {
            ...saved,
            customer: saved.customer || selectedCustomer,
            items: saved.items?.length
              ? saved.items.map((line) => {
                  const local = lines.find(
                    (candidate) => candidate.itemId === line.itemId || candidate.itemId === getId(line.item),
                  );
                  return local
                    ? {
                        ...line,
                        item: {
                          ...(line.item || {}),
                          id: line.itemId,
                          name: local.name,
                          hsnCode: local.hsnCode,
                          unit: local.unit,
                          gstRate: local.gstRate,
                        } as Item,
                      }
                    : line;
                })
              : lines.map((line) => ({
                  itemId: line.itemId,
                  item: {
                    id: line.itemId,
                    name: line.name,
                    hsnCode: line.hsnCode,
                    unit: line.unit,
                    gstRate: line.gstRate,
                  } as Item,
                  quantity: line.quantity,
                  rate: line.rate,
                  discount: line.discount,
                  gstRate: line.gstRate,
                })),
          };
          try {
            await printInvoicePdf(printable, shop);
          } catch (error) {
            notify({ title: 'Print notice', message: getErrorMessage(error), type: 'warning' });
          }
        }
        router.push(`/sales/${getId(saved) || id || ''}`);
      } else {
        let supplierId = form.supplierId!;
        if (supplierId === '__custom__') {
          const supplier = await supplierService.create({
            name: form.customSupplierName!.trim(),
            phone: form.customSupplierPhone?.trim() || undefined,
            status: 'ACTIVE',
          });
          supplierId = getId(supplier);
          void queryClient.invalidateQueries({ queryKey: ['suppliers'] });
        }
        const payload: PurchasePayload = {
          supplierId,
          supplierInvoiceNumber: form.billNumber || undefined,
          billNumber: form.billNumber || undefined,
          invoiceDate: form.invoiceDate,
          dueDate: form.dueDate || undefined,
          gstType: form.gstType,
          paymentType: form.paymentType,
          paymentMode: form.paymentType === 'CASH' ? form.paymentMode : undefined,
          paidAmount,
          discount: asNumber(form.discount),
          notes: form.notes || undefined,
          status: intent === 'DRAFT' ? 'DRAFT' : 'COMPLETED',
          items: baseItems,
        };
        const saved: Purchase = id ? await purchaseService.update(id, payload) : await purchaseService.create(payload);
        void queryClient.invalidateQueries({ queryKey: ['purchases'] });
        void queryClient.invalidateQueries({ queryKey: ['items'] });
        localStorage.removeItem('electric-shop-purchase-draft');
        notify({
          title: intent === 'DRAFT' ? 'Draft saved to purchase register' : 'Purchase saved',
          message: `${saved.billNumber || 'Purchase bill'} has been recorded.`,
          type: 'success',
        });
        router.push(`/purchases/${getId(saved) || id || ''}`);
      }
    } catch (error) {
      setLineError(getErrorMessage(error, `Could not save this ${mode}.`));
      notify({ title: `Could not save ${mode}`, message: getErrorMessage(error), type: 'error' });
    } finally {
      setSaving('');
    }
  };

  const submitIntent = (intent: Intent) => handleSubmit((form) => onSave(form, intent))();

  if (id && detailQuery.isLoading) {
    return (
      <div className="grid place-items-center py-32">
        <Loader2 className="h-7 w-7 animate-spin text-light-primary dark:text-dark-primary" />
      </div>
    );
  }
  if (detailQuery.error) {
    return (
      <Card>
        <QueryError error={detailQuery.error} onRetry={() => detailQuery.refetch()} />
      </Card>
    );
  }

  const partyOptions = isSale ? customersQuery.data?.items || [] : suppliersQuery.data?.items || [];
  const totalUnits = lines.reduce((sum, line) => sum + asNumber(line.quantity), 0);

  return (
    <div className="flex flex-col gap-gutter-md lg:gap-gutter-lg pb-24 lg:pb-6">
      <PageHeader
        eyebrow={isSale ? 'Point of sale' : 'Inventory purchase'}
        title={`${id ? 'Edit' : 'New'} ${isSale ? 'GST invoice' : 'purchase bill'}`}
        description={
          isSale
            ? 'Build a GST-ready invoice with live CGST/SGST or IGST totals and instant settlement.'
            : 'Record supplier bills, input tax credit and payments while updating incoming stock.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <Button variant="ghost" onClick={() => router.back()} leftIcon={<ArrowLeft className="h-4 w-4" />}>
              Back
            </Button>
            {(!id || detailQuery.data?.status === 'DRAFT') && (
              <Button
                variant="secondary"
                loading={saving === 'DRAFT'}
                disabled={!!saving}
                onClick={() => submitIntent('DRAFT')}
                leftIcon={<Save className="h-4 w-4" />}
              >
                Save draft
              </Button>
            )}
            {isSale && (
              <Button
                loading={saving === 'PRINT'}
                disabled={!!saving}
                onClick={() => submitIntent('PRINT')}
                leftIcon={<Printer className="h-4 w-4" />}
              >
                Generate GST invoice
              </Button>
            )}
          </div>
        }
      />

      <form onSubmit={(event) => event.preventDefault()} className="grid items-start gap-gutter-lg xl:grid-cols-12">
        {/* Left Column: Customer & GST Supply, Line Items */}
        <div className="xl:col-span-8 min-w-0 flex flex-col gap-gutter-lg">
          {/* Customer / Supplier & GST Supply Card */}
          <Card className="relative z-20 overflow-visible">
            <CardHeader>
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary">
                  <UserRound className="h-4 w-4" />
                </span>
                <CardTitle>{isSale ? 'Customer & GST supply' : 'Supplier & bill details'}</CardTitle>
              </div>
              <Badge variant="primary">
                {gstEnabled ? (values.gstType === 'INTER_STATE' ? 'Inter-state · IGST' : 'Intra-state · CGST + SGST') : 'Zero-rated / No GST'}
              </Badge>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="sm:col-span-2 lg:col-span-1">
                {isSale ? (
                  <div className="relative">
                    <Input
                      label="Bill to party"
                      value={customerSearch}
                      onChange={(event) => {
                        setCustomerSearch(event.target.value);
                        setValue('customerId', '');
                        setCustomerOpen(true);
                      }}
                      onFocus={() => setCustomerOpen(true)}
                      placeholder="Walk-in or search customer…"
                      autoComplete="off"
                    />
                    {customerOpen && (
                      <div className="absolute inset-x-0 top-full z-40 mt-1 max-h-64 overflow-y-auto rounded-lg bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/95 backdrop-blur-2xl border border-light-surface-container-lowest/75 dark:border-dark-on-surface/15 p-1.5 shadow-2xl">
                        {customersQuery.isFetching && !customersQuery.data && (
                          <p className="px-3 py-2 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Searching customers…
                          </p>
                        )}
                        <button
                          type="button"
                          className="block w-full rounded-sm px-3 py-2 text-left text-body-sm font-medium hover:bg-light-primary/10 dark:hover:bg-dark-primary/15"
                          onClick={() => {
                            setValue('customerId', '');
                            setCustomerSearch('');
                            setCustomerOpen(false);
                          }}
                        >
                          Walk-in customer
                        </button>
                        <button
                          type="button"
                          className="block w-full rounded-sm px-3 py-2 text-left text-body-sm font-semibold text-light-primary dark:text-dark-primary hover:bg-light-primary/10 dark:hover:bg-dark-primary/15"
                          onClick={() => {
                            setValue('customerId', '__custom__');
                            setCustomerSearch('');
                            setCustomerOpen(false);
                          }}
                        >
                          ＋ Custom customer — enter name
                        </button>
                        {partyOptions.map((customer) => (
                          <button
                            type="button"
                            key={getId(customer)}
                            className="block w-full rounded-sm px-3 py-2 text-left hover:bg-light-primary/10 dark:hover:bg-dark-primary/15"
                            onClick={() => {
                              setValue('customerId', getId(customer));
                              setCustomerSearch(customer.name);
                              setCustomerOpen(false);
                            }}
                          >
                            <span className="block truncate font-body text-body-sm font-semibold">{customer.name}</span>
                            <span className="mt-0.5 block truncate font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {[customer.phone, customer.email, customer.gstin].filter(Boolean).join(' · ') || 'Customer'}
                            </span>
                          </button>
                        ))}
                        {!customersQuery.isFetching && customerSearch.trim() && !partyOptions.length && (
                          <p className="px-3 py-3 text-center text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            No matching customers
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <Select
                    label="Supplier"
                    required
                    error={lineError.includes('supplier') ? 'Supplier is required' : undefined}
                    {...register('supplierId')}
                  >
                    <option value="">Select supplier</option>
                    <option value="__custom__">Custom supplier — enter name</option>
                    {partyOptions.map((party) => (
                      <option key={getId(party)} value={getId(party)}>
                        {party.name}
                        {party.phone ? ` · ${party.phone}` : ''}
                      </option>
                    ))}
                  </Select>
                )}
              </div>

              {isSale && values.customerId === '__custom__' && (
                <>
                  <Input
                    label="Custom customer name"
                    required
                    placeholder="Customer or business name"
                    error={lineError.includes('custom customer') ? lineError : undefined}
                    {...register('customCustomerName')}
                  />
                  <Input
                    label="Customer phone (optional)"
                    type="tel"
                    placeholder="For WhatsApp sharing"
                    {...register('customCustomerPhone')}
                  />
                </>
              )}

              {!isSale && values.supplierId === '__custom__' && (
                <>
                  <Input
                    label="Custom supplier name"
                    required
                    placeholder="Supplier or business name"
                    error={lineError.includes('custom supplier') ? lineError : undefined}
                    {...register('customSupplierName')}
                  />
                  <Input
                    label="Supplier phone (optional)"
                    type="tel"
                    placeholder="Supplier contact number"
                    {...register('customSupplierPhone')}
                  />
                </>
              )}

              {!isSale && <Input label="Supplier bill no." placeholder="BILL-001" {...register('billNumber')} />}
              <Input label="Invoice date" type="date" required error={errors.invoiceDate?.message} {...register('invoiceDate')} />
              <Input label="Due date (optional)" type="date" min={values.invoiceDate} {...register('dueDate')} />
              <Select
                label="GST treatment"
                {...register('gstType')}
                options={[
                  { value: 'INTRA_STATE', label: 'Intra-state · CGST + SGST' },
                  { value: 'INTER_STATE', label: 'Inter-state · IGST' },
                ]}
              />
              <div className="flex h-10 items-center self-end rounded-lg glass-tile px-3">
                <Switch checked={gstEnabled} onChange={setGstEnabled} label="Apply GST" />
              </div>
              <Select
                label="Payment terms"
                {...register('paymentType')}
                options={[
                  { value: 'CASH', label: 'Immediate settlement' },
                  { value: 'CREDIT', label: 'Credit / pay later' },
                ]}
              />
            </CardContent>
          </Card>

          {/* Line Items Card */}
          <Card className="relative z-10 overflow-visible">
            <CardHeader>
              <div>
                <CardTitle>Line items</CardTitle>
                <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Scan barcode or search electrical wire, MCB, switch, LED, or HSN code
                </p>
              </div>
              <div className="flex items-center gap-2">
                {isSale && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setCustomItemOpen(true)}
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                  >
                    Custom item
                  </Button>
                )}
                <Badge>
                  {lines.length} items · {formatNumber(totalUnits)} units
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Barcode Scanner Row */}
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative min-w-0 flex-1">
                  <Barcode className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
                  <input
                    ref={barcodeRef}
                    value={barcodeValue}
                    onChange={(event) => setBarcodeValue(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        void lookupBarcode();
                      }
                    }}
                    placeholder="Scan barcode to add item"
                    aria-label="Scan an item barcode"
                    className="h-10 w-full rounded-full glass-input pl-10 pr-4 font-body text-body-md focus-ring"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0"
                  loading={barcodeBusy}
                  onClick={() => void lookupBarcode()}
                  leftIcon={!barcodeBusy && <Barcode className="h-4 w-4" />}
                >
                  Add by barcode
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0"
                  onClick={() => {
                    setLineError('');
                    if (!cameraOn) prepareBarcodeAudio();
                    setCameraOn((active) => !active);
                  }}
                  leftIcon={<Camera className="h-4 w-4" />}
                >
                  {cameraOn ? 'Stop camera' : 'Use camera'}
                </Button>
              </div>

              {cameraOn && (
                <div className="barcode-camera-view">
                  <video ref={cameraVideoRef} autoPlay muted playsInline className="scanner-camera-video" />
                  <span className="scanner-target" aria-hidden="true" />
                  <p className="scanner-camera-hint">Scanner stays open · remove each barcode from view before the next scan</p>
                </div>
              )}

              {/* Inventory Search Pill */}
              <div className="relative" ref={catalogRef}>
                <div className="flex items-center gap-3 rounded-full bg-light-surface-container-lowest/45 dark:bg-dark-surface-container/60 backdrop-blur-xl border border-light-surface-container-lowest/65 dark:border-dark-on-surface/15 px-4 py-2.5 shadow-sm focus-within:ring-2 focus-within:ring-light-primary/35">
                  <Search className="h-4 w-4 shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
                  <input
                    ref={searchRef}
                    value={itemSearch}
                    onChange={(event) => {
                      setItemSearch(event.target.value);
                      setSearchOpen(true);
                    }}
                    onFocus={() => setSearchOpen(true)}
                    placeholder="Search inventory by name, SKU, HSN, or barcode…"
                    className="w-full border-0 bg-transparent p-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:ring-0"
                  />
                  {itemSearch ? (
                    <button
                      type="button"
                      onClick={() => setItemSearch('')}
                      aria-label="Clear item search"
                      className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  ) : (
                    <span className="hidden sm:inline rounded-full bg-light-surface-container-lowest/65 dark:bg-dark-surface-container-high/60 px-2.5 py-0.5 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                      F2
                    </span>
                  )}
                </div>

                {searchOpen && (
                  <div
                    data-testid="inventory-results"
                    className="absolute inset-x-0 top-[calc(100%+8px)] z-40 max-h-80 overflow-y-auto rounded-lg bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/95 backdrop-blur-2xl border border-light-surface-container-lowest/75 dark:border-dark-on-surface/15 p-1.5 shadow-2xl"
                  >
                    {itemsQuery.isLoading ? (
                      <p className="p-5 text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                        Loading inventory…
                      </p>
                    ) : filteredItems.length ? (
                      filteredItems.map((item) => (
                        <button
                          type="button"
                          key={getId(item)}
                          onClick={() => addItem(item)}
                          className="flex w-full items-center gap-3 rounded-sm px-3 py-2.5 text-left transition hover:bg-light-primary/10 dark:hover:bg-dark-primary/15"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary">
                            <PackageSearch className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                              {item.name}
                            </span>
                            <span className="mt-0.5 block font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {item.sku || item.hsnCode || 'NO SKU'} · {formatNumber(item.stock)} {item.unit} in stock
                            </span>
                          </span>
                          <span className="text-right">
                            <span className="block font-mono text-mono-sm font-semibold tabular-nums">
                              {formatCurrency(isSale ? item.sellingPrice : item.purchasePrice)}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              GST {item.gstRate}%
                            </span>
                          </span>
                          <Plus className="h-4 w-4 text-light-primary dark:text-dark-primary" />
                        </button>
                      ))
                    ) : (
                      <div className="p-5 text-center">
                        <p className="font-body text-body-sm font-semibold">No matching inventory</p>
                        <Link
                          href="/items/new"
                          className="mt-2 inline-block font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                        >
                          Create a new item
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* One-Tap Fast-Moving Quick Add Chips */}
              {isSale && quickItems.length > 0 && (
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <span className="mr-1 font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Quick add:
                  </span>
                  {quickItems.map((item) => (
                    <button
                      key={getId(item)}
                      type="button"
                      onClick={() => addItem(item)}
                      className="inline-flex items-center gap-1.5 rounded-full glass-pill px-3 py-1.5 font-label text-label-sm hover:bg-light-surface-container-lowest/75 dark:hover:bg-dark-surface-container-high/75 active:scale-95"
                    >
                      <Plus className="h-3.5 w-3.5 text-light-primary dark:text-dark-primary" />
                      <span className="max-w-44 truncate">{item.name}</span>
                      <span className="font-mono text-light-primary dark:text-dark-primary tabular-nums">
                        {formatCurrency(item.sellingPrice)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>

            {/* Line Items Table */}
            <div className="overflow-x-auto border-t border-light-surface-container-lowest/45 dark:border-dark-on-surface/10">
              <table className="transaction-lines-table w-full min-w-[780px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-surface-container-lowest/45 dark:border-dark-on-surface/10 bg-light-surface-container-lowest/25 dark:bg-dark-surface-container/45 font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <th className="px-4 py-3">Item &amp; HSN</th>
                    <th className="w-32 px-2 py-3 text-center">Qty</th>
                    <th className="w-28 px-2 py-3 text-right">Rate</th>
                    <th className="w-24 px-2 py-3 text-right">Discount</th>
                    <th className="w-24 px-2 py-3 text-right">GST %</th>
                    <th className="w-28 px-4 py-3 text-right">Amount</th>
                    <th className="w-12 px-2 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-surface-container-lowest/40 dark:divide-dark-on-surface/10">
                  {lines.map((line) => {
                    const computed = totals.lines.find((entry) => entry.itemId === line.itemId);
                    const stockExceeded = isSale && line.stock !== undefined && line.quantity > line.stock;
                    return (
                      <tr key={line.itemId} className="align-middle hover:bg-light-surface-container-lowest/20 dark:hover:bg-dark-surface-container/35">
                        <td className="px-4 py-3.5">
                          <div className="flex max-w-60 items-center gap-2">
                            <p className="truncate font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                              {line.name}
                            </p>
                            {line.custom && <Badge variant="primary">Custom</Badge>}
                          </div>
                          <p className="mt-0.5 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            HSN {line.hsnCode || '—'} · {line.unit}
                            {line.stock !== undefined ? ` · Stock: ${formatNumber(line.stock)}` : ''}
                          </p>
                          {stockExceeded && (
                            <p className="mt-1 font-label text-label-sm text-light-error dark:text-dark-error">
                              Only {line.stock} available
                            </p>
                          )}
                        </td>
                        <td className="px-2 py-3.5">
                          <div className="mx-auto inline-flex items-center gap-1 rounded-full bg-light-surface-container-lowest/50 dark:bg-dark-surface-container/60 border border-light-surface-container-lowest/65 dark:border-dark-on-surface/15 px-1.5 py-1">
                            <button
                              type="button"
                              aria-label={`Decrease quantity for ${line.name}`}
                              onClick={() => updateLine(line.itemId, { quantity: Math.max(1, asNumber(line.quantity) - 1) })}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-lowest/75 dark:hover:bg-dark-surface-container-high"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <input
                              type="number"
                              min="0.01"
                              step="any"
                              value={line.quantity}
                              onChange={(event) => updateLine(line.itemId, { quantity: asNumber(event.target.value) })}
                              aria-label={`Quantity for ${line.name}`}
                              className="w-12 border-0 bg-transparent p-0 text-center font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-0 tabular-nums"
                            />
                            <button
                              type="button"
                              aria-label={`Increase quantity for ${line.name}`}
                              onClick={() => updateLine(line.itemId, { quantity: asNumber(line.quantity) + 1 })}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-lowest/75 dark:hover:bg-dark-surface-container-high"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                        <td className="px-2 py-3.5">
                          <Input
                            type="number"
                            min="0"
                            step="any"
                            value={line.rate}
                            onChange={(event) => updateLine(line.itemId, { rate: asNumber(event.target.value) })}
                            className="h-9 px-2.5 text-right font-mono text-mono-sm"
                            aria-label={`Rate for ${line.name}`}
                          />
                        </td>
                        <td className="px-2 py-3.5">
                          <Input
                            type="number"
                            min="0"
                            step="any"
                            value={line.discount}
                            onChange={(event) => updateLine(line.itemId, { discount: asNumber(event.target.value) })}
                            className="h-9 px-2.5 text-right font-mono text-mono-sm"
                            aria-label={`Discount for ${line.name}`}
                          />
                        </td>
                        <td className="px-2 py-3.5">
                          <Select
                            value={line.gstRate}
                            disabled={isSale && !gstEnabled}
                            onChange={(event) => updateLine(line.itemId, { gstRate: asNumber(event.target.value) })}
                            className="h-9 px-2 font-mono text-mono-sm"
                            options={[0, 5, 12, 18, 28].map((rate) => ({ value: rate, label: `${rate}%` }))}
                          />
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-mono-sm font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                          {formatCurrency(computed?.amount)}
                        </td>
                        <td className="px-2 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => removeLine(line.itemId)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant transition hover:bg-light-error/15 hover:text-light-error dark:hover:text-dark-error"
                            aria-label={`Remove ${line.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {!lines.length && (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center">
                        <PackageSearch className="mx-auto h-7 w-7 text-light-primary dark:text-dark-primary" />
                        <p className="mt-3 font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                          Your bill is empty
                        </p>
                        <p className="mt-1 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Search above, tap a quick-add item, or scan a barcode to add products.
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          <Card>
            <CardContent>
              <Textarea
                label="Notes / terms (optional)"
                placeholder="Site / PO reference, warranty notes, delivery details or invoice terms…"
                {...register('notes')}
              />
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Sticky GST Summary & Payment Settlement */}
        <div className="xl:col-span-4 flex flex-col gap-gutter-lg xl:sticky xl:top-28">
          <Card className="p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BrandEmblem alt="" width={20} height={20} className="h-5 w-5 rounded object-cover" />
                <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Tax &amp; total
                </h2>
              </div>
              <Badge variant="primary">REAL-TIME</Badge>
            </div>

            <div className="glass-tile p-gutter-md flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Gross subtotal
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {formatCurrency(totals.subTotal)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Line discounts
                </span>
                <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary tabular-nums">
                  − {formatCurrency(totals.lineDiscount)}
                </span>
              </div>

              <Input
                label="Additional bill discount"
                type="number"
                min="0"
                max={totals.subTotal - totals.lineDiscount}
                step="any"
                error={
                  errors.discount?.message ||
                  (discount > totals.subTotal - totals.lineDiscount ? 'Discount exceeds taxable value' : undefined)
                }
                {...register('discount')}
              />

              <div className="flex items-center justify-between pt-1">
                <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Taxable subtotal
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {formatCurrency(totals.taxableAmount)}
                </span>
              </div>

              {values.gstType === 'INTRA_STATE' ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      CGST
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      {formatCurrency(totals.cgst)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      SGST
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      {formatCurrency(totals.sgst)}
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    IGST
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {formatCurrency(totals.igst)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between">
                <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Round off
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {totals.roundOff >= 0 ? '+' : ''}
                  {formatCurrency(totals.roundOff)}
                </span>
              </div>

              <div className="my-1 border-t border-light-surface-container-lowest/50 dark:border-dark-on-surface/10" />
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Grand total
                  </span>
                  <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Incl. {formatCurrency(totals.totalGst)} GST
                  </p>
                </div>
                <span className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {formatCurrency(totals.grandTotal)}
                </span>
              </div>
            </div>

            {/* Payment Method Glass Pills */}
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Payment method
              </span>
              <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Payment method">
                {[
                  { label: 'UPI', type: 'CASH' as const, mode: 'UPI' as const },
                  { label: 'Cash', type: 'CASH' as const, mode: 'CASH' as const },
                  { label: 'Card', type: 'CASH' as const, mode: 'CARD' as const },
                  { label: 'Credit', type: 'CREDIT' as const, mode: 'CASH' as const },
                ].map((opt) => {
                  const selected =
                    opt.type === 'CREDIT' ? paymentType === 'CREDIT' : paymentType === 'CASH' && paymentMode === opt.mode;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => {
                        setValue('paymentType', opt.type);
                        if (opt.type === 'CASH') setValue('paymentMode', opt.mode);
                      }}
                      className={cn(
                        'rounded-full py-2 font-label text-label-sm transition-all duration-state-change',
                        selected ? 'glass-pill-primary' : 'glass-pill hover:bg-light-surface-container-lowest/75',
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {paymentType === 'CASH' ? (
              <>
                <Select
                  label="Payment mode"
                  {...register('paymentMode')}
                  options={[
                    { value: 'CASH', label: 'Cash' },
                    { value: 'UPI', label: 'UPI' },
                    { value: 'CARD', label: 'Card' },
                    { value: 'BANK_TRANSFER', label: 'Bank transfer' },
                    { value: 'CHEQUE', label: 'Cheque' },
                    { value: 'OTHER', label: 'Other' },
                  ]}
                />
                <div className="grid grid-cols-2 gap-gutter-sm">
                  <Input
                    label={isSale ? 'Received' : 'Paid'}
                    type="number"
                    min="0"
                    max={totals.grandTotal}
                    step="any"
                    error={errors.paidAmount?.message}
                    {...register('paidAmount', { onChange: () => setPaidTouched(true) })}
                  />
                  <div className="flex flex-col gap-1.5">
                    <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Balance due
                    </span>
                    <div className="flex h-10 items-center rounded-lg glass-tile px-3">
                      <span className="font-mono text-mono-sm font-semibold text-warning dark:text-dark-secondary tabular-nums">
                        {formatCurrency(Math.max(0, totals.grandTotal - asNumber(values.paidAmount)))}
                      </span>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <Alert variant="warning" title="Credit transaction">
                No payment will be recorded. The full balance will be added to the{' '}
                {isSale ? 'customer receivable' : 'supplier payable'} ledger.
              </Alert>
            )}

            {lineError && (
              <Alert variant="danger" onClose={() => setLineError('')}>
                {lineError}
              </Alert>
            )}

            <div className="grid gap-2 pt-1">
              <Button
                size="lg"
                loading={saving === 'COMPLETED'}
                disabled={!!saving}
                onClick={() => submitIntent('COMPLETED')}
                leftIcon={<Check className="h-4 w-4" />}
              >
                {id ? `Save ${mode}` : `Complete ${mode}`}
              </Button>
              {isSale && (
                <Button
                  size="lg"
                  variant="secondary"
                  loading={saving === 'PRINT'}
                  disabled={!!saving}
                  onClick={() => submitIntent('PRINT')}
                  leftIcon={<Printer className="h-4 w-4" />}
                >
                  Print &amp; Save Invoice
                </Button>
              )}
              {(!id || detailQuery.data?.status === 'DRAFT') && (
                <Button
                  variant="ghost"
                  loading={saving === 'DRAFT'}
                  disabled={!!saving}
                  onClick={() => submitIntent('DRAFT')}
                  leftIcon={<Save className="h-4 w-4" />}
                >
                  Save as draft
                </Button>
              )}
              <p className="text-center font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Server drafts appear in the register and do not update stock or record payments.
              </p>
            </div>
          </Card>
        </div>
      </form>

      {/* Mobile Sticky Liquid Glass Checkout Bar */}
      <div className="fixed bottom-4 inset-x-4 mx-auto max-w-md z-40 flex items-center justify-between gap-3 rounded-full bg-light-surface-container-lowest/75 dark:bg-dark-surface-container-low/80 backdrop-blur-2xl border border-light-surface-container-lowest/70 dark:border-dark-on-surface/20 px-4 py-2.5 shadow-glass-dock dark:shadow-glass-rail-dark lg:hidden">
        <div className="min-w-0">
          <p className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Grand total
          </p>
          <p className="font-headline text-headline-lg-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {formatCurrency(totals.grandTotal)}
          </p>
        </div>
        <Button
          size="lg"
          loading={saving === 'COMPLETED'}
          disabled={!!saving}
          onClick={() => submitIntent('COMPLETED')}
          leftIcon={<Check className="h-4 w-4" />}
        >
          {id ? 'Save' : 'Create bill'}
        </Button>
      </div>

      {isSale && (
        <CustomItemModal
          open={customItemOpen}
          onClose={() => setCustomItemOpen(false)}
          gstEnabled={gstEnabled}
          onAdd={async (line) => {
            const savedItem = await itemService.create({
              name: line.name,
              description: line.description || undefined,
              hsnCode: line.hsnCode || undefined,
              unit: line.unit || 'PCS',
              purchasePrice: 0,
              sellingPrice: line.rate,
              gstRate: line.gstRate,
              stock: 0,
              lowStockThreshold: 0,
              status: 'ACTIVE',
            });
            setLines((current) => [...current, line]);
            void queryClient.invalidateQueries({ queryKey: ['items'] });
            setLineError('');
            notify({
              title: 'Catalogue item saved',
              message: `${savedItem.name} is saved to Items and added to this invoice.`,
              type: 'success',
            });
          }}
        />
      )}
    </div>
  );
}
