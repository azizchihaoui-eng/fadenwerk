'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { ChatWidget } from '@/components/chat/ChatWidget';
import { CheckoutHeader } from '@/components/checkout/CheckoutHeader';

/**
 * Checkout gets a minimal header and no footer, so nothing distracts from finishing the order.
 * Everywhere else renders the full shop header and footer.
 */
export function Chrome({ header, footer, children }: { header: ReactNode; footer: ReactNode; children: ReactNode }) {
  const checkout = usePathname().startsWith('/checkout');
  return (
    <>
      {checkout ? <CheckoutHeader /> : header}
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      {checkout ? null : footer}
      <ChatWidget />
    </>
  );
}
