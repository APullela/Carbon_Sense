import '@fontsource-variable/atkinson-hyperlegible-next';
import '@fontsource-variable/atkinson-hyperlegible-mono';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { FIRST } from '@/ride/first';
import { Offline } from '@/components/Offline';
import { Rim } from '@/components/Rim';
import { SiteNav } from '@/components/SiteNav';
export const metadata: Metadata = {
  title: { default: 'CarbonSense', template: '%s, CarbonSense' },
  description:
    'When people change code, computers test it. Then they test the very same files again. Find those repeats, stop them, and run what’s left when Virginia’s power is cleaner.',
  // What a chat shows when somebody shares a link. The picture is opengraph-image.jpg, a photo of the real first page.
  openGraph: { siteName: 'CarbonSense', type: 'website' },
  twitter: { card: 'summary_large_image' },
};
export const viewport: Viewport = { themeColor: '#070B2B' };
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      {/* Browser add-ons such as Grammarly write on these two tags before React starts. That is not our bug, so React needn't warn. */}
      <body suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: FIRST }} />
        <div
          className="ride-first"
          id="first"
          aria-hidden="true"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: '' }}
        />
        <script
          dangerouslySetInnerHTML={{ __html: "window.__first&&window.__first(document.getElementById('first'))" }}
        />
        <SiteNav />
        <Offline />
        <Rim />
        {children}
      </body>
    </html>
  );
}
