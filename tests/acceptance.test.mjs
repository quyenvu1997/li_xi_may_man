// Kiểm thử các kịch bản nghiệm thu qua HTTP, với Firestore emulator và một máy chủ Zalo giả.
// Chạy: npm test
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

assert.ok(process.env.FIRESTORE_EMULATOR_HOST, 'Chỉ chạy với emulator, không chạy trên dữ liệu thật');
initializeApp({ projectId: 'demo-li-xi' });
const store = getFirestore();

const PORT = Number(process.env.TEST_PORT || 3457), ZALO_PORT = PORT + 1000, BASE = `http://localhost:${PORT}`, HOOK = 'webhook-secret-test';
// Số và Zalo khác nhau mỗi lần chạy, để chạy lại được trên cùng một emulator.
const RUN = String(Math.floor(Math.random() * 1e6)).padStart(6, '0');
const phoneNo = (n) => `09${RUN}${String(n).padStart(2, '0')}`;
const zaloNo = (n) => `z${RUN}-${n}`;
const inbox = [];
let zaloMode = 'ok', app, zalo, messageNo = 0;

before(async () => {
  zalo = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c)).on('end', () => {
      if (zaloMode === 'ok') inbox.push(JSON.parse(raw));
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify(zaloMode === 'ok' ? { ok: true, result: {} } : { ok: false, error_code: 429, description: 'Quota exceeded' }));
    });
  }).listen(ZALO_PORT);
  app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], {
    env: {
      ...process.env, NODE_ENV: 'production', SESSION_SECRET: 'x'.repeat(40), ZALO_BOT_TOKEN: 'test', ZALO_API_BASE: `http://localhost:${ZALO_PORT}`,
      ZALO_WEBHOOK_SECRET: HOOK, CRON_SECRET: 'cron-test',
    },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  for (let i = 0; i < 100; i++) {
    if (await fetch(BASE).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Web không khởi động được');
});
after(() => { app?.kill(); zalo?.close(); });

/** Một trình duyệt: giữ cookie riêng. */
function browser(ip = `10.0.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`) {
  const jar = new Map();
  return async (method, path, data) => {
    const res = await fetch(BASE + path, {
      method, redirect: 'manual',
      headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), 'content-type': 'application/json', 'x-real-ip': ip, 'user-agent': 'Android' },
      body: data ? JSON.stringify(data) : undefined,
    });
    for (const c of res.headers.getSetCookie()) {
      const [k, v] = c.split(';')[0].split('=');
      v ? jar.set(k, v) : jar.delete(k);
    }
    const isJson = res.headers.get('content-type')?.includes('json');
    return { status: res.status, data: isJson ? await res.json() : Buffer.from(await res.arrayBuffer()), location: res.headers.get('location') };
  };
}
async function say(zaloId, text, { secret = HOOK, id = `m${++messageNo}` } = {}) {
  const count = inbox.length;
  const res = await fetch(`${BASE}/api/zalo/webhook`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-bot-api-secret-token': secret },
    body: JSON.stringify({ event_name: 'message.text.received', message: { message_id: id, text, from: { id: zaloId, display_name: 'Ted' }, chat: { id: zaloId, chat_type: 'PRIVATE' } } }),
  });
  return { status: res.status, reply: inbox.slice(count).findLast((m) => m.chat_id === zaloId)?.text };
}
const codeIn = (t) => t?.match(/\b\d{6}\b/)?.[0];
const wrongOf = (code) => (code === '111111' ? '222222' : '111111');

async function login(phone, zaloId) {
  const b = browser();
  const s = await b('POST', '/api/auth/start', { phone });
  assert.equal(s.data.mode, 'link');
  const { reply } = await say(zaloId, phone);
  assert.equal((await b('POST', '/api/auth/verify', { code: codeIn(reply) })).status, 200);
  return b;
}
const campaign = (denoms, extra = {}) => ({ name: 'Tết nhà mình', hostName: 'Chú Ba', message: 'Chúc cả nhà vui', endsAt: null, denoms, wishes: [], wishMode: 'both', ...extra });
async function open(host, denoms, extra) {
  const { data, status } = await host('POST', '/api/campaigns', campaign(denoms, extra));
  assert.equal(status, 200, JSON.stringify(data));
  assert.equal((await host('POST', `/api/campaigns/${data.id}/action`, { action: 'open' })).status, 200);
  return data.id;
}
const act = (host, id, action, extra) => host('POST', `/api/campaigns/${id}/action`, { action, ...extra });
async function guest(id, ip) {
  const g = browser(ip);
  await g('GET', `/b/${id}`);
  return g;
}
const pick = (g, id, name = 'Lan') => g('POST', `/api/b/${id}/draw`, { name });
const state = async (g, id) => (await g('GET', `/api/b/${id}`)).data;

test('KB 1, 2, 3, 4: đăng nhập qua Zalo', async () => {
  const b = browser();
  assert.equal((await b('POST', '/api/auth/start', { phone: '12345' })).status, 400);
  const s = await b('POST', '/api/auth/start', { phone: `+84 ${phoneNo(99).slice(1)}` });
  assert.equal(s.data.mode, 'link');
  assert.equal((await say(zaloNo(99), phoneNo(99), { secret: 'sai' })).status, 403);
  const code = codeIn((await say(zaloNo(99), phoneNo(99))).reply);
  assert.ok(code);
  assert.equal(codeIn((await say(zaloNo(97), phoneNo(99))).reply), undefined, 'số đã nối thì Zalo khác không chen vào được');
  assert.match((await b('POST', '/api/auth/verify', { code: wrongOf(code) })).data.error, /Mã không đúng/);
  assert.equal((await browser()('POST', '/api/auth/verify', { code })).status, 400, 'mã chỉ dùng trên trình duyệt đã yêu cầu');
  assert.equal((await b('POST', '/api/auth/verify', { code })).status, 200);
  assert.equal((await b('GET', '/quan-ly')).status, 200);
  assert.equal((await b('POST', '/api/auth/verify', { code })).status, 400, 'mã đã dùng');

  // Lần sau bot tự gửi mã
  const again = browser();
  const s2 = await again('POST', '/api/auth/start', { phone: phoneNo(99) });
  assert.deepEqual([s2.data.mode, s2.data.sent], ['code', 'ok']);
  assert.equal(inbox.at(-1).chat_id, zaloNo(99));
  assert.equal((await again('POST', '/api/auth/verify', { code: codeIn(inbox.at(-1).text) })).status, 200);

  // Yêu cầu lại quá sớm: bot không tự gửi, nhắn MA vẫn có mã
  const third = browser();
  assert.equal((await third('POST', '/api/auth/start', { phone: phoneNo(99) })).data.sent, 'wait');
  assert.equal(codeIn((await say(zaloNo(98), 'MA')).reply), undefined, 'Zalo khác nhắn MA không lấy được mã');
  const ma = codeIn((await say(zaloNo(99), 'ma')).reply);
  assert.equal((await third('POST', '/api/auth/verify', { code: ma })).status, 200);
});

test('ZL-01, ZL-05: khóa khi sai 5 lần, báo hết hạn mức', async () => {
  await login(phoneNo(1), zaloNo(1));
  zaloMode = 'quota';
  const b = browser();
  const s = await b('POST', '/api/auth/start', { phone: phoneNo(1) });
  zaloMode = 'ok';
  assert.equal(s.data.sent, 'quota');
  const code = codeIn((await say(zaloNo(1), 'MÃ')).reply);
  for (let i = 0; i < 4; i++) assert.equal((await b('POST', '/api/auth/verify', { code: wrongOf(code) })).status, 400);
  assert.equal((await b('POST', '/api/auth/verify', { code: wrongOf(code) })).status, 429);
  assert.equal((await b('POST', '/api/auth/verify', { code })).status, 429, 'đang khóa thì mã đúng cũng không vào được');
});

test('KB 6, 7, 8, 9: một trình duyệt một lượt, thiết bị khác vẫn bốc', async () => {
  const host = await login(phoneNo(2), zaloNo(2));
  const id = await open(host, [{ value: 20000, count: 3 }, { value: 50000, count: 2 }]);
  const g = await guest(id, '1.1.1.1');
  const many = await Promise.all(Array.from({ length: 10 }, (_, i) => pick(g, id, `Lan ${i}`)));
  assert.equal(new Set(many.map((r) => r.data.draw.code)).size, 1, 'bấm liên tục chỉ một lượt');
  for (let i = 0; i < 10; i++) {
    const s = await state(g, id);
    assert.equal(s.kind, 'result');
    assert.deepEqual(s.draw, many[0].data.draw);
  }
  assert.equal((await pick(g, id, 'Tên khác')).data.repeated, true);
  const g2 = await guest(id, '1.1.1.1');
  assert.equal((await pick(g2, id, 'Hùng')).data.repeated, false);
  const { draws } = (await host('GET', `/api/campaigns/${id}`)).data;
  assert.equal(draws.length, 2);
  assert.equal(draws[0].net, draws[1].net, 'cùng mạng, cùng loại máy');
  assert.equal((await pick(browser(), id)).data.code, 'cookie');
  assert.equal((await pick(await guest(id), id, 'A')).status, 400, 'tên quá ngắn');
});

test('KB 10: còn 1 bao, 50 người bấm cùng lúc', async () => {
  const host = await login(phoneNo(3), zaloNo(3));
  const id = await open(host, [{ value: 500000, count: 1 }]);
  const guests = await Promise.all(Array.from({ length: 50 }, () => guest(id)));
  const res = await Promise.all(guests.map((g) => pick(g, id)));
  assert.equal(res.filter((r) => r.status === 200).length, 1);
  assert.equal(res.filter((r) => r.data.error === 'Tiếc quá, bao cuối cùng vừa có người bốc.').length, 49);
});

test('KB 11, 12, 13: 100 người bốc 20 bao, khớp mệnh giá, tự kết thúc', async () => {
  const host = await login(phoneNo(4), zaloNo(4));
  const denoms = [{ value: 20000, count: 10 }, { value: 50000, count: 6 }, { value: 100000, count: 3 }, { value: 500000, count: 1 }];
  const id = await open(host, denoms);
  const guests = await Promise.all(Array.from({ length: 100 }, () => guest(id)));
  assert.deepEqual((await state(guests[0], id)).campaign.values, undefined, 'người bốc không thấy các mệnh giá');
  const t = Date.now(), took = [];
  const res = await Promise.all(guests.map((g) => pick(g, id).finally(() => took.push(Date.now() - t))));
  console.log(`100 người bốc cùng lúc: một nửa xong sau ${took[49]} ms, tất cả xong sau ${took[99]} ms`);
  assert.equal(res.filter((r) => r.status === 200).length, 20);
  const { draws, campaign: c } = (await host('GET', `/api/campaigns/${id}`)).data;
  for (const d of denoms) assert.equal(draws.filter((x) => x.value === d.value).length, d.count);
  assert.equal(c.status, 'ended');
  assert.equal((await state(await guest(id), id)).kind, 'ended');
  const winner = res.findIndex((r) => r.status === 200);
  assert.deepEqual((await state(guests[winner], id)).draw, res[winner].data.draw, 'mở lại link thấy đúng kết quả');
});

test('KB 14, 15: trạng thái trao và quyền xem', async () => {
  const [a, b] = await Promise.all([login(phoneNo(5), zaloNo(5)), login(phoneNo(6), zaloNo(6))]);
  const id = await open(a, [{ value: 10000, count: 5 }]);
  const g = await guest(id);
  await pick(g, id);
  const first = (await a('GET', `/api/campaigns/${id}`)).data;
  const d = first.draws[0];
  assert.equal(d.delivered, false);
  for (const delivered of [true, false]) {
    assert.equal((await a('PATCH', `/api/campaigns/${id}/draws/${d.id}`, { delivered })).status, 200);
    assert.equal((await a('GET', `/api/campaigns/${id}?since=${first.cursor}`)).data.draws[0].delivered, delivered);
    assert.equal((await state(g, id)).draw.delivered, delivered);
  }
  assert.equal((await b('GET', `/api/campaigns/${id}`)).status, 404);
  assert.equal((await b('GET', `/quan-ly/${id}`)).status, 404);
  assert.equal((await b('GET', `/api/campaigns/${id}/export`)).status, 404);
  assert.equal((await act(b, id, 'close')).status, 404);
  assert.equal((await act(b, id, 'clone')).status, 404);
  assert.equal((await act(b, id, 'editInfo', campaign([]))).status, 404);
  assert.equal((await b('DELETE', `/api/campaigns/${id}`)).status, 404);
  assert.equal((await b('PATCH', `/api/campaigns/${id}/draws/${d.id}`, { delivered: true })).status, 404);
  assert.equal((await browser()('GET', `/api/campaigns/${id}`)).status, 401);
  assert.equal((await pick(a, id)).status, 400, 'chưa có cookie trình duyệt');
  await a('GET', `/b/${id}`);
  assert.equal((await pick(a, id)).data.code, 'own', 'chủ trì không bốc cuộc của mình');
  const xlsx = await a('GET', `/api/campaigns/${id}/export`);
  assert.equal(xlsx.data.subarray(0, 2).toString(), 'PK');
});

test('Vòng đời cuộc: nháp, tạm dừng, thêm bao, đóng, nhân bản, xóa, hết giờ', async () => {
  const host = await login(phoneNo(7), zaloNo(7));
  const bad = async (denoms, extra) => (await host('POST', '/api/campaigns', campaign(denoms, extra))).status;
  assert.equal(await bad([{ value: 1500, count: 1 }]), 400);
  assert.equal(await bad([{ value: 1000, count: 0 }]), 400);
  assert.equal(await bad([{ value: 1000, count: 1 }, { value: 1000, count: 2 }]), 400);
  assert.equal(await bad([{ value: 1000, count: 501 }]), 400);
  assert.equal(await bad([{ value: 1000, count: 1 }], { wishes: ['a'.repeat(121)] }), 400);
  assert.equal(await bad([{ value: 1000, count: 1 }], { wishMode: 'own' }), 400);

  const { data: { id } } = await host('POST', '/api/campaigns', campaign([{ value: 1000, count: 2 }], { wishes: ['Lộc riêng'], wishMode: 'own' }));
  const g = await guest(id);
  assert.equal((await state(g, id)).kind, 'draft');
  assert.equal((await pick(g, id)).status, 409);
  await act(host, id, 'open');
  assert.equal((await act(host, id, 'open')).status, 409);
  await act(host, id, 'pause');
  assert.equal((await pick(g, id)).data.code, 'paused');
  await act(host, id, 'resume');
  assert.equal((await pick(g, id)).data.draw.wish, 'Lộc riêng');
  assert.equal((await host('PUT', `/api/campaigns/${id}`, campaign([{ value: 1000, count: 9 }]))).status, 409);
  assert.equal((await act(host, id, 'addBags', { denoms: [{ value: 1000, count: 1 }, { value: 5000, count: 2 }] })).status, 200);
  const c = (await host('GET', `/api/campaigns/${id}`)).data.campaign;
  assert.deepEqual([c.total, c.denoms], [5, [{ value: 1000, count: 3 }, { value: 5000, count: 2 }]]);
  assert.equal((await host('DELETE', `/api/campaigns/${id}`)).status, 409);
  await act(host, id, 'close');
  assert.equal((await act(host, id, 'resume')).status, 409, 'không mở lại được');
  assert.equal((await pick(await guest(id), id)).data.code, 'ended');
  assert.equal((await state(g, id)).kind, 'result');
  const info = { name: 'Tên mới', hostName: 'Cô Tư', message: '', wishes: ['Câu mới'], wishMode: 'own' };
  assert.equal((await act(host, id, 'editInfo', { ...info, name: 'x' })).status, 400);
  assert.equal((await act(host, id, 'editInfo', { ...info, denoms: [{ value: 9000, count: 9 }], status: 'open' })).status, 200);
  const edited = (await host('GET', `/api/campaigns/${id}`)).data.campaign;
  assert.deepEqual([edited.name, edited.hostName, edited.wishes, edited.status, edited.total], ['Tên mới', 'Cô Tư', ['Câu mới'], 'ended', 5], 'chỉ sửa thông tin, không đụng tới bao và trạng thái');
  const copy = (await act(host, id, 'clone')).data.id;
  assert.notEqual(copy, id);
  assert.equal((await host('GET', `/api/campaigns/${copy}`)).data.campaign.status, 'draft');
  assert.equal((await host('DELETE', `/api/campaigns/${id}`)).status, 200);
  assert.equal((await state(g, id)).kind, 'notfound');

  const timed = await open(host, [{ value: 1000, count: 2 }], { endsAt: Date.now() + 2500 });
  assert.equal((await state(g, timed)).kind, 'open');
  await new Promise((r) => setTimeout(r, 2600));
  assert.equal((await state(g, timed)).kind, 'ended');
  assert.equal((await browser()('GET', '/api/cron/cleanup')).status, 403);
});

test('Lời chúc chọn từ bộ có sẵn vẫn hợp với mệnh giá', async () => {
  const host = await login(phoneNo(10), zaloNo(10));
  const small = 'Nhỏ mà có võ, may mắn cả năm!', big = 'Thần Tài vừa gọi đúng tên bạn đấy!';
  const id = await open(host, [{ value: 1000, count: 4 }, { value: 5000, count: 4 }], { wishes: [small, big], wishMode: 'own' });
  for (let i = 0; i < 8; i++) {
    const { draw } = (await pick(await guest(id), id)).data;
    assert.equal(draw.wish, draw.value === 1000 ? small : big);
  }
});

test('500 bao mở được, thêm bao trong lúc có người bốc không làm mất hay nhân đôi bao', async () => {
  const host = await login(phoneNo(8), zaloNo(8));
  const big = await open(host, [{ value: 1000, count: 500 }]);
  assert.equal((await state(await guest(big), big)).kind, 'open');
  const id = await open(host, [{ value: 1000, count: 10 }]);
  const guests = await Promise.all(Array.from({ length: 30 }, () => guest(id)));
  const [added, ...first] = await Promise.all([
    act(host, id, 'addBags', { denoms: [{ value: 2000, count: 10 }] }), ...guests.slice(0, 8).map((g) => pick(g, id)),
  ]);
  assert.equal(added.status, 200);
  const rest = await Promise.all(guests.slice(8).map((g) => pick(g, id)));
  assert.equal([...first, ...rest].filter((r) => r.status === 200).length, 20);
  const { draws } = (await host('GET', `/api/campaigns/${id}`)).data;
  assert.equal(draws.filter((d) => d.value === 1000).length, 10);
  assert.equal(draws.filter((d) => d.value === 2000).length, 10);
});

test('Dọn dữ liệu sau 90 ngày và hạn mức 5 mã mỗi ngày', async () => {
  const host = await login(phoneNo(9), zaloNo(9));
  const id = await open(host, [{ value: 1000, count: 3 }]);
  const g = await guest(id);
  await pick(g, id);
  await act(host, id, 'close');
  const ref = store.doc(`campaigns/${id}`);
  const days = ((await ref.get()).data().purgeAt - Date.now()) / 86_400_000;
  assert.ok(days > 89.9 && days <= 90);
  await ref.update({ purgeAt: 1 });
  const cron = await fetch(`${BASE}/api/cron/cleanup`, { headers: { authorization: 'Bearer cron-test' } });
  assert.equal(cron.status, 200);
  assert.deepEqual([(await ref.collection('draws').get()).size, (await ref.collection('bags').get()).size], [0, 0]);
  assert.equal((await host('GET', `/api/campaigns/${id}`)).data.campaign.purged, true);
  assert.equal((await state(g, id)).kind, 'ended');

  const today = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
  await store.doc(`phones/${phoneNo(9)}`).set({ day: today, sentToday: 4, lastSentAt: 0 }, { merge: true });
  assert.equal((await browser()('POST', '/api/auth/start', { phone: phoneNo(9) })).data.sent, 'ok');
  await store.doc(`phones/${phoneNo(9)}`).update({ lastSentAt: 0 });
  assert.equal((await browser()('POST', '/api/auth/start', { phone: phoneNo(9) })).data.sent, 'day');
});
