import 'server-only';
import { randomBytes, randomInt } from 'node:crypto';
import { CFG, MINUTE } from './config';
import { hmac, safeEqual } from './crypto';
import { db } from './db';
import { AppError } from './http';
import { sendMessage } from './zalo';

// Phiên chờ sống lâu hơn mã, để chủ trì còn kịp nhắn "MA" lấy mã mới (ZL-01).
const LOGIN_TTL = 30 * MINUTE;

const col = {
  hosts: () => db().collection('hosts'),
  phones: () => db().collection('phones'),
  logins: () => db().collection('logins'),
  links: () => db().collection('links'),
  zaloUsers: () => db().collection('zaloUsers'),
};

const codeHash = (loginId: string, code: string) => hmac(`code:${loginId}:${code}`);
const newCode = () => String(randomInt(1_000_000)).padStart(6, '0');
const vnDay = () => new Date(Date.now() + 7 * 60 * MINUTE).toISOString().slice(0, 10);
const codeText = (code: string) =>
  `Mã đăng nhập Lì Xì May Mắn: ${code}\nMã dùng một lần, hết hạn sau ${CFG.codeMinutes} phút.\nKhông gửi mã này cho bất kỳ ai, kể cả người tự nhận là quản trị viên.`;

const toPhone = (input: unknown) => {
  const digits = String(input ?? '').replace(/[\s.\-()]/g, '').replace(/^(\+?84)(?=\d{9}$)/, '0');
  return /^0[35789]\d{8}$/.test(digits) ? digits : null;
};
export function normalizePhone(input: unknown): string {
  const digits = toPhone(input);
  if (!digits) throw new AppError(400, 'Số di động chưa đúng. Ví dụ: 0912 345 678.');
  return digits;
}

export type StartResult = { loginId: string; expiresAt: number; resendAt: number } & (
  | { mode: 'link' }
  | { mode: 'code'; sent: 'ok' | 'quota' | 'fail' | 'wait' | 'day' }
);

export async function startLogin(phoneInput: unknown): Promise<StartResult> {
  const phone = normalizePhone(phoneInput);
  const loginId = randomBytes(24).toString('hex');
  const now = Date.now();
  const expiresAt = now + CFG.codeMinutes * MINUTE;
  const login = { phone, expiresAt: now + LOGIN_TTL };
  const host = (await col.hosts().doc(phone).get()).data();

  if (!host) {
    // Bot không gửi được cho người chưa từng nhắn, nên lần đầu chủ trì nhắn số của mình cho bot để nối với phiên này.
    const batch = db().batch();
    batch.set(col.logins().doc(loginId), login);
    batch.set(col.links().doc(phone), { loginId, expiresAt: login.expiresAt });
    await batch.commit();
    return { mode: 'link', loginId, expiresAt, resendAt: now + CFG.resendSeconds * 1000 };
  }

  const code = newCode();
  const phoneRef = col.phones().doc(phone);
  const gate = await db().runTransaction(async (tx) => {
    const p = (await tx.get(phoneRef)).data() ?? {};
    if ((p.lockedUntil ?? 0) > now) throw lockedError(p.lockedUntil);
    const today = vnDay();
    const sentToday = p.day === today ? p.sentToday : 0;
    const resendAt = (p.lastSentAt ?? 0) + CFG.resendSeconds * 1000;
    const blocked = resendAt > now ? ('wait' as const) : sentToday >= CFG.codesPerDay ? ('day' as const) : null;
    // Vẫn mở phiên chờ khi không được tự gửi: chủ trì nhắn "MA" cho bot là có mã.
    tx.set(col.logins().doc(loginId), {
      ...login,
      zaloId: host.zaloId,
      ...(blocked ? {} : { codeHash: codeHash(loginId, code), codeExpiresAt: expiresAt }),
    });
    tx.set(col.zaloUsers().doc(host.zaloId), { loginId }, { merge: true });
    if (blocked) return { blocked, resendAt: blocked === 'wait' ? resendAt : now + CFG.resendSeconds * 1000 };
    tx.set(phoneRef, { day: today, sentToday: sentToday + 1, lastSentAt: now }, { merge: true });
    return { blocked: null, resendAt: now + CFG.resendSeconds * 1000 };
  });

  const sent = gate.blocked ?? (await sendMessage(host.zaloId, codeText(code)));
  return { mode: 'code', loginId, sent, expiresAt, resendAt: gate.resendAt };
}

const lockedError = (until: number) =>
  new AppError(429, `Bạn đã nhập sai quá nhiều lần. Thử lại sau ${Math.ceil((until - Date.now()) / MINUTE)} phút.`, 'locked');

/** Trả về số điện thoại nếu mã đúng. */
export async function verifyLogin(loginId: string | undefined, codeInput: unknown): Promise<string> {
  const code = String(codeInput ?? '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(code)) throw new AppError(400, 'Mã gồm 6 chữ số.');
  const gone = new AppError(400, 'Mã đã được dùng hoặc phiên đăng nhập đã hết hạn. Bạn nhập lại số điện thoại nhé.', 'restart');
  if (!loginId) throw gone;
  const loginRef = col.logins().doc(loginId);

  // Trả lỗi ra ngoài thay vì ném trong transaction, vì số lần nhập sai phải được ghi lại.
  const result = await db().runTransaction(async (tx): Promise<string | AppError> => {
    const now = Date.now();
    const login = (await tx.get(loginRef)).data();
    if (!login || login.expiresAt < now) return gone;
    const phoneRef = col.phones().doc(login.phone);
    const hostRef = col.hosts().doc(login.phone);
    const [phoneSnap, hostSnap] = await tx.getAll(phoneRef, hostRef);
    const p = phoneSnap.data() ?? {};
    if ((p.lockedUntil ?? 0) > now) return lockedError(p.lockedUntil);
    if (!login.codeHash) return new AppError(400, 'Bot chưa gửi mã. Bạn nhắn tin cho bot trước nhé.');
    if (login.codeExpiresAt < now) return new AppError(400, 'Mã đã hết hạn. Bạn lấy mã mới nhé.');
    if (!safeEqual(login.codeHash, codeHash(loginId, code))) {
      const wrong = (p.wrong ?? 0) + 1;
      if (wrong >= CFG.maxWrongCodes) {
        const lockedUntil = now + CFG.lockMinutes * MINUTE;
        tx.set(phoneRef, { wrong: 0, lockedUntil }, { merge: true });
        return lockedError(lockedUntil);
      }
      tx.set(phoneRef, { wrong }, { merge: true });
      return new AppError(400, `Mã không đúng. Bạn còn ${CFG.maxWrongCodes - wrong} lần thử.`);
    }
    if (hostSnap.exists && hostSnap.data()!.zaloId !== login.zaloId) {
      return new AppError(403, 'Số điện thoại này đã liên kết với một Zalo khác.', 'restart');
    }
    if (!hostSnap.exists) {
      tx.create(hostRef, { zaloId: login.zaloId, name: login.zaloName ?? '', createdAt: now });
    }
    tx.set(phoneRef, { wrong: 0 }, { merge: true });
    tx.delete(loginRef);
    return login.phone as string;
  });
  if (result instanceof AppError) throw result;
  return result;
}

const HELP = 'Chào bạn! Để đăng nhập trang chủ trì, bạn nhập số điện thoại trên web trước, rồi nhắn chính số đó vào đây để nhận mã.';

/** Xử lý một tin nhắn gửi tới bot, trả về câu trả lời (null nếu bỏ qua). */
export async function botReply(zaloId: string, zaloName: string, text: string, messageId: string): Promise<string | null> {
  const userRef = col.zaloUsers().doc(zaloId);
  const now = Date.now();

  // Bỏ tin Zalo gửi lặp và giới hạn trả lời, để một người không dùng hết hạn mức tin của cả bot.
  const user = await db().runTransaction(async (tx) => {
    const u = (await tx.get(userRef)).data() ?? {};
    const today = vnDay();
    const replies = u.day === today ? u.replies : 0;
    if (u.lastMessageId === messageId || replies >= CFG.botRepliesPerDay) return null;
    tx.set(userRef, { day: today, replies: replies + 1, lastMessageId: messageId }, { merge: true });
    return u;
  });
  if (!user) return null;

  const phone = toPhone(text);
  const word = text.trim().toUpperCase().replace(/[\s-]/g, '');
  const code = newCode();
  const codeExpiresAt = now + CFG.codeMinutes * MINUTE;

  if (phone) {
    const linked = await db().runTransaction(async (tx) => {
      const linkRef = col.links().doc(phone);
      const link = (await tx.get(linkRef)).data();
      if (!link || link.expiresAt < now) return false;
      tx.update(col.logins().doc(link.loginId), {
        zaloId, zaloName, codeHash: codeHash(link.loginId, code), codeExpiresAt,
      });
      tx.set(userRef, { loginId: link.loginId }, { merge: true });
      tx.delete(linkRef);
      return true;
    });
    if (linked) return codeText(code);
    // Đã nối rồi thì nhắn lại số cũng như nhắn MA.
  }

  if (phone || word.normalize('NFC') === 'MA' || word.normalize('NFC') === 'MÃ') {
    if (!user.loginId) return HELP;
    const loginRef = col.logins().doc(user.loginId);
    const ok = await db().runTransaction(async (tx) => {
      const login = (await tx.get(loginRef)).data();
      if (!login || login.expiresAt < now || login.zaloId !== zaloId || (phone && login.phone !== phone)) return false;
      tx.update(loginRef, { codeHash: codeHash(user.loginId, code), codeExpiresAt });
      return true;
    });
    return ok ? codeText(code) : HELP;
  }
  return HELP;
}

export async function hostName(phone: string): Promise<string> {
  return (await col.hosts().doc(phone).get()).data()?.name ?? '';
}
export async function saveHostName(phone: string, name: string) {
  await col.hosts().doc(phone).set({ name }, { merge: true });
}

export async function deleteExpiredLogins() {
  for (const c of [col.logins(), col.links()]) {
    const old = await c.where('expiresAt', '<', Date.now()).limit(400).get();
    const batch = db().batch();
    old.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}
