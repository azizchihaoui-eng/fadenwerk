import type { Metadata } from 'next';
import { WishlistPage } from '@/components/wishlist/WishlistPage';

export const metadata: Metadata = { title: 'Wishlist', robots: { index: false } };

export default function Wishlist() {
  return <WishlistPage />;
}
