// Dùng chung cho máy chủ và trình duyệt.
export type Status = 'draft' | 'open' | 'paused' | 'ended';
export type Denom = { value: number; count: number };
export type WishMode = 'both' | 'own';

export type Campaign = {
  id: string;
  name: string;
  hostName: string;
  message: string;
  status: Status;
  endsAt: number | null;
  denoms: Denom[];
  total: number;
  wishes: string[];
  wishMode: WishMode;
  createdAt: number;
  purged: boolean;
};

export type Draw = {
  id: string;
  name: string;
  value: number;
  wish: string;
  at: number;
  code: string;
  net: string;
  delivered: boolean;
};

export type MyDraw = Pick<Draw, 'name' | 'value' | 'wish' | 'at' | 'code' | 'delivered'>;
export type PublicState = {
  kind: 'notfound' | 'draft' | 'open' | 'paused' | 'ended' | 'result' | 'own';
  campaign?: { id: string; name: string; hostName: string; message: string; values: number[] };
  draw?: MyDraw;
};

export type Limits = { maxDenoms: number; maxBags: number; maxWishLength: number };

export const STATUS_LABEL: Record<Status, string> = {
  draft: 'Nháp', open: 'Đang mở', paused: 'Tạm dừng', ended: 'Đã kết thúc',
};

export const WISHES = {
  common: [
    'Năm mới an khang, cười vang cả xóm!',
    'Sức khỏe dẻo dai, niềm vui kéo dài!',
    'Cả năm may mắn, muộn phiền né xa!',
    'Ăn Tết thật no, cả năm khỏi lo!',
    'Tay mát thế này, cả năm hái lộc!',
    'Đi đâu cũng gặp người thương, làm gì cũng gặp đường thông!',
  ],
  small: [
    'Lộc nhỏ mở hàng, lộc to xếp hàng phía sau!',
    'Nhỏ mà có võ, may mắn cả năm!',
    'Bao này nhẹ ví nhưng nặng tình!',
  ],
  big: [
    'Thần Tài vừa gọi đúng tên bạn đấy!',
    'Đỏ quá! Nhớ khao cả nhà ly trà nhé!',
    'Trúng đậm rồi, năm nay ai chơi lại bạn!',
  ],
};
export const ALL_WISHES = [...WISHES.common, ...WISHES.small, ...WISHES.big];

export const num = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const money = (n: number) => `${num(n)}đ`;
export const sumBags = (d: Denom[]) => d.reduce((s, x) => s + x.count, 0);
export const sumMoney = (d: Denom[]) => d.reduce((s, x) => s + x.count * x.value, 0);

const fmt = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric', hour12: false,
});
export function time(ms: number) {
  const p = Object.fromEntries(fmt.formatToParts(ms).map((x) => [x.type, x.value]));
  return `${p.hour}:${p.minute}, ${p.day}/${p.month}/${p.year}`;
}

const plain = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Khác nhau tối đa một ký tự (thêm, bớt hoặc sửa). */
function oneEditApart(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}

/** Nhãn nghi trùng: so mỗi lượt với các lượt bốc trước nó. Trả về lý do theo id. */
export function findSuspects(draws: Draw[]): Map<string, string> {
  const out = new Map<string, string>();
  const seen: { key: string; draw: Draw }[] = [];
  for (const draw of [...draws].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))) {
    const key = plain(draw.name);
    const sameName = seen.find((s) => s.key === key || (Math.min(key.length, s.key.length) >= 6 && oneEditApart(s.key, key)));
    const sameNet = draw.net ? seen.find((s) => s.draw.net === draw.net) : undefined;
    if (sameName) out.set(draw.id, `Tên gần giống “${sameName.draw.name}”`);
    else if (sameNet) out.set(draw.id, `Cùng mạng và loại máy với “${sameNet.draw.name}”`);
    seen.push({ key, draw });
  }
  return out;
}
