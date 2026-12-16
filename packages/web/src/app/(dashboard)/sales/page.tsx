'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Download, Eye, MoreHorizontal, Pencil, Plus, ReceiptText, ShoppingCart } from 'lucide-react';
import { ConfirmDialog, PageHeader, QueryError, SearchInput, StatusBadge } from '@/components/shared';
import {
  BulkActionBar,
  Button,
  Card,
  DropdownMenu,
  EmptyState,
  FilterPopover,
  Pagination,
  Select,
  Table,
  Tabs,
  type TableColumn,
} from '@/components/ui';
import { dashboardService, saleService } from '@/lib/services';
import { downloadInvoicePdf } from '@/lib/pdf';
import { formatCurrency, formatDate, getId, titleCase } from '@/lib/utils';
import { useDebouncedValue } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import { getErrorMessage } from '@/lib/errors';
import type { Sale } from '@/lib/types';

export default function SalesPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { notify, shop, user } = useStore();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [payment, setPayment] = useState('');
  const [page, setPage] = useState(1);
  const [cancelSale, setCancelSale] = useState<Sale | null>(null);
  const [pdfId, setPdfId] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkCancelOpen, setBulkCancelOpen] = useState(false);

  const debounced = useDebouncedValue(search);
  const params = {
    page,
    limit: 20,
    search: debounced || undefined,
    status: status || undefined,
    paymentType: payment || undefined,
  };
  const query = useQuery({
    queryKey: ['sales', params],
    queryFn: () => saleService.list(params),
    placeholderData: (previous) => previous,
  });
  const dashQuery = useQuery({ queryKey: ['dashboard'], queryFn: () => dashboardService.get(), staleTime: 30000 });

  const openSale = (sale: Sale) => {
    const id = getId(sale);
    queryClient.setQueryData(['sale', id], sale);
    router.push(`/sales/${id}`);
  };

  const cancelMutation = useMutation({
    mutationFn: (id: string) => saleService.cancel(id),
    onSuccess: () => {
      notify({
        title: 'Invoice cancelled',
        message: 'Inventory and balances were updated by the server.',
        type: 'success',
      });
      setCancelSale(null);
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => notify({ title: 'Could not cancel invoice', message: getErrorMessage(error), type: 'error' }),
  });

  const selectedSales = (query.data?.items || []).filter(
    (sale) => selectedIds.includes(getId(sale)) && sale.status === 'COMPLETED',
  );
  const canBulkCancel = ['ADMIN', 'MANAGER'].includes(user?.role || '');

  const bulkCancel = useMutation({
    mutationFn: () => Promise.allSettled(selectedSales.map((sale) => saleService.cancel(getId(sale)))),
    onSuccess: (results) => {
      const failed = results.filter((result) => result.status === 'rejected').length;
      const done = results.length - failed;
      notify({
        title: failed ? 'Some invoices were not cancelled' : 'Invoices cancelled',
        message: failed
          ? `${done} cancelled, ${failed} failed. Review any linked payments or permissions.`
          : `${done} invoices were cancelled and their balances and stock were reversed.`,
        type: failed ? 'warning' : 'success',
      });
      setSelectedIds([]);
      setBulkCancelOpen(false);
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['items'] });
    },
    onError: (error) =>
      notify({ title: 'Could not cancel selected invoices', message: getErrorMessage(error), type: 'error' }),
  });

  const download = async (sale: Sale) => {
    setPdfId(getId(sale));
    try {
      await downloadInvoicePdf(sale, shop);
    } catch (error) {
      notify({ title: 'PDF export failed', message: getErrorMessage(error), type: 'error' });
    } finally {
      setPdfId('');
    }
  };

  const activeFilterTab = payment === 'CREDIT' && !status ? 'CREDIT' : status || 'ALL';
  const applyFilterTab = (val: string) => {
    setPage(1);
    setSelectedIds([]);
    if (val === 'ALL') {
      setStatus('');
      setPayment('');
    } else if (val === 'CREDIT') {
      setStatus('');
      setPayment('CREDIT');
    } else {
      setStatus(val);
      setPayment('');
    }
  };

  const columns: TableColumn<Sale>[] = [
    {
      key: 'invoice',
      header: 'Invoice',
      cell: (sale) => (
        <button onClick={() => openSale(sale)} className="text-left">
          <span className="font-mono text-mono-sm font-medium text-light-primary dark:text-dark-primary hover:underline tabular-nums">
            {sale.invoiceNumber}
          </span>
          <span className="mt-0.5 block font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {formatDate(sale.invoiceDate)}
          </span>
        </button>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      cell: (sale) => (
        <div>
          <p className="max-w-48 truncate font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
            {sale.customer?.name || sale.customerName || 'Walk-in customer'}
          </p>
          <p className="mt-0.5 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {sale.customer?.phone || sale.customerPhone || 'No phone'}
          </p>
        </div>
      ),
    },
    {
      key: 'gst',
      header: 'GST Type',
      cell: (sale) => (
        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {sale.gstType === 'INTER_STATE' ? 'IGST' : 'CGST + SGST'}
        </span>
      ),
    },
    {
      key: 'payment',
      header: 'Payment',
      cell: (sale) => (
        <div className="flex items-center gap-2">
          <StatusBadge status={sale.paymentType} />
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {sale.paymentMode ? titleCase(sale.paymentMode) : ''}
          </span>
        </div>
      ),
    },
    { key: 'status', header: 'Status', cell: (sale) => <StatusBadge status={sale.status} /> },
    {
      key: 'total',
      header: 'Total',
      headerClassName: 'text-right',
      className: 'text-right',
      cell: (sale) => (
        <div>
          <p className="font-mono text-mono-sm font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {formatCurrency(sale.grandTotal ?? sale.totalAmount)}
          </p>
          {!!sale.balanceAmount && (
            <p className="mt-0.5 font-mono text-[11px] text-light-secondary dark:text-dark-secondary tabular-nums">
              Due {formatCurrency(sale.balanceAmount)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: '',
      headerClassName: 'w-12',
      cell: (sale) => (
        <DropdownMenu
          trigger={
            <span className="flex h-8 w-8 items-center justify-center rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-primary/10 dark:hover:bg-dark-primary/15">
              <MoreHorizontal className="h-4 w-4" />
            </span>
          }
          items={[
            { label: 'View invoice', icon: <Eye className="h-4 w-4" />, onClick: () => openSale(sale) },
            {
              label: pdfId === getId(sale) ? 'Preparing PDF…' : 'Download PDF',
              icon: <Download className="h-4 w-4" />,
              onClick: () => download(sale),
              disabled: pdfId === getId(sale),
            },
            {
              label: 'Edit invoice',
              icon: <Pencil className="h-4 w-4" />,
              onClick: () => router.push(`/sales/${getId(sale)}/edit`),
              hidden: sale.status === 'CANCELLED' || !['ADMIN', 'MANAGER', 'STAFF'].includes(user?.role || ''),
            },
            {
              label: 'Cancel invoice',
              icon: <Ban className="h-4 w-4" />,
              onClick: () => setCancelSale(sale),
              danger: true,
              hidden: sale.status !== 'COMPLETED' || !['ADMIN', 'MANAGER'].includes(user?.role || ''),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-gutter-md lg:gap-gutter-lg">
      <PageHeader
        eyebrow="Point of sale"
        title="Sales & invoices"
        description="Create fast GST invoices, track cash & credit collections, and download PDFs."
        actions={
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <div className="glass-tile hidden sm:block px-gutter-md py-2">
              <p className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Today&apos;s bills
              </p>
              <p className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {formatCurrency(dashQuery.data?.todaySales)}
              </p>
            </div>
            <div className="glass-tile hidden sm:block px-gutter-md py-2">
              <p className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Credit due
              </p>
              <p className="font-headline text-title-lg text-warning dark:text-dark-secondary tabular-nums">
                {formatCurrency(dashQuery.data?.totalReceivables)}
              </p>
            </div>
            <Link href="/reports">
              <Button variant="secondary" className="hidden md:inline-flex">
                Export GST
              </Button>
            </Link>
            <Link href="/sales/new">
              <Button leftIcon={<Plus className="h-4 w-4" />}>New sale</Button>
            </Link>
          </div>
        }
      />

      {/* Mobile 2-column summary strip */}
      <section aria-label="Sales summary" className="grid grid-cols-2 gap-gutter-sm sm:hidden">
        <div className="glass-card p-gutter-md">
          <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Today&apos;s total
          </span>
          <p className="mt-1 font-headline text-headline-lg-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {formatCurrency(dashQuery.data?.todaySales)}
          </p>
        </div>
        <div className="glass-card p-gutter-md">
          <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Credit due
          </span>
          <p className="mt-1 font-headline text-headline-lg-mobile text-warning dark:text-dark-secondary tabular-nums">
            {formatCurrency(dashQuery.data?.totalReceivables)}
          </p>
        </div>
      </section>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-light-surface-container-lowest/45 dark:border-dark-on-surface/10 p-gutter-md lg:flex-row lg:items-center lg:justify-between">
          <Tabs
            value={activeFilterTab}
            onChange={applyFilterTab}
            items={[
              { value: 'ALL', label: 'All' },
              { value: 'COMPLETED', label: 'Completed' },
              { value: 'CREDIT', label: 'Credit due' },
              { value: 'DRAFT', label: 'Drafts' },
              { value: 'CANCELLED', label: 'Cancelled' },
            ]}
          />

          <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
            <SearchInput
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
                setSelectedIds([]);
              }}
              placeholder="Invoice, customer, phone, item or amount…"
              className="min-w-0 flex-1 lg:max-w-xs"
            />
            <FilterPopover activeCount={Number(!!status) + Number(!!payment)}>
              <Select
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                  setSelectedIds([]);
                }}
                options={[
                  { value: '', label: 'All statuses' },
                  { value: 'COMPLETED', label: 'Completed' },
                  { value: 'DRAFT', label: 'Draft' },
                  { value: 'CANCELLED', label: 'Cancelled' },
                ]}
              />
              <Select
                value={payment}
                onChange={(event) => {
                  setPayment(event.target.value);
                  setPage(1);
                  setSelectedIds([]);
                }}
                options={[
                  { value: '', label: 'All payment types' },
                  { value: 'CASH', label: 'Cash / paid' },
                  { value: 'CREDIT', label: 'Credit' },
                ]}
              />
            </FilterPopover>
            <span className="hidden xl:inline whitespace-nowrap font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {query.data?.total || 0} invoices
            </span>
          </div>
        </div>

        <BulkActionBar count={canBulkCancel ? selectedIds.length : 0} onClear={() => setSelectedIds([])}>
          {canBulkCancel && selectedSales.length > 0 && (
            <Button size="sm" variant="danger" onClick={() => setBulkCancelOpen(true)}>
              Cancel {selectedSales.length} completed
            </Button>
          )}
        </BulkActionBar>

        {query.error ? (
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        ) : (
          <>
            <Table
              columns={columns}
              data={query.data?.items || []}
              keyExtractor={getId}
              loading={query.isLoading}
              minWidth={900}
              selectedKeys={canBulkCancel ? selectedIds : undefined}
              onSelectionChange={canBulkCancel ? setSelectedIds : undefined}
              empty={
                <EmptyState
                  icon={<ReceiptText className="h-6 w-6" />}
                  title={debounced || status || payment ? 'No matching invoices' : 'Make your first sale'}
                  description={
                    debounced || status || payment
                      ? 'Try a different search or clear one of the filters.'
                      : 'Your completed and draft invoices will appear here.'
                  }
                  action={
                    !debounced && !status && !payment ? (
                      <Link href="/sales/new">
                        <Button size="sm" leftIcon={<ShoppingCart className="h-4 w-4" />}>
                          Open POS
                        </Button>
                      </Link>
                    ) : undefined
                  }
                />
              }
            />
            <Pagination
              page={page}
              totalPages={query.data?.totalPages || 1}
              total={query.data?.total || 0}
              onPageChange={(value) => {
                setPage(value);
                setSelectedIds([]);
              }}
            />
          </>
        )}
      </Card>

      <ConfirmDialog
        open={!!cancelSale}
        onClose={() => setCancelSale(null)}
        onConfirm={() => cancelSale && cancelMutation.mutate(getId(cancelSale))}
        loading={cancelMutation.isPending}
        title="Cancel this invoice?"
        description={`Invoice ${cancelSale?.invoiceNumber || ''} will be marked cancelled. The backend will reverse its stock and customer balance impact. This cannot be undone.`}
        confirmLabel="Cancel invoice"
      />
      <ConfirmDialog
        open={bulkCancelOpen}
        onClose={() => setBulkCancelOpen(false)}
        onConfirm={() => bulkCancel.mutate()}
        loading={bulkCancel.isPending}
        title={`Cancel ${selectedSales.length} invoices?`}
        description="Every selected completed invoice will be cancelled. The backend will reverse their stock and customer balance impact. This cannot be undone."
        confirmLabel="Cancel selected invoices"
      />
    </div>
  );
}
