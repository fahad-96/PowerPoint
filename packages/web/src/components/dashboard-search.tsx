'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Search } from 'lucide-react';
import { customerService, expenseService, itemService, paymentService, purchaseService, saleService, supplierService } from '@/lib/services';
import { useDebouncedValue } from '@/lib/hooks';
import { getId } from '@/lib/utils';

type SearchResult = { kind: string; title: string; detail: string; href: string };

export function DashboardSearch() {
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
        itemService.list(params), customerService.list(params), supplierService.list(params), saleService.list(params),
        purchaseService.list(params), paymentService.list(params), expenseService.list(params),
      ]);
      return [
        ...items.items.map((item) => ({ kind: 'Item', title: item.name, detail: [item.sku || item.barcode, `Stock ${item.stock}`].filter(Boolean).join(' · '), href: `/items/${getId(item)}/edit` })),
        ...customers.items.map((item) => ({ kind: 'Customer', title: item.name, detail: item.phone || item.email || 'Customer', href: `/customers/${getId(item)}` })),
        ...suppliers.items.map((item) => ({ kind: 'Supplier', title: item.name, detail: item.phone || item.email || 'Supplier', href: `/suppliers?search=${encodeURIComponent(item.name)}` })),
        ...sales.items.map((item) => ({ kind: 'Sale', title: item.invoiceNumber, detail: item.customer?.name || item.customerName || 'Walk-in sale', href: `/sales/${getId(item)}` })),
        ...purchases.items.map((item) => ({ kind: 'Purchase', title: item.supplierInvoiceNumber || item.billNumber, detail: item.supplier?.name || 'Purchase bill', href: `/purchases/${getId(item)}` })),
        ...payments.items.map((item) => ({ kind: 'Payment', title: item.paymentNumber || `PAY-${getId(item).slice(-8)}`, detail: item.customer?.name || item.supplier?.name || item.reference || 'Payment', href: `/payments/${getId(item)}` })),
        ...expenses.items.map((item) => ({ kind: 'Expense', title: item.title, detail: item.category, href: `/expenses?search=${encodeURIComponent(item.title)}` })),
      ];
    },
  });
  useEffect(() => {
    const close = (event: MouseEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const results = query.data || [];
  return <div ref={root} className="relative z-20 mb-5">
    <label className="flex h-12 items-center gap-3 rounded-2xl border border-line bg-card/90 px-4 shadow-sm transition focus-within:border-gold/60 focus-within:shadow-gold">
      <Search className="h-4 w-4 shrink-0 text-gold" />
      <input value={value} onChange={(event) => { setValue(event.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); if (event.key === 'Enter' && results[0]) { window.location.href = results[0].href; } }} placeholder="Search items, customers, sales, payments…" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--muted)]" aria-label="Search all business records" aria-expanded={open && debounced.trim().length >= 2} />
      <span className="hidden text-[9px] uppercase tracking-wider text-[var(--muted)] sm:inline">Search everything</span>
    </label>
    {open && debounced.trim().length >= 2 && <div className="absolute inset-x-0 top-[calc(100%+8px)] max-h-[min(70vh,520px)] overflow-y-auto rounded-2xl border border-line bg-card p-2 shadow-2xl">
      {query.isFetching && !query.data && <p className="px-3 py-2 text-xs text-[var(--muted)]">Searching your records…</p>}
      {!query.isFetching && !results.length && <p className="px-3 py-4 text-xs text-[var(--muted)]">No matching records found.</p>}
      {results.map((result, index) => <Link key={`${result.kind}-${result.title}-${index}`} href={result.href} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-gold/10"><span className="w-20 shrink-0 text-[9px] font-bold uppercase tracking-wider text-gold">{result.kind}</span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{result.title}</span><span className="mt-0.5 block truncate text-[10px] text-[var(--muted)]">{result.detail}</span></span><ArrowUpRight className="h-3.5 w-3.5 text-[var(--muted)]" /></Link>)}
    </div>}
  </div>;
}
