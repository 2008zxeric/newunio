import React from 'react';
import { useLang, t } from '../lib/useLang';

/**
 * 品牌故事入口（共享）：editorial=首页编辑式大卡；inline=频道底部克制横条；dark=深色阅读层内。
 * 导航统一走 #/story 深链；onBeforeNavigate 用于先关弹窗/抽屉，避免叠压。
 */
export function goStory(onBeforeNavigate?: () => void) {
  if (onBeforeNavigate) onBeforeNavigate();
  window.location.hash = '#/story';
  window.scrollTo({ top: 0 });
}

export const BrandStoryEntry: React.FC<{
  variant?: 'editorial' | 'inline' | 'dark';
  onBeforeNavigate?: () => void;
  context?: 'pavilion' | 'atlas' | 'detail';
}> = ({ variant = 'inline', onBeforeNavigate, context }) => {
  const lang = useLang();

  if (variant === 'editorial') {
    return (
      <button
        onClick={() => goStory(onBeforeNavigate)}
        className="group relative w-full overflow-hidden rounded-[2rem] bg-[#17251B] text-left shadow-2xl ring-1 ring-[#C5B49A]/35 transition-all duration-500 hover:ring-[#D4AF37]/70 hover:shadow-[0_24px_60px_-20px_rgba(23,37,27,0.55)]"
      >
        {/* 顶部香槟金细线 */}
        <span className="absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-transparent via-[#D4AF37]/80 to-transparent" />
        <span className="grid sm:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          {/* 大图：创始人，hover 缓慢推近 */}
          <span className="relative block h-52 overflow-hidden sm:h-auto sm:min-h-[320px]">
            <img
              loading="lazy" decoding="async" src="/founder-memorial.jpg"
              alt={t(lang, '创始人 Alice 刘元红', 'Founder Alice Liu')}
              className="absolute inset-0 h-full w-full object-cover object-[50%_30%] transition-transform duration-[1400ms] ease-out group-hover:scale-[1.06]"
            />
            <span className="absolute inset-0 bg-gradient-to-t from-[#17251B]/70 via-transparent to-transparent sm:bg-gradient-to-r sm:from-transparent sm:via-transparent sm:to-[#17251B]" />
            <span className="absolute bottom-4 left-5 font-mono text-[10px] tracking-[0.3em] text-[#E8DAC8]/90">
              ALICE LIU · 1972—2024
            </span>
          </span>
          {/* 编辑式排版 */}
          <span className="relative block px-6 py-7 sm:px-10 sm:py-10">
            <span className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.35em] text-[#C5B49A]">
              <span className="h-px w-8 bg-[#D4AF37]" />
              {t(lang, '品牌故事 · 始于 2003', 'Our Story · Since 2003')}
            </span>
            <span className="mt-4 block font-serif text-2xl leading-snug text-[#FAF8F5] sm:text-[2rem] sm:leading-[1.35]">
              {t(lang, 'Alice 的芳香之路，', "Alice's scent journey,")}
              <br />
              {t(lang, '与 UNIO 的二十余年', "and UNIO's two decades")}
            </span>
            <span className="mt-4 block max-w-md text-[13px] leading-[1.9] text-[#D5CBB9]/85">
              {t(lang,
                '一位芳疗师用一生走遍一百多处产地，把香气做成作品。先认识我们，再选一瓶香。',
                'One aromatherapist, a lifetime across a hundred places of origin, turning scent into works. Know us first — then choose your scent.')}
            </span>
            <span className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <span className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#E8DAC8] px-5 text-xs font-bold text-[#1C2E20] transition-colors group-hover:bg-[#FAF8F5]">
                {t(lang, '读品牌故事', 'Read our story')}
                <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
              </span>
              <span className="font-mono text-[10px] tracking-[0.2em] text-[#C5B49A]/80">
                {t(lang, '创始人手记 · 45 页品牌画册', 'Founder notes · 45-page brand book')}
              </span>
            </span>
          </span>
        </span>
      </button>
    );
  }

  const copy = {
    pavilion: {
      zh: '严选背后的选品人：UNIO 的故事', en: 'The people behind the picks: the UNIO story',
      subZh: '始于 2003 · 创始人 Alice 手记与品牌画册', subEn: 'Since 2003 · Founder notes & the brand book',
    },
    atlas: {
      zh: '这些足迹，属于谁的故事？', en: 'Whose story do these journeys belong to?',
      subZh: '读 Alice 与 UNIO 二十余年的寻香之路', subEn: "Alice and UNIO's two decades of scent journeys",
    },
    detail: {
      zh: '这件作品背后的品牌：UNIO 始于 2003', en: 'The house behind this work: UNIO since 2003',
      subZh: '创始人故事、寻香足迹与 45 页品牌画册', subEn: 'Founder story, origin journeys & the 45-page brand book',
    },
  }[context || 'pavilion'];

  if (variant === 'dark') {
    return (
      <button
        onClick={() => goStory(onBeforeNavigate)}
        className="group flex min-h-[56px] w-full items-center gap-4 rounded-2xl border border-[#d2c4ad]/30 bg-white/[0.05] px-5 py-4 text-left transition-colors hover:border-[#D4AF37]/70 hover:bg-white/[0.09]"
      >
        <img loading="lazy" decoding="async" src="/founder-memorial.jpg" alt="" className="h-11 w-11 shrink-0 rounded-full object-cover ring-1 ring-[#D4AF37]/50" />
        <span className="min-w-0 flex-1">
          <span className="block font-serif text-sm text-[#f6f2eb]">{t(lang, copy.zh, copy.en)}</span>
          <span className="mt-0.5 block truncate text-[11px] text-[#b4aca2]">{t(lang, copy.subZh, copy.subEn)}</span>
        </span>
        <span className="shrink-0 text-[#D4AF37] transition-transform duration-300 group-hover:translate-x-1">→</span>
      </button>
    );
  }

  return (
    <button
      onClick={() => goStory(onBeforeNavigate)}
      className="group flex min-h-[56px] w-full items-center gap-4 rounded-2xl border border-[#8C7E6A]/30 bg-[#F9F7F2] px-5 py-4 text-left transition-all hover:border-[#D4AF37] hover:shadow-[0_10px_30px_-14px_rgba(140,126,106,0.5)]"
    >
      <img loading="lazy" decoding="async" src="/founder-memorial.jpg" alt="" className="h-11 w-11 shrink-0 rounded-full object-cover ring-1 ring-[#D4AF37]/60" />
      <span className="min-w-0 flex-1">
        <span className="block font-serif text-sm font-bold text-[#2D2D2A]">{t(lang, copy.zh, copy.en)}</span>
        <span className="mt-0.5 block truncate text-[11px] text-[#8C7E6A]">{t(lang, copy.subZh, copy.subEn)}</span>
      </span>
      <span className="shrink-0 font-mono text-[10px] tracking-[0.25em] text-[#C5B49A]">SINCE 2003</span>
      <span className="shrink-0 text-[#D75437] transition-transform duration-300 group-hover:translate-x-1">→</span>
    </button>
  );
};
