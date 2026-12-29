/**
 * Vercel Serverless — IP 地区建议（双市场批 2026-12-29）
 * 只读 Vercel 边缘注入的 x-vercel-ip-country 头，返回国家代码，
 * 前端据此「建议」市场（手动切换永远优先，绝不强制跳转）。
 * 不记录 IP、不调用第三方地理服务、无密钥。
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';

export default function handler(req: VercelRequest, res: VercelResponse) {
  const raw = req.headers['x-vercel-ip-country'];
  const country = (Array.isArray(raw) ? raw[0] : raw || '').toUpperCase();
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ country: /^[A-Z]{2}$/.test(country) ? country : null });
}
