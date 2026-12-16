'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { getErrorMessage } from '@/lib/errors';
import { PackagePlus, Plus } from 'lucide-react';
import { Alert, Button, Input, Modal, Select, Textarea } from './ui';
import type { BillLine } from '@/lib/utils';

interface CustomItemValues {
  name: string; description: string; hsnCode: string; unit: string;
  quantity: number; rate: number; discount: number; gstRate: number;
}

const emptyValues: CustomItemValues = {
  name: '', description: '', hsnCode: '', unit: 'PCS', quantity: 1, rate: 0, discount: 0, gstRate: 0,
};

export function CustomItemModal({ open, onClose, onAdd, gstEnabled }: {
  open: boolean;
  onClose: () => void;
  onAdd: (line: BillLine) => void | Promise<void>;
  gstEnabled: boolean;
}) {
  const [values, setValues] = useState<CustomItemValues>(emptyValues);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) { setValues(emptyValues); setError(''); setSaving(false); } }, [open]);
  const set = <K extends keyof CustomItemValues>(key: K, value: CustomItemValues[K]) => setValues((current) => ({ ...current, [key]: value }));

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    const name = values.name.trim();
    if (name.length < 2) { setError('Enter a descriptive item or service name (at least 2 characters).'); return; }
    if (values.hsnCode && !/^\d{4,8}$/.test(values.hsnCode)) { setError('HSN must contain 4–8 digits, or leave it empty.'); return; }
    if (!Number.isFinite(values.quantity) || values.quantity <= 0) { setError('Quantity must be greater than zero.'); return; }
    if (!Number.isFinite(values.rate) || values.rate < 0) { setError('Rate cannot be negative.'); return; }
    if (!Number.isFinite(values.discount) || values.discount < 0 || values.discount > values.quantity * values.rate) { setError('Discount must be between zero and the line total.'); return; }
    const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setSaving(true);
    try { await onAdd({
      itemId: `custom-${id}`, custom: true, name, description: values.description.trim(),
      hsnCode: values.hsnCode, unit: values.unit, quantity: values.quantity, rate: values.rate,
      discount: values.discount, gstRate: values.gstRate, purchasePrice: 0,
    }); onClose(); } catch (saveError) { setError(getErrorMessage(saveError, 'Could not save this item to the catalogue.')); } finally { setSaving(false); }
  };

  return <Modal open={open} onClose={onClose} title="Add a custom item" description="Add a product or service line and save it to your item catalogue for future invoices." size="lg" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="custom-item-form" loading={saving} leftIcon={<Plus className="h-4 w-4" />}>Save item & add to sale</Button></>}>
    <form id="custom-item-form" onSubmit={submit} className="space-y-5">
      <Alert variant="info" title="Catalogue item">This item will be saved with zero stock. Add stock later from Inventory if it is a physical product.</Alert>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Item / service name" required autoFocus placeholder="e.g. Installation and wiring labour" value={values.name} onChange={(event) => set('name', event.target.value)} containerClassName="sm:col-span-2" />
        <Textarea label="Description (optional)" placeholder="Specifications, service details, warranty…" value={values.description} onChange={(event) => set('description', event.target.value)} containerClassName="sm:col-span-2" />
        <Input label="HSN / SAC (optional)" placeholder="4–8 digits" maxLength={8} value={values.hsnCode} onChange={(event) => set('hsnCode', event.target.value.replace(/\D/g, ''))} />
        <Select label="Unit" value={values.unit} onChange={(event) => set('unit', event.target.value)} options={['PCS', 'NOS', 'BOX', 'PACK', 'MTR', 'KG', 'GM', 'LTR', 'SET', 'PAIR', 'DOZEN', 'ROLL', 'OTHER'].map((unit) => ({ value: unit, label: unit }))} />
        <Input label="Quantity" required type="number" min="0.01" step="any" value={values.quantity} onChange={(event) => set('quantity', Number(event.target.value))} />
        <Input label="Rate (₹)" required type="number" min="0" step="any" value={values.rate} onChange={(event) => set('rate', Number(event.target.value))} />
        <Input label="Discount (₹)" type="number" min="0" step="any" value={values.discount} onChange={(event) => set('discount', Number(event.target.value))} />
        <Select label="GST rate" value={values.gstRate} disabled={!gstEnabled} onChange={(event) => set('gstRate', Number(event.target.value))} options={[0, 0.25, 3, 5, 12, 18, 28].map((rate) => ({ value: rate, label: `${rate}% GST` }))} hint={!gstEnabled ? 'GST is disabled for this sale.' : 'You can change this per line after adding.'} />
      </div>
      {error && <Alert variant="danger" onClose={() => setError('')}>{error}</Alert>}
      <div className="flex items-center gap-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant"><PackagePlus className="h-4 w-4 text-light-primary dark:text-dark-primary" />You can edit quantity, rate, discount, and GST or remove the item from the sale at any time.</div>
    </form>
  </Modal>;
}
