import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import '@fontsource/special-gothic-expanded-one';
import './globals.css';
import './buttons.css';
import './lights.css';
import './road.css';
import './inner.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { preload } from 'react-dom';
import { Arrive } from '@/components/Arrive';
import { Ground } from '@/components/Ground';
import { Lights } from '@/components/Lights';
import { MeetingSign } from '@/components/MeetingSign';
import { Offline } from '@/components/Offline';
import { Rest } from '@/components/Rest';
import { SiteNav } from '@/components/SiteNav';
import { Translated } from '@/components/Translated';
export const metadata: Metadata = {
  title: { default: 'CarbonSense', template: '%s, CarbonSense' },
  description:
    'When people change code, computers test it. Then they test the very same files again. Find those repeats, stop them, and run what’s left when Virginia’s power is cleaner.',
  // What a chat shows when somebody shares a link. The picture is opengraph-image.jpg, a photo of the real first page.
  openGraph: { siteName: 'CarbonSense', type: 'website' },
  twitter: { card: 'summary_large_image' },
};
export const viewport: Viewport = { themeColor: '#0D1418' };
/** The letters every page starts with. The style sheet would only ask for them once it has arrived itself. */
const LETTERS = new URL('@fontsource-variable/geist/files/geist-latin-wght-normal.woff2', import.meta.url).toString();
const EARLY = `if(/^\\/(clean-hours|home)$/.test(location.pathname)){window.early=fetch('/api/grid');window.early.catch(function(){})}`;
export default function Layout({ children }: { children: ReactNode }) {
  preload(LETTERS, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  return (
    <html lang="en" suppressHydrationWarning>
      {/* Browser add-ons such as Grammarly write on these two tags before React starts. That is not our bug, so React needn't warn. */}
      <body suppressHydrationWarning>
        {/* These two pages begin with the forecast, so it is asked for before our code has arrived. `refresh()` takes the answer. */}
        <script dangerouslySetInnerHTML={{ __html: EARLY }} />
        <Translated />
        <Ground />
        <Lights />
        <SiteNav />
        <Rest />
        <Offline />
        {children}
        <Arrive />
        <MeetingSign />
        <noscript>
          <p className="no-code">
            JavaScript is off in this browser. You can read the pages, but the tools and the lights need it.
          </p>
        </noscript>
      </body>
    </html>
  );
}
