import 'server-only';
import { randomInt } from 'node:crypto';
import {
  FieldPath, FieldValue, Timestamp,
  type DocumentReference, type DocumentSnapshot, type QueryDocumentSnapshot, type Transaction,
} from 'firebase-admin/firestore';
import { saveHostName } from './auth';
import { CFG, DAY } from './config';
import { hmac, randomCode } from './crypto';
import { db } from './db';
import { AppError } from './http';
import { sumBags, type Campaign, type Denom, type Draw, type MyDraw, type PublicState, type Status } from './shared';
import { pickWish } from './wishes';

const MAX_VALUE = 100_000_000;
const MAX_WISHES = 50;
const LINK_ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';

const campaigns = () => db().collection('campaigns');
const bagsOf = (ref: DocumentReference) => ref.collection('bags');
const drawsOf = (ref: DocumentReference) => ref.collection('draws');
const freeBags = (ref: DocumentReference) => bagsOf(ref).where('taken', '==', false);
const isId = (id: string) => /^[A-Za-z0-9]{12}$/.test(id);

type Stored = Omit<Campaign, 'id'> & { hostPhone: string; outOfBags?: boolean; purgeAt?: number };

/** Hết giờ thì coi như đã kết thúc ngay, không cần tiến trình nền (QT-06). */
function effectiveStatus(c: Stored): Status {
  return (c.status === 'open' || c.status === 'paused') && c.endsAt && c.endsAt <= Date.now() ? 'ended' : c.status;
}

function toCampaign(id: string, c: Stored): Campaign {
  const { name, hostName, message, endsAt, denoms, total, wishes, wishMode, createdAt, purged } = c;
  return { id, name, hostName, message, endsAt, denoms, total, wishes, wishMode, createdAt, purged: !!purged, status: effectiveStatus(c) };
}

// ---------- Kiểm tra dữ liệu nhập ----------

function text(v: unknown, label: string, min: number, max: number): string {
  const s = String(v ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
  if (s.length < min || s.length > max) {
    throw new AppError(400, min ? `${label} cần từ ${min} đến ${max} ký tự.` : `${label} tối đa ${max} ký tự.`);
  }
  return s;
}

export function parseDenoms(input: unknown): Denom[] {
  if (!Array.isArray(input) || !input.length) throw new AppError(400, 'Bạn thêm ít nhất một mệnh giá nhé.');
  const denoms = input.map((d) => ({ value: Number(d?.value), count: Number(d?.count) }));
  for (const { value, count } of denoms) {
    if (!Number.isInteger(value) || value < 1000 || value % 1000 || value > MAX_VALUE) {
      throw new AppError(400, 'Mệnh giá phải là bội số của 1.000đ, tối đa 100.000.000đ.');
    }
    if (!Number.isInteger(count) || count < 1) throw new AppError(400, 'Số bao của mỗi mệnh giá phải từ 1 trở lên.');
  }
  if (new Set(denoms.map((d) => d.value)).size !== denoms.length) throw new AppError(400, 'Có mệnh giá bị nhập trùng.');
  checkSize(denoms);
  return denoms.sort((a, b) => a.value - b.value);
}

function checkSize(denoms: Denom[]) {
  if (denoms.length > CFG.maxDenoms) throw new AppError(400, `Mỗi cuộc tối đa ${CFG.maxDenoms} mệnh giá.`);
  if (sumBags(denoms) > CFG.maxBags) throw new AppError(400, `Mỗi cuộc tối đa ${CFG.maxBags} bao.`);
}

/** Phần sửa được cả sau khi mở cuộc. */
function parseInfo(b: Record<string, unknown>) {
  const wishes = (Array.isArray(b.wishes) ? b.wishes : [])
    .map((w) => text(w, 'Mỗi lời chúc', 0, CFG.maxWishLength)).filter(Boolean);
  if (wishes.length > MAX_WISHES) throw new AppError(400, `Tối đa ${MAX_WISHES} lời chúc.`);
  const wishMode = b.wishMode === 'own' ? ('own' as const) : ('both' as const);
  if (wishMode === 'own' && !wishes.length) throw new AppError(400, 'Bạn chọn ít nhất một lời chúc nhé.');
  return {
    name: text(b.name, 'Tên cuộc', 2, 80),
    hostName: text(b.hostName, 'Tên người lì xì', 2, 40),
    message: text(b.message, 'Lời nhắn', 0, 300),
    wishes, wishMode,
  };
}

function parseInput(b: Record<string, unknown>) {
  const denoms = parseDenoms(b.denoms);
  const endsAt = b.endsAt == null ? null : Number(b.endsAt);
  if (endsAt !== null && !(Number.isSafeInteger(endsAt) && endsAt > Date.now())) {
    throw new AppError(400, 'Giờ kết thúc phải ở sau thời điểm hiện tại.');
  }
  return { ...parseInfo(b), endsAt, denoms, total: sumBags(denoms) };
}

// ---------- Chủ trì ----------

function owned(snap: DocumentSnapshot, phone: string): Stored {
  const c = snap.data() as Stored | undefined;
  // Cùng một thông báo cho "không có" và "của người khác", để không lộ cuộc có tồn tại.
  if (!c || c.hostPhone !== phone) throw new AppError(404, 'Không tìm thấy cuộc bốc thăm này.');
  return c;
}
function refOf(id: string) {
  if (!isId(id)) throw new AppError(404, 'Không tìm thấy cuộc bốc thăm này.');
  return campaigns().doc(id);
}

async function insertDraft(phone: string, input: ReturnType<typeof parseInput>) {
  const id = randomCode(12, LINK_ALPHABET);
  await campaigns().doc(id).create({ ...input, hostPhone: phone, status: 'draft', createdAt: Date.now(), purged: false } satisfies Stored);
  return id;
}

export async function createCampaign(phone: string, b: Record<string, unknown>) {
  const input = parseInput(b);
  await saveHostName(phone, input.hostName);
  return insertDraft(phone, input);
}

export async function editDraft(phone: string, id: string, b: Record<string, unknown>) {
  const input = parseInput(b);
  await inTx(phone, id, (tx, ref, c) => {
    if (c.status !== 'draft') throw new AppError(409, 'Cuộc đã mở nên không sửa được. Bạn chỉ có thể thêm bao.');
    tx.update(ref, input);
  });
}

function inTx<T>(phone: string, id: string, fn: (tx: Transaction, ref: DocumentReference, c: Stored) => T | Promise<T>): Promise<T> {
  const ref = refOf(id);
  return db().runTransaction(async (tx) => fn(tx, ref, owned(await tx.get(ref), phone)));
}

const endedFields = () => ({ status: 'ended' as const, purgeAt: Date.now() + CFG.retentionDays * DAY });

export async function runAction(phone: string, id: string, b: Record<string, unknown>): Promise<{ id: string }> {
  if (b.action === 'clone') {
    const c = owned(await refOf(id).get(), phone);
    const { hostName, message, denoms, total, wishes, wishMode } = c;
    const name = c.name.length > 70 ? c.name : `${c.name} (bản sao)`;
    return { id: await insertDraft(phone, { name, hostName, message, denoms, total, wishes, wishMode, endsAt: null }) };
  }

  await inTx(phone, id, async (tx, ref, c) => {
    const status = effectiveStatus(c);
    const need = (...allowed: Status[]) => {
      if (!allowed.includes(status)) {
        throw new AppError(409, status === 'ended' ? 'Cuộc đã kết thúc nên không thay đổi được nữa.' : 'Trạng thái cuộc vừa thay đổi. Bạn tải lại trang nhé.');
      }
    };
    switch (b.action) {
      case 'open':
        need('draft');
        if (c.endsAt && c.endsAt <= Date.now()) throw new AppError(400, 'Giờ kết thúc đã qua. Bạn sửa lại trước khi mở nhé.');
        for (const d of c.denoms) for (let i = 0; i < d.count; i++) tx.create(bagsOf(ref).doc(), { value: d.value, taken: false });
        tx.update(ref, { status: 'open', ...(c.endsAt ? { purgeAt: c.endsAt + CFG.retentionDays * DAY } : {}) });
        return;
      case 'editInfo':
        tx.update(ref, parseInfo(b));
        return;
      case 'pause':
        need('open');
        tx.update(ref, { status: 'paused' });
        return;
      case 'resume':
        need('paused');
        tx.update(ref, { status: 'open' });
        return;
      case 'close':
        need('open', 'paused');
        tx.update(ref, endedFields());
        return;
      case 'addBags': {
        need('open', 'paused');
        const extra = parseDenoms(b.denoms);
        const merged = new Map(c.denoms.map((d) => [d.value, d.count]));
        for (const d of extra) merged.set(d.value, (merged.get(d.value) ?? 0) + d.count);
        const denoms = [...merged].map(([value, count]) => ({ value, count })).sort((x, y) => x.value - y.value);
        checkSize(denoms);
        // Xếp lại vị trí mọi bao còn trống cùng bao mới, để bao cũ và bao mới có cơ hội bằng nhau.
        const free = await tx.get(freeBags(ref));
        for (const bag of free.docs) {
          tx.delete(bag.ref);
          tx.create(bagsOf(ref).doc(), { value: bag.data().value, taken: false });
        }
        for (const d of extra) for (let i = 0; i < d.count; i++) tx.create(bagsOf(ref).doc(), { value: d.value, taken: false });
        tx.update(ref, { denoms, total: sumBags(denoms) });
        return;
      }
      default:
        throw new AppError(400, 'Thao tác không hợp lệ.');
    }
  });
  return { id };
}

export async function deleteCampaign(phone: string, id: string) {
  const ref = refOf(id);
  const c = owned(await ref.get(), phone);
  if (!['draft', 'ended'].includes(effectiveStatus(c))) throw new AppError(409, 'Bạn đóng cuộc trước khi xóa nhé.');
  await db().recursiveDelete(ref);
}

export type CampaignSummary = Campaign & { drawn: number; undelivered: number };

export async function listCampaigns(phone: string): Promise<CampaignSummary[]> {
  const snap = await campaigns().where('hostPhone', '==', phone).get();
  const items = await Promise.all(
    snap.docs.map(async (d) => {
      const c = toCampaign(d.id, d.data() as Stored);
      if (c.status === 'draft' || c.purged) return { ...c, drawn: 0, undelivered: 0 };
      const [all, waiting] = await Promise.all([
        drawsOf(d.ref).count().get(),
        drawsOf(d.ref).where('delivered', '==', false).count().get(),
      ]);
      return { ...c, drawn: all.data().count, undelivered: waiting.data().count };
    }),
  );
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getOwned(phone: string, id: string): Promise<Campaign> {
  return toCampaign(id, owned(await refOf(id).get(), phone));
}

function toDraw(d: QueryDocumentSnapshot): Draw {
  const { name, value, wish, at, code, net, delivered } = d.data();
  return { id: d.id, name, value, wish, at, code, net, delivered };
}

/** Có `since` thì chỉ trả các lượt mới đổi, nên hỏi liên tục vẫn tốn rất ít lượt đọc Firestore. */
export async function getUpdates(phone: string, id: string, since?: number) {
  // Lùi 10 giây phòng khi đồng hồ máy chủ và Firestore lệch nhau; trình duyệt gộp theo id.
  const cursor = Date.now() - 10_000;
  const campaign = await getOwned(phone, id);
  const draws = drawsOf(campaigns().doc(id));
  const snap = await (since ? draws.where('updatedAt', '>', Timestamp.fromMillis(since)) : draws).get();
  return { campaign, draws: snap.docs.map(toDraw), cursor };
}

export async function setDelivered(phone: string, id: string, drawId: string, delivered: unknown) {
  if (typeof delivered !== 'boolean' || !/^[0-9a-f]{64}$/.test(drawId)) throw new AppError(400, 'Dữ liệu gửi lên không hợp lệ.');
  const ref = refOf(id);
  owned(await ref.get(), phone);
  const drawRef = drawsOf(ref).doc(drawId);
  if (!(await drawRef.get()).exists) throw new AppError(404, 'Không tìm thấy lượt bốc này.');
  await drawRef.update({ delivered, updatedAt: FieldValue.serverTimestamp() });
}

// ---------- Người tham gia ----------

const drawIdOf = (browserId: string) => hmac(`browser:${browserId}`);
const toMyDraw = (d: DocumentSnapshot): MyDraw => {
  const { name, value, wish, at, code, delivered } = d.data()!;
  return { name, value, wish, at, code, delivered };
};

export async function getPublicState(id: string, browserId?: string, hostPhone?: string | null): Promise<PublicState> {
  if (!isId(id)) return { kind: 'notfound' };
  const ref = campaigns().doc(id);
  const [snap, mine] = await Promise.all([
    ref.get(), browserId ? drawsOf(ref).doc(drawIdOf(browserId)).get() : null,
  ]);
  const c = snap.data() as Stored | undefined;
  if (!c) return { kind: 'notfound' };
  const campaign = { id, name: c.name, hostName: c.hostName, message: c.message, values: c.denoms.map((d) => d.value) };
  // Kiểm tra "đã bốc" trước "còn bao": người đã trúng luôn xem lại được kết quả.
  if (mine?.exists) return { kind: 'result', campaign, draw: toMyDraw(mine) };
  if (hostPhone && c.hostPhone === hostPhone) return { kind: 'own', campaign };
  const status = effectiveStatus(c);
  if (status === 'open' && (await endIfEmpty(ref))) return { kind: 'ended', campaign };
  return { kind: status, campaign };
}

/** Bao trống tính từ một vị trí ngẫu nhiên, để nhiều người bấm cùng lúc ít giành nhau một bao. */
async function someFreeBags(ref: DocumentReference) {
  const q = freeBags(ref).orderBy(FieldPath.documentId());
  const cursor = bagsOf(ref).doc().id;
  let snap = await q.startAt(cursor).limit(8).get();
  if (snap.size < 8) snap = await q.limit(16).get();
  return snap.docs;
}

// Bao đang được lấy trong tiến trình này. Chỉ để đỡ tranh chấp cho nhanh; việc không trùng bao do Firestore bảo đảm.
const claiming = new Map<string, Promise<unknown>>();

/** Kết thúc cuộc nếu hết bao. Đọc lại trong transaction phòng khi chủ trì vừa thêm bao. */
async function endIfEmpty(ref: DocumentReference): Promise<boolean> {
  if (!(await freeBags(ref).limit(1).get()).empty) return false;
  // Vài người lấy các bao cuối cùng lúc thì chỉ một người kết thúc cuộc, những người khác chờ chung.
  if (await ending.get(ref.path)?.catch(() => false)) return true;
  const run = db().runTransaction(async (tx) => {
    const [c, free] = await Promise.all([tx.get(ref), tx.get(freeBags(ref).limit(1))]);
    if (!free.empty) return false;
    const status = (c.data() as Stored | undefined)?.status;
    if (status === 'open' || status === 'paused') tx.update(ref, { ...endedFields(), outOfBags: true });
    return true;
  });
  ending.set(ref.path, run);
  return run.finally(() => { if (ending.get(ref.path) === run) ending.delete(ref.path); });
}
const ending = new Map<string, Promise<boolean>>();

const LAST_GONE = () => new AppError(409, 'Tiếc quá, bao cuối cùng vừa có người bốc.', 'last_gone');
// gRPC: NOT_FOUND, ALREADY_EXISTS, FAILED_PRECONDITION, ABORTED; và DEADLINE_EXCEEDED, UNAVAILABLE khi không rõ đã ghi chưa
const CONFLICT = new Set([5, 6, 9, 10, 4, 14]);

export async function draw(
  id: string, browserId: string, nameInput: unknown, net: string, hostPhone: string | null,
): Promise<{ draw: MyDraw; repeated: boolean }> {
  if (!isId(id)) throw new AppError(404, 'Link không đúng. Bạn kiểm tra lại với người gửi nhé.', 'notfound');
  const ref = campaigns().doc(id);
  const drawRef = drawsOf(ref).doc(drawIdOf(browserId));
  const [snap, mine] = await Promise.all([ref.get(), drawRef.get()]);
  const c = snap.data() as Stored | undefined;
  if (!c) throw new AppError(404, 'Link không đúng. Bạn kiểm tra lại với người gửi nhé.', 'notfound');
  if (mine.exists) return { draw: toMyDraw(mine), repeated: true };
  if (c.hostPhone === hostPhone) throw new AppError(403, 'Bạn là chủ trì nên không bốc trong cuộc của mình.', 'own');
  const status = effectiveStatus(c);
  if (status === 'ended') {
    if (c.outOfBags) throw LAST_GONE();
    throw new AppError(409, 'Cuộc bốc thăm đã kết thúc. Chúc bạn năm mới an khang!', 'ended');
  }
  if (status === 'paused') throw new AppError(409, 'Cuộc bốc thăm đang tạm dừng, bạn quay lại sau nhé.', 'paused');
  if (status === 'draft') throw new AppError(409, 'Cuộc bốc thăm chưa bắt đầu, bạn quay lại sau nhé.', 'draft');
  const name = text(nameInput, 'Tên', 2, 40);

  for (let attempt = 0; attempt < 60; attempt++) {
    const free = await someFreeBags(ref);
    // Người lấy bao cuối sẽ kết thúc cuộc; người trượt không ghi gì, để khỏi giành nhau document của cuộc.
    if (!free.length) throw LAST_GONE();
    const idle = free.filter((b) => !claiming.has(b.ref.path));
    if (!idle.length) {
      // Mọi bao tìm thấy đều đang có người lấy: chờ một lượt xong rồi xem lại.
      await claiming.get(free[randomInt(free.length)].ref.path)?.catch(() => {});
      continue;
    }
    const bag = idle[randomInt(idle.length)];
    const value: number = bag.data().value;
    const result: MyDraw = { name, value, wish: pickWish(c, value), at: Date.now(), code: randomCode(6), delivered: false };
    try {
      // Ghi cả hai hoặc không ghi gì (QT-02). Không dùng batch.commit(): khi tranh chấp SDK tự chờ hơn 1 giây
      // rồi thử lại đúng bao đã mất, còn vòng lặp này chọn ngay bao khác.
      const claim = db().runTransaction(async (tx) => {
        tx.create(drawRef, { ...result, net, updatedAt: FieldValue.serverTimestamp() });
        tx.update(bag.ref, { taken: true }, { lastUpdateTime: bag.updateTime });
      }, { maxAttempts: 1 });
      claiming.set(bag.ref.path, claim);
      await claim.finally(() => claiming.delete(bag.ref.path));
    } catch (e) {
      if (!CONFLICT.has((e as { code?: number }).code ?? -1)) throw e;
      const existing = await drawRef.get();
      if (existing.exists) return { draw: toMyDraw(existing), repeated: true };
      await new Promise((r) => setTimeout(r, randomInt(10, 60)));
      continue;
    }
    // Lượt bốc đã lưu xong; lỗi ở bước này không được làm hỏng kết quả, lần mở link sau sẽ tự xử lý.
    await endIfEmpty(ref).catch((e) => console.error(e));
    return { draw: result, repeated: false };
  }
  throw new AppError(503, 'Đang có rất nhiều người bốc. Bạn bấm lại nhé.');
}

// ---------- Dọn dữ liệu hằng ngày ----------

export async function purgeOld() {
  const old = await campaigns().where('purgeAt', '<', Date.now()).limit(50).get();
  for (const d of old.docs) {
    await db().recursiveDelete(drawsOf(d.ref));
    await db().recursiveDelete(bagsOf(d.ref));
    await d.ref.update({ status: 'ended', purged: true, purgeAt: FieldValue.delete() });
  }
  return old.size;
}
