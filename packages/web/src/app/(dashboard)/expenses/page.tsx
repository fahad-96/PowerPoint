'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit3, MoreHorizontal, Plus, ReceiptIndianRupee, Trash2 } from 'lucide-react';
import { ConfirmDialog, PageHeader, QueryError, SearchInput, StatusBadge } from '@/components/shared';
import { EXPENSE_CATEGORIES, ExpenseFormModal } from '@/components/expense-form';
import { BulkActionBar, Button, Card, DropdownMenu, EmptyState, FilterPopover, Pagination, Select, Table, type TableColumn } from '@/components/ui';
import { expenseService } from '@/lib/services';
import { formatCurrency, formatDate, getId, titleCase } from '@/lib/utils';
import { useDebouncedValue } from '@/lib/hooks';
import { getErrorMessage } from '@/lib/errors';
import { useStore } from '@/lib/store';
import type { Expense } from '@/lib/types';

function ExpensesContent() {
  const searchParams = useSearchParams(), router = useRouter(), queryClient = useQueryClient(), notify = useStore((state) => state.notify);
  const [search, setSearch] = useState(''), [category, setCategory] = useState(''), [page, setPage] = useState(1), [formOpen, setFormOpen] = useState(false), [selected, setSelected] = useState<Expense | null>(null), [deleting, setDeleting] = useState<Expense | null>(null), [selectedIds, setSelectedIds] = useState<string[]>([]), [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  useEffect(() => { if (searchParams.get('new') === '1') { setSelected(null); setFormOpen(true); } }, [searchParams]);
  const debounced = useDebouncedValue(search), params = { page, limit: 20, search: debounced || undefined, category: category || undefined };
  const query = useQuery({ queryKey: ['expenses', params], queryFn: () => expenseService.list(params), placeholderData: (previous) => previous });
  const remove = useMutation({ mutationFn: (id: string) => expenseService.remove(id), onSuccess: () => { notify({ title: 'Expense deleted', type: 'success' }); setDeleting(null); queryClient.invalidateQueries({ queryKey: ['expenses'] }); }, onError: (error) => notify({ title: 'Could not delete expense', message: getErrorMessage(error), type: 'error' }) });
  const selectedExpenses = (query.data?.items || []).filter((expense) => selectedIds.includes(getId(expense)));
  const bulkDelete = useMutation({ mutationFn: () => Promise.allSettled(selectedExpenses.map((expense) => expenseService.remove(getId(expense)))), onSuccess: (results) => { const failed = results.filter((result) => result.status === 'rejected').length; const done = results.length - failed; notify({ title: failed ? 'Some expenses were not deleted' : 'Expenses deleted', message: failed ? `${done} deleted, ${failed} failed.` : `${done} expenses were removed from your records.`, type: failed ? 'warning' : 'success' }); setSelectedIds([]); setBulkDeleteOpen(false); queryClient.invalidateQueries({ queryKey: ['expenses'] }); queryClient.invalidateQueries({ queryKey: ['reports'] }); queryClient.invalidateQueries({ queryKey: ['dashboard'] }); }, onError: (error) => notify({ title: 'Could not delete selected expenses', message: getErrorMessage(error), type: 'error' }) });
  const columns: TableColumn<Expense>[] = [
    { key: 'expense', header: 'Expense', cell: (expense) => <div><p className="font-semibold">{expense.title}</p><p className="mt-1 font-mono text-[9px] text-[var(--muted)]">{expense.expenseNumber || getId(expense).slice(-8)} · {formatDate(expense.expenseDate)}</p></div> },
    { key: 'category', header: 'Category', cell: (expense) => <span className="rounded-lg bg-raised px-2.5 py-1.5 text-[10px] font-semibold">{titleCase(expense.category)}</span> },
    { key: 'vendor', header: 'Vendor / payee', cell: (expense) => <div><p>{expense.vendor || '—'}</p><p className="mt-1 text-[9px] text-[var(--muted)]">{expense.reference || 'No reference'}</p></div> },
    { key: 'mode', header: 'Mode', cell: (expense) => <StatusBadge status={expense.paymentMode} /> },
    { key: 'amount', header: 'Amount', headerClassName: 'text-right', className: 'text-right font-mono text-sm font-bold text-red-500', cell: (expense) => formatCurrency(expense.amount) },
    { key: 'actions', header: '', cell: (expense) => <DropdownMenu trigger={<span className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-gold/10"><MoreHorizontal className="h-4 w-4" /></span>} items={[{ label: 'Edit expense', icon: <Edit3 className="h-4 w-4" />, onClick: () => { setSelected(expense); setFormOpen(true); } }, { label: 'Delete expense', icon: <Trash2 className="h-4 w-4" />, onClick: () => setDeleting(expense), danger: true }]} /> },
  ];
  return <><PageHeader eyebrow="Operating costs" title="Expenses" description="Record and classify every business cost so profitability reflects reality." actions={<Button onClick={() => { setSelected(null); setFormOpen(true); }} leftIcon={<Plus className="h-4 w-4" />}>Record expense</Button>} />
    <Card className="overflow-hidden"><div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center"><div className="flex min-w-0 flex-1 items-center gap-2"><SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); setSelectedIds([]); }} placeholder="Expense, vendor, category, reference or amount…" className="min-w-0 flex-1" /><FilterPopover activeCount={Number(!!category)}><Select value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); setSelectedIds([]); }} options={[{ value: '', label: 'All categories' }, ...EXPENSE_CATEGORIES.map((category) => ({ value: category.value, label: category.label }))]} /></FilterPopover></div><span className="font-mono text-[10px] text-[var(--muted)] sm:ml-auto">{query.data?.total || 0} expenses</span></div>
      <BulkActionBar count={selectedIds.length} onClear={() => setSelectedIds([])}><Button size="sm" variant="danger" loading={bulkDelete.isPending} onClick={() => setBulkDeleteOpen(true)} leftIcon={<Trash2 className="h-4 w-4" />}>Delete selected</Button></BulkActionBar>      {query.error ? <QueryError error={query.error} onRetry={() => query.refetch()} /> : <><Table columns={columns} data={query.data?.items || []} keyExtractor={getId} loading={query.isLoading} minWidth={820} selectedKeys={selectedIds} onSelectionChange={setSelectedIds} empty={<EmptyState icon={<ReceiptIndianRupee className="h-6 w-6" />} title={debounced || category ? 'No matching expenses' : 'No expenses recorded'} description={debounced || category ? 'Try another search or clear the category filter.' : 'Track rent, utilities, salaries and other operating costs here.'} action={<Button size="sm" onClick={() => { setSelected(null); setFormOpen(true); }}>Record expense</Button>} />} /><Pagination page={page} totalPages={query.data?.totalPages || 1} total={query.data?.total || 0} onPageChange={(value) => { setPage(value); setSelectedIds([]); }} /></>}
    </Card><ExpenseFormModal open={formOpen} onClose={() => { setFormOpen(false); if (searchParams.get('new')) router.replace('/expenses'); }} expense={selected} /><ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={() => deleting && remove.mutate(getId(deleting))} loading={remove.isPending} title="Delete expense?" description={`${deleting?.title || 'This expense'} of ${formatCurrency(deleting?.amount)} will be permanently removed from your profit and loss records.`} confirmLabel="Delete expense" /><ConfirmDialog open={bulkDeleteOpen} onClose={() => setBulkDeleteOpen(false)} onConfirm={() => bulkDelete.mutate()} loading={bulkDelete.isPending} title={`Delete ${selectedExpenses.length} expenses?`} description="This permanently removes the selected expenses from your profit and loss records." confirmLabel="Delete selected expenses" />
  </>;
}
export default function ExpensesPage() { return <Suspense fallback={<div className="h-40" />}><ExpensesContent /></Suspense>; }

