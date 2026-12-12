'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ReceiptIndianRupee } from 'lucide-react';
import { Button, Input, Modal, Select } from '@/components/ui';
import { expenseService } from '@/lib/services';
import { asNumber, getId, toDateInput } from '@/lib/utils';
import { getErrorMessage } from '@/lib/errors';
import { useStore } from '@/lib/store';
import type { Expense } from '@/lib/types';

export const EXPENSE_CATEGORIES = [
  { value: 'RENT', label: 'Rent' }, { value: 'SALARY', label: 'Salary & wages' },
  { value: 'UTILITIES', label: 'Utilities' }, { value: 'ELECTRICITY', label: 'Electricity' },
  { value: 'INTERNET', label: 'Internet' }, { value: 'TRANSPORT', label: 'Transport & freight' },
  { value: 'MARKETING', label: 'Marketing' }, { value: 'MAINTENANCE', label: 'Repairs & maintenance' },
  { value: 'OFFICE_SUPPLIES', label: 'Office supplies' }, { value: 'PROFESSIONAL_FEES', label: 'Professional fees' },
  { value: 'TAXES', label: 'Taxes' }, { value: 'INSURANCE', label: 'Insurance' }, { value: 'OTHER', label: 'Other' },
] as const;
const schema = z.object({
  title: z.string().trim().min(2, 'Expense title is required'), category: z.enum(EXPENSE_CATEGORIES.map((category) => category.value) as [string, ...string[]]),
  amount: z.coerce.number().positive('Amount must be greater than zero'), expenseDate: z.string().min(1, 'Expense date is required'),
  vendor: z.string().optional(), paymentMode: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'CHEQUE', 'OTHER']), reference: z.string().optional(),
});
type FormInput = z.input<typeof schema>;
type Values = z.output<typeof schema>;
const defaults: Values = { title: '', category: 'RENT', amount: 0, expenseDate: toDateInput(), vendor: '', paymentMode: 'CASH', reference: '' };
export function ExpenseFormModal({ open, onClose, expense }: { open: boolean; onClose: () => void; expense?: Expense | null }) {
  const queryClient = useQueryClient(), notify = useStore((state) => state.notify);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormInput, any, Values>({ resolver: zodResolver(schema), defaultValues: defaults });
  useEffect(() => {
    if (!open) return;
    const category = EXPENSE_CATEGORIES.some((item) => item.value === expense?.category) ? expense!.category : 'OTHER';
    reset(expense ? { title: expense.title, category, amount: expense.amount, expenseDate: toDateInput(expense.expenseDate), vendor: expense.vendor || '', paymentMode: expense.paymentMode, reference: expense.reference || '' } : defaults);
  }, [open, expense, reset]);
  const mutation = useMutation({
    mutationFn: (values: Values) => { const payload = { ...values, amount: asNumber(values.amount) }; return expense ? expenseService.update(getId(expense), payload) : expenseService.create(payload); },
    onSuccess: () => { notify({ title: `Expense ${expense ? 'updated' : 'recorded'}`, type: 'success' }); queryClient.invalidateQueries({ queryKey: ['expenses'] }); queryClient.invalidateQueries({ queryKey: ['reports'] }); onClose(); },
    onError: (error) => notify({ title: 'Could not save expense', message: getErrorMessage(error), type: 'error' }),
  });
  return <Modal open={open} onClose={onClose} title={expense ? 'Edit expense' : 'Record expense'} description="Classify operating costs for an accurate profit and loss report." size="lg" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={mutation.isPending} onClick={handleSubmit((values) => mutation.mutate(values))} leftIcon={<ReceiptIndianRupee className="h-4 w-4" />}>{expense ? 'Save changes' : 'Record expense'}</Button></>}>
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit((values) => mutation.mutate(values))}>
      <Input label="Expense description" required placeholder="e.g. September shop rent" containerClassName="sm:col-span-2" error={errors.title?.message} {...register('title')} />
      <Select label="Category" required error={errors.category?.message} {...register('category')} options={EXPENSE_CATEGORIES.map((category) => ({ value: category.value, label: category.label }))} />
      <Input label="Amount (₹)" type="number" min="0.01" step="any" required error={errors.amount?.message} {...register('amount')} />
      <Input label="Expense date" type="date" required error={errors.expenseDate?.message} {...register('expenseDate')} />
      <Input label="Vendor / payee" placeholder="Person or business paid" error={errors.vendor?.message} {...register('vendor')} />
      <Select label="Payment mode" {...register('paymentMode')} options={[{ value: 'CASH', label: 'Cash' }, { value: 'UPI', label: 'UPI' }, { value: 'CARD', label: 'Card' }, { value: 'BANK_TRANSFER', label: 'Bank transfer' }, { value: 'CHEQUE', label: 'Cheque' }, { value: 'OTHER', label: 'Other' }]} />
      <Input label="Reference" placeholder="Receipt or transaction no." error={errors.reference?.message} {...register('reference')} />
    </form>
  </Modal>;
}
