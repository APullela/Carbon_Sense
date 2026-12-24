import type { Metadata } from 'next';
import { Page } from '@/components/Band';
import { Demo } from '@/components/Demo';

export const metadata: Metadata = { title: 'Demo', robots: { index: false } };
export default function DemoPage() {
  return (
    <Page word="Demo" lead="Find the repeats. Stop them. Prove a fix. Run the rest later.">
      <Demo />
    </Page>
  );
}
