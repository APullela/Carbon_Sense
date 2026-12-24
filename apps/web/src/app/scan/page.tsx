import type { Metadata } from 'next';
import { Page } from '@/components/Band';
import { Scanner } from '@/components/Scanner';
export const metadata: Metadata = {
  title: 'Scan',
  description: 'Find code that does more work than it needs to. The files stay on your computer.',
};
export default function Scan() {
  return (
    <Page word="Scan" lead="Your files stay on this computer. The scanner runs here, in your browser.">
      <Scanner />
    </Page>
  );
}
