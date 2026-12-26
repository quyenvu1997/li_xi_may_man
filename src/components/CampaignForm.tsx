'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { api, messageOf } from '@/lib/api';
import type { Campaign, Limits, WishMode } from '@/lib/shared';
import { DenomEditor, toDenoms, type Row } from './DenomEditor';

const toLocal = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export function CampaignForm({ initial, hostName, limits }: { initial?: Campaign; hostName: string; limits: Limits }) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(
    initial?.denoms.map((d, key) => ({ key, ...d })) ??
      [{ key: 0, value: 20_000, count: 10 }, { key: 1, value: 50_000, count: 6 }, { key: 2, value: 100_000, count: 3 }, { key: 3, value: 500_000, count: 1 }],
  );
  const [wishes, setWishes] = useState((initial?.wishes ?? []).join('\n'));
  const [wishMode, setWishMode] = useState<WishMode>(initial?.wishMode ?? 'both');
  const [endsAt, setEndsAt] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Đổi sang giờ máy người dùng sau khi tải trang, vì máy chủ ở múi giờ khác.
  useEffect(() => { if (initial?.endsAt) setEndsAt(toLocal(initial.endsAt)); }, [initial]);

  const wishList = wishes.split('\n').map((w) => w.trim()).filter(Boolean);
  const longWish = wishList.findIndex((w) => w.length > limits.maxWishLength);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    const data = {
      name: f.get('name'), hostName: f.get('hostName'), message: f.get('message'),
      endsAt: endsAt ? new Date(endsAt).getTime() : null,
      denoms: toDenoms(rows), wishes: wishList, wishMode: wishList.length ? wishMode : 'both',
    };
    try {
      const id = initial?.id ?? (await api<{ id: string }>('POST', '/api/campaigns', data)).id;
      if (initial) await api('PUT', `/api/campaigns/${id}`, data);
      router.push(`/quan-ly/${id}`);
      router.refresh();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={save}>
      <h1>{initial ? 'Sửa cuộc bốc thăm' : 'Tạo cuộc bốc thăm'}</h1>
      <section className="card stack">
        <div className="field">
          <label htmlFor="name">Tên cuộc</label>
          <input id="name" name="name" required minLength={2} maxLength={80} defaultValue={initial?.name} placeholder="Lì xì Tết nhà ông bà" />
        </div>
        <div className="field">
          <label htmlFor="hostName">Tên người lì xì</label>
          <input id="hostName" name="hostName" required minLength={2} maxLength={40} defaultValue={hostName} placeholder="Chú Ba" autoComplete="nickname" />
          <span className="small muted">Người bốc sẽ thấy tên này.</span>
        </div>
        <div className="field">
          <label htmlFor="message">Lời nhắn mở đầu (không bắt buộc)</label>
          <textarea id="message" name="message" maxLength={300} defaultValue={initial?.message} placeholder="Chúc cả nhà năm mới vui vẻ, mỗi người bốc một bao nhé!" />
        </div>
      </section>

      <section className="card stack">
        <h2>Mệnh giá và số bao</h2>
        <DenomEditor rows={rows} onChange={setRows} limits={limits} />
      </section>

      <section className="card stack">
        <div className="field">
          <label htmlFor="endsAt">Giờ kết thúc (không bắt buộc)</label>
          <div className="linkbox">
            <input id="endsAt" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
            {endsAt && <button type="button" className="btn" onClick={() => setEndsAt('')}>Bỏ</button>}
          </div>
          <span className="small muted">Để trống thì cuộc kết thúc khi hết bao hoặc khi bạn đóng.</span>
        </div>
        <div className="field">
          <label htmlFor="wishes">Lời chúc riêng (không bắt buộc)</label>
          <textarea id="wishes" value={wishes} onChange={(e) => setWishes(e.target.value)} placeholder={'Mỗi dòng một câu'} rows={3} />
          <span className="small muted">Mỗi dòng một câu, tối đa {limits.maxWishLength} ký tự. Web đã có sẵn 12 câu chúc.</span>
          {longWish >= 0 && <p className="error small" role="alert">Câu thứ {longWish + 1} dài {wishList[longWish].length} ký tự, tối đa {limits.maxWishLength}.</p>}
        </div>
        {wishList.length > 0 && (
          <fieldset>
            <legend className="label">Dùng lời chúc nào?</legend>
            <label className="radio"><input type="radio" name="wishMode" checked={wishMode === 'both'} onChange={() => setWishMode('both')} />Câu của tôi và bộ có sẵn</label>
            <label className="radio"><input type="radio" name="wishMode" checked={wishMode === 'own'} onChange={() => setWishMode('own')} />Chỉ câu của tôi</label>
          </fieldset>
        )}
      </section>

      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary big" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu và xem lại'}</button>
      <Link className="btn" href={initial ? `/quan-ly/${initial.id}` : '/quan-ly'}>Hủy</Link>
    </form>
  );
}
