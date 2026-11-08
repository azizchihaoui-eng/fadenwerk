import Link from 'next/link';
import { NewsletterForm } from '@/components/forms/NewsletterForm';
import { ChatIcon, ReturnIcon, TruckIcon } from '@/components/ui/icons';
import { PAYMENT_METHODS } from '@/lib/site';
import styles from './footer.module.scss';

const COLUMNS = [
  {
    title: 'Shop',
    links: [
      { label: 'Women', href: '/women' },
      { label: 'Men', href: '/men' },
      { label: 'New in', href: '/women/all?sort=newest' },
      { label: 'Sale', href: '/women/all?sale=true' },
    ],
  },
  {
    title: 'Help',
    links: [
      { label: 'Delivery', href: '/help#delivery' },
      { label: 'Returns', href: '/help#returns' },
      { label: 'Size guide', href: '/help#sizes' },
      { label: 'Contact us', href: '/help#contact' },
    ],
  },
  {
    title: 'Fadenwerk',
    links: [
      { label: 'Our lines', href: '/help#lines' },
      { label: 'Wishlist', href: '/wishlist' },
      { label: 'Your bag', href: '/cart' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Imprint', href: '/legal/imprint' },
      { label: 'Privacy', href: '/legal/privacy' },
      { label: 'Terms', href: '/legal/terms' },
      { label: 'Image credits', href: '/legal/image-credits' },
    ],
  },
];

export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.service}>
        <div className={`container ${styles.serviceInner}`}>
          <p>
            <TruckIcon size={22} />
            <span>
              <strong>Free delivery from €60</strong>
              2–4 working days in Germany
            </span>
          </p>
          <p>
            <ReturnIcon size={22} />
            <span>
              <strong>30-day free returns</strong>
              Start a return from your order page
            </span>
          </p>
          <p>
            <ChatIcon size={22} />
            <span>
              <strong>Real people in the chat</strong>
              Mon–Sat, 8:00–20:00
            </span>
          </p>
        </div>
      </div>

      <div className={`container ${styles.main}`}>
        <div className={styles.brand}>
          <p className={styles.wordmark}>Fadenwerk</p>
          <p className={styles.tagline}>Made like a workshop, shown like a lookbook.</p>
          <NewsletterForm />
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title} className={styles.column}>
            <h2>{col.title}</h2>
            <ul role="list">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className={`container ${styles.bottom}`}>
        <p>
          <span className="care-label">Demo shop</span> Fadenwerk is a fictional brand built as a portfolio project. Products,
          customers and orders are invented; payments are test-only.
        </p>
        <div className={styles.payment}>
          <p id="footer-payment">We accept</p>
          <ul aria-labelledby="footer-payment">
            {PAYMENT_METHODS.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
        <p>© {new Date().getFullYear()} Fadenwerk</p>
      </div>
    </footer>
  );
}
