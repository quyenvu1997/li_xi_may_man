import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { Participant } from '@/components/Participant';
import { getPublicState } from '@/lib/campaigns';
import { CFG } from '@/lib/config';
import { BROWSER, currentHost } from '@/lib/session';

type Props = { params: Promise<{ code: string }> };
const load = cache(async (code: string) => getPublicState(code, (await cookies()).get(BROWSER)?.value, await currentHost()));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { campaign } = await load((await params).code);
  const title = campaign ? campaign.name : 'Bốc thăm lì xì';
  const description = campaign ? `${campaign.hostName} mời bạn bốc lì xì. Mở link, nhập tên và bốc một bao.` : 'Mở link để bốc lì xì.';
  return {
    title, description, robots: { index: false },
    openGraph: { title, description, images: [{ url: '/og.png', width: 1200, height: 630 }], locale: 'vi_VN', type: 'website' },
    twitter: { card: 'summary_large_image' },
  };
}

export default async function Page({ params }: Props) {
  const { code } = await params;
  return <main className="stage"><Participant code={code} initial={await load(code)} retentionDays={CFG.retentionDays} /></main>;
}
