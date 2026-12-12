'use client';

import { useParams } from 'next/navigation';
import { OrderForm } from '@/components/order-form';

export default function EditSalesOrderPage() {
  const { id } = useParams<{ id: string }>();
  return <OrderForm mode="sale" orderId={id} />;
}
