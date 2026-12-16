import { useEffect, useState } from 'react';

/**
 * 全站语言模式：bi=中英同现（默认）/ zh=纯中文 / en=纯英文
 * 状态存 localStorage + html[data-lang]，Header 切换后所有组件同步。
 * 后续加其它语言（如 ja/ko）只需扩展 Lang 类型与字典。
 */
export type Lang = 'bi' | 'zh' | 'en';

export function useLang(): Lang {
  const [lang, setLang] = useState<Lang>(() => {
    try {
      return (localStorage.getItem('unio_lang') as Lang) || 'bi';
    } catch {
      return 'bi';
    }
  });
  useEffect(() => {
    const el = document.documentElement;
    const sync = () => setLang((el.dataset.lang as Lang) || 'bi');
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(el, { attributes: true, attributeFilter: ['data-lang'] });
    return () => obs.disconnect();
  }, []);
  return lang;
}

/** 按语言模式取文案：bi 中英同现，zh 纯中文，en 纯英文 */
export function t(lang: Lang, zh: string, en: string): string {
  if (lang === 'zh') return zh;
  if (lang === 'en') return en;
  return `${zh} ${en}`;
}
