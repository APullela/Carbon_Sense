import type { Metadata } from 'next';
import { Page } from '@/components/Band';
import { Owner } from '@/components/Owner';
export const metadata: Metadata = {
  title: 'Shared tickets',
  description: 'Only for whoever runs this site.',
  robots: { index: false, follow: false },
};
export default function OwnerPage() {
  return (
    <Page>
      <h1 className="plainhead">Shared tickets</h1>
      <p>Only for whoever runs this site. Look at shared tickets before everybody can see them.</p>
      <Owner />
    </Page>
  );
}
