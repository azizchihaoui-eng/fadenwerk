import type { Metadata } from 'next';
import { formatPrice, FREE_SHIPPING_THRESHOLD_CENTS, RETURN_WINDOW_DAYS, STANDARD_SHIPPING_CENTS } from '@fadenwerk/shared';
import { cx } from '@/components/ui/Button';
import { OpenChatButton } from '@/components/chat/OpenChatButton';
import { ContactForm } from '@/components/forms/ContactForm';
import { LINES } from '@/lib/site';
import styles from '@/components/content/content.module.scss';

export const metadata: Metadata = {
  title: 'Help: delivery, returns and sizes',
  description: `Delivery in 2–4 working days, free from ${formatPrice(FREE_SHIPPING_THRESHOLD_CENTS)}. Free returns within ${RETURN_WINDOW_DAYS} days.`,
  alternates: { canonical: '/help' },
};

const SECTIONS = [
  { id: 'delivery', label: 'Delivery' },
  { id: 'returns', label: 'Returns' },
  { id: 'sizes', label: 'Sizes' },
  { id: 'lines', label: 'Our lines' },
  { id: 'contact', label: 'Contact' },
];

export default function HelpPage() {
  return (
    <div className={cx('container', styles.page)}>
      <div className={styles.toc}>
        <h1 className={styles.title}>Help</h1>
        <nav aria-label="On this page" style={{ marginTop: 20 }}>
          <ul role="list">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>{s.label}</a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className={styles.prose}>
        <section id="delivery" aria-labelledby="delivery-title">
          <h2 id="delivery-title">Delivery</h2>
          <p>We ship to Germany from our warehouse in Hamburg.</p>
          <table>
            <thead>
              <tr>
                <th scope="col">Order value</th>
                <th scope="col">Cost</th>
                <th scope="col">Arrives in</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Under {formatPrice(FREE_SHIPPING_THRESHOLD_CENTS)}</td>
                <td>{formatPrice(STANDARD_SHIPPING_CENTS)}</td>
                <td>2–4 working days</td>
              </tr>
              <tr>
                <td>{formatPrice(FREE_SHIPPING_THRESHOLD_CENTS)} and more</td>
                <td>Free</td>
                <td>2–4 working days</td>
              </tr>
            </tbody>
          </table>
          <p>Orders placed by 2 pm on a working day leave the warehouse the same day. You get a tracking link by email.</p>
        </section>

        <section id="returns" aria-labelledby="returns-title">
          <h2 id="returns-title">Returns</h2>
          <p>
            Returns are free within {RETURN_WINDOW_DAYS} days of delivery. You can return single items from an order; the rest stays
            yours.
          </p>
          <ol>
            <li>Go to your account, open the order and choose “Start a return”.</li>
            <li>Pick the items and tell us why. This helps us fix fit problems.</li>
            <li>Pack the items unworn, with labels, and drop the parcel off with the free label.</li>
            <li>We check the return within 3 working days and refund the original payment method.</li>
          </ol>
          <p className={styles.notice}>Online returns open in the next release of this demo shop.</p>
        </section>

        <section id="sizes" aria-labelledby="sizes-title">
          <h2 id="sizes-title">Sizes</h2>
          <p>
            Every product page has a size guide with body measurements in centimetres. Our cuts are relaxed: if you are between two
            sizes, most people take the smaller one. Shoes use EU sizes; measure your foot length and compare it with the table on
            the product page.
          </p>
        </section>

        <section id="lines" aria-labelledby="lines-title">
          <h2 id="lines-title">Our lines</h2>
          <ul>
            {LINES.map((l) => (
              <li key={l.slug}>
                <strong>{l.name}</strong>: {l.note}
              </li>
            ))}
          </ul>
        </section>

        <section id="contact" aria-labelledby="contact-title">
          <h2 id="contact-title">Contact</h2>
          <p>
            The quickest way to reach us is the live chat: Monday to Saturday, 8:00–20:00, usually within minutes. Or write to us below and
            we answer within one working day. Include your order number if your question is about an order.
          </p>
          <div>
            <OpenChatButton />
          </div>
          <ContactForm />
          <p className={styles.notice}>
            Fadenwerk is a portfolio project: messages are stored and chats are answered from this project’s back office, not by a real support team.
          </p>
        </section>
      </div>
    </div>
  );
}
