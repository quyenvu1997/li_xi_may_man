import { runAction } from '@/lib/campaigns';
import { body, route } from '@/lib/http';
import { requireHost } from '@/lib/session';

export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  runAction(await requireHost(), (await params).id, await body(req)));
