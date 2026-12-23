import type { Metadata } from 'next';
import { Page } from '@/components/Band';
import { Scanner } from '@/components/Scanner';
export const metadata: Metadata = { title: 'Scan' };
export default function Scan() {
  return (
    <Page word="Scan" color="brick" lead="Your files stay on this computer. The scanner runs here, in your browser.">
      <Scanner />
    </Page>
  );
}
