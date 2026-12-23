import type { Metadata } from 'next';
import { Page } from '@/components/Band';
import { Demo } from '@/components/Demo';

export const metadata: Metadata = { title: 'Demo', robots: { index: false } };
export default function DemoPage() {
  return (
    <Page word="Demo" color="var(--color-lime)" lead="Find the waste. Fix it. Prove it. Run the rest later.">
      <Demo />
    </Page>
  );
}
