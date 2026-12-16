import React from 'react';
import { ShieldAlert, Baby, Sun, AlertTriangle, TestTube, Info, CheckCircle2, ShieldCheck, Sparkles, Droplet, FlaskConical } from 'lucide-react';
import { ProductItem } from '../types';
import { getProductTypeSafetyNotice } from '../utils/productSafetyUtils';
import { useLang, t } from '../lib/useLang';

export interface SafetyProfile {
  isPhotosensitive: boolean;
  photosensitivityText: string;
  pregnancyStatus: string;
  pregnancyBadgeColor: string;
  pregnancyDesc: string;
  allergens: string[];
  skinPatchDirective: string;
  maxFacialConc: string;
  // English counterparts supplied by the caller; optional for older callers.
  photosensitivityTextEn?: string;
  pregnancyStatusEn?: string;
  pregnancyDescEn?: string;
  skinPatchDirectiveEn?: string;
}

// English counterparts for the Chinese-only advisories in productSafetyUtils,
// keyed by its typeKey so en/bi modes never leak the Chinese statement.
const TYPE_NOTICE_EN: Record<string, { statement: string; highlights: string[] }> = {
  object: {
    statement: 'Place burners, incense and reed diffusers on a stable, heat-resistant surface in a well-ventilated room. Never leave a lit item unattended; keep it away from curtains, paper and other flammables, and out of reach of children and pets. If you are sensitive to smoke or scent, limit each session to 30–45 minutes.',
    highlights: ['Keep the room well ventilated', 'Keep away from curtains and flammables', 'Keep out of reach of children and pets'],
  },
  hydrosol: {
    statement: 'This is a 1:1 saturated first-distillation hydrosol with no added synthetic fragrance, preservatives or alcohol. Refrigerate at 5–15°C (41–59°F) after opening and use within 6 months. If your skin is sensitive, test behind the ear or along the jaw for 15 minutes before a full-face compress.',
    highlights: ['No preservatives or alcohol added', 'Refrigerate at 5–15°C (41–59°F)', 'Patch test behind the ear first'],
  },
  compound: {
    statement: 'This blend combines several highly active pure botanical oils in a phase-by-phase synergy. Effects vary with constitution, season and setting; the formula, ratios and uses shown are general aromatherapy guidance, not medical diagnosis or treatment. Patch test on the inner arm for 24 hours before use, and consult your doctor or aromatherapist if you take prescription medication.',
    highlights: ['General formula guidance only', 'Effects vary by individual', 'Patch test for 24 hours first'],
  },
  single: {
    statement: 'This is a 100% pure, undiluted single essential oil. Never apply it undiluted over large areas of skin, and never ingest it. Dilute in a quality carrier oil under the guidance of a certified aromatherapist (IFA / NAHA) — 0.5%–1.0% for the face, 1.0%–3.0% for the body. People who are pregnant, infants, and those with epilepsy or high blood pressure should use it only after professional assessment.',
    highlights: ['Dilute under aromatherapist guidance', 'Never apply undiluted or ingest', 'Patch test on the inner arm for 24 hours'],
  },
};

interface AromatherapySafetyAlertProps {
  product: ProductItem;
  safetyProfile: SafetyProfile;
}

export const AromatherapySafetyAlert: React.FC<AromatherapySafetyAlertProps> = ({
  product,
  safetyProfile,
}) => {
  const lang = useLang();
  const typeNotice = getProductTypeSafetyNotice(product);
  const typeNoticeEn = TYPE_NOTICE_EN[typeNotice.typeKey];
  // Allergens ship as "中文 (English)": en shows the English name, zh drops it, bi keeps both.
  const allergenText = (a: string) => {
    if (lang === 'en') return a.match(/\(([^)]+)\)/)?.[1] || (/[\u4e00-\u9fff]/.test(a) ? 'Natural allergen' : a);
    if (lang === 'zh') return a.replace(/\s*\([^)]*\)/, '');
    return a;
  };

  return (
    <div className="p-5 rounded-3xl bg-[#0F1712] text-[#E8DAC8] space-y-4 shadow-xl border border-[#D97706]/40 relative overflow-hidden">
      {/* Background Radial Light Accent */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-radial from-[#D97706]/10 to-transparent rounded-full blur-2xl pointer-events-none" />

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3.5 relative z-10">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-[#D97706]/20 text-[#F59E0B] border border-[#D97706]/40 shadow-xs">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-serif text-base font-bold text-[#E8DAC8] flex items-center gap-2">
              <span>{t(lang, '芳疗安全使用与成分禁忌预警', 'Safety & Contraindications')}</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#D97706]/20 text-[#F59E0B] text-[10px] font-mono font-bold border border-[#D97706]/30">
                {t(lang, '安全提示', 'SAFETY ADVISORY')}
              </span>
            </h4>
            <p className="text-xs text-[#E8DAC8]/70 font-sans mt-0.5">
              {t(lang, `根据【${product.cn}】GC-MS 活性成分天然分型，国际芳疗协会 (IFA) 及 EU REACH 规程风险披露`, `Risk disclosure for ${product.en || product.code}, based on its GC-MS chemotype and IFA / EU REACH guidance`)}
            </p>
          </div>
        </div>

        {/* Safe Concentration Badge */}
        <div className="p-2 px-3 rounded-xl bg-black/40 border border-white/10 text-right shrink-0">
          <span className="text-[10px] text-[#C5B49A] font-mono block">{t(lang, '面部建议浓度上限', 'Max Facial Dilution')}</span>
          <span className="font-mono font-bold text-xs text-[#F59E0B]">{safetyProfile.maxFacialConc}</span>
        </div>
      </div>

      {/* Series / Type Notice Banner */}
      <div className="p-4 rounded-2xl bg-black/50 border border-[#D97706]/40 text-xs space-y-2 relative z-10">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-1.5 text-[#F59E0B] font-serif font-bold text-xs sm:text-sm">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{t(lang, '配方应用要点与安全指引', 'How to Use Safely')}</span>
          </div>
          <span className="px-2 py-0.5 rounded-md bg-[#D97706]/20 text-[#F59E0B] text-[10px] font-mono font-bold border border-[#D97706]/30">
            {t(lang, '安全提示', 'SAFETY ADVISORY')}
          </span>
        </div>
        <p className="text-[#E8DAC8]/90 text-[11px] sm:text-xs leading-relaxed font-sans">
          {t(lang, typeNotice.statement, typeNoticeEn?.statement || 'Dilute before skin use, patch test first, and follow the cautions below.')}
        </p>
        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/10">
          {typeNotice.highlights.map((item, idx) => (
            <span key={idx} className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-mono text-[#E8DAC8]/90">
              ✓ {t(lang, item, typeNoticeEn?.highlights[idx] || 'Follow the guidance above')}
            </span>
          ))}
        </div>
      </div>

      {/* Safety Tags Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 relative z-10">
        
        {/* 1. Pregnancy & Nursing Warning Tag */}
        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-2.5 flex flex-col justify-between hover:border-[#F59E0B]/40 transition-colors">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-serif font-bold text-[#E8DAC8] flex items-center gap-1.5">
                <Baby className="w-4 h-4 text-[#F59E0B]" />
                <span>{t(lang, '孕期与哺乳期禁忌', 'Pregnancy & Nursing')}</span>
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${safetyProfile.pregnancyBadgeColor}`}>
                {t(lang, safetyProfile.pregnancyStatus, safetyProfile.pregnancyStatusEn || 'See guidance below')}
              </span>
            </div>
            <p className="text-xs text-[#E8DAC8]/80 leading-relaxed font-sans">
              {t(lang, safetyProfile.pregnancyDesc, safetyProfile.pregnancyDescEn || 'Use only under professional guidance during pregnancy and nursing.')}
            </p>
          </div>
          <div className="pt-2 border-t border-white/10 text-[10px] text-[#C5B49A] font-mono flex items-center gap-1">
            <Info className="w-3 h-3 text-[#F59E0B]" />
            <span>{t(lang, '通经与宫缩风险等级认证', 'Rated for emmenagogue & contraction risk')}</span>
          </div>
        </div>

        {/* 2. Photosensitivity Warning Tag */}
        <div className={`p-4 rounded-2xl bg-black/40 border space-y-2.5 flex flex-col justify-between transition-colors ${
          safetyProfile.isPhotosensitive ? 'border-amber-500/50 hover:border-amber-400' : 'border-white/10 hover:border-emerald-500/30'
        }`}>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-serif font-bold text-[#E8DAC8] flex items-center gap-1.5">
                <Sun className={`w-4 h-4 ${safetyProfile.isPhotosensitive ? 'text-amber-400' : 'text-emerald-400'}`} />
                <span>{t(lang, '日光光敏性预警', 'Sun Sensitivity')}</span>
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                safetyProfile.isPhotosensitive 
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' 
                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
              }`}>
                {safetyProfile.isPhotosensitive ? t(lang, '含日光光敏成分', 'Photosensitive') : t(lang, '无光敏风险', 'No sun risk')}
              </span>
            </div>
            <p className="text-xs text-[#E8DAC8]/80 leading-relaxed font-sans">
              {t(lang, safetyProfile.photosensitivityText, safetyProfile.photosensitivityTextEn || 'Follow the sun-sensitivity guidance for this product.')}
            </p>
          </div>
          <div className="pt-2 border-t border-white/10 text-[10px] text-[#C5B49A] font-mono flex items-center gap-1">
            {safetyProfile.isPhotosensitive ? (
              <AlertTriangle className="w-3 h-3 text-amber-400" />
            ) : (
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
            )}
            <span>{safetyProfile.isPhotosensitive ? t(lang, '涂抹后12小时内需严格避光', 'Avoid sun for 12 hours after applying') : t(lang, '日间可搭配基础油正常使用', 'Fine for daytime use in a carrier oil')}</span>
          </div>
        </div>

        {/* 3. Natural Allergens Warning Tag */}
        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-2.5 flex flex-col justify-between hover:border-[#C5B49A]/40 transition-colors">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-serif font-bold text-[#E8DAC8] flex items-center gap-1.5">
                <TestTube className="w-4 h-4 text-[#C5B49A]" />
                <span>{t(lang, '天然过敏源披露', 'Natural Allergens (EU)')}</span>
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#C5B49A]/20 text-[#C5B49A] border border-[#C5B49A]/30">
                {t(lang, `${safetyProfile.allergens.length} 项活性成分`, `${safetyProfile.allergens.length} active compounds`)}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {safetyProfile.allergens.map((allergen, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-md bg-[#FAF8F5]/10 border border-white/15 text-[11px] text-[#E8DAC8] font-mono"
                >
                  {allergenText(allergen)}
                </span>
              ))}
            </div>
          </div>
          <div className="pt-2 border-t border-white/10 text-[10px] text-[#C5B49A] font-mono flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-[#C5B49A]" />
            <span>{t(lang, '大面积使用前作 24 小时手臂内侧皮试', 'Patch test on the inner arm for 24 hours before wider use')}</span>
          </div>
        </div>

      </div>

      {/* Skin Patch Directive Footer Banner */}
      <div className="p-3 rounded-2xl bg-[#1C2E20]/80 border border-[#C5B49A]/30 flex items-center gap-2.5 text-xs text-[#E8DAC8]/90 font-sans relative z-10">
        <Droplet className="w-4 h-4 text-[#C5B49A] shrink-0" />
        <p className="leading-snug text-[11px]">
          <strong className="text-[#C5B49A] font-serif font-bold">{t(lang, '【24小时皮肤过敏测试规程】：', '[24-Hour Patch Test]: ')}</strong>
          {t(lang, safetyProfile.skinPatchDirective, safetyProfile.skinPatchDirectiveEn || 'Before first use, dilute 1 drop in 5 ml carrier oil, apply to the inner arm, and wait 24 hours. Proceed only if no redness or itching occurs.')}
        </p>
      </div>
    </div>
  );
};
