/**
 * Vercel Serverless — 后台登录验证码服务端校验（2026-12-30 审计修复）
 *
 * GET  /api/admin/captcha          发题：返回 PNG 图片(data URL) + 签名 token
 * POST /api/admin/captcha          校验：{ token, answer, username } → { ok }
 *
 * 设计：
 * - 答案不下发前端：token 内只有答案的 HMAC 哈希 + 过期时间 + nonce，
 *   整体再 HMAC 签名（无状态，跨实例可验）。
 * - 防重放：nonce 用过即记（实例内存，best-effort）+ 3 分钟短过期；
 *   校验失败也烧掉 nonce，必须换新题，杜绝同一题反复猜。
 * - 限流：发题按 IP；校验失败按 IP + 账号双维度，超限锁定窗口。
 *   内存计数为单实例 best-effort（Vercel 多实例下非全局精确），
 *   真实防线仍是 Supabase Auth 自身限流 + RLS，本层挡脚本化撞库流量。
 * - 签名密钥取服务端已有 env（CAPTCHA_SECRET 优先，其次 service role /
 *   PayPal secret，仅作 HMAC 密钥使用，绝不下发/记录）。全缺时 503 降级，
 *   前端回退旧前端验证码并提示，不锁死管理员。
 * - 不记录 IP、答案、token 到日志。
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { deflateSync } from 'node:zlib';

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LEN = 4;
const TTL_MS = 3 * 60 * 1000;
const ISSUE_LIMIT = 30; // 每 IP 每 10 分钟发题上限
const FAIL_LIMIT = 10; // 每 IP / 每账号每 10 分钟失败上限
const WINDOW_MS = 10 * 60 * 1000;
const LOCK_MS = 10 * 60 * 1000;

function secret(): string | null {
  return (
    process.env.CAPTCHA_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.PAYPAL_CLIENT_SECRET ||
    null
  );
}

function hmac(key: string, data: string): string {
  return createHmac('sha256', key).update(data).digest('base64url');
}

function clientIp(req: VercelRequest): string {
  const fwd = req.headers['x-forwarded-for'];
  const first = (Array.isArray(fwd) ? fwd[0] : fwd || '').split(',')[0].trim();
  return first || 'unknown';
}

// ---- 内存限流 / 防重放（单实例 best-effort） ----
type Bucket = { count: number; windowStart: number; lockedUntil: number };
const buckets = new Map<string, Bucket>();
const usedNonces = new Map<string, number>(); // nonce -> 过期时间

function prune(now: number) {
  if (buckets.size > 5000) {
    for (const [k, b] of buckets) if (now - b.windowStart > WINDOW_MS && b.lockedUntil < now) buckets.delete(k);
  }
  if (usedNonces.size > 5000) {
    for (const [k, exp] of usedNonces) if (exp < now) usedNonces.delete(k);
  }
}

/** 返回锁定剩余秒数，0 = 未锁定 */
function lockedFor(key: string, now: number): number {
  const b = buckets.get(key);
  if (!b) return 0;
  return b.lockedUntil > now ? Math.ceil((b.lockedUntil - now) / 1000) : 0;
}

function hit(key: string, limit: number, now: number): boolean {
  let b = buckets.get(key);
  if (!b || now - b.windowStart > WINDOW_MS) {
    b = { count: 0, windowStart: now, lockedUntil: 0 };
    buckets.set(key, b);
  }
  b.count += 1;
  if (b.count > limit) {
    b.lockedUntil = now + LOCK_MS;
    return false;
  }
  return true;
}

// ---- 极简 PNG 生成（5x7 点阵字 + 干扰线/噪点，零依赖） ----
const FONT: Record<string, string[]> = {
  A: ['01110','10001','10001','11111','10001','10001','10001'],
  B: ['11110','10001','10001','11110','10001','10001','11110'],
  C: ['01110','10001','10000','10000','10000','10001','01110'],
  D: ['11100','10010','10001','10001','10001','10010','11100'],
  E: ['11111','10000','10000','11110','10000','10000','11111'],
  F: ['11111','10000','10000','11110','10000','10000','10000'],
  G: ['01110','10001','10000','10111','10001','10001','01111'],
  H: ['10001','10001','10001','11111','10001','10001','10001'],
  J: ['00111','00010','00010','00010','00010','10010','01100'],
  K: ['10001','10010','10100','11000','10100','10010','10001'],
  L: ['10000','10000','10000','10000','10000','10000','11111'],
  M: ['10001','11011','10101','10101','10001','10001','10001'],
  N: ['10001','11001','10101','10011','10001','10001','10001'],
  P: ['11110','10001','10001','11110','10000','10000','10000'],
  Q: ['01110','10001','10001','10001','10101','10010','01101'],
  R: ['11110','10001','10001','11110','10100','10010','10001'],
  S: ['01111','10000','10000','01110','00001','00001','11110'],
  T: ['11111','00100','00100','00100','00100','00100','00100'],
  U: ['10001','10001','10001','10001','10001','10001','01110'],
  V: ['10001','10001','10001','10001','10001','01010','00100'],
  W: ['10001','10001','10001','10101','10101','10101','01010'],
  X: ['10001','01010','00100','00100','00100','01010','10001'],
  Y: ['10001','01010','00100','00100','00100','00100','00100'],
  Z: ['11111','00001','00010','00100','01000','10000','11111'],
  '2': ['01110','10001','00001','00010','00100','01000','11111'],
  '3': ['11110','00001','00001','01110','00001','00001','11110'],
  '4': ['00010','00110','01010','10010','11111','00010','00010'],
  '5': ['11111','10000','11110','00001','00001','10001','01110'],
  '6': ['00110','01000','10000','11110','10001','10001','01110'],
  '7': ['11111','00001','00010','00100','01000','01000','01000'],
  '8': ['01110','10001','10001','01110','10001','10001','01110'],
  '9': ['01110','10001','10001','01111','00001','00010','01100'],
};

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function renderPng(code: string): Buffer {
  const W = 132, H = 48, SCALE = 4;
  const px = new Uint8Array(W * H * 3);
  // 暖米色底（与后台配色一致）+ 轻微渐变
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      const t = x / W;
      px[i] = Math.round(246 - 16 * t);
      px[i + 1] = Math.round(242 - 22 * t);
      px[i + 2] = Math.round(235 - 31 * t);
    }
  }
  const set = (x: number, y: number, r: number, g: number, b: number) => {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    const i = (y * W + x) * 3;
    px[i] = r; px[i + 1] = g; px[i + 2] = b;
  };
  const rand = (n: number) => randomBytes(1)[0] % n;
  // 干扰线
  for (let l = 0; l < 4; l++) {
    let x = rand(W), y = rand(H);
    const dx = rand(5) - 2 || 1, dy = rand(3) - 1;
    for (let s = 0; s < W; s++) { set(x, y, 140, 126, 106); x += dx; y += dy; if (x < 0 || x >= W) break; }
  }
  // 字符（随机纵向抖动 + 倾斜剪切 + 深色系）
  const colors: [number, number, number][] = [[44,42,38],[74,124,89],[28,57,187],[139,91,63],[123,63,63]];
  const charW = Math.floor(W / code.length);
  code.split('').forEach((ch, idx) => {
    const glyph = FONT[ch];
    if (!glyph) return;
    const [r, g, b] = colors[rand(colors.length)];
    const ox = idx * charW + Math.floor((charW - 5 * SCALE) / 2) + rand(5) - 2;
    const oy = Math.floor((H - 7 * SCALE) / 2) + rand(7) - 3;
    const shear = (rand(5) - 2) * 0.12;
    for (let gy = 0; gy < 7; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        if (glyph[gy][gx] !== '1') continue;
        const sx = Math.round(ox + gx * SCALE + shear * (7 - gy) * SCALE * 0.4);
        const sy = oy + gy * SCALE;
        for (let yy = 0; yy < SCALE; yy++)
          for (let xx = 0; xx < SCALE; xx++) set(sx + xx, sy + yy, r, g, b);
      }
    }
  });
  // 噪点
  for (let n = 0; n < 260; n++) {
    const v = 120 + rand(110);
    set(rand(W), rand(H), v, v - 8, v - 22);
  }
  // 组装 PNG（RGB, filter 0）
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

export default function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  const key = secret();
  if (!key) {
    // 未配置任何服务端密钥：降级提示，前端回退旧前端验证码，不锁死管理员
    return res.status(503).json({ ok: false, configured: false, error: '验证码服务未配置' });
  }
  const now = Date.now();
  prune(now);
  const ip = clientIp(req);

  if (req.method === 'GET') {
    const lock = lockedFor(`issue:${ip}`, now);
    if (lock > 0) return res.status(429).json({ ok: false, error: `请求过于频繁，请 ${lock} 秒后再试` });
    if (!hit(`issue:${ip}`, ISSUE_LIMIT, now)) {
      return res.status(429).json({ ok: false, error: '请求过于频繁，请稍后再试' });
    }
    let code = '';
    const bytes = randomBytes(CODE_LEN);
    for (let i = 0; i < CODE_LEN; i++) code += CHARS[bytes[i] % CHARS.length];
    const payload = Buffer.from(JSON.stringify({
      n: randomBytes(12).toString('base64url'),
      e: now + TTL_MS,
      h: hmac(key, `ans:${code}`),
    })).toString('base64url');
    const token = `${payload}.${hmac(key, payload)}`;
    const image = `data:image/png;base64,${renderPng(code).toString('base64')}`;
    return res.status(200).json({ ok: true, token, image, expiresIn: TTL_MS / 1000 });
  }

  if (req.method === 'POST') {
    const body = (req.body || {}) as { token?: string; answer?: string; username?: string };
    const username = String(body.username || '').trim().toLowerCase().slice(0, 64);
    for (const k of [`fail:ip:${ip}`, username ? `fail:user:${username}` : '']) {
      if (!k) continue;
      const lock = lockedFor(k, now);
      if (lock > 0) return res.status(429).json({ ok: false, error: `尝试过于频繁，请 ${lock} 秒后再试` });
    }
    const fail = (msg: string) => {
      hit(`fail:ip:${ip}`, FAIL_LIMIT, now);
      if (username) hit(`fail:user:${username}`, FAIL_LIMIT, now);
      return res.status(401).json({ ok: false, error: msg });
    };
    const token = String(body.token || '');
    const answer = String(body.answer || '').trim().toUpperCase();
    const dot = token.lastIndexOf('.');
    if (dot <= 0 || !answer) return fail('验证码错误，请重新输入');
    const payload = token.slice(0, dot);
    const sig = token.slice(dot + 1);
    const expect = hmac(key, payload);
    const a = Buffer.from(sig), b = Buffer.from(expect);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return fail('验证码错误，请重新输入');
    let data: { n?: string; e?: number; h?: string };
    try { data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')); }
    catch { return fail('验证码错误，请重新输入'); }
    if (!data.n || !data.e || !data.h) return fail('验证码错误，请重新输入');
    if (data.e < now) return fail('验证码已过期，请换一张');
    if (usedNonces.has(data.n)) return fail('验证码已使用，请换一张');
    usedNonces.set(data.n, data.e); // 无论对错都烧掉，防同一题反复猜
    const ansHash = hmac(key, `ans:${answer}`);
    const ha = Buffer.from(ansHash), hb = Buffer.from(data.h);
    if (ha.length !== hb.length || !timingSafeEqual(ha, hb)) return fail('验证码错误，请重新输入');
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ ok: false, error: 'method not allowed' });
}
