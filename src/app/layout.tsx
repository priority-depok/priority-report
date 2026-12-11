import type { Metadata, Viewport } from 'next';
import { Inter, Libre_Baskerville } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/components/ThemeProvider';
import { PortalProvider } from '@/components/PortalProvider';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const baskerville = Libre_Baskerville({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-baskerville',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Priority — Progress & Konsultasi Siswa',
  description: 'Sistem monitoring progress siswa, konsultasi PTN & Sekdin, dan Action Plan.',
  manifest: '/manifest.webmanifest',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#F2F5F9',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${inter.variable} ${baskerville.variable}`}>
      <body className="relative z-10 min-h-[100dvh]">
        <ThemeProvider>
          <PortalProvider>{children}</PortalProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}