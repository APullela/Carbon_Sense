import type { Metadata } from 'next';
import { Page } from '@/components/Band';
import { Owner } from '@/components/Owner';
export const metadata: Metadata = {
  title: 'For the owner',
  description: 'Only for whoever runs this site.',
  robots: { index: false, follow: false },
};
export default function OwnerPage() {
  return (
    <Page word="Owner" lead="Only for whoever runs this site. Look at shared tickets before everybody can see them.">
      <Owner />
    </Page>
  );
}
