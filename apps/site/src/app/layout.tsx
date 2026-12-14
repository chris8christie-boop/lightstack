import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

const site = process.env.NEXT_PUBLIC_SITE_URL;

export const metadata: Metadata = {
  title: { default: 'LightStack', template: '%s · LightStack' },
  description: 'Photo sharing for photographers.',
  ...(site ? { metadataBase: new URL(site) } : null),
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
