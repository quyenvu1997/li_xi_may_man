'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { api, ApiError, messageOf } from '@/lib/api';
import { ALL_WISHES, findSuspects, money, sumMoney, time, type Campaign, type Draw, type Limits } from '@/lib/shared';
import { InfoFields } from './CampaignForm';
import { DenomEditor, toDenoms, type Row } from './DenomEditor';
import { ShareBox } from './ShareBox';
import { Bar, Dialog, Note, StatusPill } from './ui';
import { selectedWishes, toWishes, WishPicker } from './WishPicker';

type Updates = { campaign: Campaign; draws: Draw[]; cursor: number };
type Ask = { title: string; text: string; yes: string; run: () => Promise<unknown> };
type Filter = 'all' | 'waiting' | 'done';
const POLL = 4000;

export function CampaignView({ initial, limits, retentionDays }: { initial: Updates; limits: Limits; retentionDays: number }) {
  const router = useRouter();
  const [campaign, setCampaign] = useState(initial.campaign);
  const [draws, setDraws] = useState(() => new Map(initial.draws.map((d) => [d.id, d])));
  const [filter, setFilter] = useState<Filter>('all');
  const [ask, setAsk] = useState<Ask | null>(null);
  const [adding, setAdding] = useState<Row[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false);
  const [toastText, setToast] = useState('');
  const cursor = useRef(initial.cursor);
  const known = useRef(new Set(initial.draws.map((d) => d.id)));
  const saving = useRef(new Set<string>());
  const id = campaign.id;
  const draft = campaign.status === 'draft';

  const load = useCallback(async () => {
    const u = await api<Updates>('GET', `/api/campaigns/${id}?since=${cursor.current}`);
    cursor.current = u.cursor;
    setCampaign(u.campaign);
    if (u.draws.length) {
      setDraws((old) => {
        const next = new Map(old);
        for (const d of u.draws) if (!saving.current.has(d.id)) next.set(d.id, d);
        return next;
      });
    }
  }, [id]);

  // Hỏi máy chủ lượt mới mỗi 4 giây khi trang đang được xem.
  useEffect(() => {
    if (draft) return;
    let timer: ReturnType<typeof setTimeout>, stopped = false;
    const tick = async () => {
      if (!document.hidden) {
        try {
          await load();
          setOffline(false);
        } catch (e) {
          if (e instanceof ApiError && e.status === 401) return location.assign('/');
          setOffline(true);
        }
      }
      if (!stopped) timer = setTimeout(tick, POLL);
    };
    timer = setTimeout(tick, POLL);
    const wake = () => { if (!document.hidden) { clearTimeout(timer); tick(); } };
    document.addEventListener('visibilitychange', wake);
    return () => { stopped = true; clearTimeout(timer); document.removeEventListener('visibilitychange', wake); };
  }, [load, draft]);

  useEffect(() => {
    if (!toastText) return;
    const t = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(t);
  }, [toastText]);

  const list = useMemo(() => [...draws.values()].sort((a, b) => b.at - a.at), [draws]);
  const suspects = useMemo(() => findSuspects(list), [list]);
  const waiting = list.filter((d) => !d.delivered);
  const shown = filter === 'all' ? list : list.filter((d) => d.delivered === (filter === 'done'));
  const drawnMoney = list.reduce((s, d) => s + d.value, 0);

  const act = (action: string, extra?: object) => api<{ id: string }>('POST', `/api/campaigns/${id}/action`, { action, ...extra });
  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await fn();
      setAsk(null);
      setAdding(null);
      setEditing(false);
    } catch (e) {
      setError(messageOf(e));
    }
    setBusy(false);
  }
  const change = (action: string, extra?: object) => run(async () => { await act(action, extra); await load(); });

  async function toggle(d: Draw) {
    if (saving.current.has(d.id)) return;
    const put = (delivered: boolean) => setDraws((old) => new Map(old).set(d.id, { ...d, delivered }));
    saving.current.add(d.id);
    put(!d.delivered);
    try {
      await api('PATCH', `/api/campaigns/${id}/draws/${d.id}`, { delivered: !d.delivered });
    } catch (e) {
      put(d.delivered);
      setToast(messageOf(e));
    }
    saving.current.delete(d.id);
  }

  const askOpen: Ask = {
    title: 'Mở bốc thăm?',
    text: `Cuộc có ${campaign.total} bao, tổng ${money(sumMoney(campaign.denoms))}. Mở rồi thì không sửa được mệnh giá, chỉ thêm được bao.`,
    yes: 'Mở bốc thăm', run: async () => { await act('open'); await load(); },
  };
  const askClose: Ask = {
    title: 'Đóng cuộc bốc thăm?', text: 'Cuộc đã đóng thì không mở lại được. Bạn vẫn xem kết quả và đánh dấu đã trao như bình thường.',
    yes: 'Đóng cuộc', run: async () => { await act('close'); await load(); },
  };
  const askDelete: Ask = {
    title: 'Xóa cuộc này?', text: 'Toàn bộ kết quả và tên người bốc sẽ bị xóa vĩnh viễn, không lấy lại được.',
    yes: 'Xóa vĩnh viễn', run: async () => { await api('DELETE', `/api/campaigns/${id}`); router.push('/quan-ly'); router.refresh(); },
  };
  const clone = () => run(async () => { router.push(`/quan-ly/${(await act('clone')).id}/sua`); });

  const breakdown = (
    <section className="card">
      <h2>{draft ? 'Các bao trong cuộc' : 'Đã bốc theo mệnh giá'}</h2>
      <ul className="break num" style={{ marginTop: 8 }}>
        {campaign.denoms.map((d) => {
          const out = list.filter((x) => x.value === d.value).length;
          return (
            <li key={d.value}>
              <span><Note value={d.value} /></span>
              {draft ? <span>{money(d.value * d.count)}</span> : <Bar value={out} total={d.count} />}
              <span>{draft || campaign.purged ? `${d.count} bao` : `${out}/${d.count}`}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );

  return (
    <div className="stack">
      <Link href="/quan-ly" className="small" style={{ padding: '6px 0', justifySelf: 'start' }}>Tất cả cuộc bốc thăm</Link>
      <header className="stack" style={{ gap: 10 }}>
        <div className="row"><StatusPill status={campaign.status} />
          {campaign.endsAt && !draft && campaign.status !== 'ended' && <span className="small muted num" suppressHydrationWarning>Kết thúc lúc {time(campaign.endsAt)}</span>}
        </div>
        <h1>{campaign.name}</h1>
        <div className="row">
          {draft && <>
            <button className="btn primary" onClick={() => setAsk(askOpen)}>Mở bốc thăm</button>
            <Link className="btn" href={`/quan-ly/${id}/sua`}>Sửa</Link>
          </>}
          {!draft && campaign.status !== 'ended' && list.length > 0 && <a className="btn primary to-share" href="#chia-se">Hiện mã QR</a>}
          {campaign.status === 'open' && <button className="btn" disabled={busy} onClick={() => change('pause')}>Tạm dừng</button>}
          {campaign.status === 'paused' && <button className="btn primary" disabled={busy} onClick={() => change('resume')}>Mở lại</button>}
          {(campaign.status === 'open' || campaign.status === 'paused') && <>
            <button className="btn" onClick={() => { setError(''); setAdding([{ key: 0, value: 0, count: 1 }]); }}>Thêm bao</button>
            <button className="btn danger" onClick={() => setAsk(askClose)}>Đóng cuộc</button>
          </>}
          {!draft && <button className="btn" onClick={() => { setError(''); setEditing(true); }}>Sửa thông tin</button>}
          {!draft && <button className="btn" disabled={busy} onClick={clone}>Nhân bản</button>}
          {(draft || campaign.status === 'ended') && <button className="btn danger" onClick={() => setAsk(askDelete)}>Xóa</button>}
        </div>
        {error && !ask && !adding && !editing && <p className="error" role="alert">{error}</p>}
        {offline && <p className="notice" role="status">Mất kết nối, kết quả có thể chưa mới nhất. Trang đang tự thử lại.</p>}
      </header>

      {draft ? (
        <>
          <section className="card stack">
            <h2>Xem lại trước khi mở</h2>
            <div className="total num">
              <div><span className="small">Tổng số bao</span><strong>{campaign.total} bao</strong></div>
              <div><span className="small">Tổng tiền</span><strong>{money(sumMoney(campaign.denoms))}</strong></div>
            </div>
            <p><span className="muted">Người lì xì:</span> {campaign.hostName}</p>
            {campaign.message && <p><span className="muted">Lời nhắn:</span> {campaign.message}</p>}
            <p><span className="muted">Kết thúc:</span> {campaign.endsAt ? time(campaign.endsAt) : 'khi hết bao hoặc khi bạn đóng'}</p>
            <p><span className="muted">Lời chúc:</span> {campaign.wishMode === 'own' ? `${campaign.wishes.length} câu bạn đã chọn` : `${ALL_WISHES.length} câu có sẵn${campaign.wishes.length ? ` và ${campaign.wishes.length} câu của bạn` : ''}`}</p>
            <p className="small muted">Link và mã QR có ngay sau khi bạn mở.</p>
          </section>
          {breakdown}
        </>
      ) : (
        <div className={`detail ${list.length ? 'has-draws' : ''}`}>
          <div className="side stack">
            {campaign.status !== 'ended' && <ShareBox campaign={campaign} toast={setToast} />}
            {breakdown}
          </div>
          <div className="main stack">
            <section className="card">
              <dl className="stats num">
                <div><dt>Đã bốc</dt><dd>{campaign.purged ? '–' : `${list.length}/${campaign.total}`}</dd></div>
                <div><dt>Tiền đã bốc</dt><dd>{campaign.purged ? '–' : money(drawnMoney)}</dd></div>
                <div><dt>Chưa trao</dt><dd>{campaign.purged ? '–' : waiting.length}</dd></div>
              </dl>
            </section>
            <section className="card stack">
              <div className="row between">
                <h2>Kết quả</h2>
                {list.length > 0 && <a className="btn" href={`/api/campaigns/${id}/export`}>Tải Excel</a>}
              </div>
              {campaign.purged ? <p className="muted">Dữ liệu người tham gia đã được xóa sau {retentionDays} ngày.</p>
                : !list.length ? <p className="muted">{campaign.status === 'ended' ? 'Không có ai bốc trong cuộc này.' : 'Chưa có ai bốc. Gửi link hoặc đưa mã QR cho mọi người, kết quả sẽ tự hiện ở đây.'}</p>
                  : (
                    <>
                      <div className="tabs num" role="group" aria-label="Lọc theo trạng thái trao">
                        {([['all', 'Tất cả', list.length], ['waiting', 'Chưa trao', waiting.length], ['done', 'Đã trao', list.length - waiting.length]] as const).map(([k, label, n]) => (
                          <button key={k} className="tab" aria-pressed={filter === k} onClick={() => setFilter(k)}>{label} ({n})</button>
                        ))}
                      </div>
                      {!shown.length && <p className="muted">{filter === 'waiting' ? 'Đã trao hết cho mọi người.' : 'Chưa trao cho ai.'}</p>}
                      <ul className="draws">
                        {shown.map((d) => (
                          <li key={d.id} className={known.current.has(d.id) ? undefined : 'new'}>
                            <div className="stack" style={{ gap: 4 }}>
                              <div className="row"><span className="who">{d.name}</span><Note value={d.value} /></div>
                              <span className="small muted num">{time(d.at)} · <span style={{ whiteSpace: 'nowrap' }}>Mã {d.code}</span></span>
                              {suspects.has(d.id) && <span><span className="suspect">Nghi trùng: {suspects.get(d.id)}</span></span>}
                            </div>
                            <button className="toggle" aria-pressed={d.delivered} aria-label={`${d.name}: ${d.delivered ? 'Đã trao' : 'Chưa trao'}. Bấm để đổi`} onClick={() => toggle(d)}>
                              {d.delivered && <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m2 7.5 3.2 3.2L12 3.8" /></svg>}
                              {d.delivered ? 'Đã trao' : 'Chưa trao'}
                            </button>
                          </li>
                        ))}
                      </ul>
                      {suspects.size > 0 && <p className="small muted">Nhãn nghi trùng chỉ để bạn tham khảo. Người trong nhà thường dùng chung Wi-Fi nên cũng bị gắn nhãn.</p>}
                    </>
                  )}
            </section>
          </div>
        </div>
      )}

      <Dialog open={!!ask} onClose={() => { setAsk(null); setError(''); }} label={ask?.title ?? ''}>
        {ask && (
          <div className="stack">
            <h2>{ask.title}</h2>
            <p>{ask.text}</p>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn" onClick={() => setAsk(null)}>Để sau</button>
              <button className="btn primary" disabled={busy} onClick={() => run(ask.run)}>{busy ? 'Đang xử lý…' : ask.yes}</button>
            </div>
          </div>
        )}
      </Dialog>
      <Dialog open={!!adding} onClose={() => { setAdding(null); setError(''); }} label="Thêm bao">
        {adding && (
          <div className="stack">
            <h2>Thêm bao vào cuộc</h2>
            <DenomEditor rows={adding} onChange={setAdding} limits={limits} existing={campaign.denoms} />
            {error && <p className="error" role="alert">{error}</p>}
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn" onClick={() => setAdding(null)}>Hủy</button>
              <button className="btn primary" disabled={busy} onClick={() => change('addBags', { denoms: toDenoms(adding) })}>{busy ? 'Đang thêm…' : 'Thêm bao'}</button>
            </div>
          </div>
        )}
      </Dialog>
      <Dialog open={editing} onClose={() => { setEditing(false); setError(''); }} label="Sửa thông tin cuộc">
        <EditInfo campaign={campaign} maxWishLength={limits.maxWishLength} busy={busy} error={error} onCancel={() => setEditing(false)} onSave={(data) => change('editInfo', data)} />
      </Dialog>
      <div role="status">{toastText && <div className="toast">{toastText}</div>}</div>
    </div>
  );
}

function EditInfo({ campaign, maxWishLength, busy, error, onCancel, onSave }: {
  campaign: Campaign; maxWishLength: number; busy: boolean; error: string; onCancel: () => void; onSave: (data: object) => void;
}) {
  const [wishes, setWishes] = useState(() => selectedWishes(campaign));
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    onSave({ name: f.get('name'), hostName: f.get('hostName'), message: f.get('message'), ...toWishes(wishes, f.get('newWish')) });
  }
  return (
    <form className="stack" onSubmit={save}>
      <h2>Sửa thông tin cuộc</h2>
      <InfoFields initial={campaign} hostName={campaign.hostName} />
      <WishPicker value={wishes} onChange={setWishes} maxLength={maxWishLength} />
      <p className="small muted">Lời chúc mới chỉ áp dụng cho các lượt bốc sau. Người đã bốc giữ nguyên câu cũ.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="btn" onClick={onCancel}>Hủy</button>
        <button className="btn primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu'}</button>
      </div>
    </form>
  );
}
