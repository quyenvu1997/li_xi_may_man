import 'server-only';
import { cookies } from 'next/headers';
import { CFG, DAY } from './config';
import { hmac, safeEqual } from './crypto';
import { AppError } from './http';

const SESSION = 'lx_session';
export const LOGIN = 'lx_login';
export const BROWSER = 'lx_browser';

export const cookieOptions = (maxAgeSeconds: number) => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.VERCEL === '1',
  path: '/',
  maxAge: maxAgeSeconds,
});

export async function signIn(phone: string) {
  const payload = `${phone}.${Date.now() + CFG.sessionDays * DAY}`;
  const jar = await cookies();
  jar.set(SESSION, `${payload}.${hmac(`session:${payload}`)}`, cookieOptions((CFG.sessionDays * DAY) / 1000));
  jar.delete(LOGIN);
}

export async function signOut() {
  (await cookies()).delete(SESSION);
}

/** Số điện thoại của chủ trì đang đăng nhập, hoặc null. */
export async function currentHost(): Promise<string | null> {
  const [phone, exp, sig] = ((await cookies()).get(SESSION)?.value ?? '').split('.');
  if (!phone || !exp || !sig || Number(exp) < Date.now()) return null;
  return safeEqual(sig, hmac(`session:${phone}.${exp}`)) ? phone : null;
}

export async function requireHost(): Promise<string> {
  const phone = await currentHost();
  if (!phone) throw new AppError(401, 'Phiên đăng nhập đã hết. Bạn đăng nhập lại nhé.');
  return phone;
}
