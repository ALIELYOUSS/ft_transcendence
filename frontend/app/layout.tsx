import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { I18nProvider } from '@/lib/i18n/client';
import { getLanguage, getT } from '@/lib/i18n/server';
import './globals.css';
import 'leaflet/dist/leaflet.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: 'WeMeet',
    description: t('meta.description'),
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const language = await getLanguage();

  return (
    <html lang={language} className={inter.variable}>
      <body className="font-sans">
        <I18nProvider language={language}>{children}</I18nProvider>
      </body>
    </html>
  );
}
