import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="stage">
      <div className="play">
        <h1>Không tìm thấy trang này</h1>
        <p>Link có thể bị thiếu ký tự, hoặc bạn không có quyền xem.</p>
        <Link className="btn gold" href="/">Về trang chủ</Link>
      </div>
    </main>
  );
}
