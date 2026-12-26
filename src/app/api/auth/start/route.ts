import { cookies } from 'next/headers';
import { startLogin } from '@/lib/auth';
import { body, route } from '@/lib/http';
import { cookieOptions, LOGIN } from '@/lib/session';

export const POST = route(async (req: Request) => {
  const { loginId, ...result } = await startLogin((await body(req)).phone);
  // Mã chỉ dùng được trên trình duyệt giữ cookie này (ZL-04).
  (await cookies()).set(LOGIN, loginId, cookieOptions(30 * 60));
  return { ...result, botUrl: process.env.ZALO_BOT_URL || null };
});
