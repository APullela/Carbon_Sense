import type { Metadata } from 'next';
import { Page } from '@/components/Band';
import { CleanTool } from '@/components/CleanTool';
import { Segment } from '@/components/Segment';
export const metadata: Metadata = { title: 'Clean hours' };
export default function CleanHours() {
  return (
    <Page
      word="Clean hours"
      color="var(--color-lime)"
      lead="Some hours make cleaner power than others. Heavy jobs can wait for them."
      top={
        <Segment
          items={[
            { name: 'Code', href: '/clean-hours' },
            { name: 'At home', href: '/home' },
          ]}
          at={0}
          label="What are you timing?"
        />
      }
    >
      <CleanTool />
    </Page>
  );
}
