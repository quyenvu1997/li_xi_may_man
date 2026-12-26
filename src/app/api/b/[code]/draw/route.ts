import { cookies } from 'next/headers';
import { draw } from '@/lib/campaigns';
import { hmac } from '@/lib/crypto';
import { AppError, body, route } from '@/lib/http';
import { BROWSER, currentHost } from '@/lib/session';

const deviceKind = (ua: string) => ua.match(/iPhone|iPad|Android|Windows|Macintosh|CrOS|Linux/)?.[0] ?? 'khac';

export const POST = route(async (req: Request, { params }: { params: Promise<{ code: string }> }) => {
  const { code } = await params;
  const browserId = (await cookies()).get(BROWSER)?.value;
  if (!browserId || !/^[0-9a-f]{32}$/.test(browserId)) {
    throw new AppError(400, 'Trình duyệt đang chặn cookie nên chưa bốc được. Bạn bật cookie rồi tải lại trang nhé.', 'cookie');
  }
  // Chỉ lưu bản băm riêng cho từng cuộc, không lưu địa chỉ mạng.
  const ip = req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? '';
  const net = ip ? hmac(`net:${code}:${ip}:${deviceKind(req.headers.get('user-agent') ?? '')}`).slice(0, 16) : '';
  return draw(code, browserId, (await body(req)).name, net, await currentHost());
});
