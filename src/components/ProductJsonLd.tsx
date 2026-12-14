import { useEffect } from 'react';
import type { ProductItem } from '../types';
import { buildProductJsonLd } from '../utils/productJsonLd';

/**
 * 产品详情弹窗打开时，向 document.head 注入当前作品的 Product JSON-LD；
 * 弹窗内切换作品或关闭时同步更新/移除。自身不渲染任何可见内容。
 */
export const ProductJsonLd: React.FC<{ product: ProductItem | null }> = ({ product }) => {
  useEffect(() => {
    const prev = document.querySelector('script[data-product-jsonld]');
    if (prev) prev.remove();
    if (!product) return;
    const data = buildProductJsonLd(product);
    if (!data) return;
    const el = document.createElement('script');
    el.type = 'application/ld+json';
    el.setAttribute('data-product-jsonld', product.code);
    el.textContent = JSON.stringify(data);
    document.head.appendChild(el);
    return () => {
      el.remove();
    };
  }, [product]);

  return null;
};
