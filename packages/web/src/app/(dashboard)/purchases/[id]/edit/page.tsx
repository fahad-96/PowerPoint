'use client';
import { useParams } from 'next/navigation';
import { TransactionForm } from '@/components/transaction-form';
export default function EditPurchasePage() { const { id } = useParams<{ id: string }>(); return <TransactionForm mode="purchase" id={id} />; }
