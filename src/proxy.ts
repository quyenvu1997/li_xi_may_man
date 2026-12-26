import { NextResponse, type NextRequest } from 'next/server';

// Lần đầu mở link bốc thăm, cấp cho trình duyệt một mã nhận diện. Gia hạn mỗi lần mở lại.
export function proxy(req: NextRequest) {
  const res = NextResponse.next();
  const current = req.cookies.get('lx_browser')?.value;
  res.cookies.set('lx_browser', current && /^[0-9a-f]{32}$/.test(current) ? current : crypto.randomUUID().replaceAll('-', ''), {
    httpOnly: true, sameSite: 'lax', secure: process.env.VERCEL === '1', path: '/', maxAge: 400 * 86400,
  });
  return res;
}
export const config = { matcher: '/b/:code' };
