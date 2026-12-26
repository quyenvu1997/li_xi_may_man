'use client';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import type { Campaign } from '@/lib/shared';
import { Dialog, Qr } from './ui';

const FB_APP_ID = process.env.NEXT_PUBLIC_FB_APP_ID;

/** Ảnh QR kèm tên cuộc, để người nhận biết ảnh này là gì. */
async function qrImage(url: string, title: string): Promise<File> {
  const qr = document.createElement('canvas');
  await QRCode.toCanvas(qr, url, { width: 800, margin: 2 });
  const c = document.createElement('canvas');
  c.width = 900; c.height = 1080;
  const g = c.getContext('2d')!;
  const font = getComputedStyle(document.body).fontFamily;
  g.fillStyle = '#8f0f1c'; g.fillRect(0, 0, 900, 1080);
  g.textAlign = 'center';
  g.fillStyle = '#ffc93c'; g.font = `700 46px ${font}`; g.fillText(title, 450, 90, 820);
  g.fillStyle = '#fff'; g.font = `500 32px ${font}`; g.fillText('Quét mã để bốc lì xì', 450, 145, 820);
  g.drawImage(qr, 50, 190, 800, 800);
  g.font = `400 26px ${font}`; g.fillText(url.replace(/^https?:\/\//, ''), 450, 1040, 820);
  const blob = await new Promise<Blob>((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('Không tạo được ảnh'))), 'image/png'));
  return new File([blob], 'ma-qr-li-xi.png', { type: 'image/png' });
}

export function ShareBox({ campaign, toast }: { campaign: Campaign; toast: (s: string) => void }) {
  const [url, setUrl] = useState('');
  const [full, setFull] = useState(false);
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    setUrl(`${location.origin}/b/${campaign.id}`);
    setPhone(matchMedia('(pointer: coarse)').matches);
  }, [campaign.id]);
  const text = `${campaign.hostName} mời bạn bốc lì xì: ${campaign.name}`;

  const copy = () => navigator.clipboard.writeText(url).then(() => true, () => false);
  const systemShare = (data: ShareData) => navigator.share(data).catch((e) => {
    if (e?.name !== 'AbortError') toast('Máy không mở được menu chia sẻ. Bạn sao chép link để gửi nhé.');
  });

  /** Luôn sao chép link trước, để vẫn dán được khi trang chia sẻ của Zalo hoặc Messenger không mở. */
  function copyThenOpen(app: string, site: string) {
    copy().then((ok) => toast(ok ? `Chọn người hoặc nhóm trong ${app}. Link cũng đã được sao chép để dán nếu cần.` : 'Không sao chép được. Bạn chọn link và sao chép bằng tay nhé.'));
    window.open(site, '_blank', 'noopener,width=640,height=720');
  }
  const zaloShare = () => `https://sp.zalo.me/share_inline?d=${encodeURIComponent(btoa(JSON.stringify({ url })))}`;
  // Hộp gửi tin của Facebook cần App ID; chưa có thì chỉ mở được trang tin nhắn.
  const messengerShare = () => FB_APP_ID
    ? `https://www.facebook.com/dialog/send?${new URLSearchParams({ app_id: FB_APP_ID, link: url, redirect_uri: url })}`
    : 'https://www.facebook.com/messages/';
  async function sendImage() {
    const file = await qrImage(url, campaign.name);
    if (phone && navigator.canShare?.({ files: [file] })) return systemShare({ files: [file], text: `${text} ${url}` });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    toast('Đã tải ảnh QR về máy.');
  }

  return (
    <section className="card stack" id="chia-se">
      <h2>Mời mọi người bốc</h2>
      <Qr text={url} label="Mã QR của cuộc bốc thăm" />
      <div className="row" style={{ justifyContent: 'center' }}>
        <button className="btn primary" onClick={() => setFull(true)}>Phóng to QR</button>
        <button className="btn" onClick={() => sendImage().catch(() => toast('Không tạo được ảnh QR. Bạn thử lại nhé.'))}>{phone ? 'Gửi ảnh QR' : 'Tải ảnh QR'}</button>
      </div>
      <div className="linkbox">
        <input readOnly value={url} aria-label="Link bốc thăm" onFocus={(e) => e.target.select()} />
        <button className="btn" onClick={async () => toast((await copy()) ? 'Đã sao chép link.' : 'Không sao chép được. Bạn chọn link và sao chép bằng tay nhé.')}>Sao chép</button>
      </div>
      <div className="share">
        <button className="btn" onClick={() => (phone && 'share' in navigator ? systemShare({ title: campaign.name, text, url }) : copyThenOpen('Zalo', zaloShare()))}>Zalo</button>
        {phone
          ? <a className="btn" href={`fb-messenger://share/?link=${encodeURIComponent(url)}`}>Messenger</a>
          : <button className="btn" onClick={() => copyThenOpen('Messenger', messengerShare())}>Messenger</button>}
      </div>
      <Dialog open={full} onClose={() => setFull(false)} label="Mã QR toàn màn hình" full>
        <div><h1>{campaign.name}</h1><p>Quét mã để bốc lì xì</p></div>
        <Qr text={url} label="Mã QR của cuộc bốc thăm" />
        <button className="btn" onClick={() => setFull(false)}>Đóng</button>
      </Dialog>
    </section>
  );
}
