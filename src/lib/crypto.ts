import 'server-only';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { secret } from './config';

export const hmac = (text: string) => createHmac('sha256', secret()).update(text).digest('hex');

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// Bỏ các ký tự dễ đọc nhầm: 0 O 1 I L
const CLEAR = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const randomCode = (length: number, alphabet = CLEAR) =>
  Array.from({ length }, () => alphabet[randomInt(alphabet.length)]).join('');
