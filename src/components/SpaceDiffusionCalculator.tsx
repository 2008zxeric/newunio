import React, { useState, useMemo } from 'react';
import { Wind, Waves, Flame, Box, Sparkles, Clock, Droplets, Compass, ShieldCheck, Zap, Info, RotateCcw } from 'lucide-react';
import { ProductItem } from '../types';
import { useLang, t } from '../lib/useLang';

interface SpaceDiffusionCalculatorProps {
  product: ProductItem;
}

export type DiffuserDeviceType = 'ultrasonic' | 'nebulizer' | 'stone_wood' | 'burner';
export type RoomSizeCategory = 'desk' | 'bedroom' | 'living';

interface DeviceOption {
  id: DiffuserDeviceType;
  name: string;
  nameEn: string;
  icon: React.ReactNode;
  desc: string;
  descEn: string;
  waterRequired: boolean;
  baseWaterMl: number;
}

const DEVICE_OPTIONS: DeviceOption[] = [
  {
    id: 'ultrasonic',
    name: '超声波冷雾香薰机',
    nameEn: 'Ultrasonic Cool-Mist Diffuser',
    icon: <Waves className="w-4 h-4" />,
    desc: '加水香薰，出雾细致温和，适合卧室与办公空间',
    descEn: 'Water-based mist, fine and gentle — ideal for bedrooms and offices',
    waterRequired: true,
    baseWaterMl: 150,
  },
  {
    id: 'nebulizer',
    name: '纯精油冷喷扩香仪',
    nameEn: 'Pure-Oil Nebulizing Diffuser',
    icon: <Wind className="w-4 h-4" />,
    desc: '无需加水，高压气流将纯精油雾化，高浓度大空间强效扩香',
    descEn: 'No water needed; pressurized air nebulizes pure oil for strong, large-space scenting',
    waterRequired: false,
    baseWaterMl: 0,
  },
  {
    id: 'stone_wood',
    name: '扩香木 / 扩香石',
    nameEn: 'Aroma Wood / Scent Stone',
    icon: <Box className="w-4 h-4" />,
    desc: '微孔自然吸附静音挥发，适合办公桌、床头及车内近距离',
    descEn: 'Silent passive diffusion through natural pores — for desks, bedsides and cars',
    waterRequired: false,
    baseWaterMl: 0,
  },
  {
    id: 'burner',
    name: '烛光 / 恒温加热香薰炉',
    nameEn: 'Candle / Heated Oil Burner',
    icon: <Flame className="w-4 h-4" />,
    desc: '温热加速分子挥发，香气浓郁迅速铺满空间',
    descEn: 'Gentle heat speeds evaporation for a rich scent that fills the room fast',
    waterRequired: true,
    baseWaterMl: 30,
  },
];

export const SpaceDiffusionCalculator: React.FC<SpaceDiffusionCalculatorProps> = ({ product }) => {
  const lang = useLang();
  const [deviceType, setDeviceType] = useState<DiffuserDeviceType>('ultrasonic');
  const [roomSize, setRoomSize] = useState<RoomSizeCategory>('bedroom');
  const [waterVolumeMl, setWaterVolumeMl] = useState<number>(150);

  // Detect Volatility Note Profile of the current product
  const volatilityInfo = useMemo(() => {
    const text = `${product.cn} ${product.en} ${product.subgroup} ${product.series} ${product.plantPart || ''}`.toLowerCase();

    if (
      text.includes('柑橘') ||
      text.includes('柠檬') ||
      text.includes('甜橙') ||
      text.includes('佛手柑') ||
      text.includes('葡萄柚') ||
      text.includes('薄荷') ||
      text.includes('尤加利') ||
      text.includes('红橘')
    ) {
      return {
        level: t(lang, '高挥发度 · 快板', 'High volatility (Top Note)'),
        levelShort: t(lang, '高挥发度', 'high volatility'),
        badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
        rateMultiplier: 1.25, // Needs slightly more frequent re-fill or slightly more drops
        rateDesc: t(lang, '分子较小，爆香快，空气穿透力强，但挥发周期较短（约 1-2 小时）。', 'Small molecules burst brightly and travel far, but fade sooner (about 1–2 hours).'),
        durationAdvice: t(lang, '建议采用低频间歇模式扩香，或搭配木质/树脂类低挥发精油定香。', 'Use a low-frequency intermittent mode, or anchor it with woody or resinous base-note oils.'),
      };
    } else if (
      text.includes('木') ||
      text.includes('檀香') ||
      text.includes('雪松') ||
      text.includes('乳香') ||
      text.includes('广藿香') ||
      text.includes('岩兰草') ||
      text.includes('沉香') ||
      text.includes('安息香')
    ) {
      return {
        level: t(lang, '低挥发度 · 慢板定香', 'Low volatility (Base Note)'),
        levelShort: t(lang, '低挥发度', 'low volatility'),
        badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        rateMultiplier: 0.85, // Highly concentrated base note, fewer drops needed
        rateDesc: t(lang, '分子庞大，挥发缓慢稳重，留香极长（可达 6-12 小时以上），具强效沉降定香力。', 'Large molecules evaporate slowly and linger 6–12+ hours, anchoring the blend.'),
        durationAdvice: t(lang, '滴数宜少不宜多，避免积聚过于沉闷；适合长时间静音慢熏。', 'Use fewer drops to avoid heaviness; perfect for long, quiet, slow diffusion.'),
      };
    } else {
      return {
        level: t(lang, '中挥发度 · 柔板中调', 'Medium volatility (Middle Note)'),
        levelShort: t(lang, '中挥发度', 'medium volatility'),
        badgeColor: 'bg-amber-200/20 text-amber-200 border-amber-300/40',
        rateMultiplier: 1.0,
        rateDesc: t(lang, '挥发速率适中平衡，香气饱满温和，持香周期约 3-5 小时。', 'Balanced evaporation with a full, gentle aroma lasting about 3–5 hours.'),
        durationAdvice: t(lang, '经典居家扩香首选，气味演变自然平滑。', 'The classic choice for home diffusion — the scent unfolds smoothly and naturally.'),
      };
    }
  }, [product, lang]);

  // Compute Diffusion Calculation Logic
  const calculation = useMemo(() => {
    let baseDrops = 4;
    let durationText = '';
    let refillsText = '';
    let intensityIndex = t(lang, '82%（适中怡人）', '82% (balanced & pleasant)');
    let coverageRadius = t(lang, '2 - 3 米', '2–3 m');

    // Room factor
    if (roomSize === 'desk') {
      baseDrops = 2;
      coverageRadius = t(lang, '1 - 1.5 米（桌面局部精准气场）', '1–1.5 m (focused desktop zone)');
    } else if (roomSize === 'bedroom') {
      baseDrops = 5;
      coverageRadius = t(lang, '3 - 4 米（覆盖 10-15 ㎡ 卧室/书房）', '3–4 m (covers a 10–15 m² bedroom or study)');
    } else if (roomSize === 'living') {
      baseDrops = 9;
      coverageRadius = t(lang, '5 - 8 米（覆盖 25-35 ㎡ 客厅/开放空间）', '5–8 m (covers a 25–35 m² living or open space)');
    }

    // Adjust for product volatility
    const calculatedDrops = Math.max(1, Math.round(baseDrops * volatilityInfo.rateMultiplier));

    // Device specific instructions
    if (deviceType === 'ultrasonic') {
      durationText = t(lang, '连续扩香 45-60 分钟，或开启【间歇模式】（喷30秒停30秒）运行 2-3 小时。', 'Diffuse continuously for 45–60 minutes, or run intermittent mode (30s on / 30s off) for 2–3 hours.');
      refillsText = t(lang, `水箱建议加水约 ${waterVolumeMl}ml，水尽时自动停机保护。`, `Fill the tank with about ${waterVolumeMl} ml of water; it shuts off automatically when empty.`);
      intensityIndex = roomSize === 'living' ? t(lang, '88%（清透绵密）', '88% (clear & velvety)') : t(lang, '78%（柔和润泽）', '78% (soft & dewy)');
    } else if (deviceType === 'nebulizer') {
      const nebDrops = Math.max(2, Math.round(calculatedDrops * 0.7));
      durationText = t(lang, '强烈建议开启【低阶间歇档位】（如雾化10秒/停50秒），运行 30-45 分钟即可铺满空间。', 'Strongly recommended: use the low intermittent setting (e.g. 10s on / 50s off) — 30–45 minutes fills the space.');
      refillsText = t(lang, `无需水稀释，直接加入瓶中，建议每次充盈 ${nebDrops} - ${nebDrops + 2} 滴。`, `No water dilution — add oil directly to the bottle, ${nebDrops}–${nebDrops + 2} drops per fill.`);
      intensityIndex = t(lang, '95%（高纯度高震撼）', '95% (pure & powerful)');
    } else if (deviceType === 'stone_wood') {
      durationText = t(lang, '滴落后自然缓释，最佳气味赏味期约为 3 - 6 小时。', 'Releases slowly after application; the scent is at its best for about 3–6 hours.');
      refillsText = t(lang, '挥发减弱后，可再次向扩香木/石中心补充 2-3 滴。', 'When the scent fades, add another 2–3 drops to the center of the wood or stone.');
      intensityIndex = t(lang, '65%（静谧私密）', '65% (quiet & intimate)');
    } else if (deviceType === 'burner') {
      durationText = t(lang, '加热扩香不宜超过 45 分钟，水温过高前宜熄灭蜡烛。', 'Heat for no more than 45 minutes; blow out the candle before the water gets too hot.');
      refillsText = t(lang, '上层水皿须先加八分满温水，切勿干烧。', 'Fill the top dish about 80% with warm water first — never heat it dry.');
      intensityIndex = t(lang, '90%（温暖浓郁）', '90% (warm & rich)');
    }

    return {
      recommendedDrops: calculatedDrops,
      durationText,
      refillsText,
      intensityIndex,
      coverageRadius,
    };
  }, [deviceType, roomSize, waterVolumeMl, volatilityInfo, lang]);

  return (
    <div className="p-5 rounded-3xl bg-[#0F1712] text-[#E8DAC8] space-y-5 shadow-2xl border border-[#C5B49A]/40 relative overflow-hidden">
      {/* Background Decorative Accent */}
      <div className="absolute top-0 left-0 w-72 h-72 bg-radial from-[#C5B49A]/10 to-transparent rounded-full blur-3xl pointer-events-none" />

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3.5 relative z-10">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-[#C5B49A]/20 text-[#C5B49A] border border-[#C5B49A]/30">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-serif text-base font-bold text-[#E8DAC8] flex items-center gap-2">
              <span>{t(lang, '空间扩香方案 & 滴数时长计算器', 'Space Diffusion & Drop Calculator')}</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#C5B49A]/20 text-[#C5B49A] text-[10px] font-mono font-bold border border-[#C5B49A]/30">
                AMBIENT DIFFUSION
              </span>
            </h4>
            <p className="text-xs text-[#E8DAC8]/70 font-sans mt-0.5">
              {t(lang, `根据【${product.cn}】的分子挥发速率与扩香载体，智能测算最佳滴数配比与呼吸时长`, `Based on the volatility of ${product.en || product.cn} and your diffuser, we calculate the ideal drops and run time.`)}
            </p>
          </div>
        </div>

        {/* Volatility Badge */}
        <div className="flex items-center gap-2 shrink-0">
          <span className={`px-3 py-1 rounded-full text-xs font-serif font-bold border ${volatilityInfo.badgeColor}`}>
            {volatilityInfo.level}
          </span>
        </div>
      </div>

      {/* Interactive Controls & Output Container */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 relative z-10">
        {/* Left Column: Device & Space Selectors (7 Cols) */}
        <div className="lg:col-span-7 space-y-4">
          {/* 1. Device Type Selector */}
          <div className="space-y-2">
            <label className="text-xs font-serif font-bold text-[#C5B49A] flex items-center gap-1.5">
              <span>{t(lang, '1. 选择扩香设备载体', '1. Choose your diffuser device')}</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              {DEVICE_OPTIONS.map((dev) => {
                const isSelected = deviceType === dev.id;
                return (
                  <button
                    key={dev.id}
                    onClick={() => {
                      setDeviceType(dev.id);
                      if (dev.baseWaterMl > 0) setWaterVolumeMl(dev.baseWaterMl);
                    }}
                    className={`p-3 rounded-2xl text-left border transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'bg-[#1C2E20] border-[#C5B49A] shadow-md ring-1 ring-[#C5B49A]'
                        : 'bg-black/30 border-white/10 hover:border-white/20 hover:bg-black/40'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={`font-serif font-bold text-xs flex items-center gap-1.5 ${isSelected ? 'text-[#C5B49A]' : 'text-[#E8DAC8]'}`}>
                        {dev.icon}
                        <span>{t(lang, dev.name, dev.nameEn)}</span>
                      </span>
                    </div>
                    <p className="text-[10px] text-[#E8DAC8]/60 leading-tight font-sans">
                      {t(lang, dev.desc, dev.descEn)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Room Size Selector */}
          <div className="space-y-2">
            <label className="text-xs font-serif font-bold text-[#C5B49A] flex items-center gap-1.5">
              <span>{t(lang, '2. 设定空间坪数与区域', '2. Set your room size & area')}</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => setRoomSize('desk')}
                className={`py-2 px-3 rounded-xl text-xs font-serif transition-all text-center border ${
                  roomSize === 'desk'
                    ? 'bg-[#C5B49A] text-[#1C2E20] font-bold border-[#C5B49A]'
                    : 'bg-black/30 text-[#E8DAC8]/80 border-white/10 hover:bg-black/50'
                }`}
              >
                🖥️ {t(lang, '办公桌局部 (1-3 ㎡)', 'Desk zone (1–3 m²)')}
              </button>
              <button
                onClick={() => setRoomSize('bedroom')}
                className={`py-2 px-3 rounded-xl text-xs font-serif transition-all text-center border ${
                  roomSize === 'bedroom'
                    ? 'bg-[#C5B49A] text-[#1C2E20] font-bold border-[#C5B49A]'
                    : 'bg-black/30 text-[#E8DAC8]/80 border-white/10 hover:bg-black/50'
                }`}
              >
                🛏️ {t(lang, '卧室/书房 (10-15 ㎡)', 'Bedroom / study (10–15 m²)')}
              </button>
              <button
                onClick={() => setRoomSize('living')}
                className={`py-2 px-3 rounded-xl text-xs font-serif transition-all text-center border ${
                  roomSize === 'living'
                    ? 'bg-[#C5B49A] text-[#1C2E20] font-bold border-[#C5B49A]'
                    : 'bg-black/30 text-[#E8DAC8]/80 border-white/10 hover:bg-black/50'
                }`}
              >
                🛋️ {t(lang, '客厅/开放区 (20-35 ㎡)', 'Living / open space (20–35 m²)')}
              </button>
            </div>
          </div>

          {/* 3. Water Tank Volume Slider (if water required) */}
          {deviceType === 'ultrasonic' && (
            <div className="p-3 rounded-2xl bg-black/30 border border-white/10 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C5B49A] font-serif flex items-center gap-1">
                  <Droplets className="w-3.5 h-3.5" />
                  <span>{t(lang, '香薰机水箱注水量：', 'Diffuser tank water volume:')}</span>
                </span>
                <span className="font-mono font-bold text-[#E8DAC8]">{waterVolumeMl} ml</span>
              </div>
              <input
                type="range"
                min="80"
                max="500"
                step="10"
                value={waterVolumeMl}
                onChange={(e) => setWaterVolumeMl(Number(e.target.value))}
                className="w-full accent-[#C5B49A] cursor-pointer"
              />
            </div>
          )}
        </div>

        {/* Right Column: Calculated Results Card (5 Cols) */}
        <div className="lg:col-span-5 p-4 rounded-2xl bg-[#1C2E20]/90 border border-[#C5B49A]/40 space-y-4 flex flex-col justify-between shadow-xl">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-[#C5B49A]/20 pb-2">
              <span className="text-xs font-serif font-bold text-[#C5B49A] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#C5B49A]" />
                <span>{t(lang, '建议扩香方案', 'Recommended diffusion plan')}</span>
              </span>
              <span className="text-[10px] font-mono text-[#E8DAC8]/60">AUTOMATED RESULT</span>
            </div>

            {/* Recommended Drops Display */}
            <div className="p-3.5 rounded-xl bg-black/50 border border-[#C5B49A]/30 text-center space-y-1">
              <span className="text-[10px] text-[#C5B49A] font-mono block">{t(lang, '推荐精油加入滴数', 'Recommended drops')}</span>
              <div className="text-3xl font-serif font-bold text-[#F59E0B] flex items-center justify-center gap-1">
                <span>{calculation.recommendedDrops}</span>
                <span className="text-sm font-sans text-[#E8DAC8]/80 font-normal">{t(lang, '滴', 'drops')}</span>
              </div>
              <p className="text-[10px] text-[#E8DAC8]/60 font-sans">
                {t(lang, `基于【${volatilityInfo.levelShort}】精油挥发率微调`, `Fine-tuned for this oil's ${volatilityInfo.levelShort}`)}
              </p>
            </div>

            {/* Time & Refill Instructions */}
            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded-xl bg-black/30 border border-white/10 space-y-1">
                <span className="text-[10px] text-[#C5B49A] font-serif font-bold flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#C5B49A]" />
                  <span>{t(lang, '扩香时长与建议运行模式', 'Run time & suggested mode')}</span>
                </span>
                <p className="text-[11px] text-[#E8DAC8] leading-relaxed">
                  {calculation.durationText}
                </p>
              </div>

              <div className="p-2.5 rounded-xl bg-black/30 border border-white/10 space-y-1">
                <span className="text-[10px] text-[#C5B49A] font-serif font-bold flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C5B49A]" />
                  <span>{t(lang, '补充频率与氛围指数', 'Refills & ambience index')}</span>
                </span>
                <p className="text-[10px] text-[#E8DAC8]/80 font-sans">
                  • {t(lang, '覆盖半径：', 'Coverage radius: ')}{calculation.coverageRadius}
                </p>
                <p className="text-[10px] text-[#E8DAC8]/80 font-sans">
                  • {t(lang, '补水/续滴：', 'Water / refills: ')}{calculation.refillsText}
                </p>
              </div>
            </div>
          </div>

          {/* Volatility Note Advisory Footer */}
          <div className="p-2.5 rounded-xl bg-black/40 border border-[#C5B49A]/20 text-[10px] text-[#E8DAC8]/80 leading-normal font-sans">
            <span className="text-[#C5B49A] font-serif font-bold block mb-0.5">💡 {t(lang, '【挥发特性调和建议】：', 'Volatility blending tip: ')}</span>
            {volatilityInfo.durationAdvice}
          </div>
        </div>
      </div>
    </div>
  );
};
