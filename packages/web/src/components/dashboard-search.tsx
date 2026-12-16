'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Search } from 'lucide-react';
import {
  customerService,
  expenseService,
  itemService,
  paymentService,
  purchaseService,
  saleService,
  supplierService,
} from '@/lib/services';
import { useDebouncedValue } from '@/lib/hooks';
import { cn, getId } from '@/lib/utils';

type SearchResult = { kind: string; title: string; detail: string; href: string };

export function DashboardSearch({ inline = false }: { inline?: boolean }) {
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  const debounced = useDebouncedValue(value, 250);
  const root = useRef<HTMLDivElement>(null);
  const query = useQuery({
    queryKey: ['dashboard-global-search', debounced],
    enabled: debounced.trim().length >= 2,
    staleTime: 15_000,
    queryFn: async (): Promise<SearchResult[]> => {
      const search = debounced.trim();
      const params = { page: 1, limit: 4, search };
      const [items, customers, suppliers, sales, purchases, payments, expenses] = await Promise.all([
        itemService.list(params),
        customerService.list(params),
        supplierService.list(params),
        saleService.list(params),
        purchaseService.list(params),
        paymentService.list(params),
        expenseService.list(params),
      ]);
      return [
        ...items.items.map((item) => ({
          kind: 'Item',
          title: item.name,
          detail: [item.sku || item.barcode, `Stock ${item.stock}`].filter(Boolean).join(' · '),
          href: `/items/${getId(item)}/edit`,
        })),
        ...customers.items.map((item) => ({
          kind: 'Customer',
          title: item.name,
          detail: item.phone || item.email || 'Customer',
          href: `/customers/${getId(item)}`,
        })),
        ...suppliers.items.map((item) => ({
          kind: 'Supplier',
          title: item.name,
          detail: item.phone || item.email || 'Supplier',
          href: `/suppliers?search=${encodeURIComponent(item.name)}`,
        })),
        ...sales.items.map((item) => ({
          kind: 'Sale',
          title: item.invoiceNumber,
          detail: item.customer?.name || item.customerName || 'Walk-in sale',
          href: `/sales/${getId(item)}`,
        })),
        ...purchases.items.map((item) => ({
          kind: 'Purchase',
          title: item.supplierInvoiceNumber || item.billNumber,
          detail: item.supplier?.name || 'Purchase bill',
          href: `/purchases/${getId(item)}`,
        })),
        ...payments.items.map((item) => ({
          kind: 'Payment',
          title: item.paymentNumber || `PAY-${getId(item).slice(-8)}`,
          detail: item.customer?.name || item.supplier?.name || item.reference || 'Payment',
          href: `/payments/${getId(item)}`,
        })),
        ...expenses.items.map((item) => ({
          kind: 'Expense',
          title: item.title,
          detail: item.category,
          href: `/expenses?search=${encodeURIComponent(item.title)}`,
        })),
      ];
    },
  });
  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const results = query.data || [];

  return (
    <div ref={root} className={cn('relative z-40', inline ? 'min-w-0 flex-1 max-w-md' : 'mb-5')}>
      <label
        className={cn(
          'flex items-center gap-3',
          inline
            ? 'w-full'
            : 'h-12 rounded-full bg-light-surface-container-lowest/45 dark:bg-dark-surface-container/60 backdrop-blur-2xl border border-light-surface-container-lowest/60 dark:border-dark-on-surface/15 px-4 shadow-sm transition focus-within:border-light-primary dark:focus-within:border-dark-primary',
        )}
      >
        <Search className="h-4 w-4 shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
        <input
          type="search"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setOpen(false);
            if (event.key === 'Enter' && results[0]) {
              window.location.href = results[0].href;
            }
          }}
          placeholder="Search invoices, SKUs, customers…"
          className="w-full min-w-0 flex-1 border-0 bg-transparent p-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:ring-0"
          aria-label="Search invoices, SKUs, or customers"
          aria-expanded={open && debounced.trim().length >= 2}
        />
      </label>
      {open && debounced.trim().length >= 2 && (
        <div className="absolute inset-x-0 top-[calc(100%+12px)] max-h-[min(70vh,520px)] overflow-y-auto rounded-lg bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/95 backdrop-blur-2xl border border-light-surface-container-lowest/75 dark:border-dark-on-surface/15 p-2 shadow-2xl">
          {query.isFetching && !query.data && (
            <p className="px-3 py-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Searching your records…
            </p>
          )}
          {!query.isFetching && !results.length && (
            <p className="px-3 py-4 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              No matching records found.
            </p>
          )}
          {results.map((result, index) => (
            <Link
              key={`${result.kind}-${result.title}-${index}`}
              href={result.href}
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-sm px-3 py-2.5 transition hover:bg-light-primary/10 dark:hover:bg-dark-primary/15"
            >
              <span className="w-20 shrink-0 font-label text-label-sm uppercase text-light-primary dark:text-dark-primary">
                {result.kind}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                  {result.title}
                </span>
                <span className="mt-0.5 block truncate font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {result.detail}
                </span>
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
