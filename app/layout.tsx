import type { Metadata, Viewport } from 'next';
import { Poppins } from 'next/font/google';
import './globals.css';
import Shell from '@/components/Shell';
import { SessionProvider } from '@/lib/session';
import { THEME_SCRIPT } from '@/lib/theme-script';

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-poppins' });

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f4f5ef' },
    { media: '(prefers-color-scheme: dark)', color: '#07080f' },
  ],
};

export const metadata: Metadata = {
  title: 'Mambanda Delivery — Carrier portal',
  description: 'Jobs, riders, tariffs and money for delivery companies working with Mambanda Market.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${poppins.variable} h-full`} data-theme="dark" suppressHydrationWarning>
      <head>
        {/* Light or dark before the first paint (lib/theme.ts). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col lg:flex-row bg-bg text-ink font-sans overflow-x-hidden">
        <SessionProvider>
          <Shell>{children}</Shell>
        </SessionProvider>
      </body>
    </html>
  );
}
