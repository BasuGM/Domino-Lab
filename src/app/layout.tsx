import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { sitePath } from '@/lib/paths';
import './globals.css';

const newsreader = localFont({
  src: [
    { path: './fonts/newsreader-500.woff2', weight: '500', style: 'normal' },
    { path: './fonts/newsreader-500-ext.woff2', weight: '500', style: 'normal' },
  ],
  variable: '--newsreader',
  display: 'swap',
  preload: true,
});

const inter = localFont({
  src: [
    { path: './fonts/inter-var.woff2', weight: '300 900', style: 'normal' },
    { path: './fonts/inter-var-ext.woff2', weight: '300 900', style: 'normal' },
  ],
  variable: '--inter',
  display: 'swap',
  preload: true,
});

export const metadata: Metadata = {
  title: 'DominoLab — One little push. A spectacular mess.',
  description:
    'An interactive 3D domino physics playground. Topple a rainbow spiral, draw your own path, pick your colours, and remix twelve arrangements.',
  icons: {
    icon: sitePath('/assets/dominolab.svg'),
    shortcut: sitePath('/assets/dominolab.svg'),
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#f5f5f5',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${newsreader.variable} ${inter.variable}`}>
      <body>{children}</body>
    </html>
  );
}
