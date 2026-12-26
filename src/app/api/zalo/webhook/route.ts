import { botReply } from '@/lib/auth';
import { safeEqual } from '@/lib/crypto';
import { AppError, body, route } from '@/lib/http';
import { sendMessage } from '@/lib/zalo';

export const POST = route(async (req: Request) => {
  const expected = process.env.ZALO_WEBHOOK_SECRET;
  if (!expected || !safeEqual(req.headers.get('x-bot-api-secret-token') ?? '', expected)) throw new AppError(403, 'Unauthorized');

  const data = await body(req);
  // Hai bản tài liệu của Zalo khác nhau: có bản bọc sự kiện trong "result", có bản không.
  const event = (data.result ?? data) as {
    event_name?: string;
    message?: { message_id?: string; text?: string; from?: { id?: string; display_name?: string }; chat?: { id?: string; chat_type?: string } };
  };
  const m = event.message;
  // Chỉ trả lời tin nhắn riêng, để mã không bao giờ rơi vào nhóm chat.
  if (!m?.from?.id || !m.chat?.id || m.chat.chat_type === 'GROUP' || m.from.id !== m.chat.id) return;
  const reply = await botReply(m.from.id, m.from.display_name ?? '', m.text ?? '', m.message_id ?? '');
  if (reply) await sendMessage(m.chat.id, reply);
});
