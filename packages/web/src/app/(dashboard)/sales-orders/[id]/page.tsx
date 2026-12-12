'use client';

import { useParams } from 'next/navigation';
import { OrderDetail } from '@/components/order-detail';

export default function SalesOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <OrderDetail mode="sale" id={id} />;
}
