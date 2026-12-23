import type { Metadata } from 'next';
import { Page } from '@/components/Band';
import { HomeTool } from '@/components/HomeTool';
import { Segment } from '@/components/Segment';
export const metadata: Metadata = { title: 'At home' };
export default function Home() {
  return (
    <Page
      word="At home"
      color="var(--color-sun)"
      lead="Clean hours work for more than code. Pick a machine and see when to start it."
      top={
        <Segment
          items={[
            { name: 'Code', href: '/clean-hours' },
            { name: 'At home', href: '/home' },
          ]}
          at={1}
          label="What are you timing?"
        />
      }
    >
      <HomeTool />
    </Page>
  );
}
