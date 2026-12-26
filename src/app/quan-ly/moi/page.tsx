import type { Metadata } from 'next';
import { CampaignForm } from '@/components/CampaignForm';
import { hostName } from '@/lib/auth';
import { CFG } from '@/lib/config';
import { pageHost } from '@/lib/page';

export const metadata: Metadata = { title: 'Tạo cuộc mới' };

export default async function Page() {
  const name = await hostName(await pageHost());
  const { maxDenoms, maxBags, maxWishLength } = CFG;
  return <main className="wrap narrow"><CampaignForm hostName={name} limits={{ maxDenoms, maxBags, maxWishLength }} /></main>;
}
