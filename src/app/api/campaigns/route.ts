import { createCampaign } from '@/lib/campaigns';
import { body, route } from '@/lib/http';
import { requireHost } from '@/lib/session';

export const POST = route(async (req: Request) => ({ id: await createCampaign(await requireHost(), await body(req)) }));
