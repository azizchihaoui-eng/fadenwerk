import type { Metadata } from 'next';
import type { Address } from '@fadenwerk/shared';
import { CheckoutFlow } from '@/components/checkout/CheckoutFlow';
import { getMyAddresses, getSessionUser } from '@/lib/api';

export const metadata: Metadata = { title: 'Checkout', robots: { index: false, follow: false } };

export default async function CheckoutPage() {
  const user = await getSessionUser();
  const addresses: Address[] = user ? ((await getMyAddresses().catch(() => [])) ?? []) : [];
  return (
    <div className="container">
      <CheckoutFlow user={user} addresses={addresses} />
    </div>
  );
}
