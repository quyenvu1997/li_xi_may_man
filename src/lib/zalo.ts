import 'server-only';

export type SendResult = 'ok' | 'quota' | 'fail';

export async function sendMessage(chatId: string, text: string): Promise<SendResult> {
  const token = process.env.ZALO_BOT_TOKEN;
  if (!token) return 'fail';
  const base = process.env.ZALO_API_BASE || 'https://bot-api.zaloplatforms.com';
  try {
    const res = await fetch(`${base}/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
      signal: AbortSignal.timeout(8000),
    });
    const data = await res.json();
    if (data.ok) return 'ok';
    console.error('Zalo Bot từ chối gửi tin:', data.error_code, data.description);
    return data.error_code === 429 ? 'quota' : 'fail';
  } catch (e) {
    console.error('Không gọi được Zalo Bot:', e instanceof Error ? e.name : e);
    return 'fail';
  }
}
