import 'server-only';

const n = (key: string, fallback: number) => Number(process.env[key] || fallback);

export const CFG = {
  maxDenoms: n('MAX_DENOMS', 20),
  maxBags: n('MAX_BAGS', 500),
  maxWishLength: n('MAX_WISH_LENGTH', 120),
  sessionDays: n('SESSION_DAYS', 30),
  codeMinutes: n('CODE_MINUTES', 5),
  maxWrongCodes: n('MAX_WRONG_CODES', 5),
  lockMinutes: n('LOCK_MINUTES', 15),
  resendSeconds: n('RESEND_SECONDS', 60),
  codesPerDay: n('CODES_PER_DAY', 5),
  botRepliesPerDay: n('BOT_REPLIES_PER_DAY', 30),
  retentionDays: n('RETENTION_DAYS', 90),
};

export const MINUTE = 60_000;
export const DAY = 86_400_000;

/** Chạy thử trên máy khi chưa có bot thật: trang đăng nhập hiện khung nhắn tin giả lập. */
export const simulateBot = () => process.env.NODE_ENV === 'development' && !process.env.ZALO_BOT_TOKEN;

export function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === 'development') return 'chi-dung-khi-chay-thu-tren-may-nay';
  throw new Error('Thiếu SESSION_SECRET (tối thiểu 32 ký tự)');
}
