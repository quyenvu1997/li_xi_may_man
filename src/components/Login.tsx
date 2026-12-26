'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError, messageOf } from '@/lib/api';
import { Qr } from './ui';

type Started = {
  mode: 'link' | 'code'; linkCode?: string; sent?: 'ok' | 'quota' | 'fail' | 'wait' | 'day';
  expiresAt: number; resendAt: number; botUrl: string | null;
};

const NOT_SENT: Record<string, string> = {
  quota: 'Bot đã hết hạn mức tin nhắn trong tháng nên không tự gửi được mã. Bạn thử nhắn MA cho bot, hoặc liên hệ người quản lý trang.',
  fail: 'Bot chưa gửi được mã. Bạn mở bot trong Zalo và nhắn MA để lấy mã.',
  wait: 'Bot vừa gửi mã cho lần đăng nhập trước. Bạn nhắn MA cho bot để lấy mã mới ngay, hoặc chờ để gửi lại.',
  day: 'Số này đã nhận đủ mã tự động hôm nay. Bạn nhắn MA cho bot để lấy mã.',
};
const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

export function Login({ simulate }: { simulate: boolean }) {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [started, setStarted] = useState<Started | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(0);
  const codeInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!started) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    if (started.mode === 'code') codeInput.current?.focus();
    return () => clearInterval(t);
  }, [started]);

  async function start(e?: FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError('');
    try {
      setStarted(await api<Started>('POST', '/api/auth/start', { phone }));
      setCode('');
    } catch (err) {
      setError(messageOf(err));
    }
    setBusy(false);
  }

  async function verify(value: string) {
    setBusy(true);
    setError('');
    try {
      await api('POST', '/api/auth/verify', { code: value });
      location.assign('/quan-ly');
    } catch (err) {
      setError(messageOf(err));
      setCode('');
      setBusy(false);
      if (err instanceof ApiError && err.code === 'restart') setStarted(null);
      else requestAnimationFrame(() => codeInput.current?.focus());
    }
  }

  if (!started) {
    return (
      <form className="stack" onSubmit={start}>
        <h2>Đăng nhập để tạo cuộc bốc thăm</h2>
        <div className="field">
          <label htmlFor="phone">Số điện thoại của bạn</label>
          <input id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0912 345 678" required
            value={phone} onChange={(e) => setPhone(e.target.value)} aria-describedby="phone-help" />
          <span id="phone-help" className="small muted">Mã đăng nhập gửi qua Zalo, miễn phí.</span>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary big" disabled={busy}>{busy ? 'Đang kiểm tra…' : 'Tiếp tục'}</button>
      </form>
    );
  }

  const left = Math.max(0, started.expiresAt - now);
  const wait = Math.max(0, started.resendAt - now);
  const openBot = started.botUrl && (
    <a className="btn" href={started.botUrl} target="_blank" rel="noreferrer">Mở Zalo Bot</a>
  );
  const codeField = (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); verify(code); }}>
      <input ref={codeInput} id="code" className="codebox" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
        aria-label="Mã 6 số" placeholder="••••••" value={code} disabled={busy}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, '').slice(0, 6);
          setCode(v);
          if (v.length === 6) verify(v);
        }} />
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary big" disabled={busy || code.length < 6}>{busy ? 'Đang kiểm tra…' : 'Đăng nhập'}</button>
    </form>
  );

  return (
    <div className="stack">
      <h2>{started.mode === 'link' ? 'Liên kết Zalo với số ' : 'Nhập mã cho số '}<span className="num">{phone}</span></h2>
      {started.mode === 'link' ? (
        <ol className="steps">
          <li>
            <span className="label">Nhắn mã này cho Zalo Bot</span>
            <div className="linkcode">{started.linkCode}</div>
            <div className="row">
              <button type="button" className="btn" onClick={() => navigator.clipboard?.writeText(started.linkCode!)}>Sao chép mã</button>
              {openBot}
            </div>
            {started.botUrl && (
              <details>
                <summary className="small">Đang dùng máy tính? Quét mã QR để mở bot trên điện thoại</summary>
                <Qr text={started.botUrl} label="Mã QR mở Zalo Bot" />
              </details>
            )}
          </li>
          <li>
            <span className="label">Nhập mã 6 số bot trả lời</span>
            {codeField}
          </li>
        </ol>
      ) : (
        <>
          {started.sent === 'ok'
            ? <p>Bot đã gửi mã 6 số vào Zalo của bạn. Chưa thấy mã? Nhắn <b>MA</b> cho bot.</p>
            : <p className="notice">{NOT_SENT[started.sent!]}</p>}
          {openBot && <div>{openBot}</div>}
          {codeField}
        </>
      )}
      {simulate && <BotSimulator suggestion={started.mode === 'link' ? started.linkCode! : 'MA'} />}
      <p className="small muted num">
        {now > 0 && (left > 0 ? `Mã còn hiệu lực ${clock(left)}` : started.mode === 'link' ? 'Mã liên kết đã hết hạn. Bạn lấy mã mới nhé.' : 'Mã đã hết hạn. Bạn gửi lại hoặc nhắn MA cho bot.')}
      </p>
      <div className="row between">
        <button type="button" className="link" disabled={busy || wait > 0} onClick={() => start()}>
          {started.mode === 'link' ? 'Lấy mã mới' : 'Gửi lại mã'}{wait > 0 && ` sau ${Math.ceil(wait / 1000)} giây`}
        </button>
        <button type="button" className="link" onClick={() => { setStarted(null); setError(''); }}>Đổi số điện thoại</button>
      </div>
    </div>
  );
}

/** Chỉ hiện khi chạy thử trên máy và chưa có bot thật. */
function BotSimulator({ suggestion }: { suggestion: string }) {
  const [text, setText] = useState(suggestion);
  const [reply, setReply] = useState('');
  useEffect(() => setText(suggestion), [suggestion]);
  return (
    <form className="sim" onSubmit={async (e) => {
      e.preventDefault();
      setReply((await api<{ reply: string | null }>('POST', '/api/dev/bot', { text })).reply ?? 'Bot không trả lời');
    }}>
      <label className="label" htmlFor="sim">Chạy thử: giả làm Zalo nhắn cho bot</label>
      <div className="linkbox">
        <input id="sim" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn">Gửi</button>
      </div>
      {reply && <output>{reply}</output>}
    </form>
  );
}
