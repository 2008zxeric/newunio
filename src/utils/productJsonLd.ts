import type { ProductItem, SeriesKey } from '../types';
import { usdInt } from '../lib/useCurrency';

/**
 * Product JSON-LD（schema.org）构建器。
 * 供产品详情弹窗打开时注入 <script type="application/ld+json">，
 * 让搜索引擎理解每一款作品的名称、价格、产地与系列归属。
 *
 * 口径与前台一致（2026-12-19 运维批次）：默认 EN+USD、英文名作主名、
 * offers 为美元整数价（¥7.2/$，与 PayPal 实收一致）、
 * url 指向产品直达链接 #/collection?product=CODE（2026-12-16 已上线）。
 */

const SERIES_LABEL: Record<SeriesKey, string> = {
  yuan: '元 · 单方 / 基础油',
  he: '合 · 复方',
  sheng: '生 · 纯露',
  jing: '香 · 空间与器物',
};

const SITE_ORIGIN = 'https://www.unioaroma.com';

/** 解析 '¥138/10ml' 这类规格价格串，失败返回 null。 */
export function parsePriceSpec(spec: string): { price: number; specLabel: string } | null {
  const m = spec.match(/¥\s*([\d,]+(?:\.\d+)?)\s*\/\s*(.+)/);
  if (!m) return null;
  const price = Number(m[1].replace(/,/g, ''));
  if (!Number.isFinite(price) || price <= 0) return null;
  return { price, specLabel: m[2].trim() };
}

export function buildProductJsonLd(product: ProductItem): Record<string, unknown> | null {
  if (!product || !product.cn) return null;

  const description = (product.shortDesc || product.description || '').trim().slice(0, 500);
  const image = product.image
    ? product.image.startsWith('http')
      ? product.image
      : `${SITE_ORIGIN}${product.image.startsWith('/') ? '' : '/'}${product.image}`
    : undefined;

  const productUrl = product.code
    ? `${SITE_ORIGIN}/#/collection?product=${encodeURIComponent(product.code)}`
    : undefined;

  const offers: Record<string, unknown>[] = [];
  for (const spec of product.prices || []) {
    const parsed = parsePriceSpec(spec);
    if (!parsed) continue;
    offers.push({
      '@type': 'Offer',
      url: productUrl,
      price: usdInt(parsed.price),
      priceCurrency: 'USD',
      availability:
        product.stock === 0
          ? 'https://schema.org/OutOfStock'
          : 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
      name: `${product.en || product.cn} ${parsed.specLabel.replace(/件/g, 'each').replace(/套/g, 'set').replace(/盒/g, 'box')}`,
    });
  }

  const additionalProperty: { '@type': string; name: string; value: string }[] = [];
  if (product.origin) additionalProperty.push({ '@type': 'PropertyValue', name: '产地', value: product.origin });
  if (product.latinName) additionalProperty.push({ '@type': 'PropertyValue', name: '拉丁学名', value: product.latinName });
  if (product.subgroup) additionalProperty.push({ '@type': 'PropertyValue', name: '系列分组', value: product.subgroup });

  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    sku: product.code,
    url: productUrl,
    name: product.en || product.cn,
    alternateName: product.en ? product.cn : undefined,
    description: description || undefined,
    category: SERIES_LABEL[product.series],
    brand: { '@type': 'Organization', name: 'UNIO 元香', url: `${SITE_ORIGIN}/` },
    image,
    additionalProperty: additionalProperty.length > 0 ? additionalProperty : undefined,
  };
  if (offers.length > 0) data.offers = offers;

  // 去掉 undefined 字段，保持输出干净
  return JSON.parse(JSON.stringify(data)) as Record<string, unknown>;
}
