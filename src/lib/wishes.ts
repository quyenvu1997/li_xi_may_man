import 'server-only';
import { randomInt } from 'node:crypto';
import type { Campaign } from './shared';

const COMMON = [
  'Năm mới an khang, cười vang cả xóm!',
  'Sức khỏe dẻo dai, niềm vui kéo dài!',
  'Cả năm may mắn, muộn phiền né xa!',
  'Ăn Tết thật no, cả năm khỏi lo!',
  'Tay mát thế này, cả năm hái lộc!',
  'Đi đâu cũng gặp người thương, làm gì cũng gặp đường thông!',
];
const SMALL = [
  'Lộc nhỏ mở hàng, lộc to xếp hàng phía sau!',
  'Nhỏ mà có võ, may mắn cả năm!',
  'Bao này nhẹ ví nhưng nặng tình!',
];
const BIG = [
  'Thần Tài vừa gọi đúng tên bạn đấy!',
  'Đỏ quá! Nhớ khao cả nhà ly trà nhé!',
  'Trúng đậm rồi, năm nay ai chơi lại bạn!',
];

export function pickWish(c: Pick<Campaign, 'denoms' | 'wishes' | 'wishMode'>, value: number): string {
  const values = c.denoms.map((d) => d.value);
  const min = Math.min(...values), max = Math.max(...values);
  const pool =
    c.wishMode === 'own' && c.wishes.length
      ? c.wishes
      : [...COMMON, ...c.wishes, ...(min === max ? [] : value === min ? SMALL : value === max ? BIG : [])];
  return pool[randomInt(pool.length)];
}
