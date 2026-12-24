import type { Metadata } from 'next';
import { Demo } from '@/components/Demo';

export const metadata: Metadata = {
  title: 'Demo',
  description: 'The whole idea in seven pictures and 90 seconds. It works without the internet once it has opened.',
  robots: { index: false },
};
export default function DemoPage() {
  return <Demo />;
}
