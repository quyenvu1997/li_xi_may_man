import { deleteCampaign, editDraft, getUpdates } from '@/lib/campaigns';
import { body, route } from '@/lib/http';
import { requireHost } from '@/lib/session';

type Ctx = { params: Promise<{ id: string }> };

export const GET = route(async (req: Request, { params }: Ctx) => {
  const since = Number(new URL(req.url).searchParams.get('since'));
  return getUpdates(await requireHost(), (await params).id, since > 0 && Number.isSafeInteger(since) ? since : undefined);
});
export const PUT = route(async (req: Request, { params }: Ctx) => {
  await editDraft(await requireHost(), (await params).id, await body(req));
});
export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  await deleteCampaign(await requireHost(), (await params).id);
});
