import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cx } from '@/components/ui/Button';
import styles from '@/components/content/content.module.scss';

const PAGES = {
  imprint: {
    title: 'Imprint',
    body: [
      'Fadenwerk is a fictional fashion brand, built as a portfolio project to show a complete online shop: storefront, live support and back office.',
      'There is no company behind it, nothing is sold and no goods are shipped. All products, customers, orders and reviews are generated demo data.',
      'Project and contact: Aziz Arrahmen Chihaoui, junior full-stack developer.',
    ],
  },
  privacy: {
    title: 'Privacy',
    body: [
      'This demo stores as little as possible.',
      'Your bag is identified by a random id in a cookie that only this site can read (fw_cart, 30 days). Your chosen department is remembered in a cookie (fw_dept, 1 year). Your wishlist stays in your browser’s local storage on this device.',
      'Fonts are served from this site, not from a third party. There are no analytics or advertising trackers.',
    ],
  },
  terms: {
    title: 'Terms',
    body: [
      'Fadenwerk is a demonstration shop. Orders placed here are test orders: no payment is taken and nothing is delivered.',
      'Prices include VAT for illustration. Free delivery from €60 and free returns within 30 days describe how the demo shop works, not a real offer.',
    ],
  },
} as const;

type Slug = keyof typeof PAGES;
const isSlug = (s: string): s is Slug => s in PAGES;

export function generateStaticParams() {
  return Object.keys(PAGES).map((page) => ({ page }));
}

export async function generateMetadata({ params }: { params: Promise<{ page: string }> }): Promise<Metadata> {
  const { page } = await params;
  return isSlug(page) ? { title: PAGES[page].title, alternates: { canonical: `/legal/${page}` } } : {};
}

export default async function LegalPage({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  if (!isSlug(page)) notFound();
  const content = PAGES[page];
  return (
    <div className={cx('container', styles.narrow)}>
      <h1 className={styles.title}>{content.title}</h1>
      {content.body.map((p) => (
        <p key={p}>{p}</p>
      ))}
    </div>
  );
}
