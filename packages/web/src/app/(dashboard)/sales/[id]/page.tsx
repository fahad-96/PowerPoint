'use client';
import { useParams } from 'next/navigation';
import { TransactionDetail } from '@/components/transaction-detail';
export default function SaleDetailPage() { const { id } = useParams<{ id: string }>(); return <TransactionDetail mode="sale" id={id} />; }
