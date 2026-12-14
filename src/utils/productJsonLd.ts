import type { ProductItem, SeriesKey } from '../types';

/**
 * Product JSON-LD（schema.org）构建器。
 * 供产品详情弹窗打开时注入 <script type="application/ld+json">，
 * 让搜索引擎理解每一款作品的名称、价格、产地与系列归属。
 *
 * 注意：本站暂无产品独立详情页 URL（路线图第 ③ 项），故暂不写 url 字段；
 * 待详情页 URL 落地后再补。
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

  const offers: Record<string, unknown>[] = [];
  for (const spec of product.prices || []) {
    const parsed = parsePriceSpec(spec);
    if (!parsed) continue;
    offers.push({
      '@type': 'Offer',
      price: parsed.price,
      priceCurrency: 'CNY',
      availability:
        product.stock === 0
          ? 'https://schema.org/OutOfStock'
          : 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
      name: `${product.cn} ${parsed.specLabel}`,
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
    name: product.cn,
    alternateName: product.en || undefined,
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
