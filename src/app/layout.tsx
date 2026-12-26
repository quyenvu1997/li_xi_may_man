import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, Paytone_One } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const text = Be_Vietnam_Pro({ subsets: ['vietnamese', 'latin'], weight: ['400', '500', '600', '700'], variable: '--font-text' });
const display = Paytone_One({ subsets: ['vietnamese', 'latin'], weight: '400', variable: '--font-display' });

const site =
  process.env.APP_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: 'Lì Xì May Mắn', template: '%s · Lì Xì May Mắn' },
  description: 'Tạo cuộc bốc thăm lì xì, chia sẻ một link hoặc mã QR cho cả nhà cùng bốc.',
};
export const viewport: Viewport = { themeColor: '#8f0f1c', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" className={`${text.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
