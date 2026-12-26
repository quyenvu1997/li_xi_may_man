import { deleteExpiredLogins } from '@/lib/auth';
import { purgeOld } from '@/lib/campaigns';
import { safeEqual } from '@/lib/crypto';
import { AppError, route } from '@/lib/http';

export const maxDuration = 60;

export const GET = route(async (req: Request) => {
  const s = process.env.CRON_SECRET;
  if (!s || !safeEqual(req.headers.get('authorization') ?? '', `Bearer ${s}`)) throw new AppError(403, 'Unauthorized');
  await deleteExpiredLogins();
  return { purged: await purgeOld() };
});
