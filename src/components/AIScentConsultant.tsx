import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Moon, Target, Home, Gift, Leaf, Sprout, Send, History, ArrowLeft,
  ShoppingBag, Heart, Trash2, RefreshCw, AlertTriangle, Check, Sparkles,
} from 'lucide-react';
import { ProductItem } from '../types';
import { fetchProductsFromSupabase } from '../data/siteDataService';
import { ALL_PRODUCTS } from '../data/catalogData';
import { UnioLogo } from './UnioLogo';
import { useSavedFormulas, SavedFormulaItem } from '../hooks/useSavedFormulas';
import { useLang } from '../lib/useLang';
import { useCart } from '../context/CartContext';
import { useCurrency, formatAmount, parseCnyPrice, usdInt } from '../lib/useCurrency';
import { getStock, CURATED_PRODUCTS } from '../data/commerce';
import { track } from '../lib/track';

/**
 * 一人一方 AI 问诊（2026-12-17 Eric 定版重做）
 * 极简入口（动态问候 + 6 场景卡 + 对话框）→ 最多 3 步对话
 * （场景 → 气息偏好 → 家里小朋友/宠物禁忌前置）→ 配方卡
 * （成分/滴数/为什么/这样用/请留意）→ 整套加购 / 保存 / 换一支。
 * 问人、不问空气；场景引导不用症状，无医疗宣称。
 * 成分只映射站内真实在售产品；AI 接口失败走真实产品兜底配方。
 */

interface AIScentConsultantProps {
  onContactWechat?: () => void;
  onNavigateProfile?: () => void;
  onSelectProduct?: (product: ProductItem) => void;
  onNavigateTab?: (tab: string) => void;
}

type SceneKey = 'sleep' | 'focus' | 'home' | 'gift' | 'season' | 'solar';
type Household = 'none' | 'child' | 'cat' | 'dog';
type Stage = 'entry' | 'chat' | 'profile' | 'result' | 'history';
interface Profile { age?: string; gender?: string; allergies: string[]; feelings: string[]; special?: string; medication?: string; meds: string[]; medNote?: string }
const PROFILE_KEY = 'unio-ai-profile-v1';
const loadProfile = (): Profile | null => { try { const v = localStorage.getItem(PROFILE_KEY); if (!v) return null; const o = JSON.parse(v); return { allergies: [], feelings: [], meds: o.medication === 'yes' ? ['other'] : [], ...o }; } catch { return null; } };
/** 档案影响选油：过敏/呼吸/孕期哺乳避开对应油，统一替换温和真实产品 */
function profileAvoid(pr: Profile | null): string[] {
  if (!pr) return [];
  const avoid = new Set<string>();
  if (pr.allergies.includes('pollen') || pr.allergies.includes('fragrance')) ['Y-J-009','Y-J-011','Y-M-054','Y-M-047'].forEach(c=>avoid.add(c));
  if (pr.allergies.includes('respiratory')) ['Y-M-035','Y-J-003','Y-M-042','Y-J-004'].forEach(c=>avoid.add(c));
  if (pr.special === 'pregnant' || pr.special === 'nursing') ['Y-M-035','Y-J-011','Y-J-003','Y-M-042'].forEach(c=>avoid.add(c));
  if (pr.feelings.includes('nose')) ['Y-M-035','Y-J-003'].forEach(c=>avoid.add(c));
  const meds = pr.meds || [];
  if (meds.includes('anticoag')) ['Y-M-030','Y-J-003'].forEach(c=>avoid.add(c)); // 丁香酚/强刺激类保守避开
  if (meds.includes('antiepileptic')) ['Y-M-035','Y-M-042','Y-J-004','Y-M-031','Y-M-036'].forEach(c=>avoid.add(c)); // 樟脑/桉叶素/薄荷酮类保守避开
  if (meds.includes('hormone')) ['Y-M-041','Y-M-045','Y-J-011'].forEach(c=>avoid.add(c)); // 植物雌激素样成分保守避开
  if (meds.includes('sedative') || meds.includes('antidepressant')) ['Y-M-041','Y-M-045'].forEach(c=>avoid.add(c));
  return [...avoid];
}
function applyProfile(f: Formula, pr: Profile | null): Formula {
  const avoid = profileAvoid(pr);
  if (!avoid.length) return f;
  const subs = ['Y-S-064','Y-T-086','Y-B-008'];
  const seen = new Set<string>(); let si = 0;
  const ingredients = f.ingredients.map((i) => {
    let code = avoid.includes(i.code) ? subs[si++ % subs.length] : i.code;
    while (seen.has(code)) code = subs[si++ % subs.length];
    seen.add(code);
    return { code, drops: i.drops };
  });
  return { ...f, ingredients };
}

interface Msg { id: string; role: 'user' | 'assistant'; content: string }
interface Ingredient { code: string; drops: number }
interface Formula {
  nameCn: string; nameEn: string; whyCn: string; whyEn: string;
  ingredients: Ingredient[]; scene: SceneKey;
}

const SCENES: { key: SceneKey; icon: React.ReactNode; cn: string; en: string }[] = [
  { key: 'sleep', icon: <Moon size={20} />, cn: '睡前想安静下来', en: 'Wind down before sleep' },
  { key: 'focus', icon: <Target size={20} />, cn: '工作时想专注', en: 'Focus while I work' },
  { key: 'home', icon: <Home size={20} />, cn: '家里想好闻一点', en: 'Make home feel welcoming' },
  { key: 'gift', icon: <Gift size={20} />, cn: '送人不出错', en: 'A gift that lands well' },
  { key: 'season', icon: <Leaf size={20} />, cn: '换季想舒服些', en: 'Feel at ease this season' },
  { key: 'solar', icon: <Sprout size={20} />, cn: '按节气推荐', en: 'In tune with the season' },
];

/** 兜底/候选配方池：全部为站内真实产品编码，按场景两套轮换（换一支） */
const POOLS: Record<SceneKey, Formula[]> = {
  sleep: [
    { scene: 'sleep', nameCn: '静夜沉香', nameEn: 'Silent Night', whyCn: '雪松沉稳打底，安息香带一点暖甜，薰衣草把灯光调暗——为深夜的安静，调一支沉稳的香。', whyEn: 'Cedarwood lays a steady base, benzoin adds a warm sweetness, and lavender dims the lights — a quiet blend for the end of the day.', ingredients: [{ code: 'Y-T-086', drops: 2 }, { code: 'Y-B-016', drops: 2 }, { code: 'Y-M-054', drops: 3 }] },
    { scene: 'sleep', nameCn: '夜读时光', nameEn: 'Evening Pages', whyCn: '乳香的深远、苦橙叶的青绿、薰衣草的柔和，像睡前翻几页书，把心慢慢放平。', whyEn: 'Frankincense for depth, petitgrain for a green lift, lavender to soften — like a few pages before lights out.', ingredients: [{ code: 'Y-B-008', drops: 2 }, { code: 'Y-S-063', drops: 2 }, { code: 'Y-M-047', drops: 3 }] },
  ],
  focus: [
    { scene: 'focus', nameCn: '清朗书桌', nameEn: 'Clear Desk', whyCn: '佛手柑先把光带进来，雪松稳住节奏，迷迭香让思路保持清醒。', whyEn: 'Bergamot brings the light in, cedarwood steadies the pace, rosemary keeps the mind clear.', ingredients: [{ code: 'Y-S-067', drops: 3 }, { code: 'Y-T-086', drops: 2 }, { code: 'Y-M-035', drops: 2 }] },
    { scene: 'focus', nameCn: '晨间启动', nameEn: 'Morning Start', whyCn: '甜橙的明亮、丝柏的挺拔、苦橙叶的干净，陪你把一天稳稳打开。', whyEn: 'Bright sweet orange, upright cypress and clean petitgrain — a steady way to open the day.', ingredients: [{ code: 'Y-S-064', drops: 3 }, { code: 'Y-M-025', drops: 2 }, { code: 'Y-S-063', drops: 2 }] },
  ],
  home: [
    { scene: 'home', nameCn: '归家暖意', nameEn: 'Welcome Home', whyCn: '甜橙像玄关的一盏灯，雪松是木质家具的温度，葡萄柚让空气轻一点。', whyEn: 'Sweet orange like a lamp by the door, cedarwood like warm wood, grapefruit to keep it light.', ingredients: [{ code: 'Y-S-064', drops: 3 }, { code: 'Y-M-026', drops: 2 }, { code: 'Y-S-068', drops: 2 }] },
    { scene: 'home', nameCn: '茶席清风', nameEn: 'Tea Table Breeze', whyCn: '佛手柑清雅、天竺葵带花意、丝柏收尾干净，适合会客与独处。', whyEn: 'Elegant bergamot, a floral touch of geranium, and a clean cypress finish — for guests or quiet hours.', ingredients: [{ code: 'Y-S-067', drops: 3 }, { code: 'Y-J-011', drops: 2 }, { code: 'Y-M-025', drops: 2 }] },
  ],
  gift: [
    { scene: 'gift', nameCn: '不出错的心意', nameEn: 'A Safe, Lovely Gift', whyCn: '橙花精致、甜橙亲切、薰衣草人人熟悉——送谁都体贴，不挑人。', whyEn: 'Refined neroli, friendly sweet orange and familiar lavender — thoughtful for almost anyone.', ingredients: [{ code: 'Y-J-009', drops: 2 }, { code: 'Y-S-064', drops: 3 }, { code: 'Y-M-054', drops: 2 }] },
    { scene: 'gift', nameCn: '花园来信', nameEn: 'Letter from the Garden', whyCn: '天竺葵的花意、佛手柑的光、安息香的暖，像一封手写的信。', whyEn: 'Geranium in bloom, bergamot light and benzoin warmth — like a handwritten letter.', ingredients: [{ code: 'Y-J-011', drops: 2 }, { code: 'Y-S-067', drops: 3 }, { code: 'Y-B-016', drops: 2 }] },
  ],
  season: [
    { scene: 'season', nameCn: '换季安顿', nameEn: 'Seasonal Ease', whyCn: '丝柏清透、佛手柑明亮、天竺葵平衡，陪身体慢慢适应新季节。', whyEn: 'Clear cypress, bright bergamot and balancing geranium — easing into the new season.', ingredients: [{ code: 'Y-M-025', drops: 2 }, { code: 'Y-S-067', drops: 3 }, { code: 'Y-J-011', drops: 2 }] },
    { scene: 'season', nameCn: '林间深呼吸', nameEn: 'Forest Breath', whyCn: '雪松与丝柏的林木气息，加上苦橙叶的青绿，像走进一片安静的林子。', whyEn: 'Cedarwood and cypress woods with green petitgrain — like stepping into a quiet forest.', ingredients: [{ code: 'Y-M-026', drops: 3 }, { code: 'Y-M-025', drops: 2 }, { code: 'Y-S-063', drops: 2 }] },
  ],
  solar: [
    { scene: 'solar', nameCn: '顺时而安', nameEn: 'In Season', whyCn: '顺着节气的节奏选香：暖的打底、清的提神、花意收尾，不与时令相争。', whyEn: 'Chosen with the season: warmth at the base, clarity on top, a floral finish.', ingredients: [{ code: 'Y-B-016', drops: 2 }, { code: 'Y-S-067', drops: 3 }, { code: 'Y-M-054', drops: 2 }] },
    { scene: 'solar', nameCn: '节气小憩', nameEn: 'Seasonal Pause', whyCn: '乳香沉静、甜橙明亮、薰衣草柔和，是每个节气都适合的小小停顿。', whyEn: 'Quiet frankincense, bright orange and soft lavender — a small pause for any season.', ingredients: [{ code: 'Y-B-008', drops: 2 }, { code: 'Y-S-064', drops: 3 }, { code: 'Y-M-047', drops: 2 }] },
  ],
};

/** 禁忌过滤：猫避酚类/茶树类；幼儿避高桉叶素/薄荷类；统一替换为温和真实产品 */
const AVOID: Record<Household, string[]> = {
  none: [],
  child: ['Y-M-035', 'Y-M-042', 'Y-J-004', 'Y-M-031', 'Y-M-036', 'Y-J-003'],
  cat: ['Y-J-003', 'Y-M-035', 'Y-M-042', 'Y-J-004', 'Y-S-062'],
  dog: ['Y-J-003'],
};
const SAFE_SUB: Ingredient = { code: 'Y-S-064', drops: 2 };

function applySafety(f: Formula, household: Household): Formula {
  const avoid = AVOID[household];
  if (!avoid.length) return f;
  const seen = new Set<string>();
  const ingredients = f.ingredients.map((i) => {
    let next = avoid.includes(i.code) ? { ...SAFE_SUB, drops: i.drops } : i;
    if (seen.has(next.code)) next = { code: 'Y-M-054', drops: i.drops };
    seen.add(next.code);
    return next;
  });
  return { ...f, ingredients };
}


/** 理由句按实际成分动态生成：替换成分后文案同步，杜绝文案与成分不符 */
const ROLE: Record<string, { cn: string; en: string }> = {
  'Y-T-086': { cn: '雪松沉稳打底', en: 'cedarwood lays a steady base' },
  'Y-B-016': { cn: '安息香带一点暖甜', en: 'benzoin adds a warm sweetness' },
  'Y-M-054': { cn: '薰衣草把灯光调暗', en: 'lavender dims the lights' },
  'Y-M-047': { cn: '薰衣草柔和收尾', en: 'lavender softens the finish' },
  'Y-B-008': { cn: '乳香带来深远感', en: 'frankincense brings depth' },
  'Y-S-063': { cn: '苦橙叶添一抹青绿', en: 'petitgrain adds a green lift' },
  'Y-S-067': { cn: '佛手柑把光带进来', en: 'bergamot brings the light in' },
  'Y-M-035': { cn: '迷迭香让思路清醒', en: 'rosemary keeps the mind clear' },
  'Y-S-064': { cn: '甜橙明亮亲切', en: 'sweet orange is bright and friendly' },
  'Y-M-025': { cn: '丝柏挺拔干净', en: 'cypress is upright and clean' },
  'Y-M-026': { cn: '雪松是木质的温度', en: 'cedarwood gives woody warmth' },
  'Y-S-068': { cn: '葡萄柚让气息轻一点', en: 'grapefruit keeps it light' },
  'Y-J-011': { cn: '天竺葵带一点花意', en: 'geranium adds a floral touch' },
  'Y-J-009': { cn: '橙花精致体贴', en: 'neroli is refined and considerate' },
};
function buildWhy(ingredients: Ingredient[]): { whyCn: string; whyEn: string } {
  const parts = ingredients.map((i) => ROLE[i.code]).filter(Boolean);
  if (parts.length !== ingredients.length) return { whyCn: '三味彼此照应，为你此刻的状态而调。', whyEn: 'Three oils in conversation, blended for how you are right now.' };
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  return {
    whyCn: parts.map((x) => x.cn).join('，') + '——为你此刻的状态而调。',
    whyEn: cap(parts.map((x) => x.en).join(', ')) + ' — blended for how you are right now.',
  };
}

const USAGE: Record<SceneKey, { cn: string[]; en: string[] }> = {
  sleep: { cn: ['香薰机：睡前 30 分钟开启，1 小时后关', '枕边：滴 1 滴在纸巾上放床头', '泡澡：3 滴先混入浴盐再入水'], en: ['Diffuser: start 30 minutes before bed, off after an hour', 'Bedside: 1 drop on a tissue by the pillow', 'Bath: mix 3 drops into bath salt first'] },
  focus: { cn: ['书桌扩香石：滴 2–3 滴，专注时段使用', '掌心吸嗅：1 滴搓热双手，深呼吸三次', '工作间隙：通风处扩香 30 分钟'], en: ['Desk stone: 2–3 drops during focus time', 'Warm palms: 1 drop, rub hands, breathe slowly three times', 'Breaks: diffuse 30 minutes in a ventilated room'] },
  home: { cn: ['玄关扩香：客人到前 30 分钟开启', '客厅：香薰机间歇扩香，通风使用', '织物：稀释后轻喷窗帘角落，先小范围试'], en: ['Entryway: start diffusing 30 minutes before guests arrive', 'Living room: diffuse in intervals, keep ventilated', 'Fabrics: dilute and mist a corner first to test'] },
  gift: { cn: ['附一张手写卡，写下这支配方的名字', '建议对方先扩香试闻，再决定用法', '皮肤使用务必先稀释并做皮试'], en: ['Add a handwritten card with the blend name', 'Suggest diffusing first to get to know it', 'For skin, always dilute and patch-test first'] },
  season: { cn: ['晨起扩香 20–30 分钟，通风使用', '掌心吸嗅：1 滴搓热，深呼吸', '泡脚/泡澡：3 滴先混入浴盐'], en: ['Diffuse 20–30 minutes in the morning, ventilated', 'Warm palms: 1 drop, breathe in slowly', 'Foot soak or bath: mix 3 drops into bath salt first'] },
  solar: { cn: ['节气当日扩香 30 分钟，作为小仪式', '茶席旁：扩香石滴 2 滴', '睡前：枕边纸巾 1 滴'], en: ['Diffuse 30 minutes on the solar-term day as a small ritual', 'By the tea table: 2 drops on a scent stone', 'Bedtime: 1 drop on a tissue by the pillow'] },
};

function greeting(lang: string): { cn: string; en: string } {
  const h = new Date().getHours();
  if (h >= 5 && h < 11) return { cn: '早上好', en: 'Good morning' };
  if (h >= 11 && h < 17) return { cn: '下午好', en: 'Good afternoon' };
  if (h >= 17 && h < 23) return { cn: '晚上好', en: 'Good evening' };
  return { cn: '夜深了', en: 'Up late' };
}

function detectScene(text: string): SceneKey {
  const s = text.toLowerCase();
  if (/睡|眠|夜|sleep|night|bed/.test(s)) return 'sleep';
  if (/工作|专注|办公|学习|work|focus|study|desk/.test(s)) return 'focus';
  if (/送|礼|gift/.test(s)) return 'gift';
  if (/节气|季节|solar|season/.test(s)) return 'solar';
  if (/换季|干|燥|湿|冷|热/.test(s)) return 'season';
  return 'home';
}

export const AIScentConsultant: React.FC<AIScentConsultantProps> = ({ onSelectProduct }) => {
  const lang = useLang();
  const cur = useCurrency();
  const { addToCart, cart } = useCart();
  const { savedFormulas, saveFormula, removeFormula } = useSavedFormulas();
  const L = (cn: string, en: string) => (lang === 'en' ? en : cn);

  const [stage, setStage] = useState<Stage>('entry');
  const [scene, setScene] = useState<SceneKey>('sleep');
  const [step, setStep] = useState(1);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [formula, setFormula] = useState<Formula | null>(null);
  const [variant, setVariant] = useState(0);
  const [household, setHousehold] = useState<Household>('none');
  const [saved, setSaved] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(() => loadProfile());
  const [draft, setDraft] = useState<Profile>(() => loadProfile() || { allergies: [], feelings: [], meds: [] });
  const [showProfile, setShowProfile] = useState(false);
  const [added, setAdded] = useState(false);
  const [catalog, setCatalog] = useState<ProductItem[]>(ALL_PRODUCTS);
  const endRef = useRef<HTMLDivElement>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    fetchProductsFromSupabase()
      .then((p) => { if (mounted && p?.length) setCatalog(p); })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, loading, stage]);

  const byCode = useMemo(() => {
    const m = new Map<string, ProductItem>();
    catalog.forEach((p) => m.set(p.code, p));
    return m;
  }, [catalog]);

  const push = (role: Msg['role'], content: string) =>
    setMessages((prev) => [...prev, { id: `${Date.now()}-${prev.length}`, role, content }]);

  const startConsult = (key: SceneKey, userText?: string) => {
    if (!startedRef.current) { track('ai_consult_start'); startedRef.current = true; }
    setScene(key); setStep(1); setStage('chat'); setSaved(false); setAdded(false); setVariant(0);
    const label = SCENES.find((s) => s.key === key);
    const intro: Record<SceneKey, { cn: string; en: string }> = {
      sleep: { cn: '好，睡前这一支我来陪你调。你偏爱哪种气息？', en: 'Let me blend your bedtime scent with you. Which mood do you lean toward?' },
      focus: { cn: '好，专注这一支我来陪你调。你偏爱哪种气息？', en: 'Let us shape your focus blend. Which mood do you lean toward?' },
      home: { cn: '好，家的味道慢慢来。你偏爱哪种气息？', en: 'A home scent, at an easy pace. Which mood do you lean toward?' },
      gift: { cn: '送人的心意，我陪你挑。你偏爱哪种气息？', en: 'A gift with care — let us choose together. Which mood do you lean toward?' },
      season: { cn: '换季时身体最诚实。你偏爱哪种气息？', en: 'The body is honest at season changes. Which mood do you lean toward?' },
      solar: { cn: '顺着节气来调这一支。你偏爱哪种气息？', en: 'Let us blend with the season. Which mood do you lean toward?' },
    };
    setMessages([
      { id: 'u0', role: 'user', content: userText || L(label?.cn || '', label?.en || '') },
      { id: 'a0', role: 'assistant', content: L(intro[key].cn, intro[key].en) },
    ]);
  };

  const chooseScent = (label: string) => {
    push('user', label);
    setStep(2);
    setTimeout(() => push('assistant', L(
      '记下了。家里有小朋友或宠物吗？这会影响我选的油。',
      'Noted. Any little ones or pets at home? It shapes which oils I choose.'
    )), 350);
  };

  const generate = async (hh: Household, variantIdx: number, prOverride?: Profile | null) => { const pr = prOverride !== undefined ? prOverride : profile;
    setLoading(true);
    const fallback = applyProfile(applySafety(POOLS[scene][variantIdx % POOLS[scene].length], hh), pr);
    let result: Formula = fallback;
    try {
      const candidates = Array.from(new Set(POOLS[scene].flatMap((f) => f.ingredients.map((i) => i.code))))
        .filter((c) => !AVOID[hh].includes(c) && !profileAvoid(pr).includes(c) && byCode.has(c));
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 12000);
      const resp = await fetch('/api/oracle-proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          messages: [{
            role: 'user',
            content: `You are UNIO's aromatherapy consultant. Scene: ${scene}. Household: ${hh}. Choose exactly 3 product codes ONLY from this list: ${candidates.join(', ')}. Reply with JSON only: {"codes":["...","...","..."],"nameCn":"中文配方名","nameEn":"English name","whyCn":"一句话为什么","whyEn":"one sentence why"}. No medical claims.`,
          }],
        }),
      });
      clearTimeout(timer);
      const data = await resp.json();
      const text = String(data?.reply || '');
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        const codes: string[] = Array.isArray(parsed.codes)
          ? parsed.codes.filter((c: string) => candidates.includes(c)).slice(0, 3)
          : [];
        if (codes.length === 3 && new Set(codes).size === 3) {
          const drops = [3, 2, 2];
          result = applyProfile(applySafety({
            scene,
            nameCn: String(parsed.nameCn || fallback.nameCn).slice(0, 20),
            nameEn: String(parsed.nameEn || fallback.nameEn).slice(0, 40),
            whyCn: String(parsed.whyCn || fallback.whyCn).slice(0, 120),
            whyEn: String(parsed.whyEn || fallback.whyEn).slice(0, 200),
            ingredients: codes.map((code, i) => ({ code, drops: drops[i] })),
          }, hh), pr);
        }
      }
    } catch { /* 接口失败走真实产品兜底 */ }
    result = { ...result, ...buildWhy(result.ingredients) };
    setFormula(result);
    setLoading(false);
    setStage('result');
    track('ai_formula_complete', { productCode: result.ingredients.map((i) => i.code).join('+') });
  };

  const chooseHousehold = (hh: Household, label: string) => {
    setHousehold(hh);
    push('user', label);
    setStep(3);
    setTimeout(() => {
      push('assistant', profile
        ? L('记下了，也会按你上次告诉我的偏好来避开不合适的油。多告诉我一点，我能调得更准；不想说也没关系。', 'Noted — I will also honor what you shared last time. Tell me a little more and I can blend more precisely; or skip, that is fine too.')
        : L('多告诉我一点，我能调得更准。不想说也没关系。', 'Tell me a little more and I can blend more precisely. Or skip — that is fine too.'));
      setStage('profile');
    }, 350);
  };
  const finishProfile = (save: boolean) => {
    if (save) { setProfile(draft); try { localStorage.setItem(PROFILE_KEY, JSON.stringify(draft)); } catch {} }
    if (!messages.length) { setStage('entry'); return; }
    setStage('chat');
    push('assistant', L('好，我来为你调这一支…', 'Thank you — blending yours now…'));
    setTimeout(() => generate(household, 0, save ? draft : profile), 50);
  };

  const onFreeText = () => {
    const text = input.trim();
    if (!text || loading) return;
    setInput('');
    if (stage === 'entry') { startConsult(detectScene(text), text); return; }
    if (stage === 'chat' && step === 1) { chooseScent(text); return; }
    if (stage === 'chat' && step === 2) {
      const hh: Household = /猫|cat/i.test(text) ? 'cat' : /狗|dog/i.test(text) ? 'dog'
        : /孩子|小朋友|宝宝|child|kid|baby/i.test(text) ? 'child' : 'none';
      chooseHousehold(hh, text);
    }
  };

  const items = (formula?.ingredients || [])
    .map((i) => ({ ...i, product: byCode.get(i.code) }))
    .filter((i) => i.product && parseCnyPrice(i.product.prices?.[0]) > 0);
  const totalCny = items.reduce((s, i) => s + parseCnyPrice(i.product!.prices[0]), 0);

  const addSet = (list: { product: ProductItem }[]) => {
    list.forEach(({ product }) => addToCart({
      code: product.code, cn: product.cn, en: product.en,
      price: product.prices[0], qty: 1, image: product.image,
    }));
  };

  const onAddSet = () => {
    if (!items.length) return;
    addSet(items as { product: ProductItem }[]);
    setAdded(true);
    track('ai_add_set', { valueUsd: totalCny / 7.2, qty: items.length });
  };

  // 免邮凑单：整套加购后购物车未满 $49 时，内嵌推荐一款场景相配补充品
  const cartUsd = cart.reduce((sum, i) => {
    const c = CURATED_PRODUCTS.find((x) => x.code === i.code);
    return sum + (c ? c.priceUsd : usdInt(parseCnyPrice(i.price))) * i.qty;
  }, 0);
  const shipGap = Math.round((49 - cartUsd) * 100) / 100;
  const complement = (() => {
    if (!added || cartUsd <= 0 || shipGap <= 0) return null;
    const inCart = new Set(cart.map((i) => i.code));
    const avoid = new Set([...AVOID[household], ...profileAvoid(profile)]);
    const sceneCodes = Array.from(new Set(POOLS[scene].flatMap((f) => f.ingredients.map((i) => i.code))));
    const candidates = sceneCodes
      .map((code) => byCode.get(code))
      .filter((p): p is ProductItem => !!p && !inCart.has(p.code) && !avoid.has(p.code)
        && parseCnyPrice(p.prices?.[0]) > 0 && getStock(p.code) > 0)
      .map((p) => ({ product: p, usd: usdInt(parseCnyPrice(p.prices[0])) }))
      .filter((c) => c.usd >= shipGap)
      .sort((a, b) => a.usd - b.usd);
    return candidates[0] || null;
  })();

  const onSave = () => {
    if (!formula || saved) return;
    saveFormula({
      title: `${formula.nameCn} · ${formula.nameEn}`,
      concept: `${formula.whyCn}||${formula.whyEn}`,
      components: items.map((i) => `${i.product!.code} ${i.product!.cn} (${i.product!.en}) ${i.drops}滴`),
      blendFormula: items.map((i) => `${i.product!.cn} ${i.drops}滴`).join(' + '),
      carrier: USAGE[scene].cn[0],
      coaBatch: '',
      aromatherapistNotes: `${formula.whyCn}||${formula.whyEn}`,
    });
    setSaved(true);
  };

  const historyItems = (item: SavedFormulaItem) => {
    const codes = Array.from(new Set((item.components || []).join(' ').match(/Y-[A-Z]-[0-9A-Z-]+/g) || []));
    return codes.map((c) => byCode.get(c)).filter(Boolean) as ProductItem[];
  };

  const g = greeting(lang);
  const scentChips = [
    { cn: '木质的，沉一点', en: 'Woody and deep' },
    { cn: '花香的，柔一点', en: 'Soft florals' },
    { cn: '清爽的，亮一点', en: 'Fresh and bright' },
    { cn: '你帮我选', en: 'You choose for me' },
  ];
  const householdChips: { key: Household; cn: string; en: string }[] = [
    { key: 'none', cn: '没有', en: 'None' },
    { key: 'child', cn: '有小朋友', en: 'Little ones' },
    { key: 'cat', cn: '有猫', en: 'A cat' },
    { key: 'dog', cn: '有狗', en: 'A dog' },
  ];

  const inputBar = (
    <div className="sticky bottom-4 z-10 mt-6">
      <div className="flex items-center gap-2 rounded-full border border-[#d2c4ad]/60 bg-white/95 shadow-lg shadow-black/5 pl-5 pr-1.5 py-1.5 backdrop-blur">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') onFreeText(); }}
          placeholder={L('说说你现在的状态…', 'Tell me how you feel right now…')}
          className="flex-1 min-w-0 bg-transparent outline-none text-[15px] text-[#2c2a26] placeholder:text-[#8a8578]"
        />
        <button onClick={onFreeText} aria-label={L('发送', 'Send')}
          className="shrink-0 w-11 h-11 rounded-full bg-[#1A2E1A] text-[#D4AF37] flex items-center justify-center hover:bg-[#243d24] transition-colors">
          <Send size={18} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="bg-[#F9F7F2] min-h-[70vh]">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-6 pb-10">
        {/* 顶栏 */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <UnioLogo className="w-8 h-8" />
            <span className="font-serif text-lg text-[#1A2E1A] tracking-wide">
              {L('一人一方', 'One Person, One Formula')}
            </span>
          </div>
          <button onClick={() => setStage(stage === 'history' ? 'entry' : 'history')}
            className="flex items-center gap-1.5 text-sm text-[#6b6555] hover:text-[#1A2E1A] min-h-[44px] px-2">
            <History size={16} /> {L('历史配方', 'Saved formulas')}
          </button>
        </div>

        <AnimatePresence mode="wait">
          {stage === 'entry' && (
            <motion.div key="entry" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>

              <div className="mt-6 flex items-center gap-3" aria-label={L('基础 1 / 3', 'Step 1 of 3')}>
                <div className="flex-1 flex gap-1.5">
                  {[1,2,3].map((n) => <div key={n} className={`h-1 flex-1 rounded-full ${n === 1 ? 'bg-[#1A2E1A]' : 'bg-[#ddd5c3]'}`} />)}
                </div>
                <span className="text-xs text-[#8a8578]">{L('基础 1 / 3', 'Step 1 of 3')}</span>
              </div>
              <div className="pt-8 sm:pt-12 text-center">
                <div className="flex flex-col items-center mb-6"><img loading="lazy" decoding="async" src="/henry-mascot.svg" alt="Henry" className="w-16 h-16 rounded-full object-cover ring-2 ring-[#D4AF37]/60 shadow-sm" /><span className="mt-2 text-[11px] tracking-widest text-[#8a8578]">{L('HENRY · 寻香向导陪你调配', 'HENRY · YOUR SCENT GUIDE')}</span></div>
                <h1 className="font-serif text-3xl sm:text-4xl leading-snug text-[#1A2E1A]">
                  {L(g.cn, g.en)}{lang === 'en' ? ',' : '，'}<br />
                  {L('你想让自己回到什么状态？', 'what state would you like to return to?')}
                </h1>
                <p className="mt-4 text-[15px] text-[#6b6555]">
                  {L('告诉我你此刻的状态，我为你调一支专属配方。', 'Tell me how you are right now, and I will blend a formula that is yours alone.')}
                </p>
                <div className="mx-auto mt-6 h-px w-12 bg-[#D4AF37]" />
              </div>

              <div className="mt-8 grid grid-cols-2 gap-3">
                {SCENES.map((s) => (
                  <button key={s.key} onClick={() => startConsult(s.key)}
                    className="flex items-center gap-3 rounded-2xl border border-[#d2c4ad]/50 bg-white/70 px-4 py-4 text-left min-h-[64px] hover:border-[#D4AF37] hover:bg-white transition-all">
                    <span className="text-[#b08d2f] shrink-0">{s.icon}</span>
                    <span className="font-serif text-[15px] sm:text-base text-[#2c2a26] leading-snug">{L(s.cn, s.en)}</span>
                  </button>
                ))}
              </div>
              {profile && (
                <p className="mt-5 text-center text-xs text-[#8a8578]">
                  {L('已记住你的偏好，调配时会避开不合适的油。', 'Your preferences are remembered — I will avoid oils that do not suit you.')}
                  <button onClick={() => { setDraft(profile); setShowProfile(true); setStage('profile'); }} className="ml-2 underline min-h-[44px]">{L('查看/修改', 'View / edit')}</button>
                  <button onClick={() => { setProfile(null); setDraft({ allergies: [], feelings: [], meds: [] }); try { localStorage.removeItem(PROFILE_KEY); } catch {} }} className="ml-1 underline min-h-[44px]">{L('清除', 'Clear')}</button>
                </p>
              )}
              {inputBar}
              <p className="mt-4 text-center text-xs text-[#8a8578]">
                {L('一人一方 · 以香，陪你安放此刻', 'One person, one formula — scent, in service of you')}
              </p>
            </motion.div>
          )}

          {stage === 'chat' && (
            <motion.div key="chat" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="mt-4 flex items-center gap-3">
                <button onClick={() => setStage('entry')} aria-label={L('返回', 'Back')}
                  className="w-11 h-11 flex items-center justify-center text-[#6b6555] hover:text-[#1A2E1A]">
                  <ArrowLeft size={20} />
                </button>
                <div className="flex-1 flex gap-1.5">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className={`h-1 flex-1 rounded-full ${step + 1 >= n ? 'bg-[#1A2E1A]' : 'bg-[#ddd5c3]'}`} />
                  ))}
                </div>
                <span className="text-xs text-[#8a8578]">{L(`基础 ${Math.min(step + 1, 3)} / 3`, `Step ${Math.min(step + 1, 3)} of 3`)}</span>
              </div>

              <div className="mt-6 space-y-4">
                {messages.map((m) => (
                  <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start gap-2.5'}`}>
                    {m.role === 'assistant' && <UnioLogo className="w-8 h-8 shrink-0 mt-0.5" />}
                    <div className={`max-w-[82%] px-4 py-3 text-[15px] leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-[#1A2E1A] text-[#F9F7F2] rounded-2xl rounded-br-md'
                        : 'bg-white border border-[#e6ddcb] text-[#2c2a26] rounded-2xl rounded-bl-md'
                    }`}>{m.content}</div>
                  </div>
                ))}
                {loading && (
                  <div className="flex gap-2.5 items-center text-[#6b6555] text-sm">
                    <UnioLogo className="w-8 h-8 animate-pulse" />
                    {L('正在为你调配…', 'Blending yours…')}
                  </div>
                )}
                <div ref={endRef} />
              </div>

              {!loading && step === 1 && (
                <div className="mt-6 flex flex-wrap gap-2">
                  {scentChips.map((c) => (
                    <button key={c.cn} onClick={() => chooseScent(L(c.cn, c.en))}
                      className="rounded-full border border-[#d2c4ad] bg-white/80 px-4 min-h-[44px] text-sm text-[#2c2a26] hover:border-[#D4AF37]">
                      {L(c.cn, c.en)}
                    </button>
                  ))}
                </div>
              )}
              {!loading && step === 2 && (
                <div className="mt-6 flex flex-wrap gap-2">
                  {householdChips.map((c) => (
                    <button key={c.key} onClick={() => chooseHousehold(c.key, L(c.cn, c.en))}
                      className="rounded-full border border-[#d2c4ad] bg-white/80 px-4 min-h-[44px] text-sm text-[#2c2a26] hover:border-[#D4AF37]">
                      {L(c.cn, c.en)}
                    </button>
                  ))}
                </div>
              )}
              {inputBar}
            </motion.div>
          )}


          {stage === 'profile' && (
            <motion.div key="profile" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <p className="mt-4 text-xs text-[#8a8578]">{L('基础 3 步已完成 · 可选档案（可跳过）', 'Basic 3 steps done · Optional profile (skip anytime)')}</p>
              <h2 className="mt-2 font-serif text-2xl text-[#1A2E1A]">{L('多告诉我一点，我能调得更准', 'A little more, for a more precise blend')}</h2>
              <p className="mt-1 text-sm text-[#6b6555]">{L('不想说也没关系，每项都可跳过。仅存本机，可随时清除。', 'Skip anything you like. Stored only on this device; clear anytime.')}</p>
              {!showProfile ? (
                <div className="mt-6 space-y-3">
                  <button onClick={() => setShowProfile(true)} className="w-full min-h-[52px] rounded-full bg-[#1A2E1A] text-[#F9F7F2] font-serif">{L('好，多告诉你一点', 'Sure, here is a little more')}</button>
                  <button onClick={() => { setShowProfile(false); finishProfile(false); }} className="w-full min-h-[52px] rounded-full border border-[#1A2E1A]/30 bg-white/70 text-[#1A2E1A] font-serif">{L('直接出配方', 'Just blend it')}</button>
                </div>
              ) : (
                <div className="mt-6 space-y-6">
                  {([
                    { key: 'age', title: L('年龄段', 'Age range'), multi: false, opts: [['18-30','18–30'],['31-45','31–45'],['46-60','46–60'],['60+','60+']] },
                    { key: 'gender', title: L('性别（可跳过）', 'Gender (optional)'), multi: false, opts: [['female',L('女','Female')],['male',L('男','Male')],['na',L('不愿透露','Prefer not to say')]] },
                    { key: 'allergies', title: L('过敏与敏感（多选）', 'Allergies & sensitivities'), multi: true, opts: [['pollen',L('花粉','Pollen')],['nut',L('坚果','Nuts')],['fragrance',L('香精敏感','Fragrance sensitivity')],['skin',L('皮肤敏感','Sensitive skin')],['respiratory',L('呼吸敏感','Breathing sensitivity')],['none',L('无','None')]] },
                    { key: 'feelings', title: L('最近的感受（多选）', 'How you have been feeling'), multi: true, opts: [['sleep',L('睡不沉','Light sleep')],['neck',L('肩颈紧','Tight neck & shoulders')],['mood',L('情绪低','Low spirits')],['period',L('经期不适','Period discomfort')],['nose',L('换季鼻子不舒服','Seasonal nose discomfort')],['dry',L('皮肤干燥','Dry skin')],['none',L('无','None')]] },
                    { key: 'special', title: L('特殊时期', 'Special season of life'), multi: false, opts: [['pregnant',L('孕期','Pregnant')],['nursing',L('哺乳期','Nursing')],['none',L('无','None')]] },
                    { key: 'meds', title: L('正在用药类别（多选，可跳过）', 'Medication types (multi-select, optional)'), multi: true, opts: [['anticoag',L('抗凝/抗血小板','Blood thinners')],['sedative',L('镇静安眠','Sedatives / sleep aids')],['antidepressant',L('抗抑郁/情绪类','Antidepressants / mood')],['antiepileptic',L('抗癫痫','Anti-seizure')],['hormone',L('激素类','Hormones')],['bp',L('降压类','Blood pressure')],['glucose',L('降糖类','Blood sugar')],['other',L('其他','Other')],['none',L('未用药','None')]] },
                  ] as const).map((sec) => (
                    <div key={sec.key}>
                      <p className="font-serif text-[#1A2E1A]">{sec.title}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {sec.opts.map(([val, label]) => {
                          const active = sec.multi ? (draft[sec.key as 'allergies'|'feelings'|'meds'] || []).includes(val) : draft[sec.key as 'age'|'gender'|'special'] === val;
                          return (
                            <button key={val} onClick={() => setDraft((d) => {
                              if (sec.multi) { const k = sec.key as 'allergies'|'feelings'|'meds'; const cur = d[k] || [];
                                const next = val === 'none' ? ['none'] : cur.includes(val) ? cur.filter((x) => x !== val) : [...cur.filter((x) => x !== 'none'), val];
                                return { ...d, [k]: next }; }
                              const k = sec.key as 'age'|'gender'|'special';
                              return { ...d, [k]: d[k] === val ? undefined : val };
                            })}
                              className={`rounded-full px-4 min-h-[44px] text-sm border transition-colors ${active ? 'bg-[#1A2E1A] text-[#F9F7F2] border-[#1A2E1A]' : 'bg-white/80 text-[#2c2a26] border-[#d2c4ad] hover:border-[#D4AF37]'}`}>
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  <div>
                    <p className="font-serif text-[#1A2E1A]">{L('药名/类型（选填）', 'Medication name / type (optional)')}</p>
                    <input value={draft.medNote || ''} onChange={(e) => setDraft((d) => ({ ...d, medNote: e.target.value.slice(0, 80) }))}
                      placeholder={L('如：阿司匹林、褪黑素…仅存本机', 'e.g. aspirin, melatonin… stored only on this device')}
                      className="mt-2 w-full min-h-[48px] rounded-2xl border border-[#d2c4ad] bg-white/80 px-4 text-[15px] outline-none focus:border-[#D4AF37]" />
                    <p className="mt-1.5 text-xs text-[#8a8578]">{L('仅用于避开不合适的油与给出保守提示，不做医疗判断；仅存本机，可随时清除。', 'Used only to avoid unsuitable oils and give conservative notes — not medical advice. Stored only on this device; clear anytime.')}</p>
                  </div>
                  <button onClick={() => { setShowProfile(false); finishProfile(true); }} className="w-full min-h-[52px] rounded-full bg-[#1A2E1A] text-[#F9F7F2] font-serif">{L('保存并出配方', 'Save & blend')}</button>
                  <button onClick={() => { setShowProfile(false); finishProfile(false); }} className="w-full min-h-[48px] text-sm text-[#6b6555] underline">{L('跳过，直接出配方', 'Skip and blend')}</button>
                </div>
              )}
            </motion.div>
          )}

          {stage === 'result' && formula && (
            <motion.div key="result" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="mt-2 text-center">
                <h2 className="font-serif text-2xl text-[#1A2E1A]">{L('你的专属配方', 'Your personal formula')}</h2>
                <p className="mt-1 text-xs tracking-[0.25em] text-[#8a8578]">YOUR FORMULA</p>
              </div>

              <div className="mt-6 rounded-3xl border border-[#D4AF37]/50 bg-white/80 px-5 sm:px-8 py-7 shadow-sm">
                <div className="text-center">
                  <div className="flex justify-center mb-3"><UnioLogo className="w-10 h-10" /></div>
                  <h3 className="font-serif text-3xl text-[#1A2E1A]">{L(formula.nameCn, formula.nameEn)}</h3>
                  <p className="mt-1 text-xs tracking-[0.3em] text-[#b08d2f]">{formula.nameEn.toUpperCase()}</p>
                  <p className="mt-3 text-sm text-[#6b6555] leading-relaxed">{L(formula.whyCn, formula.whyEn)}</p>
                </div>

                <div className="mt-6 divide-y divide-[#eee5d2]">
                  {items.map((i) => (
                    <button key={i.code} onClick={() => i.product && onSelectProduct?.(i.product)}
                      className="w-full flex items-center gap-4 py-3.5 text-left min-h-[56px]">
                      {i.product?.image
                        ? <img src={i.product.image} alt="" className="w-11 h-11 rounded-xl object-cover bg-[#f1ead9] shrink-0" loading="lazy" />
                        : <span className="w-11 h-11 rounded-xl bg-[#f1ead9] shrink-0" />}
                      <span className="flex-1 min-w-0">
                        <span className="block font-serif text-base text-[#2c2a26] truncate">
                          {lang === 'en' ? i.product!.en : i.product!.cn}
                        </span>
                        <span className="block text-xs text-[#8a8578] truncate">
                          {lang === 'en' ? i.product!.latinName || i.product!.cn : i.product!.en}
                          {' · '}{formatAmount(parseCnyPrice(i.product!.prices[0]), cur)}
                        </span>
                      </span>
                      <span className="shrink-0 rounded-full bg-[#f1ead9] px-3 py-1 text-sm text-[#1A2E1A]">
                        {i.drops} {L('滴', i.drops === 1 ? 'drop' : 'drops')}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="mt-5 rounded-2xl bg-[#f4efe2] px-4 py-4">
                  <p className="flex items-center gap-2 font-serif text-[#1A2E1A]">
                    <Sparkles size={16} className="text-[#b08d2f]" /> {L('这样用', 'How to use it')}
                  </p>
                  <ul className="mt-2 space-y-1.5 text-sm text-[#4a463c] leading-relaxed">
                    {(lang === 'en' ? USAGE[scene].en : USAGE[scene].cn).map((u) => <li key={u}>· {u}</li>)}
                  </ul>
                </div>


                {(() => {
                  const notes: string[] = [];
                  const a = profile?.allergies || [];
                  if (a.includes('pollen')) notes.push(L('已为你避开花香类精油（花粉敏感）', 'Floral oils avoided for your pollen sensitivity'));
                  if (a.includes('fragrance')) notes.push(L('已为你避开浓郁花香，选更温和的油（香精敏感）', 'Strong florals avoided; gentler oils chosen for fragrance sensitivity'));
                  if (a.includes('respiratory')) notes.push(L('已避开强桉叶素类，扩香请短时通风（呼吸敏感）', 'Strong cineole oils avoided; diffuse briefly with ventilation'));
                  if (a.includes('nut')) notes.push(L('坚果敏感：皮肤使用请选非坚果类基础油（如荷荷巴油）', 'Nut sensitivity: choose a non-nut carrier such as jojoba for skin'));
                  if (a.includes('skin') || profile?.age === '60+') notes.push(L('皮肤使用建议低浓度稀释（约 0.5–1%），先小范围试用', 'Low dilution for skin (about 0.5–1%); patch-test first'));
                  if (profile?.special === 'pregnant' || profile?.special === 'nursing') notes.push(L('已按孕期/哺乳期保守清单选油，扩香短时通风', 'Conservative list used for pregnancy/nursing; short, ventilated diffusion'));
                  const meds = profile?.meds || [];
                  if (meds.includes('anticoag')) notes.push(L('抗凝/抗血小板类用药：已避开丁香酚等强刺激类油；皮肤使用前建议咨询医生/药师', 'Blood thinners noted: strong eugenol-type oils avoided; check with your doctor/pharmacist before skin use'));
                  if (meds.includes('sedative')) notes.push(L('镇静安眠类用药：香气可能叠加困意，睡前扩香短时即可，避免开车前使用', 'Sedatives noted: scent may add to drowsiness — keep bedtime diffusion short, avoid before driving'));
                  if (meds.includes('antidepressant')) notes.push(L('情绪类用药：已避开快乐鼠尾草等强效油，扩香短时通风，建议咨询医生', 'Mood medication noted: potent oils like clary sage avoided; diffuse briefly and check with your doctor'));
                  if (meds.includes('antiepileptic')) notes.push(L('抗癫痫用药：已避开樟脑/桉叶素/薄荷酮类油，建议咨询医生/药师', 'Anti-seizure medication noted: camphor/cineole/menthone-type oils avoided; check with your doctor/pharmacist'));
                  if (meds.includes('hormone')) notes.push(L('激素类用药：已避开植物雌激素样成分较多的油，建议咨询医生', 'Hormone medication noted: phytoestrogen-rich oils avoided; check with your doctor'));
                  if (meds.includes('bp')) notes.push(L('降压类用药：扩香短时通风，起身放慢；如感头晕请停用并咨询医生', 'Blood-pressure medication noted: diffuse briefly with ventilation; stop and check with your doctor if dizzy'));
                  if (meds.includes('glucose')) notes.push(L('降糖类用药：香气不替代用药与监测，如有疑问咨询医生', 'Blood-sugar medication noted: scent does not replace medication or monitoring; check with your doctor if unsure'));
                  if (meds.includes('other') || profile?.medNote) notes.push(L('已记录你的用药信息并保守选油；与用药间隔使用，如有疑问咨询医生/药师', 'Your medication note is saved and oils chosen conservatively; space use apart from doses and check with your doctor/pharmacist if unsure'));
                  if (household === 'cat') notes.push(L('家里有猫：已避开猫不合适的油，扩香时通风并缩短时间', 'Cat at home: unsuitable oils avoided; ventilate and shorten diffusion'));
                  if (household === 'child') notes.push(L('家里有小朋友：已避开高桉叶素/薄荷类', 'Little ones at home: strong cineole/menthol oils avoided'));
                  if (household === 'dog') notes.push(L('家里有狗：已避开茶树类，扩香保持通风', 'Dog at home: tea-tree type oils avoided; keep ventilated'));
                  if (!notes.length) return null;
                  return (
                    <div className="mt-4 rounded-2xl bg-[#eef2e6] px-4 py-4">
                      <p className="flex items-center gap-2 font-serif text-[#1A2E1A]"><Check size={16} className="text-[#5a7a3a]" /> {L('已为你考虑', 'Chosen with you in mind')}</p>
                      <ul className="mt-2 space-y-1.5 text-sm text-[#4a463c] leading-relaxed">
                        {notes.map((n) => <li key={n}>· {n}</li>)}
                      </ul>
                    </div>
                  );
                })()}
                <div className="mt-4 rounded-2xl border border-[#e6ddcb] px-4 py-4">
                  <p className="flex items-center gap-2 font-serif text-[#1A2E1A]">
                    <AlertTriangle size={16} className="text-[#b08d2f]" /> {L('请留意', 'Please note')}
                  </p>
                  <p className="mt-2 text-sm text-[#6b6555] leading-relaxed">
                    {L(
                      '孕期与 6 岁以下儿童请先咨询医生；猫咪在场时开窗通风、缩短扩香时间；皮肤使用请先稀释并做皮试。',
                      'If pregnant or for children under 6, please check with a doctor first. With cats in the room, ventilate and shorten diffusion time. For skin, dilute first and patch-test.'
                    )}
                  </p>
                </div>
              </div>

              <button onClick={onAddSet} disabled={!items.length}
                className="mt-6 w-full min-h-[52px] rounded-full bg-[#1A2E1A] text-[#F9F7F2] font-serif text-base flex items-center justify-center gap-2 hover:bg-[#243d24] transition-colors disabled:opacity-50">
                {added ? <Check size={18} className="text-[#D4AF37]" /> : <ShoppingBag size={18} className="text-[#D4AF37]" />}
                {added
                  ? L('已加入购物车', 'Added to cart')
                  : `${L('整套加入购物车', 'Add the full set to cart')} · ${formatAmount(totalCny, cur)}`}
              </button>
              {added && shipGap > 0 && complement && (
                <div className="mt-4 rounded-2xl border border-[#D4AF37]/60 bg-[#fbf7ec] px-4 py-4 text-left">
                  <p className="text-sm text-[#4a463c] leading-relaxed">
                    {L(`还差 $${shipGap % 1 ? shipGap.toFixed(2) : shipGap} 即可免邮。这一支与当前场景相配，加入后刚好跨过 $49：`,
                       `$${shipGap % 1 ? shipGap.toFixed(2) : shipGap} away from free shipping. This one pairs with your scene and takes your order over $49:`)}
                  </p>
                  <div className="mt-3 flex items-center gap-3">
                    {complement.product.image
                      ? <img src={complement.product.image} alt="" className="w-11 h-11 rounded-xl object-cover bg-[#f1ead9] shrink-0" loading="lazy" />
                      : <span className="w-11 h-11 rounded-xl bg-[#f1ead9] shrink-0" />}
                    <span className="flex-1 min-w-0">
                      <span className="block font-serif text-base text-[#2c2a26] truncate">{lang === 'en' ? complement.product.en : complement.product.cn}</span>
                      <span className="block text-xs text-[#8a8578]">${complement.usd}</span>
                    </span>
                    <button onClick={() => { addSet([{ product: complement.product }]); }}
                      className="shrink-0 min-h-[44px] rounded-full bg-[#1A2E1A] text-[#F9F7F2] px-4 text-sm font-serif">
                      {L('加入购物车', 'Add to cart')}
                    </button>
                  </div>
                </div>
              )}
              {added && shipGap <= 0 && cartUsd > 0 && (
                <p className="mt-4 text-center text-sm text-[#5a7a3a]">{L('已满 $49，本单免邮', 'Free shipping unlocked ($49+)')}</p>
              )}
              <button onClick={onSave}
                className="mt-3 w-full min-h-[52px] rounded-full border border-[#1A2E1A]/30 bg-white/70 text-[#1A2E1A] font-serif text-base flex items-center justify-center gap-2 hover:border-[#D4AF37]">
                {saved ? <Check size={18} className="text-[#b08d2f]" /> : <Heart size={18} className="text-[#b08d2f]" />}
                {saved ? L('已保存', 'Saved') : L('保存这个配方', 'Save this formula')}
              </button>
              <div className="mt-4 flex items-center justify-center gap-6 text-sm">
                <button onClick={() => { const v = variant + 1; setVariant(v); setSaved(false); setAdded(false); generate(household, v); }}
                  className="flex items-center gap-1.5 text-[#6b6555] hover:text-[#1A2E1A] min-h-[44px]">
                  <RefreshCw size={15} /> {L('换一支试试', 'Try another blend')}
                </button>
                <button onClick={() => setStage('history')}
                  className="text-[#6b6555] hover:text-[#1A2E1A] min-h-[44px]">
                  {L('查看历史配方', 'Saved formulas')} ›
                </button>
              </div>
            </motion.div>
          )}

          {stage === 'history' && (
            <motion.div key="history" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <h2 className="mt-6 font-serif text-2xl text-[#1A2E1A]">{L('历史配方', 'Saved formulas')}</h2>
              {savedFormulas.length === 0 ? (
                <div className="mt-10 text-center text-[#6b6555]">
                  <p className="font-serif text-lg">{L('还没有保存的配方', 'No saved formulas yet')}</p>
                  <p className="mt-2 text-sm">{L('调一支属于你的，保存下来慢慢用。', 'Blend one that is yours, and keep it here.')}</p>
                  <button onClick={() => setStage('entry')}
                    className="mt-6 rounded-full bg-[#1A2E1A] text-[#F9F7F2] px-6 min-h-[48px] font-serif">
                    {L('开始调配', 'Start blending')}
                  </button>
                </div>
              ) : (
                <div className="mt-5 space-y-3">
                  {savedFormulas.map((item) => {
                    const products = historyItems(item);
                    const total = products.reduce((s, p) => s + parseCnyPrice(p.prices?.[0]), 0);
                    return (
                      <div key={item.id} className="rounded-2xl border border-[#e6ddcb] bg-white/80 px-5 py-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-serif text-base text-[#1A2E1A]">{lang === 'en' ? (item.title.split(' · ')[1] || item.title) : item.title.split(' · ')[0]}</p>
                            <p className="mt-0.5 text-xs text-[#8a8578]">{item.date}</p>
                          </div>
                          <button onClick={() => removeFormula(item.id)} aria-label={L('删除', 'Delete')}
                            className="shrink-0 w-11 h-11 flex items-center justify-center text-[#8a8578] hover:text-red-700">
                            <Trash2 size={17} />
                          </button>
                        </div>
                        <p className="mt-2 text-sm text-[#4a463c] leading-relaxed">{products.length ? products.map((p) => `${lang === 'en' ? (p.en || p.cn) : p.cn}`).join(' + ') : item.blendFormula}</p>
                        {item.concept && (() => { const parts = item.concept.split('||'); const txt = lang === 'en' ? (parts[1] || (/[\u4e00-\u9fff]/.test(parts[0]) ? '' : parts[0])) : parts[0]; return txt ? <p className="mt-1 text-sm text-[#6b6555] leading-relaxed">{txt}</p> : null; })()}
                        {products.length > 0 && (
                          <button onClick={() => addSet(products.map((product) => ({ product })))}
                            className="mt-3 rounded-full bg-[#1A2E1A] text-[#F9F7F2] px-5 min-h-[44px] text-sm font-serif flex items-center gap-2">
                            <ShoppingBag size={15} className="text-[#D4AF37]" />
                            {L('整套加入购物车', 'Add the full set')} · {formatAmount(total, cur)}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
