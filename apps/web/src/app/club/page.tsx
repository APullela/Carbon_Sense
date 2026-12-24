import type { Metadata } from 'next';
import { Page } from '@/components/Band';
import { Club } from '@/components/Club';

export const metadata: Metadata = {
  title: 'Clubs',
  description: 'Prove fixes together and watch them add up. No accounts, no names, no ranking.',
};
export default function Clubs() {
  return (
    <Page word="Clubs" lead="Prove fixes together and watch them add up. No accounts, no names, no ranking.">
      <Club />
    </Page>
  );
}
