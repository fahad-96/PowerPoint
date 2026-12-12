'use client';
import { useParams } from 'next/navigation';
import { TransactionForm } from '@/components/transaction-form';
export default function EditSalePage() { const { id } = useParams<{ id: string }>(); return <TransactionForm mode="sale" id={id} />; }
