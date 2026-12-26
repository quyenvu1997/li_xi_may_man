import type { Metadata } from 'next';
import { CampaignList } from '@/components/CampaignList';
import { listCampaigns } from '@/lib/campaigns';
import { pageHost } from '@/lib/page';

export const metadata: Metadata = { title: 'Cuộc bốc thăm của bạn' };

export default async function Page() {
  return <main className="wrap stack"><CampaignList items={await listCampaigns(await pageHost())} /></main>;
}
