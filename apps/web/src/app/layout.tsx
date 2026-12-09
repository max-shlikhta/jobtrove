import type { Metadata, Viewport } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { AppearWatch } from '@/components/appear-watch';
import type { ReactNode } from 'react';
import { PwaSupport } from '@/components/pwa-support';
import { LOCALE_OPTIONS } from '@/i18n/locales';
import { LocalesProvider } from '@/lib/locale';
import { THEME_SCRIPT } from '@/lib/theme';
import './globals.css';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: { default: 'Jobtrove', template: '%s · Jobtrove' },
  description: (await getTranslations('app'))('description'),
  applicationName: 'Jobtrove',
  appleWebApp: { capable: true, title: 'Jobtrove', statusBarStyle: 'default' },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '16x16 32x32' },
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: { url: '/apple-touch-icon.png', sizes: '180x180' },
  },
  robots: { index: false, follow: false },
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f4f3ef' },
    { media: '(prefers-color-scheme: dark)', color: '#111113' },
  ],
};

// The page comes in the request's language (i18n/request.ts) with all its messages, since the
// pages draw in the browser.
const RootLayout = async ({ children }: { children: ReactNode }) => (
  <html lang={await getLocale()} suppressHydrationWarning>
    <head>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
    </head>
    <body className="min-h-dvh antialiased">
      <NextIntlClientProvider>
        <LocalesProvider options={LOCALE_OPTIONS}>
          {children}
          <PwaSupport />
          <AppearWatch />
        </LocalesProvider>
      </NextIntlClientProvider>
    </body>
  </html>
);

export default RootLayout;
