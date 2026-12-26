'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { CampaignSummary } from '@/lib/campaigns';
import { money, STATUS_LABEL, sumMoney, type Status } from '@/lib/shared';
import { Bar, StatusPill } from './ui';

const FILTERS: (Status | 'all')[] = ['all', 'open', 'paused', 'draft', 'ended'];

export function CampaignList({ items }: { items: CampaignSummary[] }) {
  const [filter, setFilter] = useState<Status | 'all'>('all');
  const shown = items.filter((c) => filter === 'all' || c.status === filter);

  if (!items.length) {
    return (
      <div className="card empty">
        <h1>Bạn chưa có cuộc bốc thăm nào</h1>
        <p className="muted">Nhập mệnh giá và số bao, xong là có link để gửi mọi người.</p>
        <Link className="btn primary" href="/quan-ly/moi">Tạo cuộc đầu tiên</Link>
      </div>
    );
  }
  return (
    <>
      <div className="row between">
        <h1>Cuộc bốc thăm của bạn</h1>
        <Link className="btn primary" href="/quan-ly/moi">Tạo cuộc mới</Link>
      </div>
      <div className="tabs" role="group" aria-label="Lọc theo trạng thái">
        {FILTERS.map((f) => (
          <button key={f} className="tab" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {f === 'all' ? 'Tất cả' : STATUS_LABEL[f]} ({f === 'all' ? items.length : items.filter((c) => c.status === f).length})
          </button>
        ))}
      </div>
      {!shown.length && <p className="card empty muted">Không có cuộc nào ở trạng thái này.</p>}
      <div className="campaigns">
        {shown.map((c) => (
          <Link key={c.id} className="card campaign" href={`/quan-ly/${c.id}`}>
            <div className="row between"><StatusPill status={c.status} /><span className="small muted num">{c.total} bao, {money(sumMoney(c.denoms))}</span></div>
            <h2>{c.name}</h2>
            {c.status === 'draft' ? <p className="small muted">Chưa mở. Bấm để xem lại và mở.</p>
              : c.purged ? <p className="small muted">Dữ liệu người tham gia đã được xóa.</p>
                : (
                  <div className="stack" style={{ gap: 6 }}>
                    <Bar value={c.drawn} total={c.total} />
                    <div className="row between small num">
                      <span>Đã bốc {c.drawn}/{c.total}</span>
                      <b>{c.undelivered ? `${c.undelivered} chưa trao` : c.drawn ? 'Đã trao hết' : ''}</b>
                    </div>
                  </div>
                )}
          </Link>
        ))}
      </div>
    </>
  );
}
