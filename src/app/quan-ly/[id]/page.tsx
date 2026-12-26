import type { Metadata } from 'next';
import { CampaignView } from '@/components/CampaignView';
import { getUpdates } from '@/lib/campaigns';
import { CFG } from '@/lib/config';
import { orNotFound, pageHost } from '@/lib/page';

export const metadata: Metadata = { title: 'Chi tiết cuộc' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const data = await orNotFound(getUpdates(await pageHost(), (await params).id));
  const { maxDenoms, maxBags, maxWishLength, retentionDays } = CFG;
  return <main className="wrap"><CampaignView initial={data} limits={{ maxDenoms, maxBags, maxWishLength }} retentionDays={retentionDays} /></main>;
}
