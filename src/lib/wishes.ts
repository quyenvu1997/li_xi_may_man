import 'server-only';
import { randomInt } from 'node:crypto';
import { ALL_WISHES, WISHES, type Campaign } from './shared';

export function pickWish(c: Pick<Campaign, 'denoms' | 'wishes' | 'wishMode'>, value: number): string {
  const values = c.denoms.map((d) => d.value);
  const min = Math.min(...values), max = Math.max(...values);
  const pool = c.wishMode === 'own' && c.wishes.length ? c.wishes : [...ALL_WISHES, ...c.wishes];
  const fit = pool.filter((w) =>
    (!WISHES.small.includes(w) || (min !== max && value === min)) && (!WISHES.big.includes(w) || (min !== max && value === max)));
  const from = fit.length ? fit : pool; // chủ trì chỉ chọn câu không hợp mệnh giá này
  return from[randomInt(from.length)];
}
