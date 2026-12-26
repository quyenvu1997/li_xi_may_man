import { botReply } from '@/lib/auth';
import { simulateBot } from '@/lib/config';
import { AppError, body, route } from '@/lib/http';

/** Chỉ có khi chạy thử trên máy và chưa cấu hình bot thật. */
export const POST = route(async (req: Request) => {
  if (!simulateBot()) throw new AppError(404, 'Not found');
  const { text, as } = await body(req);
  return { reply: await botReply(`thu-${String(as ?? 'a').replace(/\W/g, '')}`, 'Chủ trì thử', String(text ?? ''), crypto.randomUUID()) };
});
