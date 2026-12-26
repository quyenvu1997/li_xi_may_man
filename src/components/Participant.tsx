'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError, messageOf } from '@/lib/api';
import { money, time, type MyDraw, type PublicState } from '@/lib/shared';
import { Note } from './ui';

const CLOSED = {
  notfound: ['Link không đúng', 'Bạn kiểm tra lại với người gửi nhé.'],
  draft: ['Cuộc bốc thăm chưa bắt đầu', 'Bạn quay lại sau nhé.'],
  paused: ['Cuộc bốc thăm đang tạm dừng', 'Bạn quay lại sau nhé.'],
  ended: ['Cuộc bốc thăm đã kết thúc', 'Chúc bạn năm mới an khang!'],
  last_gone: ['Tiếc quá', 'Bao cuối cùng vừa có người bốc.'],
} as const;
type View = PublicState['kind'] | 'last_gone';

const SHAKE_MS = 1300;
const COLORS = ['#ffc93c', '#ff6b6b', '#fff', '#5fd0a5', '#ff9ec4'];

function Envelope({ mood, value }: { mood: 'idle' | 'shaking' | 'opened' | 'opened fresh' | ''; value?: number }) {
  return (
    <div className={`env ${mood}`} aria-hidden>
      <div className="back" />
      <div className={`slip v${value}`}>{value && <b>{money(value)}</b>}</div>
      <div className="front"><span>Cung chúc tân xuân</span></div>
      <div className="flap" />
      <div className="seal">Lộc</div>
    </div>
  );
}

function Confetti() {
  // Chỉ dựng ở trình duyệt sau khi bốc, nên dùng Math.random không làm lệch bản dựng của máy chủ.
  const [bits] = useState(() => Array.from({ length: 48 }, (_, i) => ({
    left: `${Math.random() * 100}%`, background: COLORS[i % COLORS.length],
    animationDuration: `${2.2 + Math.random() * 2}s`, animationDelay: `${Math.random() * 0.8}s`,
    '--dx': `${Math.random() * 160 - 80}px`, '--r': `${Math.random() * 1400 - 700}deg`,
  })));
  return <div className="confetti" aria-hidden>{bits.map((style, i) => <i key={i} style={style} />)}</div>;
}

export function Participant({ code, initial, retentionDays }: { code: string; initial: PublicState; retentionDays: number }) {
  const [state, setState] = useState(initial);
  const [view, setView] = useState<View>(initial.kind);
  const [fresh, setFresh] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { campaign, draw } = state;

  // Quay lại trang thì cập nhật: chủ trì có thể vừa mở lại cuộc hoặc vừa đánh dấu đã trao.
  useEffect(() => {
    const refresh = async () => {
      if (document.hidden || locked.current) return;
      const s = await api<PublicState>('GET', `/api/b/${code}`).catch(() => null);
      if (!s || locked.current) return;
      setState(s);
      setView(s.kind);
    };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [code]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (locked.current) return; // khóa ngay, không chờ React vẽ lại
    locked.current = true;
    setBusy(true);
    setError('');
    const settle = () => { locked.current = false; setBusy(false); requestAnimationFrame(() => heading.current?.focus()); };
    try {
      const [res] = await Promise.all([
        api<{ draw: MyDraw; repeated: boolean }>('POST', `/api/b/${code}/draw`, { name }),
        new Promise((r) => setTimeout(r, SHAKE_MS)),
      ]);
      setState((s) => ({ ...s, kind: 'result', draw: res.draw }));
      setFresh(!res.repeated);
      setView('result');
      settle();
    } catch (err) {
      const kind = err instanceof ApiError ? err.code : undefined;
      if (kind && (kind in CLOSED || kind === 'own')) setView(kind as View);
      else setError(kind === 'network' ? 'Mất kết nối mạng. Bạn bấm bốc lại nhé: nếu lượt trước đã ghi nhận, bạn sẽ thấy đúng kết quả đó.' : messageOf(err));
      settle();
    }
  }

  if (view === 'result' && draw) {
    return (
      <div className="play">
        {fresh && <Confetti />}
        <Envelope mood={fresh ? 'opened fresh' : 'opened'} value={draw.value} />
        {/* Mở lại link: số tiền đã có trên bao, dòng này chỉ cho trình đọc màn hình. */}
        <h1 ref={heading} tabIndex={-1} className={fresh ? undefined : 'sr'}>
          {fresh ? <>Chúc mừng {draw.name}! Bạn bốc được {money(draw.value)}.</> : <>Bạn đã bốc được {money(draw.value)} trong cuộc này.</>}
        </h1>
        <p className="quote">{draw.wish}</p>
        <dl className="meta num">
          <div><dt>Giờ bốc</dt><dd>{time(draw.at)}</dd></div>
          <div><dt>Mã lượt bốc</dt><dd>{draw.code}</dd></div>
          <div><dt>Trạng thái</dt><dd>{draw.delivered ? 'Đã trao' : 'Chưa trao'}</dd></div>
        </dl>
        <p className="small">{draw.delivered ? `${campaign?.hostName} đã trao lì xì cho bạn.` : `Đưa màn hình này cho ${campaign?.hostName} xem để nhận lì xì.`}</p>
      </div>
    );
  }

  if (view === 'own') {
    return (
      <div className="play">
        <Envelope mood="" />
        <h1 ref={heading} tabIndex={-1}>Đây là cuộc của bạn</h1>
        <p>Chủ trì không bốc trong cuộc của mình. Bạn gửi link này cho mọi người nhé.</p>
        <Link className="btn gold" href={`/quan-ly/${code}`}>Về trang quản lý</Link>
      </div>
    );
  }

  if (view !== 'open' || !campaign) {
    const [title, text] = CLOSED[view as keyof typeof CLOSED] ?? CLOSED.notfound;
    return (
      <div className="play">
        <Envelope mood="" />
        <h1 ref={heading} tabIndex={-1}>{title}</h1>
        <p className="quote">{text}</p>
      </div>
    );
  }

  return (
    <div className="play">
      <div className="stack" style={{ gap: 8 }}>
        <p>{campaign.hostName} mời bạn bốc lì xì</p>
        <h1 ref={heading} tabIndex={-1}>{campaign.name}</h1>
        {campaign.message && <p className="quote">{campaign.message}</p>}
      </div>
      <Envelope mood={busy ? 'shaking' : 'idle'} />
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="name">Tên của bạn</label>
          <input id="name" required minLength={2} maxLength={40} autoComplete="name" placeholder="Lan, con cô Hai" value={name}
            onChange={(e) => setName(e.target.value)} disabled={busy} aria-describedby="name-help" />
          <span id="name-help" className="small muted">Ghi tên để {campaign.hostName} nhận ra bạn khi trao.</span>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary big" disabled={busy}>{busy ? 'Đang bốc…' : 'Bốc lì xì'}</button>
        <p className="small muted">
          Mỗi người bốc một lần. Trang lưu tên, kết quả và dấu hiệu nhận biết trình duyệt, mạng để tránh bốc trùng. Chỉ {campaign.hostName} xem được; dữ liệu tự xóa sau {retentionDays} ngày kể từ khi kết thúc.
        </p>
      </form>
      <div>
        <p className="small" style={{ marginBottom: 8 }}>Trong bao có thể là</p>
        <div className="notes">{campaign.values.map((v) => <Note key={v} value={v} />)}</div>
      </div>
    </div>
  );
}
