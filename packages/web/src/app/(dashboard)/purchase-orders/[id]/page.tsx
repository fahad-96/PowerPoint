'use client';

import { useParams } from 'next/navigation';
import { OrderDetail } from '@/components/order-detail';

export default function PurchaseOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <OrderDetail mode="purchase" id={id} />;
}
