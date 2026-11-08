import type { Metadata, Viewport } from 'next';
import { Archivo, IBM_Plex_Mono, Instrument_Sans } from 'next/font/google';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { AccountProvider } from '@/components/account/AccountProvider';
import { CartDrawer } from '@/components/cart/CartDrawer';
import { CartProvider } from '@/components/cart/CartProvider';
import { Chrome } from '@/components/layout/Chrome';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { AnnouncerProvider } from '@/components/ui/Announcer';
import { WishlistProvider } from '@/components/wishlist/WishlistProvider';
import { getCategories, getSessionUser } from '@/lib/api';
import { DEPARTMENT_COOKIE, isDepartment, SITE_NAME, SITE_URL } from '@/lib/site';
import './globals.scss';

// Self-hosted at build time by next/font: no request to Google from the visitor, no layout shift.
const display = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-display-family', display: 'swap' });
const ui = Instrument_Sans({ subsets: ['latin'], variable: '--font-ui-family', display: 'swap' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-mono-family', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME}: clothing, shoes and accessories`, template: `%s · ${SITE_NAME}` },
  description:
    'Workwear, tailoring, outdoor and everyday essentials for women and men. Free delivery from €60 and 30-day free returns.',
  applicationName: SITE_NAME,
  openGraph: { siteName: SITE_NAME, type: 'website', locale: 'en_GB' },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: '#13141a',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [women, men, cookieStore, user] = await Promise.all([getCategories('women'), getCategories('men'), cookies(), getSessionUser()]);
  const saved = cookieStore.get(DEPARTMENT_COOKIE)?.value;

  return (
    <html lang="en" className={`${display.variable} ${ui.variable} ${mono.variable}`}>
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <AnnouncerProvider>
          <AccountProvider initialUser={user}>
            <WishlistProvider>
              <CartProvider>
                <Chrome
                  header={<Header categories={{ women, men }} initialDepartment={isDepartment(saved) ? saved : 'women'} />}
                  footer={<Footer />}
                >
                  {children}
                </Chrome>
                <CartDrawer />
              </CartProvider>
            </WishlistProvider>
          </AccountProvider>
        </AnnouncerProvider>
      </body>
    </html>
  );
}
