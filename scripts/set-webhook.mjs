// Đăng ký địa chỉ nhận tin với Zalo. Chạy một lần sau khi đưa web lên Vercel: npm run zalo:webhook
const { ZALO_BOT_TOKEN: token, ZALO_WEBHOOK_SECRET: secret, APP_URL: app } = process.env;
if (!token || !secret || !app?.startsWith('https://')) {
  console.error('Cần ZALO_BOT_TOKEN, ZALO_WEBHOOK_SECRET và APP_URL (bắt đầu bằng https://) trong .env.local');
  process.exit(1);
}
const res = await fetch(`https://bot-api.zaloplatforms.com/bot${token}/setWebhook`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ url: `${app.replace(/\/$/, '')}/api/zalo/webhook`, secret_token: secret }),
});
const data = await res.json();
console.log(JSON.stringify(data, null, 2));
process.exit(data.ok ? 0 : 1);
