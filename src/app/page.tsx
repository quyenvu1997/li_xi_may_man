import { redirect } from 'next/navigation';
import { Login } from '@/components/Login';
import { simulateBot } from '@/lib/config';
import { currentHost } from '@/lib/session';

export default async function Home() {
  if (await currentHost()) redirect('/quan-ly');
  return (
    <main className="stage">
      <div className="home">
        <section className="stack">
          <h1>{'Bốc thăm lì\u00a0xì cho cả nhà'}</h1>
          <p className="lead">Bạn chọn mệnh giá và số bao. Mọi người quét một mã QR, nhập tên rồi bốc. Ai được bao nhiêu, đã trao hay chưa, bạn xem ngay trên web.</p>
          <ol className="intro">
            <li>Tạo cuộc, nhập mệnh giá và số bao</li>
            <li>Gửi link hoặc mã QR qua Zalo, Facebook, Messenger</li>
            <li>Xem kết quả và đánh dấu khi đã trao</li>
          </ol>
        </section>
        <section className="panel"><Login simulate={simulateBot()} /></section>
      </div>
    </main>
  );
}
