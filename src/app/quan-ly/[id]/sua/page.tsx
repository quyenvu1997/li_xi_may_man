import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { CampaignForm } from '@/components/CampaignForm';
import { getOwned } from '@/lib/campaigns';
import { CFG } from '@/lib/config';
import { orNotFound, pageHost } from '@/lib/page';

export const metadata: Metadata = { title: 'Sửa cuộc' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const c = await orNotFound(getOwned(await pageHost(), (await params).id));
  if (c.status !== 'draft') redirect(`/quan-ly/${c.id}`);
  const { maxDenoms, maxBags, maxWishLength } = CFG;
  return <main className="wrap narrow"><CampaignForm initial={c} hostName={c.hostName} limits={{ maxDenoms, maxBags, maxWishLength }} /></main>;
}
