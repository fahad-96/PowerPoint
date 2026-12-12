'use client';

import { useParams } from 'next/navigation';
import { OrderForm } from '@/components/order-form';

export default function EditPurchaseOrderPage() {
  const { id } = useParams<{ id: string }>();
  return <OrderForm mode="purchase" orderId={id} />;
}
