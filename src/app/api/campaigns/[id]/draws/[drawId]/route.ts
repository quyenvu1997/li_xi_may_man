import { setDelivered } from '@/lib/campaigns';
import { body, route } from '@/lib/http';
import { requireHost } from '@/lib/session';

export const PATCH = route(async (req: Request, { params }: { params: Promise<{ id: string; drawId: string }> }) => {
  const { id, drawId } = await params;
  await setDelivered(await requireHost(), id, drawId, (await body(req)).delivered);
});
