import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ProductCard as Card } from '@fadenwerk/shared';
import { AccountProvider } from '@/components/account/AccountProvider';
import { ProductCard } from '@/components/product/ProductCard';
import { AnnouncerProvider } from '@/components/ui/Announcer';
import { Price } from '@/components/ui/Price';
import { Stars } from '@/components/ui/Stars';
import { WishlistProvider } from '@/components/wishlist/WishlistProvider';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

const product: Card = {
  id: 1,
  slug: 'washed-linen-shirt-women',
  name: 'Washed linen shirt',
  department: 'women',
  category: 'shirts',
  line: 'atelier',
  price: 5900,
  compareAt: 7900,
  discountPercent: 25,
  colours: [
    { slug: 'oat', name: 'Oat', hex: '#d9cfbe' },
    { slug: 'navy', name: 'Navy', hex: '#2b3350' },
  ],
  isNew: false,
  stock: { level: 'low', left: 2 },
  image: null,
};

const wrap = (ui: ReactNode) =>
  render(
    <AnnouncerProvider>
      <AccountProvider initialUser={null}>
        <WishlistProvider>{ui}</WishlistProvider>
      </AccountProvider>
    </AnnouncerProvider>,
  );

describe('Price', () => {
  it('shows a sale price with the original price struck through and a text alternative', () => {
    render(<Price price={5900} compareAt={7900} discountPercent={25} />);
    const p = screen.getByText('€59.00').closest('p')!;
    expect(p).toHaveTextContent('Sale price €59.00, was €79.00');
    expect(screen.getByText('€79.00').tagName).toBe('S');
  });

  it('shows only the price when not on sale', () => {
    render(<Price price={5900} />);
    expect(screen.getByText('€59.00').closest('p')).toHaveTextContent(/^€59\.00$/);
  });
});

describe('Stars', () => {
  it('describes the rating for screen readers', () => {
    render(<Stars rating={4.25} />);
    expect(screen.getByRole('img', { name: '4.3 out of 5 stars' })).toBeInTheDocument();
  });
});

describe('ProductCard', () => {
  it('links the name to the product page and shows low stock', () => {
    wrap(<ProductCard product={product} />);
    expect(screen.getByRole('link', { name: 'Washed linen shirt' })).toHaveAttribute('href', '/p/washed-linen-shirt-women');
    expect(screen.getByText('2 left')).toBeInTheDocument();
    expect(screen.getByText(/2 colours/)).toBeInTheDocument();
  });

  it('toggles the wishlist with a labelled, pressed-state button and remembers it', async () => {
    localStorage.clear();
    wrap(<ProductCard product={product} />);
    const heart = await screen.findByRole('button', { name: 'Save Washed linen shirt to wishlist' });
    expect(heart).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(heart);
    expect(screen.getByRole('button', { name: 'Remove Washed linen shirt from wishlist' })).toHaveAttribute('aria-pressed', 'true');
    expect(JSON.parse(localStorage.getItem('fw_wishlist_v1')!)[0].slug).toBe('washed-linen-shirt-women');
  });
});
