'use client';
import { useRef } from 'react';
import { money, num, sumBags, sumMoney, type Denom, type Limits } from '@/lib/shared';

export type Row = { key: number; value: number; count: number };
const QUICK = [10_000, 20_000, 50_000, 100_000, 200_000, 500_000];

export const toDenoms = (rows: Row[]): Denom[] => rows.filter((r) => r.value).map(({ value, count }) => ({ value, count }));

const percent = (n: number) => `${String(Math.round(n * 1000) / 10).replace('.', ',')}%`;

/** Lỗi của một dòng, hoặc chuỗi rỗng. */
function rowError(row: Row, rows: Row[]) {
  if (!row.value) return '';
  if (row.value % 1000) return 'Mệnh giá phải là bội số của 1.000đ.';
  if (rows.some((r) => r !== row && r.value === row.value)) return 'Mệnh giá này đã có ở dòng khác.';
  return '';
}

export function DenomEditor({ rows, onChange, limits, existing = [] }: {
  rows: Row[]; onChange: (rows: Row[]) => void; limits: Limits; existing?: Denom[];
}) {
  const nextKey = useRef(Math.max(0, ...rows.map((r) => r.key)) + 1);
  const denoms = toDenoms(rows);
  const bags = sumBags(denoms) + sumBags(existing);
  const patch = (key: number, p: Partial<Row>) => onChange(rows.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const add = (value: number) => {
    const blank = rows.find((r) => !r.value);
    if (value && blank) patch(blank.key, { value });
    else onChange([...rows, { key: nextKey.current++, value, count: 1 }]);
  };

  return (
    <div className="stack">
      <div className="row" role="group" aria-label="Thêm nhanh mệnh giá">
        {QUICK.map((v) => (
          <button key={v} type="button" className="chip num" disabled={rows.some((r) => r.value === v)} onClick={() => add(v)}>+ {num(v)}</button>
        ))}
      </div>
      {rows.map((r) => {
        const err = rowError(r, rows);
        return (
          <div key={r.key} className="stack" style={{ gap: 4 }}>
            <div className="denom">
              <div className="suffix">
                <input inputMode="numeric" className="num" aria-label="Mệnh giá" aria-invalid={!!err} placeholder="Mệnh giá"
                  value={r.value ? num(r.value) : ''}
                  onChange={(e) => patch(r.key, { value: Number(e.target.value.replace(/\D/g, '').slice(0, 9)) })}
                  // Gõ "50" rồi rời ô thì hiểu là 50.000
                  onBlur={() => r.value > 0 && r.value < 1000 && patch(r.key, { value: r.value * 1000 })} />
                <span aria-hidden>đ</span>
              </div>
              {!existing.length && r.value > 0 && r.count > 0 && <p className="share-of small muted num"><b>{percent(r.count / bags)}</b> ({r.count}/{bags} bao)</p>}
              <div className="stepper">
                <button type="button" aria-label="Bớt một bao" onClick={() => patch(r.key, { count: Math.max(1, r.count - 1) })}>−</button>
                <input inputMode="numeric" className="num" aria-label="Số bao" value={r.count || ''}
                  onChange={(e) => patch(r.key, { count: Math.min(limits.maxBags, Number(e.target.value.replace(/\D/g, '').slice(0, 4))) })}
                  onBlur={() => !r.count && patch(r.key, { count: 1 })} />
                <button type="button" aria-label="Thêm một bao" onClick={() => patch(r.key, { count: Math.min(limits.maxBags, r.count + 1) })}>+</button>
              </div>
              <button type="button" className="btn icon" aria-label={`Xóa dòng ${r.value ? money(r.value) : 'trống'}`} disabled={rows.length === 1}
                onClick={() => onChange(rows.filter((x) => x !== r))}>
                <svg width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="m4 4 10 10M14 4 4 14" /></svg>
              </button>
            </div>
            {err && <p className="error small" role="alert">{err}</p>}
          </div>
        );
      })}
      {rows.length < limits.maxDenoms && <button type="button" className="btn" onClick={() => add(0)}>Thêm mệnh giá khác</button>}
      <div className="total num" aria-live="polite">
        <div><span className="small">{existing.length ? 'Thêm' : 'Tổng số bao'}</span><strong>{sumBags(denoms)} bao</strong></div>
        <div><span className="small">{existing.length ? 'Thêm số tiền' : 'Tổng tiền'}</span><strong>{money(sumMoney(denoms))}</strong></div>
      </div>
      {bags > limits.maxBags && <p className="error" role="alert">Mỗi cuộc tối đa {limits.maxBags} bao, hiện là {bags}.</p>}
    </div>
  );
}
