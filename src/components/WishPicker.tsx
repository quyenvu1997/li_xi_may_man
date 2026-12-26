'use client';
import { useState } from 'react';
import { ALL_WISHES, WISHES, type Campaign } from '@/lib/shared';

const GROUPS = [
  ['Mọi mệnh giá', WISHES.common], ['Chỉ hiện với mệnh giá thấp nhất', WISHES.small], ['Chỉ hiện với mệnh giá cao nhất', WISHES.big],
] as const;
const isOwn = (w: string) => !ALL_WISHES.includes(w);

export const selectedWishes = (c?: Campaign) => (c?.wishMode === 'own' ? c.wishes : [...ALL_WISHES, ...(c?.wishes ?? []).filter(isOwn)]);

/** `typed` là câu đang gõ trong ô mà chưa bấm Thêm. Không chọn câu nào thì dùng bộ có sẵn. */
export function toWishes(selected: string[], typed: unknown): Pick<Campaign, 'wishes' | 'wishMode'> {
  const all = [...new Set([...selected, String(typed ?? '').trim()])].filter(Boolean);
  if (!all.length || ALL_WISHES.every((w) => all.includes(w))) return { wishes: all.filter(isOwn), wishMode: 'both' };
  return { wishes: all, wishMode: 'own' };
}

export function WishPicker({ value, onChange, maxLength }: { value: string[]; onChange: (v: string[]) => void; maxLength: number }) {
  const [typed, setTyped] = useState('');
  const add = () => {
    const w = typed.trim();
    if (w && !value.includes(w)) onChange([...value, w]);
    setTyped('');
  };
  const allOn = ALL_WISHES.every((w) => value.includes(w));
  return (
    <fieldset className="stack">
      <legend className="sr">Lời chúc</legend>
      <div className="row between">
        <h2>Lời chúc (không bắt buộc)</h2>
        <button type="button" className="link" onClick={() => onChange(allOn ? value.filter(isOwn) : [...new Set([...ALL_WISHES, ...value])])}>
          {allOn ? 'Bỏ chọn câu có sẵn' : 'Chọn hết câu có sẵn'}
        </button>
      </div>
      <p className="small muted" aria-live="polite">
        {value.length ? `Đã chọn ${value.length} câu. Mỗi người bốc nhận ngẫu nhiên một câu.` : 'Chưa chọn câu nào thì web dùng cả bộ có sẵn.'}
      </p>
      <div className="wishes">
        {GROUPS.map(([title, list]) => (
          <div key={title} role="group" aria-label={title}>
            <p className="small muted">{title}</p>
            {list.map((w) => (
              <label key={w} className="radio">
                <input type="checkbox" checked={value.includes(w)} onChange={(e) => onChange(e.target.checked ? [...value, w] : value.filter((x) => x !== w))} />{w}
              </label>
            ))}
          </div>
        ))}
      </div>
      {value.some(isOwn) && (
        <ul>
          {value.filter(isOwn).map((w) => (
            <li key={w} className="own-wish"><span>{w}</span>
              <button type="button" className="link" aria-label={`Xóa câu: ${w}`} onClick={() => onChange(value.filter((x) => x !== w))}>Xóa</button>
            </li>
          ))}
        </ul>
      )}
      <div className="linkbox">
        <input name="newWish" aria-label="Thêm lời chúc của bạn" placeholder="Thêm lời chúc của bạn" maxLength={maxLength} value={typed}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); add(); } }} />
        <button type="button" className="btn" onClick={add}>Thêm</button>
      </div>
    </fieldset>
  );
}
