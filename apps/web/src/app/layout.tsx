import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import './globals.css';
import './buttons.css';
import './lights.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Lights } from '@/components/Lights';
import { Offline } from '@/components/Offline';
import { Rims } from '@/components/Rims';
import { SiteNav } from '@/components/SiteNav';
export const metadata: Metadata = {
  title: { default: 'CarbonSense', template: '%s, CarbonSense' },
  description:
    'When people change code, computers test it. Then they test the very same files again. Find those repeats, stop them, and run what’s left when Virginia’s power is cleaner.',
  // What a chat shows when somebody shares a link. The picture is opengraph-image.jpg, a photo of the real first page.
  openGraph: { siteName: 'CarbonSense', type: 'website' },
  twitter: { card: 'summary_large_image' },
};
export const viewport: Viewport = { themeColor: '#0D1418' };
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      {/* Browser add-ons such as Grammarly write on these two tags before React starts. That is not our bug, so React needn't warn. */}
      <body suppressHydrationWarning>
        <Lights />
        <SiteNav />
        <Rims />
        <Offline />
        {children}
        <noscript>
          <p className="no-code">
            JavaScript is off in this browser. You can read the pages, but the tools and the lights need it.
          </p>
        </noscript>
      </body>
    </html>
  );
}
