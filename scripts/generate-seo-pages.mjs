/**
 * 生成 /p/<code>.html 静态 SEO 产品页 + sitemap.xml（2026-12-30 审计修复）
 * 数据源：Supabase 公开列 REST（publishable key 本就公开，RLS 限定 active）。
 * 构建时运行（prebuild）；拉取失败时保留仓库内已有页面、退出 0，不拖死构建。
 * 下架产品：不在 active 列表 → 页面文件删除（线上 404），sitemap 同步移除。
 */
import { writeFileSync, readdirSync, unlinkSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://www.unioaroma.com';
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://xuicjydgtoltdhkbqoju.supabase.co';
const PUBLISHABLE_KEY =
  (process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_') && process.env.VITE_SUPABASE_PUBLISHABLE_KEY) ||
  'sb_publishable_FRMZij107zBOLw-13hnDkQ_pMGG6jWc';
const CNY_PER_USD = 7.2; // 与 src/lib/useCurrency.ts 结账口径一致
const CURATED_USD = { 'YX-INCENSE-001': 29.99 }; // commerce.ts 严选精确美元价

const COLUMNS = [
  'code','name_cn','name_en','display_name','short_desc','description','scientific_name',
  'origin','origin_country','image_url','cover_image','specification','series_code','category',
  'seo_title','seo_description',
  'price_5ml','price_10ml','price_15ml','price_30ml','price_50ml','price_60ml',
  'price_100ml','price_250ml','price_500ml','price_1000ml','price_piece',
].join(',');

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clean = (s, max) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

/** 主规格：件装 > 10ml > 第一个有价规格（与后台口径一致） */
function mainSpec(p) {
  const specs = [
    ['piece', p.price_piece], ['10ml', p.price_10ml], ['5ml', p.price_5ml],
    ['15ml', p.price_15ml], ['30ml', p.price_30ml], ['50ml', p.price_50ml],
    ['60ml', p.price_60ml], ['100ml', p.price_100ml], ['250ml', p.price_250ml],
    ['500ml', p.price_500ml], ['1000ml', p.price_1000ml],
  ];
  for (const [label, price] of specs) {
    if (price != null && Number(price) > 0) return { label, cny: Number(price) };
  }
  return null;
}

function imageUrl(p) {
  const raw = p.cover_image || p.image_url || '';
  if (/^https?:\/\//.test(raw)) return raw;
  if (raw.startsWith('/')) return SITE + raw;
  return `${SITE}/product-images/${p.code}.webp`;
}

function pageHtml(p, related) {
  const nameEn = clean(p.name_en || p.display_name || p.name_cn || p.code, 90);
  const nameCn = clean(p.name_cn || '', 60);
  const spec = mainSpec(p);
  const usd = CURATED_USD[p.code] ?? (spec ? Math.round(spec.cny / CNY_PER_USD) : null);
  const sizeLabel = spec ? (spec.label === 'piece' ? clean(p.specification || '1 piece', 40) : spec.label) : clean(p.specification || '', 40);
  const origin = clean(p.origin_country || p.origin || '', 60);
  const latin = clean(p.scientific_name || '', 80);
  const lede = clean(p.short_desc || p.description || '', 220);
  const img = imageUrl(p);
  const url = `${SITE}/p/${p.code}.html`;
  const priceBit = usd != null ? ` — $${usd}${sizeLabel ? ` / ${sizeLabel}` : ''}` : '';
  const title = clean(p.seo_title || `${nameEn}${nameCn ? ` ${nameCn}` : ''}${priceBit} | UNIO AROMA 元香`, 120);
  const metaDesc = clean(
    p.seo_description ||
      `${nameEn}${nameCn ? `（${nameCn}）` : ''} by UNIO AROMA 元香${latin ? `, ${latin}` : ''}${origin ? `, from ${origin}` : ''}.${usd != null ? ` $${usd}${sizeLabel ? ` / ${sizeLabel}` : ''}.` : ''} Ships from China; free shipping on orders $49+.`,
    300,
  );
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    sku: p.code,
    url,
    name: nameEn,
    ...(nameCn ? { alternateName: nameCn } : {}),
    description: metaDesc,
    image: img,
    brand: { '@type': 'Organization', name: 'UNIO 元香', url: `${SITE}/` },
    ...(usd != null
      ? { offers: { '@type': 'Offer', url: `${SITE}/#/collection?product=${p.code}`, price: usd, priceCurrency: 'USD', availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition' } }
      : {}),
    additionalProperty: [
      ...(latin ? [{ '@type': 'PropertyValue', name: 'Latin name', value: latin }] : []),
      ...(origin ? [{ '@type': 'PropertyValue', name: 'Origin', value: origin }] : []),
    ],
  };
  const rows = [
    origin ? `<tr><td>Origin 产地</td><td>${esc(origin)}</td></tr>` : '',
    sizeLabel ? `<tr><td>Size 规格</td><td>${esc(sizeLabel)}</td></tr>` : '',
    usd != null
      ? `<tr><td>Price 价格</td><td class="price">$${usd} <small>USD${sizeLabel ? ` / ${esc(sizeLabel)}` : ''}${spec ? ` · ¥${spec.cny}` : ''}</small></td></tr>`
      : `<tr><td>Price 价格</td><td>See store 店内查看</td></tr>`,
    `<tr><td>Shipping 配送</td><td>Free on orders $49+; otherwise flat $12. Ships from China in 2–3 business days; US delivery about 7–12 business days. Import duties, if any, are the buyer's. 中国市场满 ¥299 包邮。</td></tr>`,
    `<tr><td>Checkout 结账</td><td>Secure PayPal checkout on unioaroma.com — the price shown is the price charged.</td></tr>`,
  ].join('\n');
  const relatedHtml = related.length
    ? `<nav class="related"><div class="kicker">More works 更多作品</div>${related.map((r) => `<a href="/p/${r.code}.html">${esc(clean(r.name_en || r.name_cn || r.code, 60))}</a>`).join(' · ')}</nav>`
    : '';
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(metaDesc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="product"><meta property="og:title" content="${esc(nameEn)} — UNIO AROMA">
<meta property="og:description" content="${esc(metaDesc)}">
<meta property="og:image" content="${esc(img)}"><meta property="og:url" content="${url}">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<style>
*{box-sizing:border-box}body{margin:0;font-family:Georgia,'Times New Roman',serif;background:#14231a;color:#f3ead8}
a{color:#d8b45a}header{padding:22px 6vw;display:flex;justify-content:space-between;letter-spacing:.18em;font-size:13px}
main{max-width:1080px;margin:0 auto;padding:2vh 6vw 8vh;display:grid;grid-template-columns:1fr 1fr;gap:5vw;align-items:center}
@media(max-width:760px){main{grid-template-columns:1fr}}
img.hero{width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:18px;border:1px solid #d8b45a55}
.kicker{letter-spacing:.28em;font-size:12px;color:#d8b45a;text-transform:uppercase}
h1{font-size:clamp(32px,5vw,54px);line-height:1.08;margin:.35em 0 .15em;font-weight:500}
.latin{font-style:italic;color:#cbbd9d}.cn{color:#e8dcc0;font-size:20px}
.lede{font-size:19px;line-height:1.65;color:#efe6d2}
table{width:100%;border-collapse:collapse;margin:26px 0;font-size:16px}
td{padding:11px 4px;border-top:1px solid #ffffff2a}td:first-child{color:#cbbd9d;width:38%}
.price{font-size:34px;color:#fff}.price small{font-size:16px;color:#cbbd9d}
.cta{display:inline-block;background:#d8b45a;color:#14231a;padding:14px 26px;border-radius:999px;text-decoration:none;font-weight:700;letter-spacing:.04em}
.note{color:#cbbd9d;line-height:1.6;font-size:15px}
nav.related{max-width:1080px;margin:0 auto;padding:0 6vw 8vh;line-height:2}
footer{padding:26px 6vw;border-top:1px solid #ffffff22;color:#cbbd9d;font-size:14px}
</style></head><body>
<header><a href="/" style="text-decoration:none;color:#f3ead8">UNIO AROMA · 元香</a><span>SINCE 2003</span></header>
<main>
<figure style="margin:0"><img class="hero" src="${esc(img)}" alt="${esc(nameEn)} — UNIO AROMA" loading="lazy"></figure>
<section>
<div class="kicker">${esc(p.series_code || 'UNIO')} · ${esc(p.code)}</div>
<h1>${esc(nameEn)}</h1>
${nameCn ? `<div class="cn">${esc(nameCn)}</div>` : ''}
${latin ? `<div class="latin">${esc(latin)}</div>` : ''}
${lede ? `<p class="lede">${esc(lede)}</p>` : ''}
<table>
${rows}
</table>
<a class="cta" href="${SITE}/#/collection?product=${esc(p.code)}">Order on unioaroma.com →</a>
<p class="note">UNIO 元香 is a Chinese aromatherapy house founded in 2003, gathering botanical works from more than a hundred places of origin.</p>
</section></main>
${relatedHtml}
<footer>UNIO AROMA · 元香 — <a href="/">unioaroma.com</a> · Oriental botanical aromatherapy since 2003.</footer>
</body></html>
`;
}

async function main() {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/products?select=${COLUMNS}&is_active=eq.true&order=code.asc&limit=1000`,
    { headers: { apikey: PUBLISHABLE_KEY } },
  );
  if (!res.ok) throw new Error(`products fetch ${res.status}`);
  const products = (await res.json()).filter((p) => p.code && /^[A-Za-z0-9-]+$/.test(p.code) && !p.code.startsWith('TEST-'));
  if (products.length < 50) throw new Error(`suspiciously few active products: ${products.length}, aborting to keep existing pages`);

  const dir = join(ROOT, 'public', 'p');
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const keep = new Set(products.map((p) => `${p.code}.html`));
  let removed = 0;
  for (const f of readdirSync(dir)) {
    if (f.endsWith('.html') && !keep.has(f)) { unlinkSync(join(dir, f)); removed++; }
  }
  for (const p of products) {
    const related = products.filter((r) => r.code !== p.code && r.series_code === p.series_code).slice(0, 8);
    writeFileSync(join(dir, `${p.code}.html`), pageHtml(p, related));
  }
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    `  <url><loc>${SITE}/</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>`,
    `  <url><loc>${SITE}/whitepaper.html</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>`,
    ...products.map((p) => `  <url><loc>${SITE}/p/${p.code}.html</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>`),
  ];
  writeFileSync(
    join(ROOT, 'public', 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<!-- UNIO 元香 unioaroma.com 站点地图：仅收录可索引的真实 URL（hash 路由搜索引擎忽略） -->\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
  );
  const noPrice = products.filter((p) => !mainSpec(p) && CURATED_USD[p.code] == null).length;
  console.log(`[seo] generated ${products.length} product pages, removed ${removed} stale, sitemap ${urls.length} urls, no-price ${noPrice}`);
}

main().catch((err) => {
  console.warn(`[seo] generation skipped, keeping existing pages: ${err.message}`);
  process.exit(0); // 不拖死构建
});
