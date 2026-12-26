import writeExcelFile from 'write-excel-file/node';
import { getUpdates } from '@/lib/campaigns';
import { route } from '@/lib/http';
import { requireHost } from '@/lib/session';
import { findSuspects, time } from '@/lib/shared';

export const GET = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const { draws } = await getUpdates(await requireHost(), id);
  const suspects = findSuspects(draws);
  const head = ['STT', 'Tên', 'Mệnh giá (đ)', 'Giờ bốc', 'Mã lượt bốc', 'Trạng thái', 'Nghi trùng'];
  const rows = draws.sort((a, b) => a.at - b.at).map((d, i) => [
    { value: i + 1 }, { value: d.name }, { value: d.value, format: '#,##0' }, { value: time(d.at) },
    { value: d.code }, { value: d.delivered ? 'Đã trao' : 'Chưa trao' }, { value: suspects.get(d.id) ?? '' },
  ]);
  const file = await writeExcelFile([head.map((value) => ({ value, fontWeight: 'bold' as const })), ...rows], {
    sheet: 'Kết quả',
    columns: [6, 28, 14, 20, 14, 14, 42].map((width) => ({ width })),
  }).toBuffer();
  return new Response(new Uint8Array(file), {
    headers: {
      'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'content-disposition': `attachment; filename="ket-qua-li-xi-${id}.xlsx"`,
    },
  });
});
