import type { Metadata } from 'next';
import { Page } from '@/components/Band';
import { Demo } from '@/components/Demo';

export const metadata: Metadata = {
  title: 'Demo',
  description:
    'Find the repeats, stop them, prove a fix, and run the rest later. It works without the internet once it has opened.',
  robots: { index: false },
};
export default function DemoPage() {
  return (
    <Page word="Demo" lead="Find the repeats. Stop them. Prove a fix. Run the rest later.">
      <Demo />
    </Page>
  );
}
