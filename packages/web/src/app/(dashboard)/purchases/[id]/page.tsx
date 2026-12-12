'use client';
import { useParams } from 'next/navigation';
import { TransactionDetail } from '@/components/transaction-detail';
export default function PurchaseDetailPage() { const { id } = useParams<{ id: string }>(); return <TransactionDetail mode="purchase" id={id} />; }
