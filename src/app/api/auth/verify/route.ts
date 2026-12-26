import { cookies } from 'next/headers';
import { verifyLogin } from '@/lib/auth';
import { body, route } from '@/lib/http';
import { LOGIN, signIn } from '@/lib/session';

export const POST = route(async (req: Request) => {
  const { code } = await body(req);
  await signIn(await verifyLogin((await cookies()).get(LOGIN)?.value, code));
});
