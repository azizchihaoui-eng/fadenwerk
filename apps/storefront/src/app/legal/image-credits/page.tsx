import type { Metadata } from 'next';
import Link from 'next/link';
import type { ImageCredit } from '@fadenwerk/shared';
import { cx } from '@/components/ui/Button';
import styles from '@/components/content/content.module.scss';

export const metadata: Metadata = { title: 'Image credits', alternates: { canonical: '/legal/image-credits' } };

// Rendered on request: the list comes from the API, which isn't running while the image is built.
export const dynamic = 'force-dynamic';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';

async function getCredits(): Promise<ImageCredit[]> {
  try {
    const res = await fetch(`${API_URL}/api/v1/credits`, { next: { revalidate: 3600 } });
    return res.ok ? ((await res.json()) as ImageCredit[]) : [];
  } catch {
    return [];
  }
}

export default async function ImageCreditsPage() {
  const credits = await getCredits();
  return (
    <div className={cx('container', styles.narrow)}>
      <h1 className={styles.title}>Image credits</h1>
      <p>
        Product photos are free stock photos from <a href="https://unsplash.com/?utm_source=fadenwerk&utm_medium=referral">Unsplash</a>, used
        under the <a href="https://unsplash.com/license">Unsplash License</a>, and from <a href="https://pixabay.com/">Pixabay</a>, under
        the <a href="https://pixabay.com/service/license-summary/">Pixabay Content License</a> (both free to use, including commercially;
        Pixabay photos are stored by the shop, as Pixabay asks). Thank you to the
        photographers. Products without a photo are shown as illustrations drawn for Fadenwerk.
      </p>
      {credits.length > 0 ? (
        <ul>
          {credits.map((c) => (
            <li key={c.page}>
              <Link href={`/p/${c.productSlug}`}>{c.product}</Link>: photo by <a href={c.photographerUrl}>{c.photographer}</a> (
              <a href={c.page}>original</a>, {c.license})
            </li>
          ))}
        </ul>
      ) : (
        <p>No photos are in use at the moment.</p>
      )}
    </div>
  );
}
