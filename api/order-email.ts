/**
* Vercel Serverless — 订单自动邮件
* 前端在 PayPal 付款成功 / 到货提醒登记后调用 POST /api/order-email
* 发件：Gmail SMTP（2026unio@gmail.com），凭据走 Vercel 环境变量：
* GMAIL_USER 发件 Gmail 地址
* GMAIL_APP_PASSWORD Gmail 应用专用密码（需先开两步验证）
* ORDER_NOTIFY_EMAIL 新订单提醒收件人（可选，缺省发给 GMAIL_USER）
* 未配置环境变量时静默跳过（返回 skipped），不影响下单。
*/
import type { VercelRequest, VercelResponse} from '@vercel/node';
import * as tls from 'tls';

interface OrderEmailPayload {
type: 'paid' | 'waitlist' | 'subscribe' | 'shipped';
trackingNumber?: string;
orderId: string;
items: { cn: string; en?: string; code: string; price: string; qty: number}[];
totalCny?: number;
amountUsd?: number;
buyerEmail?: string;
contact?: string;
}

function b64(s: string): string {
return Buffer.from(s, 'utf-8').toString('base64');
}

/** 最小 SMTP 客户端（Gmail 465 TLS + AUTH LOGIN），无第三方依赖 */
function sendGmail(opts: {
user: string;
appPassword: string;
to: string;
subject: string;
text: string;
}): Promise<void> {
return new Promise((resolve, reject) => {
const socket = tls.connect(465, 'smtp.gmail.com', { servername: 'smtp.gmail.com'});
let buffer = '';
let step = 0;
const commands = [
`EHLO unioaroma.com`,
`AUTH LOGIN`,
b64(opts.user),
b64(opts.appPassword),
`MAIL FROM:<${opts.user}>`,
`RCPT TO:<${opts.to}>`,
`DATA`,
[
`From: UNIO AROMA <${opts.user}>`,
`To: <${opts.to}>`,
`Subject: =?UTF-8?B?${b64(opts.subject)}?=`,
`MIME-Version: 1.0`,
`Content-Type: text/plain; charset=UTF-8`,
`Content-Transfer-Encoding: base64`,
``,
b64(opts.text).replace(/(.{76})/g, '$1\r\n'),
`.`,
].join('\r\n'),
`QUIT`,
];
const timer = setTimeout(() => {
socket.destroy();
reject(new Error('SMTP timeout'));
}, 15000);
socket.on('data', (chunk) => {
buffer += chunk.toString();
if (!/\r\n$/.test(buffer)) return;
const lines = buffer.trim().split('\r\n');
const last = lines[lines.length - 1];
buffer = '';
const code = parseInt(last.slice(0, 3), 10);
if (code >= 400) {
clearTimeout(timer);
socket.destroy();
reject(new Error(`SMTP ${code}: ${last}`));
return;
}
if (step < commands.length) {
socket.write(commands[step] + '\r\n');
step += 1;
} else {
clearTimeout(timer);
socket.end();
resolve();
}
});
socket.on('error', (err) => {
clearTimeout(timer);
reject(err);
});
});
}

function itemsText(p: OrderEmailPayload): string {
return p.items
.map((i) => `- ${i.en || i.cn} (${i.code}) x${i.qty} ${i.price}`)
.join('\n');
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
if (req.method!== 'POST') {
res.status(405).json({ ok: false, error: 'method not allowed'});
return;
}
const origin = String(req.headers.origin || '');
if (!/^https:\/\/(www\.)?unioaroma\.com$/.test(origin)) {
res.status(403).json({ ok: false, error: 'forbidden origin'});
return;
}
const ip = String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
const now = Date.now();
const hits = (globalThis as any).__unioMailHits || ((globalThis as any).__unioMailHits = new Map());
const recent = (hits.get(ip) || []).filter((t: number) => now - t < 600000);
if (recent.length >= 10) {
res.status(429).json({ ok: false, error: 'rate limited'});
return;
}
recent.push(now);
hits.set(ip, recent);
const user = (process.env.GMAIL_USER || '').trim();
// Google 显示的应用专用密码带空格分组，空格不是密码的一部分，粘贴时可能带入
const appPassword = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
if (!user ||!appPassword) {
res.status(200).json({ ok: true, skipped: 'email env not configured'});
return;
}
const p = (req.body || {}) as OrderEmailPayload;
if (!/^UO-\d{8}$/.test(p.orderId || '') ||!Array.isArray(p.items) || p.items.length === 0 || p.items.length > 20
|| p.items.some((i) => !i || typeof i.cn !== 'string' || typeof i.code !== 'string'
|| !Number.isInteger(i.qty) || i.qty < 1 || i.qty > 99)) {
res.status(400).json({ ok: false, error: 'invalid payload'});
return;
}
p.items = p.items.map((i) => ({ cn: i.cn.slice(0, 80), en: i.en?.slice(0, 80), code: i.code.slice(0, 32), price: String(i.price || '').slice(0, 24), qty: i.qty}));
if (p.contact) p.contact = String(p.contact).slice(0, 120);
if (p.trackingNumber) p.trackingNumber = String(p.trackingNumber).replace(/[^\w\- ]/g, '').slice(0, 64);
const notifyTo = process.env.ORDER_NOTIFY_EMAIL || user;
const jobs: Promise<void>[] = [];

if (p.type === 'paid') {
if (p.buyerEmail && /^[^\s@<>\r\n]+@[^\s@<>\r\n]+\.[^\s@<>\r\n]+$/.test(p.buyerEmail) && p.buyerEmail.length <= 254) {
jobs.push(
sendGmail({
user,
appPassword,
to: p.buyerEmail,
subject: `UNIO AROMA order confirmed · ${p.orderId}`,
text: [
`Thank you for your order with UNIO AROMA.`,
``,
`Order: ${p.orderId}`,
itemsText(p),
p.amountUsd? `Paid: $${p.amountUsd.toFixed(2)} USD via PayPal`: '',
``,
`Shipping from China — please allow time for international delivery.`,
`Processing: 2–3 business days after payment.`,
`Delivery to the US: about 7–12 business days after dispatch.`,
`We will email your tracking number once shipped. Track anytime at https://www.unioaroma.com/#/profile (My Orders).`,
``,
`Questions? Reply to this email.`,
`UNIO AROMA · since 2003`,
]
.filter(Boolean)
.join('\n'),
})
);
}
jobs.push(
sendGmail({
user,
appPassword,
to: notifyTo,
subject: `已付款 ${p.orderId}`,
text: [
`新订单已付款，请及时配货发货。`,
``,
`订单号：${p.orderId}`,
itemsText(p),
p.amountUsd? `实付：$${p.amountUsd.toFixed(2)} USD（PayPal）`: '',
p.buyerEmail? `买家邮箱：${p.buyerEmail}`: '',
``,
`发货后请在后台订单管理填物流单号，并把售罄产品库存改为 0。`,
]
.filter(Boolean)
.join('\n'),
})
);
} else if (p.type === 'subscribe') {
if (p.buyerEmail && /^[^\s@<>\r\n]+@[^\s@<>\r\n]+\.[^\s@<>\r\n]+$/.test(p.buyerEmail) && p.buyerEmail.length <= 254) {
jobs.push(sendGmail({ user, appPassword, to: p.buyerEmail,
subject: 'Welcome to UNIO AROMA · Your 2026 Whitepaper',
text: ['Welcome to UNIO AROMA — Oriental aromatherapy since 2003.','',
'As promised, here is your free bilingual whitepaper:',
'2026 Global Essential Oil Origins & Chemotype Traceability',
'https://www.unioaroma.com/whitepaper.html','',
'New arrivals, curated releases and origin stories — about once a month, no noise.',
'Shop: https://www.unioaroma.com/#/pavilion','',
'UNIO AROMA · 225 works · 105 places of origin'].join('\n') }));
}
jobs.push(sendGmail({ user, appPassword, to: notifyTo,
subject: '新邮件订阅',
text: [`新订阅：${p.buyerEmail || ''}`].join('\n') }));
} else if (p.type === 'shipped') {
// 后台订单管理一键触发：买家邮箱由管理员填写（订单表未存买家邮箱）
if (!p.buyerEmail || !/^[^\s@<>\r\n]+@[^\s@<>\r\n]+\.[^\s@<>\r\n]+$/.test(p.buyerEmail) || p.buyerEmail.length > 254) {
res.status(400).json({ ok: false, error: 'buyerEmail required for shipped'});
return;
}
jobs.push(sendGmail({ user, appPassword, to: p.buyerEmail,
subject: `Your UNIO AROMA order has shipped · ${p.orderId}`,
text: [
`Good news — your UNIO AROMA order is on its way.`,
``,
`Order: ${p.orderId}`,
itemsText(p),
p.trackingNumber? `Tracking number: ${p.trackingNumber}`: '',
``,
`Delivery to the US: about 7–12 business days after dispatch.`,
`Track anytime at https://www.unioaroma.com/#/profile (My Orders).`,
`Import duties/taxes, if any, are the buyer responsibility.`,
``,
`Questions? Reply to this email.`,
`UNIO AROMA · since 2003`,
].filter(Boolean).join('\n') }));
} else {
jobs.push(
sendGmail({
user,
appPassword,
to: notifyTo,
subject: `${p.orderId}`,
text: [
`有客人登记到货提醒（超出库存），补货后请联系。`,
``,
`登记号：${p.orderId}`,
itemsText(p),
p.contact? `联系方式：${p.contact}`: '',
]
.filter(Boolean)
.join('\n'),
})
);
}

const results = await Promise.allSettled(jobs);
const failed = results.filter((r) => r.status === 'rejected');
res.status(200).json({
ok: failed.length === 0,
sent: results.length - failed.length,
failed: failed.length,
});
}
