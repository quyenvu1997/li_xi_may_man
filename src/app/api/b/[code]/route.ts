import { cookies } from 'next/headers';
import { getPublicState } from '@/lib/campaigns';
import { route } from '@/lib/http';
import { BROWSER, currentHost } from '@/lib/session';

export const GET = route(async (_req: Request, { params }: { params: Promise<{ code: string }> }) =>
  getPublicState((await params).code, (await cookies()).get(BROWSER)?.value, await currentHost()));
