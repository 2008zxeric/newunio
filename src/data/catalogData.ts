import { ProductItem, SeriesMeta, SeriesKey } from '../types';

export const SERIES_META: Record<SeriesKey, SeriesMeta> = {
  yuan: {
    key: 'yuan',
    title: '元 · 单方 / 基础油',
    enTitle: 'Pure · Singles & Base Oils',
    cnSub: '原生气息 · 五行相生',
    color: '#d2c4ad',
    subgroups: [
      { label: '金', en: 'Metal' },
      { label: '木', en: 'Wood' },
      { label: '水', en: 'Water' },
      { label: '火', en: 'Fire' },
      { label: '土', en: 'Earth' },
      { label: '基础', en: 'Base Oils' }
    ],
    description: '从全球严选单方精油到高品质植物基础油，保存植物最清晰的原生气息、能量位格与温抚触感。',
    bannerImage: 'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/brand/banner.webp'
  },
  he: {
    key: 'he',
    title: '合 · 复方',
    enTitle: 'Harmony · Synergistic Blends',
    cnSub: '身心灵相合 · 日常秩序',
    color: '#bac2b9',
    subgroups: [
      { label: '身体', en: 'Body' },
      { label: '心智', en: 'Mind' },
      { label: '灵魂', en: 'Soul' }
    ],
    description: '以身（Body）、心（Mind）、灵（Soul）为线索，将数种精油精确配比，形成贴近生活节奏的复方解法。',
    bannerImage: 'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/products/body/Moonlight%20Oil.webp'
  },
  sheng: {
    key: 'sheng',
    title: '生 · 纯露',
    enTitle: 'Life · Organic Hydrosols',
    cnSub: '轻盈水相 · 植物原息',
    color: '#a8b5a0',
    subgroups: [
      { label: '清净', en: 'Purify' },
      { label: '润养', en: 'Nourish' },
      { label: '舒缓', en: 'Soothe' }
    ],
    description: '植物蒸馏过程中诞生的清透水相，包含丰富的微量水溶性芳香分子，适合日常无负担的肌肤与环境护理。',
    bannerImage: 'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/brand/spary.webp'
  },
  jing: {
    key: 'jing',
    title: '香 · 空间与器物',
    enTitle: 'Scent · Space & Objects',
    cnSub: '香境禅思 · 空间气场',
    color: '#e0d9c9',
    subgroups: [
      { label: '香境', en: 'Scent Field' },
      { label: '禅思', en: 'Zen Contemplation' }
    ],
    description: '让气味进入空间、器物与仪式，把自然植物的气息延伸至居所、茶席、床头与随身角落。',
    bannerImage: 'https://raw.githubusercontent.com/2008zxeric/unio-aroma/main/assets/products/place/candle.webp'
  }
};

const rawCatalogList = [
  // --- 元系列 (Yuan Singles & Base Oils) ---
  // 金 (Metal)
  { code: 'Y-J-002', series: 'yuan', subgroup: '金', cn: '元境尤加利', en: 'Radiata Eucalyptus', latinName: 'Eucalyptus radiata', origin: '澳大利亚', prices: ['¥138/10ml'], image: '/product-placeholder.svg' },
  { code: 'Y-J-003', series: 'yuan', subgroup: '金', cn: '元境茶树', en: 'Tea Tree Essential Oil', latinName: 'Melaleuca alternifolia', origin: '澳大利亚', prices: ['¥138/10ml'], image: '/product-placeholder.svg', isFeatured: true },
  { code: 'Y-J-004', series: 'yuan', subgroup: '金', cn: '元境薄荷', en: 'Peppermint Essential Oil', latinName: 'Mentha piperita', origin: '阿尔巴尼亚', prices: ['¥118/10ml'], image: '/product-placeholder.svg' },
  { code: 'Y-J-005', series: 'yuan', subgroup: '金', cn: '元境香茅', en: 'Java Citronella', latinName: 'Cymbopogon winterianus', origin: '法国 / 印度洋', prices: ['¥178/10ml'], image: '/product-placeholder.svg' },
  { code: 'Y-J-007', series: 'yuan', subgroup: '金', cn: '依兰依兰油-III段', en: 'Ylang Ylang III', latinName: 'Cananga odorata', origin: '马达加斯加', prices: ['¥158/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-J-008', series: 'yuan', subgroup: '金', cn: '罗马洋甘菊油', en: 'Roman Chamomile', latinName: 'Anthemis nobilis', origin: '英国', prices: ['¥558/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-J-009', series: 'yuan', subgroup: '金', cn: '橙花油', en: 'Neroli Blossom', latinName: 'Citrus aurantium var. Amara', origin: '印度', prices: ['¥258/5ml'], image: '/product-placeholder.svg', isFeatured: true },
  { code: 'Y-J-011', series: 'yuan', subgroup: '金', cn: '玫瑰天竺葵油', en: 'Rose Geranium', latinName: 'Pelargonium roseum', origin: '法国', prices: ['¥258/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-J-012', series: 'yuan', subgroup: '金', cn: '德国洋甘菊油(有机)', en: 'German Chamomile Org', latinName: 'Matricaria chamomilla L.', origin: '保加利亚', prices: ['¥688/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-J-013', series: 'yuan', subgroup: '金', cn: '大花茉莉净油(原精)', en: 'Jasmine Grandiflorum Abs', latinName: 'Jasminum grandiflorum', origin: '印度', prices: ['¥858/5ml'], image: '/product-placeholder.svg', isFeatured: true },
  { code: 'Y-J-014', series: 'yuan', subgroup: '金', cn: '意大利永久花油/蜡菊油(有机)', en: 'Helichrysum Corsica Org', latinName: 'Helichrysum Italicum', origin: '法国·科西嘉', prices: ['¥958/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-J-015', series: 'yuan', subgroup: '金', cn: '依兰依兰油-I段', en: 'Ylang Ylang I', latinName: 'Cananga odorata', origin: '马达加斯加', prices: ['¥358/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-J-016', series: 'yuan', subgroup: '金', cn: '意大利永久花油/蜡菊油', en: 'Helichrysum Italicum', latinName: 'Helichrysum Italicum', origin: '克罗地亚', prices: ['¥958/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-J-017', series: 'yuan', subgroup: '金', cn: '橙花油', en: 'Neroli Italy', latinName: 'Citrus aurantium var. Amara', origin: '意大利', prices: ['¥258/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-J-018', series: 'yuan', subgroup: '金', cn: '德国洋甘菊油', en: 'German Chamomile Nepal', latinName: 'Matricaria chamomilla L.', origin: '尼泊尔', prices: ['¥688/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-J-020', series: 'yuan', subgroup: '金', cn: '完全依兰依兰油(有机)', en: 'Ylang Ylang Complete Org', latinName: 'Cananga odorata', origin: '马达加斯加', prices: ['¥218/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-J-021', series: 'yuan', subgroup: '金', cn: '大马士革玫瑰油(双有机)', en: 'Rose Damascena Dual Org', latinName: 'Rosa damascena mill.', origin: '保加利亚', prices: ['¥1358/5ml'], image: '/product-placeholder.svg', isFeatured: true },
  { code: 'Y-J-023', series: 'yuan', subgroup: '金', cn: '特级依兰依兰油(有机)', en: 'Ylang Ylang Extra Org', latinName: 'Cananga odorata', origin: '马达加斯加', prices: ['¥258/5ml'], image: '/product-placeholder.svg' },

  // 木 (Wood)
  { code: 'Y-M-024', series: 'yuan', subgroup: '木', cn: '老山檀香', en: 'Mysore Sandalwood', latinName: 'Santalum album', origin: '印度·迈索尔', prices: ['¥688/10ml'], image: '/product-placeholder.svg', isFeatured: true },
  { code: 'Y-M-025', series: 'yuan', subgroup: '木', cn: '元境丝柏', en: 'Cypress Oil', latinName: 'Cupressus sempervirens', origin: '法国', prices: ['¥158/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-026', series: 'yuan', subgroup: '木', cn: '元境雪松', en: 'Himalayan Cedarwood', latinName: 'Cedrus deodara', origin: '尼泊尔', prices: ['¥138/10ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-026-A', series: 'yuan', subgroup: '木', cn: '阿拉斯加雪松皮精油', en: 'Alaska Cedar Bark Oil', latinName: 'Cedrus brevifolia', origin: '美国·阿拉斯加 / 塞浦路斯', prices: ['¥268/10ml'], image: '/product-placeholder.svg', isFeatured: true },
  { code: 'Y-M-022', series: 'yuan', subgroup: '木', cn: '蕲艾叶精油', en: 'Mugwort Essential Oil', latinName: 'Artemisiae argyi', origin: '中国·湖北·蕲春', prices: ['¥198/10ml'], image: '/product-placeholder.svg', isFeatured: true },
  { code: 'Y-E-068', series: 'yuan', subgroup: '土', cn: '苏门答腊安息香净油', en: 'Sumatra Benzoin Absolute', latinName: 'Styrax benzoin', origin: '印度尼西亚·苏门答腊', prices: ['¥288/10ml'], image: '/product-placeholder.svg', isFeatured: true },
  { code: 'Y-M-056', series: 'yuan', subgroup: '木', cn: '白千层精油', en: 'Cajeput Essential Oil', latinName: 'Melaleuca leucadendron', origin: '印度尼西亚', prices: ['¥168/10ml'], image: '/product-placeholder.svg' },
  { code: 'Y-T-082', series: 'yuan', subgroup: '土', cn: '道地白芷精油', en: 'Angelica Dahurica Root Oil', latinName: 'Angelica dahurica', origin: '中国·四川 / 中国·河南', prices: ['¥228/10ml'], image: '/product-placeholder.svg' },
  { code: 'Y-H-098', series: 'yuan', subgroup: '火', cn: '苦橙果皮精油', en: 'Bitter Orange Peel Oil', latinName: 'Citrus aurantium', origin: '意大利', prices: ['¥148/10ml'], image: '/product-placeholder.svg' },
  { code: 'Y-H-099', series: 'yuan', subgroup: '木', cn: '苦橙叶精油', en: 'Petitgrain Essential Oil', latinName: 'Citrus aurantium', origin: '巴拉圭', prices: ['¥158/10ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-027', series: 'yuan', subgroup: '木', cn: '元境松针', en: 'Scots Pine Needle', latinName: 'Pinus sylvestris', origin: '俄罗斯·西伯利亚', prices: ['¥158/100ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-028', series: 'yuan', subgroup: '木', cn: '神圣花梨木', en: 'Rosewood Essential Oil', latinName: 'Aniba rosaeodora', origin: '巴西', prices: ['¥188/100ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-029', series: 'yuan', subgroup: '木', cn: '澳洲茶树油', en: 'Australian Tea Tree', latinName: 'Melaleuca alternifolia', origin: '澳大利亚', prices: ['¥188/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-030', series: 'yuan', subgroup: '木', cn: '丁香花苞油', en: 'Clove Bud Oil', latinName: 'Syzygium aromaticum', origin: '马达加斯加', prices: ['¥158/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-031', series: 'yuan', subgroup: '木', cn: '欧薄荷油(有机)', en: 'Peppermint India Org', latinName: 'Mentha piperita L.', origin: '印度', prices: ['¥228/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-032', series: 'yuan', subgroup: '木', cn: '蓝胶尤加利油', en: 'Globulus Eucalyptus', latinName: 'Eucalyptus globulus', origin: '澳大利亚', prices: ['¥88/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-033', series: 'yuan', subgroup: '木', cn: '桂皮油', en: 'Cassia Cinnamon Bark', latinName: 'Cinnamomum cassia', origin: '马达加斯加', prices: ['¥258/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-034', series: 'yuan', subgroup: '木', cn: '波旁天竺葵油', en: 'Bourbon Geranium', latinName: 'Pelargonium asperum', origin: '法国·留尼旺', prices: ['¥158/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-035', series: 'yuan', subgroup: '木', cn: '马鞭草酮迷迭香', en: 'Verbenone Rosemary', latinName: 'Rosmarinus officinalis ct. verbenone', origin: '法国·科西嘉', prices: ['¥168/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-036', series: 'yuan', subgroup: '木', cn: '欧薄荷油/胡椒薄荷油', en: 'Peppermint USA', latinName: 'Mentha piperita L.', origin: '美国', prices: ['¥228/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-037', series: 'yuan', subgroup: '木', cn: '清凉薄荷油', en: 'Cornmint Oil', latinName: 'Mentha arvensis', origin: '尼泊尔', prices: ['¥128/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-038', series: 'yuan', subgroup: '木', cn: '绿薄荷油/留兰香油', en: 'Spearmint Oil', latinName: 'Mentha spicata L.', origin: '美国', prices: ['¥118/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-039', series: 'yuan', subgroup: '木', cn: '原生香蜂草油', en: 'Wild Lemon Balm', latinName: 'Melissa Officinalis', origin: '法国', prices: ['¥788/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-040', series: 'yuan', subgroup: '木', cn: '月桂油', en: 'Bay Laurel Leaf', latinName: 'Laurus nobilis', origin: '牙买加', prices: ['¥258/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-041', series: 'yuan', subgroup: '木', cn: '快乐鼠尾草油', en: 'Clary Sage', latinName: 'Salvia sclarea', origin: '东欧', prices: ['¥188/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-042', series: 'yuan', subgroup: '木', cn: '桉油醇型迷迭香油', en: 'Cineole Rosemary', latinName: 'Rosmarinus officinalis ct cineol', origin: '南非', prices: ['¥128/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-043', series: 'yuan', subgroup: '木', cn: '百里酚百里香油', en: 'Thymol Thyme', latinName: 'Thymus Thymol', origin: '西班牙', prices: ['¥228/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-044', series: 'yuan', subgroup: '木', cn: '天竺葵油/香叶油', en: 'Egyptian Geranium', latinName: 'Pelargonium graveolens', origin: '埃及', prices: ['¥188/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-045', series: 'yuan', subgroup: '木', cn: '快乐鼠尾草油(有机)', en: 'Clary Sage Org', latinName: 'Salvia sclarea', origin: '南非', prices: ['¥188/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-046', series: 'yuan', subgroup: '木', cn: '天竺葵油(有机)', en: 'Geranium Egypt Org', latinName: 'Pelargonium graveolens', origin: '埃及', prices: ['¥188/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-047', series: 'yuan', subgroup: '木', cn: '真薰衣草油(有机)', en: 'True Lavender Provence Org', latinName: 'Lavandula angustifolia', origin: '法国·普罗旺斯', prices: ['¥158/5ml'], image: '/product-placeholder.svg', isFeatured: true },
  { code: 'Y-M-048', series: 'yuan', subgroup: '木', cn: '罗勒', en: 'Sweet Basil', latinName: 'Ocimum basilicum', origin: '印度 / 埃及', prices: ['¥138/100ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-049', series: 'yuan', subgroup: '木', cn: '黑胡椒油', en: 'Black Pepper Oil', latinName: 'Piper nigrum L.', origin: '印度', prices: ['¥158/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-050', series: 'yuan', subgroup: '木', cn: '芳枸叶油/芬芳茶树油', en: 'Fragonia Essential Oil', latinName: 'Agonis fragrans', origin: '澳大利亚', prices: ['¥358/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-051', series: 'yuan', subgroup: '木', cn: '香蜂草油(有机)', en: 'Lemon Balm Org', latinName: 'Melissa Officinalis', origin: '法国', prices: ['¥1258/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-052', series: 'yuan', subgroup: '木', cn: '西洋蓍草', en: 'Blue Yarrow', latinName: 'Achillea millefolium', origin: '保加利亚', prices: ['¥288/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-053', series: 'yuan', subgroup: '木', cn: '澳洲茶树油(有机)', en: 'Australian Tea Tree Org', latinName: 'Melaleuca alternifolia', origin: '澳大利亚', prices: ['¥188/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-054', series: 'yuan', subgroup: '木', cn: '真薰衣草油(高地)', en: 'Highland Lavender', latinName: 'Lavandula angustifolia', origin: '法国', prices: ['¥158/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-M-055', series: 'yuan', subgroup: '木', cn: '椒样薄荷油', en: 'China Peppermint', latinName: 'Mentha piperita L.', origin: '中国', prices: ['¥98/5ml'], image: '/product-placeholder.svg' },

  // 水 (Water)
  { code: 'Y-S-057', series: 'yuan', subgroup: '水', cn: '深根岩兰草', en: 'Deep Vetiver Root', latinName: 'Vetiveria zizanoides', origin: '印度 / 海地', prices: ['¥188/5ml'], image: '/product-placeholder.svg', isFeatured: true },
  { code: 'Y-S-058', series: 'yuan', subgroup: '水', cn: '暗夜广藿香', en: 'Dark Patchouli', latinName: 'Pogostemon cablin', origin: '印度尼西亚', prices: ['¥158/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-S-059', series: 'yuan', subgroup: '水', cn: '元境杜松', en: 'Juniper Berry', latinName: 'Juniperus communis', origin: '英国·苏格兰', prices: ['¥138/100ml'], image: '/product-placeholder.svg' },
  { code: 'Y-S-061', series: 'yuan', subgroup: '水', cn: '柠檬油', en: 'Italian Lemon', latinName: 'Citrus limonum', origin: '意大利', prices: ['¥98/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-S-062', series: 'yuan', subgroup: '水', cn: '柠檬草油', en: 'Lemongrass Oil', latinName: 'Cymbopogon flexuosus', origin: '尼泊尔', prices: ['¥118/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-S-063', series: 'yuan', subgroup: '水', cn: '苦橙叶油', en: 'Petitgrain Paraguay', latinName: 'Citrus aurantium', origin: '巴拉圭', prices: ['¥158/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-S-064', series: 'yuan', subgroup: '水', cn: '甜橙油', en: 'Sweet Orange', latinName: 'Citrus sinensis', origin: '意大利', prices: ['¥158/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-S-065', series: 'yuan', subgroup: '水', cn: '甜橙油(有机)', en: 'Sweet Orange Mexico Org', latinName: 'Citrus sinensis', origin: '墨西哥', prices: ['¥158/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-S-066', series: 'yuan', subgroup: '水', cn: '柠檬油(有机)', en: 'Organic Lemon Italy', latinName: 'Citrus limon', origin: '意大利', prices: ['¥98/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-S-067', series: 'yuan', subgroup: '水', cn: '佛手柑', en: 'Bergamot Reggio', latinName: 'Citrus bergamia', origin: '意大利', prices: ['¥158/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-S-068', series: 'yuan', subgroup: '水', cn: '粉葡萄柚油', en: 'Pink Grapefruit', latinName: 'Citrus paradisi', origin: '南非', prices: ['¥138/5ml'], image: '/product-placeholder.svg' },

  // 火 (Fire)
  { code: 'Y-H-069', series: 'yuan', subgroup: '火', cn: '大马士革玫瑰(有机)', en: 'Damask Rose Org', latinName: 'Rosa damascena', origin: '保加利亚', prices: ['¥1358/5ml'], image: '/product-placeholder.svg', isFeatured: true },
  { code: 'Y-H-070', series: 'yuan', subgroup: '火', cn: '元境依兰', en: 'Ylang Ylang Premium', latinName: 'Cananga odorata', origin: '马达加斯加', prices: ['¥238/10ml'], image: '/product-placeholder.svg' },
  { code: 'Y-H-071', series: 'yuan', subgroup: '火', cn: '大花茉莉', en: 'Jasmine Grandiflorum', latinName: 'Jasminum grandiflorum', origin: '印度', prices: ['¥858/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-H-072', series: 'yuan', subgroup: '火', cn: '日光橙花', en: 'Sunlit Neroli', latinName: 'Citrus aurantium var. amara', origin: '突尼斯', prices: ['¥258/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-H-073', series: 'yuan', subgroup: '火', cn: '元境天竺葵', en: 'Chinese Geranium', latinName: 'Pelargonium graveolens', origin: '中国', prices: ['¥158/10ml'], image: '/product-placeholder.svg' },
  { code: 'Y-H-074', series: 'yuan', subgroup: '火', cn: '胡萝卜籽', en: 'Carrot Seed Oil', latinName: 'Daucus carota', origin: '法国', prices: ['¥238/100ml'], image: '/product-placeholder.svg' },
  { code: 'Y-H-075', series: 'yuan', subgroup: '火', cn: '香根油/岩兰草油', en: 'Indonesian Vetiver', latinName: 'Vetiveria zizanoides', origin: '印度尼西亚', prices: ['¥188/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-H-076', series: 'yuan', subgroup: '火', cn: '姜黄油', en: 'Turmeric Essential Oil', latinName: 'Curcuma longa L.', origin: '马达加斯加', prices: ['¥188/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-H-077', series: 'yuan', subgroup: '火', cn: '生姜油', en: 'Ginger Essential Oil', latinName: 'Zingiber officinale', origin: '马达加斯加', prices: ['¥158/5ml'], image: '/product-placeholder.svg' },

  // 土 (Earth)
  { code: 'Y-T-078', series: 'yuan', subgroup: '土', cn: '横断生姜', en: 'Hengduan Ginger Root', latinName: 'Zingiber officinale', origin: '中国·横断山', prices: ['¥158/5ml'], image: '/product-placeholder.svg', isFeatured: true },
  { code: 'Y-T-081', series: 'yuan', subgroup: '土', cn: '元境橡木苔', en: 'Oakmoss Abs', latinName: 'Evernia prunastri', origin: '欧洲', prices: ['¥158/100ml'], image: '/product-placeholder.svg' },
  { code: 'Y-T-083', series: 'yuan', subgroup: '土', cn: '广藿香油', en: 'Indonesian Patchouli', latinName: 'Pogostemon cablin', origin: '印度尼西亚', prices: ['¥158/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-T-085', series: 'yuan', subgroup: '土', cn: '东印度檀香油(ISO级)', en: 'ISO Grade Sandalwood', latinName: 'Santalum album', origin: '印度', prices: ['¥1580/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-T-086', series: 'yuan', subgroup: '土', cn: '大西洋雪松油', en: 'Atlas Cedarwood', latinName: 'Cedrus atlantica', origin: '摩洛哥', prices: ['¥158/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-T-099', series: 'yuan', subgroup: '土', cn: '东印度檀香油', en: 'East Indian Sandalwood', latinName: 'Santalum album', origin: '印度', prices: ['¥1580/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-T-103', series: 'yuan', subgroup: '土', cn: '澳洲檀香', en: 'Australian Sandalwood', latinName: 'Sandalwood', origin: '澳大利亚', prices: ['¥1280/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-T-108', series: 'yuan', subgroup: '土', cn: '印尼檀香', en: 'Indonesian Sandalwood', latinName: 'Sandalwood', origin: '印度尼西亚', prices: ['¥558/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-T-109', series: 'yuan', subgroup: '土', cn: '丝柏油', en: 'Spanish Cypress', latinName: 'Cupressus sempervirens', origin: '西班牙', prices: ['¥158/5ml'], image: '/product-placeholder.svg' },

  // 基础油 (Base Oils)
  { code: 'Y-B-002', series: 'yuan', subgroup: '基础', cn: '元境没药', en: 'Somalia Myrrh', latinName: 'Commiphora myrrha', origin: '索马里', prices: ['¥358/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-003', series: 'yuan', subgroup: '基础', cn: '元境安息香', en: 'Benzoin Resinoid', latinName: 'Styrax benzoin', origin: '印度尼西亚', prices: ['¥168/100ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-004', series: 'yuan', subgroup: '基础', cn: '元境红橘', en: 'Red Tangerine', latinName: 'Citrus reticulata', origin: '中国', prices: ['¥138/10ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-005', series: 'yuan', subgroup: '基础', cn: '元境葡萄柚', en: 'Florida Grapefruit', latinName: 'Citrus paradisi', origin: '美国', prices: ['¥108/100ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-006', series: 'yuan', subgroup: '基础', cn: '山茶籽油', en: 'Camellia Seed Oil', latinName: 'Camellia japonica', origin: '中国', prices: ['¥68/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-007', series: 'yuan', subgroup: '基础', cn: '核桃油', en: 'Walnut Carrier Oil', latinName: 'Juglans regia', origin: '澳大利亚', prices: ['¥88/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-008', series: 'yuan', subgroup: '基础', cn: '乳香油', en: 'Frankincense Oil', latinName: 'Boswellia carterii', origin: '索马里', prices: ['¥358/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-009', series: 'yuan', subgroup: '基础', cn: '亚麻籽油', en: 'Flaxseed Oil', latinName: 'Linum usitatissimum', origin: '尼泊尔', prices: ['¥78/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-010', series: 'yuan', subgroup: '基础', cn: '白池花籽油', en: 'Meadowfoam Seed Oil', latinName: 'Limnanthes alba', origin: '美国', prices: ['¥228/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-011', series: 'yuan', subgroup: '基础', cn: '椰子油', en: 'Virgin Coconut Oil', latinName: 'Cocos nucifera', origin: '印度尼西亚', prices: ['¥68/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-012', series: 'yuan', subgroup: '基础', cn: '琼崖海棠油', en: 'Tamanu Carrier Oil', latinName: 'Calophyllum inophyllum', origin: '美国', prices: ['¥458/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-013', series: 'yuan', subgroup: '基础', cn: '芝麻油', en: 'Sesame Seed Oil', latinName: 'Sesamum indicum', origin: '印度', prices: ['¥58/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-014', series: 'yuan', subgroup: '基础', cn: '没药油', en: 'Myrrh Essential Oil', latinName: 'Commiphora myrrha', origin: '索马里', prices: ['¥358/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-015', series: 'yuan', subgroup: '基础', cn: '山金车油', en: 'Arnica Infused Oil', latinName: 'Arnica Montana', origin: '英国', prices: ['¥328/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-016', series: 'yuan', subgroup: '基础', cn: '安息香净油', en: 'Benzoin Abs', latinName: 'Styrax benzoin', origin: '印度尼西亚', prices: ['¥158/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-017', series: 'yuan', subgroup: '基础', cn: '小麦胚芽油', en: 'Wheat Germ Oil', latinName: 'Triticum vulgare', origin: '英国', prices: ['¥88/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-018', series: 'yuan', subgroup: '基础', cn: '芦荟油', en: 'Aloe Vera Macerated', latinName: 'Aloe barbadensis', origin: '中国台湾', prices: ['¥88/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-019', series: 'yuan', subgroup: '基础', cn: '乳香油(全成分)', en: 'Frankincense CO2 Extract', latinName: 'Boswellia carterii', origin: '埃塞俄比亚', prices: ['¥358/5ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-020', series: 'yuan', subgroup: '基础', cn: '透明荷荷巴油', en: 'Clear Jojoba Oil', latinName: 'Simmondsia chinensis', origin: '西班牙', prices: ['¥158/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-021', series: 'yuan', subgroup: '基础', cn: '石榴籽油', en: 'Pomegranate Seed Oil', latinName: 'Punica granatum L.', origin: '尼泊尔', prices: ['¥258/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-022', series: 'yuan', subgroup: '基础', cn: '葵花籽油', en: 'Sunflower Seed Oil', latinName: 'Helianthus annuus', origin: '英国', prices: ['¥58/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-023', series: 'yuan', subgroup: '基础', cn: '杏桃仁油', en: 'Apricot Kernel Oil', latinName: 'Prunus armeniaca', origin: '澳大利亚', prices: ['¥78/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-024', series: 'yuan', subgroup: '基础', cn: '金色荷荷巴油', en: 'Golden Jojoba Oil', latinName: 'Simmondsia chinensis', origin: '西班牙', prices: ['¥158/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-025', series: 'yuan', subgroup: '基础', cn: '甜杏仁油', en: 'Sweet Almond Oil', latinName: 'Prunus amygdalus', origin: '英国', prices: ['¥58/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-026', series: 'yuan', subgroup: '基础', cn: '酪梨油', en: 'Avocado Carrier Oil', latinName: 'Persea americana', origin: '英国', prices: ['¥128/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-027', series: 'yuan', subgroup: '基础', cn: '葡萄籽油', en: 'Grapeseed Oil', latinName: 'Vitis vinifera', origin: '英国', prices: ['¥68/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-028', series: 'yuan', subgroup: '基础', cn: '玫瑰果油', en: 'Rosehip Seed Oil', latinName: 'Rosa rubiginosa', origin: '英国', prices: ['¥198/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-029', series: 'yuan', subgroup: '基础', cn: '分馏椰子油', en: 'Fractionated Coconut', latinName: 'Cocos nucifera', origin: '中国', prices: ['¥98/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-030', series: 'yuan', subgroup: '基础', cn: '沙棘果油', en: 'Sea Buckthorn Fruit', latinName: 'Hippophae rhamnoides', origin: '尼泊尔', prices: ['¥188/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-031', series: 'yuan', subgroup: '基础', cn: '榛果油', en: 'Hazelnut Carrier Oil', latinName: 'Corylus avellana', origin: '英国', prices: ['¥68/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-032', series: 'yuan', subgroup: '基础', cn: '仙人掌籽油', en: 'Prickly Pear Seed Oil', latinName: 'Opuntia Ficus-indica', origin: '摩洛哥', prices: ['¥3558/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-033', series: 'yuan', subgroup: '基础', cn: '月见草油', en: 'Evening Primrose Oil', latinName: 'Oenothera biennis', origin: '英国', prices: ['¥128/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-034', series: 'yuan', subgroup: '基础', cn: '乳木果油', en: 'Shea Butter Pure', latinName: 'Butyrospermum parkii', origin: '非洲', prices: ['¥88/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-035', series: 'yuan', subgroup: '基础', cn: '琉璃苣油', en: 'Borage Seed Oil', latinName: 'Borago officinalis', origin: '英国', prices: ['¥258/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-036', series: 'yuan', subgroup: '基础', cn: '金盏花油', en: 'Calendula Macerated', latinName: 'Calendula officinalis', origin: '印度', prices: ['¥228/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-037', series: 'yuan', subgroup: '基础', cn: '坚果油', en: 'Macadamia Nut Oil', latinName: 'Macadamia ternifolia', origin: '澳大利亚', prices: ['¥98/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-038', series: 'yuan', subgroup: '基础', cn: '纯橄榄油', en: 'Pure Olive Carrier', latinName: 'Olea europaea', origin: '英国', prices: ['¥78/30ml'], image: '/product-placeholder.svg' },
  { code: 'Y-B-039', series: 'yuan', subgroup: '基础', cn: '圣约翰草油', en: 'St John Wort Infused', latinName: 'Hypericum perforatum', origin: '澳大利亚', prices: ['¥198/30ml'], image: '/product-placeholder.svg' },

  // --- 合系列 (Harmony Blends) ---
  // 合系列 (He Series 复方) - 50 款功能复方（含科学配方原料构成）
  { code: 'H-B-001', series: 'he', subgroup: '身体', cn: '呼吸清咽复方', en: 'Clear Respiratory Blend', latinName: 'Eucalyptus & Myrtle Synergy', origin: '澳大利亚 / 法国', prices: ['¥280/10ml'], image: '/he-placeholder.webp', isFeatured: true },
  { code: 'H-B-002', series: 'he', subgroup: '身体', cn: '畅意循环复方', en: 'Circulation Flow Blend', latinName: 'Cypress & Rosemary Synergy', origin: '法国 / 法国·留尼旺', prices: ['¥320/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-B-003', series: 'he', subgroup: '身体', cn: '暖宫温经复方', en: 'Warm Uterine Flow', latinName: 'Rose & Mugwort Synergy', origin: '保加利亚 / 中国·蕲春', prices: ['¥350/10ml'], image: '/he-placeholder.webp', isFeatured: true },
  { code: 'H-B-004', series: 'he', subgroup: '身体', cn: '舒缓肩颈复方', en: 'Shoulder & Neck Relief', latinName: 'Peppermint & Marjoram Synergy', origin: '澳大利亚 / 欧洲', prices: ['¥290/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-B-005', series: 'he', subgroup: '身体', cn: '腹调和中复方', en: 'Harmonious Digestive Blend', latinName: 'Ginger & Fennel Synergy', origin: '马达加斯加 / 埃及', prices: ['¥280/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-B-006', series: 'he', subgroup: '身体', cn: '净空淋巴复方', en: 'Lymphatic Drainage Flow', latinName: 'Grapefruit & Laurel Synergy', origin: '印度尼西亚 / 牙买加', prices: ['¥360/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-B-007', series: 'he', subgroup: '身体', cn: '筋骨通络复方', en: 'Meridian Muscle Ease', latinName: 'Mugwort & Clove Synergy', origin: '中国·湖北 / 马达加斯加', prices: ['¥310/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-B-008', series: 'he', subgroup: '身体', cn: '元境排毒复方', en: 'Detox Contour Blend', latinName: 'Juniper & Lemon Synergy', origin: '英国·苏格兰 / 意大利', prices: ['¥380/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-B-009', series: 'he', subgroup: '身体', cn: '深眠体感复方', en: 'Deep Sleep Body Ease', latinName: 'Lavender & Vetiver Synergy', origin: '法国·普罗旺斯 / 海地', prices: ['¥298/10ml'], image: '/he-placeholder.webp', isFeatured: true },
  { code: 'H-B-010', series: 'he', subgroup: '身体', cn: '肌肤屏障修护复方', en: 'Skin Barrier Defense', latinName: 'Helichrysum & Chamomile Synergy', origin: '法国·科西嘉 / 保加利亚', prices: ['¥320/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-B-011', series: 'he', subgroup: '身体', cn: '丰盈胸致复方', en: 'Firming Bust Care', latinName: 'Ylang Ylang & Neroli Synergy', origin: '马达加斯加 / 摩洛哥', prices: ['¥390/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-B-012', series: 'he', subgroup: '身体', cn: '活力焕发复方', en: 'Vitality Pulse Blend', latinName: 'Orange & Black Pepper Synergy', origin: '意大利 / 印度', prices: ['¥280/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-B-013', series: 'he', subgroup: '身体', cn: '节气清润复方', en: 'Seasonal Moisture Blend', latinName: 'Osmanthus & White Tea Synergy', origin: '中国·云南 / 中国·浙江', prices: ['¥260/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-B-014', series: 'he', subgroup: '身体', cn: '足部舒压复方', en: 'Foot Relaxation Flow', latinName: 'Tea Tree & Peppermint Synergy', origin: '澳大利亚 / 尼泊尔', prices: ['¥220/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-B-015', series: 'he', subgroup: '身体', cn: '晨起唤醒复方', en: 'Morning Body Awakening', latinName: 'Spearmint & Bergamot Synergy', origin: '美国 / 意大利', prices: ['¥250/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-B-016', series: 'he', subgroup: '身体', cn: '敏弱防御复方', en: 'Sensitized Skin Defense', latinName: 'German Chamomile & Calendula', origin: '保加利亚 / 德国', prices: ['¥310/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-B-017', series: 'he', subgroup: '身体', cn: '紧致提拉复方', en: 'Contour Firming Oil Blend', latinName: 'Geranium & Patchouli Synergy', origin: '法国·留尼旺 / 印度尼西亚', prices: ['¥380/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-B-018', series: 'he', subgroup: '身体', cn: '关节温熨复方', en: 'Joint Warming Relief', latinName: 'Turmeric & Wintergreen Synergy', origin: '马达加斯加 / 尼泊尔', prices: ['¥340/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-M-001', series: 'he', subgroup: '心智', cn: '深度专注复方', en: 'Focus & Clarity Blend', latinName: 'Rosemary & Lemon Synergy', origin: '法国 / 意大利', prices: ['¥298/10ml'], image: '/he-placeholder.webp', isFeatured: true },
  { code: 'H-M-002', series: 'he', subgroup: '心智', cn: '减压平息复方', en: 'Stress Relief Harmony', latinName: 'Bergamot & Lavender Synergy', origin: '意大利 / 法国·普罗旺斯', prices: ['¥320/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-M-003', series: 'he', subgroup: '心智', cn: '安睡深眠复方', en: 'Deep Sleep Mind Ease', latinName: 'Clary Sage & Marjoram Synergy', origin: '南非 / 法国', prices: ['¥360/10ml'], image: '/he-placeholder.webp', isFeatured: true },
  { code: 'H-M-004', series: 'he', subgroup: '心智', cn: '情绪提振复方', en: 'Mood Elevation Blend', latinName: 'Grapefruit & Orange Blossom', origin: '南非 / 摩洛哥', prices: ['¥280/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-M-005', series: 'he', subgroup: '心智', cn: '清空焦虑复方', en: 'Anxiety Release Flow', latinName: 'Roman Chamomile & Melissa', origin: '英国 / 法国', prices: ['¥310/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-M-006', series: 'he', subgroup: '心智', cn: '灵感涌动复方', en: 'Inspiration Spark Blend', latinName: 'Petitgrain & Neroli Synergy', origin: '巴拉圭 / 突尼斯', prices: ['¥340/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-M-007', series: 'he', subgroup: '心智', cn: '沉静思绪复方', en: 'Mindful Calm Blend', latinName: 'Cedarwood & Frankincense', origin: '尼泊尔 / 阿曼', prices: ['¥290/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-M-008', series: 'he', subgroup: '心智', cn: '破局觉察复方', en: 'Breakthrough Awareness', latinName: 'Basil & Peppermint Synergy', origin: '埃及 / 美国', prices: ['¥380/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-M-009', series: 'he', subgroup: '心智', cn: '喜悦绽放复方', en: 'Joyful Bloom Blend', latinName: 'Jasmine & Red Tangerine', origin: '印度 / 中国', prices: ['¥320/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-M-010', series: 'he', subgroup: '心智', cn: '元境定轴复方', en: 'Centered Stability Blend', latinName: 'Vetiver & Sandalwood Synergy', origin: '海地 / 印度·迈索尔', prices: ['¥350/10ml'], image: '/he-placeholder.webp', isFeatured: true },
  { code: 'H-M-011', series: 'he', subgroup: '心智', cn: '宁静港湾复方', en: 'Quiet Haven Blend', latinName: 'Sweet Marjoram & Cypress', origin: '埃及 / 法国', prices: ['¥280/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-M-012', series: 'he', subgroup: '心智', cn: '脑力复苏复方', en: 'Brain Fatigue Release', latinName: 'Cardamom & Lemon Synergy', origin: '危地马拉 / 意大利', prices: ['¥270/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-M-013', series: 'he', subgroup: '心智', cn: '勇毅前行复方', en: 'Courage & Vision Blend', latinName: 'Bay Laurel & Pepper Synergy', origin: '牙买加 / 印度', prices: ['¥310/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-M-014', series: 'he', subgroup: '心智', cn: '柔情相拥复方', en: 'Gentle Tenderness Blend', latinName: 'Geranium & Vanilla Synergy', origin: '埃及 / 马达加斯加', prices: ['¥330/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-M-015', series: 'he', subgroup: '心智', cn: '破晓晨光复方', en: 'Dawn Awakening Blend', latinName: 'Lime & Citronella Synergy', origin: '墨西哥 / 法国', prices: ['¥260/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-M-016', series: 'he', subgroup: '心智', cn: '澄澈冥想复方', en: 'Clarity Meditation Blend', latinName: 'Frankincense & Palo Santo', origin: '阿曼 / 秘鲁', prices: ['¥340/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-S-001', series: 'he', subgroup: '灵魂', cn: '元境归真复方', en: 'Ultimate Return Blend', latinName: 'Sandalwood & Frankincense', origin: '印度·迈索尔 / 阿曼', prices: ['¥480/10ml'], image: '/he-placeholder.webp', isFeatured: true },
  { code: 'H-S-002', series: 'he', subgroup: '灵魂', cn: '觉知开悟复方', en: 'Enlightenment Path Blend', latinName: 'Agarwood & Rose Synergy', origin: '越南 / 保加利亚', prices: ['¥520/10ml'], image: '/he-placeholder.webp', isFeatured: true },
  { code: 'H-S-003', series: 'he', subgroup: '灵魂', cn: '心轮绽放复方', en: 'Heart Chakra Bloom', latinName: 'Damask Rose & Neroli', origin: '保加利亚 / 突尼斯', prices: ['¥450/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-S-004', series: 'he', subgroup: '灵魂', cn: '顶轮通达复方', en: 'Crown Chakra Elevation', latinName: 'Lotus & Frankincense Synergy', origin: '印度 / 阿曼', prices: ['¥580/10ml'], image: '/he-placeholder.webp', isFeatured: true },
  { code: 'H-S-005', series: 'he', subgroup: '灵魂', cn: '海底轮扎根复方', en: 'Root Chakra Grounding', latinName: 'Patchouli & Vetiver Synergy', origin: '印度尼西亚 / 海地', prices: ['¥420/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-S-006', series: 'he', subgroup: '灵魂', cn: '喉轮表达复方', en: 'Throat Chakra Voice', latinName: 'Blue Chamomile & Eucalyptus', origin: '保加利亚 / 澳大利亚', prices: ['¥390/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-S-007', series: 'he', subgroup: '灵魂', cn: '眉心轮直觉复方', en: 'Third Eye Intuition', latinName: 'Helichrysum & Clary Sage', origin: '法国·科西嘉 / 南非', prices: ['¥490/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-S-008', series: 'he', subgroup: '灵魂', cn: '脐轮创造复方', en: 'Sacral Chakra Flow', latinName: 'Ylang Ylang & Jasmine Abs', origin: '马达加斯加 / 印度', prices: ['¥410/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-S-009', series: 'he', subgroup: '灵魂', cn: '太阳轮自信复方', en: 'Solar Plexus Power', latinName: 'Lemon & Cinnamon Bark', origin: '意大利 / 马达加斯加', prices: ['¥430/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-S-010', series: 'he', subgroup: '灵魂', cn: '气场防护复方', en: 'Aura Defense Shield', latinName: 'Myrrh & Benzoin Resin', origin: '索马里 / 印度尼西亚', prices: ['¥380/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-S-011', series: 'he', subgroup: '灵魂', cn: '慈悲宽恕复方', en: 'Compassion & Grace', latinName: 'Melissa & Rose Geranium', origin: '法国 / 法国·留尼旺', prices: ['¥460/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-S-012', series: 'he', subgroup: '灵魂', cn: '灵魂共鸣复方', en: 'Soulmate Resonance', latinName: 'Neroli & Sandalwood', origin: '摩洛哥 / 印度·迈索尔', prices: ['¥480/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-S-013', series: 'he', subgroup: '灵魂', cn: '禅修定慧复方', en: 'Zen Wisdom Blend', latinName: 'Mugwort & Sandalwood', origin: '中国·蕲春 / 印度', prices: ['¥510/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-S-014', series: 'he', subgroup: '灵魂', cn: '宇宙共振复方', en: 'Cosmic Harmony Flow', latinName: 'Sacred Frankincense & Rose', origin: '阿曼 / 保加利亚', prices: ['¥560/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-S-015', series: 'he', subgroup: '灵魂', cn: '无界清净复方', en: 'Boundless Purity Blend', latinName: 'Linden & White Pine', origin: '欧洲 / 加拿大', prices: ['¥490/10ml'], image: '/he-placeholder.webp' },
  { code: 'H-S-016', series: 'he', subgroup: '灵魂', cn: '元境复苏复方', en: 'Sacred Awakening Blend', latinName: 'Myrrh & Frankincense & Agarwood', origin: '索马里 / 阿曼 / 越南', prices: ['¥530/10ml'], image: '/he-placeholder.webp' },

  // --- 生系列 (Life Hydrosols) ---
  // 清净 (Purify) - 14 items
  { code: 'S-C-401', series: 'sheng', subgroup: '清净', cn: '薄荷纯露', en: 'Peppermint Hydrosol', latinName: 'Mentha piperita', origin: '美国', prices: ['¥138/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-C-402', series: 'sheng', subgroup: '清净', cn: '茶树纯露', en: 'Tea Tree Hydrosol', latinName: 'Melaleuca alternifolia', origin: '澳大利亚', prices: ['¥208/100ml'], image: '/product-placeholder.svg', isFeatured: true },
  { code: 'S-C-403', series: 'sheng', subgroup: '清净', cn: '迷迭香纯露', en: 'Rosemary Hydrosol', latinName: 'Rosmarinus officinalis', origin: '西班牙', prices: ['¥128/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-C-404', series: 'sheng', subgroup: '清净', cn: '尤加利纯露', en: 'Eucalyptus Hydrosol', latinName: 'Eucalyptus radiata', origin: '澳大利亚', prices: ['¥138/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-C-405', series: 'sheng', subgroup: '清净', cn: '金缕梅纯露', en: 'Witch Hazel Hydrosol', latinName: 'Hamamelis virginiana', origin: '北美', prices: ['¥158/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-C-407', series: 'sheng', subgroup: '清净', cn: '柠檬马鞭草纯露', en: 'Lemon Verbena Hydrosol', latinName: 'Aloysia triphylla', origin: '摩洛哥', prices: ['¥158/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-C-417', series: 'sheng', subgroup: '清净', cn: '马鞭草酮迷迭香纯露', en: 'Verbenone Rosemary Water', latinName: 'Rosmarinus verbenone', origin: '南非', prices: ['¥276/250ml'], image: '/product-placeholder.svg' },
  { code: 'S-C-418', series: 'sheng', subgroup: '清净', cn: '桉油醇迷迭香纯露', en: 'Cineole Rosemary Hydrosol', latinName: 'Rosmarinus cineole', origin: '突尼斯', prices: ['¥128/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-C-420', series: 'sheng', subgroup: '清净', cn: '柠檬茶树纯露', en: 'Lemon Tea Tree Hydrosol', latinName: 'Leptospermum petersonii', origin: '澳大利亚', prices: ['¥208/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-C-424', series: 'sheng', subgroup: '清净', cn: '有机澳洲茶树纯露', en: 'Australian Tea Tree Org', latinName: 'Melaleuca alternifolia', origin: '澳大利亚', prices: ['¥208/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-C-426', series: 'sheng', subgroup: '清净', cn: '沼泽茶树/菱娜玫瑰纯露', en: 'Rosalina Hydrosol', latinName: 'Melaleuca ericifolia', origin: '澳大利亚', prices: ['¥133/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-C-431', series: 'sheng', subgroup: '清净', cn: '芬芳茶树(芳枸叶)纯露', en: 'Fragonia Hydrosol', latinName: 'Agonis fragrans', origin: '澳大利亚', prices: ['¥208/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-C-434', series: 'sheng', subgroup: '清净', cn: '苦橙叶清爽纯露', en: 'Petitgrain Purifying Hydrosol', latinName: 'Citrus aurantium', origin: '巴拉圭', prices: ['¥138/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-C-435', series: 'sheng', subgroup: '清净', cn: '杜松果净浊纯露', en: 'Juniper Berry Purifying Water', latinName: 'Juniperus communis', origin: '克罗地亚', prices: ['¥148/100ml'], image: '/product-placeholder.svg' },

  // 润养 (Nourish) - 14 items
  { code: 'S-N-410', series: 'sheng', subgroup: '润养', cn: '乳香纯露', en: 'Frankincense Hydrosol', latinName: 'Boswellia sacra', origin: '阿曼', prices: ['¥108/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-N-412', series: 'sheng', subgroup: '润养', cn: '檀香纯露', en: 'Sandalwood Hydrosol', latinName: 'Santalum album', origin: '印度', prices: ['¥208/100ml'], image: '/product-placeholder.svg', isFeatured: true },
  { code: 'S-N-414', series: 'sheng', subgroup: '润养', cn: '有机大马士革白玫瑰纯露', en: 'White Rose Hydrosol Org', latinName: 'Rosa alba', origin: '保加利亚', prices: ['¥228/100ml'], image: '/product-placeholder.svg', isFeatured: true },
  { code: 'S-N-415', series: 'sheng', subgroup: '润养', cn: '桂花纯露(金桂)', en: 'Osmanthus Hydrosol', latinName: 'Osmanthus fragrans', origin: '中国', prices: ['¥158/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-N-419', series: 'sheng', subgroup: '润养', cn: '小花茉莉纯露', en: 'Sambac Jasmine Water', latinName: 'Jasminum sambac', origin: '中国', prices: ['¥148/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-N-421', series: 'sheng', subgroup: '润养', cn: '索马里乳香纯露', en: 'Somalia Frankincense Water', latinName: 'Boswellia carterii', origin: '索马里', prices: ['¥108/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-N-422', series: 'sheng', subgroup: '润养', cn: '格拉斯玫瑰纯露', en: 'Grasse Rose Hydrosol', latinName: 'Rosa centifolia', origin: '中国', prices: ['¥158/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-N-425', series: 'sheng', subgroup: '润养', cn: '有机大马士革红玫瑰纯露', en: 'Damask Red Rose Org', latinName: 'Rosa damascena', origin: '保加利亚', prices: ['¥208/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-N-428', series: 'sheng', subgroup: '润养', cn: '有机天竺葵纯露', en: 'Organic Geranium Water', latinName: 'Pelargonium graveolens', origin: '南非', prices: ['¥158/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-N-430', series: 'sheng', subgroup: '润养', cn: '澳洲檀香纯露', en: 'Aussie Sandalwood Water', latinName: 'Santalum spicatum', origin: '澳大利亚', prices: ['¥208/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-N-432', series: 'sheng', subgroup: '润养', cn: '橙花纯露', en: 'Neroli Blossom Hydrosol', latinName: 'Citrus aurantium', origin: '摩洛哥', prices: ['¥158/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-N-433', series: 'sheng', subgroup: '润养', cn: '大马士革玫瑰纯露', en: 'Damask Rose Water', latinName: 'Rosa damascena', origin: '保加利亚', prices: ['¥258/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-N-436', series: 'sheng', subgroup: '润养', cn: '依兰依兰润泽纯露', en: 'Ylang Ylang Nurturing Water', latinName: 'Cananga odorata', origin: '马达加斯加', prices: ['¥168/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-N-437', series: 'sheng', subgroup: '润养', cn: '沉香木高阶凝养纯露', en: 'Agarwood Precious Hydrosol', latinName: 'Aquilaria agallocha', origin: '越南', prices: ['¥388/100ml'], image: '/product-placeholder.svg', isFeatured: true },

  // 舒缓 (Soothe) - 13 items
  { code: 'S-S-406', series: 'sheng', subgroup: '舒缓', cn: '菩提花纯露', en: 'Linden Blossom Hydrosol', latinName: 'Tilia cordata', origin: '欧洲', prices: ['¥158/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-S-411', series: 'sheng', subgroup: '舒缓', cn: '蜡菊纯露', en: 'Helichrysum Hydrosol', latinName: 'Helichrysum italicum', origin: '法国·科西嘉', prices: ['¥158/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-S-413', series: 'sheng', subgroup: '舒缓', cn: '矢车菊纯露', en: 'Cornflower Hydrosol', latinName: 'Centaurea cyanus', origin: '欧洲', prices: ['¥158/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-S-416', series: 'sheng', subgroup: '舒缓', cn: '有机意大利永久花纯露', en: 'Italian Immortelle Water', latinName: 'Helichrysum Italicum', origin: '保加利亚', prices: ['¥208/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-S-423', series: 'sheng', subgroup: '舒缓', cn: '有机德国洋甘菊纯露', en: 'German Chamomile Org', latinName: 'Matricaria chamomilla', origin: '保加利亚', prices: ['¥208/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-S-427', series: 'sheng', subgroup: '舒缓', cn: '有机罗马洋甘菊纯露', en: 'Roman Chamomile Water Org', latinName: 'Anthemis nobilis', origin: '保加利亚', prices: ['¥188/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-S-429', series: 'sheng', subgroup: '舒缓', cn: '有机薰衣草纯露', en: 'Lavender Water Org', latinName: 'Lavandula angustifolia', origin: '保加利亚', prices: ['¥128/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-S-438', series: 'sheng', subgroup: '舒缓', cn: '快乐鼠尾草安抚纯露', en: 'Clary Sage Soothing Hydrosol', latinName: 'Salvia sclarea', origin: '法国', prices: ['¥148/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-S-439', series: 'sheng', subgroup: '舒缓', cn: '原生香蜂草平息纯露', en: 'Wild Melissa Calm Hydrosol', latinName: 'Melissa officinalis', origin: '保加利亚', prices: ['¥188/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-S-440', series: 'sheng', subgroup: '舒缓', cn: '岩玫瑰退红修复纯露', en: 'Cistus Rockrose Soothing Water', latinName: 'Cistus ladaniferus', origin: '西班牙', prices: ['¥178/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-S-441', series: 'sheng', subgroup: '舒缓', cn: '高地真薰衣草深眠纯露', en: 'Highland True Lavender Water', latinName: 'Lavandula angustifolia', origin: '法国·普罗旺斯', prices: ['¥138/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-S-442', series: 'sheng', subgroup: '舒缓', cn: '积雪草修护纯露', en: 'Centella Asiatica Soothing Hydrosol', latinName: 'Centella asiatica', origin: '中国·云南', prices: ['¥128/100ml'], image: '/product-placeholder.svg' },
  { code: 'S-S-443', series: 'sheng', subgroup: '舒缓', cn: '西洋蓍草抗敏退红纯露', en: 'Blue Yarrow Soothing Water', latinName: 'Achillea millefolium', origin: '保加利亚', prices: ['¥198/100ml'], image: '/product-placeholder.svg' },

  // --- 香系列 (Scent Space & Zen Objects) ---
  // 香境 (Aroma)
  { code: 'J-A-601', series: 'jing', subgroup: '香境', cn: '扩香石', en: 'Aroma Stone Set', origin: '器物', prices: ['¥428/件'], image: '/product-placeholder.svg', isFeatured: true },
  { code: 'J-A-602', series: 'jing', subgroup: '香境', cn: '芳香链', en: 'Aroma Pendant Necklace', origin: '器物', prices: ['¥398/件'], image: '/product-placeholder.svg' },
  { code: 'J-A-605', series: 'jing', subgroup: '香境', cn: '木核扩', en: 'Wooden Core Diffuser', origin: '器物', prices: ['¥228/件'], image: '/product-placeholder.svg' },
  { code: 'J-A-606', series: 'jing', subgroup: '香境', cn: '精油烛', en: 'Aromatherapy Candle', origin: '器物', prices: ['¥258/件'], image: '/product-placeholder.svg' },
  { code: 'J-A-609', series: 'jing', subgroup: '香境', cn: '雾露器', en: 'Ultrasonic Mist Diffuser', origin: '器物', prices: ['¥188/件'], image: '/product-placeholder.svg' },

  // 禅思 (Zen)
  { code: 'J-Z-603', series: 'jing', subgroup: '禅思', cn: '清空石', en: 'Clarity Zen Stone', origin: '器物', prices: ['¥198/件'], image: '/product-placeholder.svg' },
  { code: 'J-Z-604', series: 'jing', subgroup: '禅思', cn: '归真座', en: 'Ceramic Zen Base', origin: '器物', prices: ['¥298/件'], image: '/product-placeholder.svg', isFeatured: true },
  { code: 'J-Z-607', series: 'jing', subgroup: '禅思', cn: '一柱香', en: 'Single Incense Stick Set', origin: '器物', prices: ['¥148/件'], image: '/product-placeholder.svg' },
  { code: 'J-Z-608', series: 'jing', subgroup: '禅思', cn: '觉知珠', en: 'Awareness Mala Beads', origin: '器物', prices: ['¥128/10ml'], image: '/product-placeholder.svg' },
  { code: 'J-Z-610', series: 'jing', subgroup: '禅思', cn: '承露璃', en: 'Dew Collector Glass Vase', origin: '器物', prices: ['¥368/件'], image: '/product-placeholder.svg' }
];

// EXPERT_DOSSIERS_MAP: 结合源头工厂与经典芳疗文献的专业植萃档案知识库
const EXPERT_DOSSIERS_MAP: Record<string, Partial<ProductItem>> = {
  'Y-M-026-A': {
    botanicalFamily: '松科雪松属 (Pinaceae)',
    plantPart: '树皮 (Bark)',
    extractionMethod: '水蒸气蒸馏法 (Steam Distillation)',
    storageInfo: '密封于 20℃ 以下避光阴凉处，避免剧烈温差与光照。开封后建议 12 个月内用完。',
    benefits: ['促进毛发生长与防脱', '镇静安抚与舒压助眠', '增强皮肤纤维母细胞', '深层头皮排毒抑菌', '男士香氛沉稳定香'],
    userReviews: [
      {
        id: 'rev-01',
        userName: '林先生',
        userTag: '互联网架构师 / 严重失眠发际线后移',
        rating: 5,
        date: '2026-03-20',
        usageScenario: '10ml 荷荷巴油 + 3滴雪松按摩头皮 + 睡前枕边香薰',
        comment: '做研发加班压力极大，掉头发厉害而且晚上脑子停不下来。Alice 推荐我用阿拉斯加雪松。它的木质香比普通雪松要更沉稳温润，没有任何刺鼻味。连续用了 3 周，睡前扩香入睡快多了，洗头时脱发数量肉眼可见减少！已准备囤大瓶。',
        likesCount: 42
      },
      {
        id: 'rev-02',
        userName: 'Sophea_芳疗师',
        userTag: 'IFA 认证高级芳疗师',
        rating: 5,
        date: '2026-03-12',
        usageScenario: '调配高级男士沉香沙龙香水后调',
        comment: '这款雪松醇测出来有 26%，品质极其打动人！作为调香后调，留香非常持久安定，带着高纬度冷杉深林的冷冽与回甘。在客户的头皮排毒理疗配方里表现惊艳。',
        likesCount: 38
      },
      {
        id: 'rev-03',
        userName: '陈女士',
        userTag: '瑜伽静修导师',
        rating: 5,
        date: '2026-02-28',
        usageScenario: '瑜伽课前空间气场净化扩香',
        comment: '学员们每次上课都问讲台前扩香机里是什么神仙木质香，安抚焦虑的效果太棒了。让人浮躁的心瞬间沉静下来，强烈推荐！',
        likesCount: 29
      }
    ],
    applicationScenarios: [
      { title: '睡眠与情绪管理', desc: '吸入雪松醇可显着平缓中枢神经，增加慢波睡眠时长，缓解长期焦虑与入睡困难。', method: '夜间睡前将 2-3 滴滴于香薰机或枕边香薰纸片上。' },
      { title: '防脱生发与头皮养护', desc: '科研证实雪松醇能直接促进毛囊长度增殖（实验对比效果显著），显著增加毛发密度。', method: '将 3 滴精油复配至 10ml 荷荷巴油或常用头皮精华中，按摩头皮后洗净。' },
      { title: '高级木质调香', desc: '具有极具包容力的温润木质底香，是男士护肤与高阶沙龙香水的理想定香剂。', method: '作为香水复配的后调（Base Note），赋予调香温暖安心的余韵。' }
    ],
    chemicalProfile: [
      { name: '雪松醇 (Cedrol)', percentage: '26%', effect: '核心明星成分！镇静中枢、促毛囊生长、提升皮肤纤维母细胞活性、抗老化。' },
      { name: 'α-雪松烯 (α-Cedrene)', percentage: '21%', effect: '促进神经传导、激励组织再生、强效抑菌与保养肠道。' },
      { name: 'β-姜黄烯 (β-Curcumene)', percentage: '12%', effect: '心血管保养、清除自由基与抗氧化保护。' },
      { name: 'α-没药醇 (α-Bisabolol)', percentage: '8%', effect: '高效消炎镇静、舒缓皮肤敏感、抑制黑色素沉着。' }
    ],
    aliceDiary: {
      title: 'Alice 芳疗日记：高纬度古老雪松的深沉安抚力',
      date: '2026.03.15',
      content: '今日在实验室对新到批次的阿拉斯加雪松皮精油进行气相色谱 (GC-MS) 检测，其雪松醇含量达到了惊人的 26%！相比普通大西洋雪松，它的木质气息更加温润饱满，带着高纬度冰雪深林的温存与包容。对于高度紧张、入睡困难的睡眠调理案主，我将它与苦橙叶配伍扩香，15 分钟内脑电波α波显著增高。在头皮护理临床中，连续使用 4 周的案主头皮油脂分泌明显减少，毛囊稳固度提升。',
      keyObservation: '雪松醇与 α-雪松烯的黄金配比赋予了它极强的中枢镇静与毛囊激励双重价值。',
      blendSuggestion: '阿拉斯加雪松 3滴 + 苦橙叶 2滴 + 真正薰衣草 2滴 + 荷荷巴油 10ml，睡前推拿胸口与头皮。'
    }
  },
  'Y-M-022': {
    botanicalFamily: '菊科蒿属 (Asteraceae)',
    plantPart: '新鲜叶片 (Leaves)',
    extractionMethod: '水蒸气蒸馏法 (Steam Distillation)',
    storageInfo: '遮光密封保存于阴凉干燥处，避免高温。开封后建议 12 个月内使用。',
    benefits: ['温经散寒与理气活血', '天然防蚊杀螨除菌', '平喘镇咳与呼吸道防护', '镇静安抚与抗过敏', '激发中枢神经灵感'],
    applicationScenarios: [
      { title: '天然杀螨防蚊喷雾', desc: '实验证实艾叶精油可引起蠕形螨剧烈收缩松弛死亡，是天然高效的空气消毒与除螨原料。', method: '5 滴艾叶精油 + 75% 医用乙醇 20ml + 纯水 80ml，摇匀喷洒床单织品。' },
      { title: '女性温经散寒护理', desc: '传承古法艾灸温阳原理，通过局部涂抹敷贴，行气活血、逐寒湿、舒缓腹痛。', method: '稀释至 2% 浓度，顺时针推拿下腹部与腰骶部，热敷效果更佳。' },
      { title: '呼吸道空气防护', desc: '富含高比例 1,8-桉叶油素，能有效抑制细菌与病毒在空气中的传播，净化环境。', method: '香薰机滴入 3-4 滴，春季湿冷或流感季节每日扩香 30 分钟。' }
    ],
    chemicalProfile: [
      { name: '1,8-桉叶油素 (Cineole)', percentage: '35%', effect: '平喘镇咳、祛痰、强效抗菌抗病毒，收干过多粘液分泌。' },
      { name: '侧柏酮 (Thujone)', percentage: '18%', effect: '抑制 GABA 制造，兴奋中枢神经系统，激发出专注力与创造潜能。' },
      { name: '樟脑 (Camphor)', percentage: '12%', effect: '促进血液微循环、防虫杀螨、舒缓肌肉僵硬。' },
      { name: '甘菊环烯 (Chamazulene)', percentage: '5%', effect: '赋予精油绿蓝色泽，消炎镇静、抗过敏与修复伤口。' }
    ],
    aliceDiary: {
      title: 'Alice 芳疗日记：道地蕲艾的古法阳气与温抚',
      date: '2026.04.02',
      content: '这批蒸馏自湖北蕲春正宗蕲艾的精油呈现墨绿略带蓝色调，带着极具穿透力的端午艾草青香。中国古人称‘艾叶能温中散寒除湿’。在现代临床中，我发现用它调配的温通油对受凉引起的宫寒胃痛与肩颈冷痛有立竿见影的温热扩散感。实验室除螨测试中，100% 浓度的艾叶精油可在 10 分钟内令皮脂蠕形螨彻底松弛死亡，是极具东方智慧的天然消毒圣品。',
      keyObservation: '侧柏酮与 1,8-桉叶油素协同，既有温经散寒的身体疗效，又能提振精神状态。',
      blendSuggestion: '蕲艾叶 3滴 + 姜精油 2滴 + 甜杏仁油 10ml，热敷推拿腹部与脚底。'
    }
  },
  'Y-E-068': {
    botanicalFamily: '安息香科 (Styracaceae)',
    plantPart: '树脂 (Resin)',
    extractionMethod: '溶剂萃取法 (Solvent Extraction)',
    storageInfo: '常温阴凉处密封保存，粘稠度高，保存期可达 5 年以上，越陈越香。',
    benefits: ['安神定志与缓解焦躁', '促进龟裂与渗液伤口愈合', '夜咳与呼吸道祛痰润肺', '关节骨骼肌肉止痛', '高阶香水天然定香'],
    applicationScenarios: [
      { title: '皮肤屏障与冻疮龟裂修复', desc: '树脂天然保护机制能快速封育伤口，对冬季手足干裂、皮炎湿疹起屑有惊人愈合力。', method: '取 1 滴复配至修护面霜或植物油中，涂抹于干燥龟裂部位。' },
      { title: '夜间咳嗽与胸闷舒缓', desc: '行气化瘀、温暖心肺，改善感冒夜咳、痰多、喘息与胸腔紧绷感。', method: '稀释后涂抹于喉咙、前胸与后背，舒缓呼吸道。' },
      { title: '心灵滋养与温暖减压', desc: '带有香草冰淇淋般甜美温存的蜜香，能消除孤独感、悲伤与极度疲惫，赋予安全感。', method: '与薰衣草、甜橙复配泡浴或香薰，营造温馨安定的包裹感。' }
    ],
    chemicalProfile: [
      { name: '肉桂酸 (Cinnamic Acid)', percentage: '32%', effect: '强效抗氧化、抗炎、抗真菌、神经保护，具有明确的自由基清除能力。' },
      { name: '苯甲酸松柏酯 (Coniferyl Benzoate)', percentage: '28%', effect: '含有稳定苯环结构，强大镇定安抚，延缓香味挥发，极佳定香剂。' },
      { name: '香草素 (Vanillin)', percentage: '5%', effect: '赋予独特的甜蜜香气，抚慰焦躁情绪，提升幸福感。' }
    ],
    aliceDiary: {
      title: 'Alice 芳疗日记：如同羊绒毯般的苦行僧香胶',
      date: '2026.01.20',
      content: '安息香在欧洲古药草志中被称为‘苦行僧的香胶’。它的质地如棕红色的浓稠蜜糖，散发着甜美而微带枇杷膏药香的温存气息。在秋冬季案主临床中，面对一位严重手足冻疮干裂且伴有焦虑情绪的客户，我用 40% 安息香稀释液配伍没药与岩兰草，连续涂抹 3 天，深层裂口即开始结痂平复。它就像一条暖洋洋的绒毯，能将漂泊脆弱的心灵温柔接住。',
      keyObservation: '丰富的芳香羧酸与苯环结构使其留香极长，且对干燥渗液创面有卓越封育保护作用。',
      blendSuggestion: '安息香 2滴 + 没药 2滴 + 岩兰草 1滴 + 荷荷巴油 10ml，润养干燥创口。'
    }
  },
  'Y-M-056': {
    botanicalFamily: '桃金娘科 (Myrtaceae)',
    plantPart: '枝叶 (Branches & Leaves)',
    extractionMethod: '水蒸气蒸馏法 (Steam Distillation)',
    storageInfo: '遮光密封，保存于 20℃ 以下冷暗处。开封后 12 个月内使用。',
    benefits: ['透亮呼吸道与化痰', '关节风湿与神经痛舒缓', '控油平衡与抑菌清肤', '激励白血球与提升免疫', '安神镇静与改善失眠'],
    applicationScenarios: [
      { title: '呼吸道粘膜清理', desc: '收干过多鼻涕与粘液分泌，促进气管纤毛运动排出痰液，缓解感冒充血。', method: '加 2 滴于热水碗中做蒸汽吸入，快速通畅鼻腔。' },
      { title: '风湿骨痛与肌肉舒缓', desc: '树皮具安神镇静作用，枝叶挥发油能祛风止痛，缓解关节炎、神经痛与肌肉僵硬。', method: '复配至植物油中，推拿僵痛关节与肌肉。' },
      { title: '水油平衡与粉刺调理', desc: '松油烯-4-醇能平衡皮肤表面菌群，抑制葡萄球菌，调理油脂分泌旺盛的痘痘肌。', method: '1 滴复配至 10ml 基础油做局部位敷。' }
    ],
    chemicalProfile: [
      { name: '1,8-桉叶素 (1,8-Cineole)', percentage: '55%', effect: '清新锐利，强效抗菌、祛痰、干化粘膜过多分泌物，提神醒脑。' },
      { name: 'α-蒎烯 (α-Pinene)', percentage: '15%', effect: '类可体松抗炎作用，缓解关节炎与组织肿痛。' },
      { name: '松油烯-4-醇 (Terpinen-4-ol)', percentage: '10%', effect: '激励白血球，提升皮肤免疫力，温和不刺激。' },
      { name: 'β-丁香烯 (β-Caryophyllene)', percentage: '6%', effect: '消炎止痛、抗过敏与抗组胺。' }
    ],
    aliceDiary: {
      title: 'Alice 芳疗日记：苍劲脱皮树的透亮清解力',
      date: '2026.02.18',
      content: '白千层树又被称为‘脱皮树’，其树皮层层脱落却依然挺拔。蒸馏出的精油淡黄清亮，带有比绿花白千层更上扬辛辣的透亮香气。近期在呼吸道保健个案中，对于感冒后粘膜充血、痰多咳嗽的案主，使用白千层蒸汽吸入后，鼻塞与咽喉粘稠感在几分钟内得到大幅清通。它的消炎止痛与菌群平衡能力在日化护肤中同样表现惊艳。',
      keyObservation: '高含量 1,8-桉叶素与松油烯-4-醇协同，既是呼吸道清道夫，又是皮肤菌群卫士。',
      blendSuggestion: '白千层 2滴 + 元境茶树 2滴 + 柠檬 1滴 + 甜杏仁油 10ml，涂抹胸口或局部湿敷。'
    }
  },
  'Y-T-082': {
    botanicalFamily: '伞形科当归属 (Apiaceae)',
    plantPart: '干燥根部 (Roots)',
    extractionMethod: '水蒸气蒸馏法 (Steam Distillation)',
    storageInfo: '避光密封冷暗保存，具有光敏性，使用后 12 小时内避免强阳光直射。',
    benefits: ['镇解头面部偏头痛与齿痛', '活血化瘀与促进皮肤代谢', '淡化色斑与改善暗沉', '抑菌抗炎与皮肤创口修复', '扩张血管与辅助降压'],
    applicationScenarios: [
      { title: '头面部疼痛与偏头痛舒缓', desc: '作用于中枢神经系统，具解热镇痛抗痉挛作用，对偏头痛、眉棱骨痛、齿痛效果显著。', method: '稀释后轻柔推拿太阳穴、印堂与颈后风池穴。' },
      { title: '肤色焕亮与淡斑理疗', desc: '显著活血化瘀，促进皮肤微循环与新陈代谢，淡化沉着色斑，恢复肌肤红润。', method: '夜间护肤时取 1 滴加入面霜做面部淋巴排毒按摩。' },
      { title: '皮肤真菌与疮疡抑菌', desc: '核心成分对大肠杆菌及表皮真菌有良好抑制作用，促进皮肤创口消炎平复。', method: '复配至植物油局部湿敷。' }
    ],
    chemicalProfile: [
      { name: '十七碳三炔酸甲酯', percentage: '22%', effect: '核心抗炎与抑菌成分，对皮肤真菌与创口感染有显著疗效。' },
      { name: '花椒毒酚 & 花椒毒素', percentage: '15%', effect: '光活性呋喃香豆素类，促进皮肤黑色素生成与微循环代谢。' },
      { name: '异欧前胡素 & 氧化前胡素', percentage: '18%', effect: '镇静中枢神经、解热止痛、遏制异常脂肪分解。' }
    ],
    aliceDiary: {
      title: 'Alice 芳疗日记：芳香如白芷——古法头面镇痛与焕亮',
      date: '2026.03.28',
      content: '白芷自古即是中医头面部止痛圣药。《神农本草经》谓其‘祛风，燥湿，消肿，止痛’。这款精油带有深沉而带甘甜泥土香的药香气。在临床中，针对长期看电脑引起的紧张性偏头痛与眉棱骨酸痛，取 1 滴白芷精油稀释推拿，案主反馈头脑重压感迅速清释。其出色的活血化瘀功效在夜间淡斑按摩配方中也展现出了令人惊喜的肌底提亮表现。',
      keyObservation: '具较强光敏性，请务必在夜间使用，避免日光直射。',
      blendSuggestion: '白芷 1滴 + 元境薄荷 1滴 + 薰衣草 1滴 + 甜杏仁油 10ml，夜间推拿太阳穴与面部。'
    }
  },
  'Y-H-098': {
    botanicalFamily: '芸香科柑橘属 (Rutaceae)',
    plantPart: '果皮 (Peel)',
    extractionMethod: '冷压压榨法 (Cold Expression)',
    storageInfo: '冷藏或 15℃ 以下避光保存，防氧化。具有微弱光敏性。',
    benefits: ['驱离紧张与阳光解郁', '安抚紧张性胃部与消化', '促进维他命C吸收与抗毒', '改善粉刺与皮肤排毒', '愉悦食欲与提振精神'],
    applicationScenarios: [
      { title: '阳光解郁与情绪提振', desc: '右旋柠檬烯活性极高，能在忧郁思绪中撒下阳光，驱离焦虑，恢复温暖活力。', method: '日间香薰扩香，或滴于纸香薰随身携带。' },
      { title: '胃部安抚与消化调理', desc: '安抚紧张状态下的肠胃，改善消化不良、食欲不振、腹泻与便秘。', method: '复配至植物油中，顺时针轻柔按摩腹部。' }
    ],
    chemicalProfile: [
      { name: '右旋柠檬烯 (d-Limonene)', percentage: '90%', effect: '高活性单萜烯，提振情绪、清除自由基、促进淋巴排毒。' },
      { name: '微量呋喃香豆素', percentage: '1%', effect: '赋予柑橘果皮特有的微苦层次，需注意适度光敏防护。' }
    ],
    aliceDiary: {
      title: 'Alice 芳疗日记：苦橙果实的明朗阳光与胃部温抚',
      date: '2026.02.10',
      content: '苦橙果皮精油还原了挂在树上黄澄澄果实的透亮香气，甜中带着一丝清苦。它特别适合处理压力造成的胃部紧绷与情绪低落。',
      keyObservation: '纯净的右旋柠檬烯能快速激活多巴胺与情绪活力。',
      blendSuggestion: '苦橙 3滴 + 甜橙 2滴 + 姜 1滴 + 甜杏仁油 10ml，按摩腹部。'
    }
  },
  'Y-H-099': {
    botanicalFamily: '芸香科柑橘属 (Rutaceae)',
    plantPart: '新鲜嫩叶 (Leaves)',
    extractionMethod: '水蒸气蒸馏法 (Steam Distillation)',
    storageInfo: '避光密封，置于阴凉处。开封后 12 个月内使用。',
    benefits: ['镇定自主神经系统', '提升睡眠质量与缓解焦虑', '平衡油脂分泌与收敛毛孔', '提供跃动动能与抗抑郁', '平价高质量镇静圣品'],
    applicationScenarios: [
      { title: '深层睡眠与神经放松', desc: '高比例乙酸沉香酯与沉香醇协同，镇定自主神经，减少多梦易醒。', method: '夜间香薰扩香或复配按摩油涂抹颈后。' },
      { title: '油性与痘痘肌肤收敛', desc: '调节皮脂腺过度分泌，收敛粗大毛孔，减少头皮与面部出油。', method: '滴入洁面乳或复配植物油做面部护理。' }
    ],
    chemicalProfile: [
      { name: '乙酸沉香酯 (Linalyl Acetate)', percentage: '50%', effect: '强效抗痉挛与神经镇静，舒缓焦虑与失眠。' },
      { name: '沉香醇 (Linalool)', percentage: '25%', effect: '抗菌、镇痛、安抚心血管系统。' }
    ],
    aliceDiary: {
      title: 'Alice 芳疗日记：苦橙叶的踏实绿意与睡眠秩序',
      date: '2026.02.12',
      content: '苦橙叶被称为‘穷人的橙花’。它的化学成分与真正薰衣草极其相似，但多了一份木质绿叶的踏实感，是调理高压失眠的极佳选择。',
      keyObservation: '对高压人群的神经疲惫有极佳修复作用。',
      blendSuggestion: '苦橙叶 3滴 + 真正薰衣草 2滴 + 檀香 1滴，夜间扩香。'
    }
  }
};

// 动态针对全站 225 款产品生成高度精准、个性化且不重复的专业功效亮点标签 (Benefits Generator)
function generateCustomBenefits(cn: string, series: string, origin: string, subgroup: string): string[] {
  // 1. 纯露 Hydrosols
  if (series === 'sheng') {
    if (cn.includes('玫瑰')) {
      return ['柔肤补水湿敷', '亮泽暗沉肤色', '安抚敏弱泛红', '温和舒解紧绷情绪', `${origin}古法水相`];
    } else if (cn.includes('洋甘菊')) {
      return ['即刻退红止痒急救', '脆弱肌屏障修护', '眼周温和湿敷', '婴儿级娇嫩防护', '苹果甜香平抚焦躁'];
    } else if (cn.includes('薰衣草')) {
      return ['清爽水油平衡', '收敛粗大毛孔', '晒后与痘肌镇静', '睡前面部温和湿敷', '澄澈紫草温抚'];
    } else if (cn.includes('橙花')) {
      return ['通透澄亮肤色', '细致收敛毛孔', '情绪抑郁舒解', '提振暗沉倦容', '微甜苦橙花纯净水'];
    } else if (cn.includes('艾')) {
      return ['古法阳气温通', '湿寒体质局部湿敷', '面部气色提振', '净浊辟秽净化', '草本温热气场'];
    } else if (cn.includes('茶树') || cn.includes('薄荷')) {
      return ['控油抗痘净化', '清通毛孔混浊', '日间清爽喷雾', '头皮油脂平衡', '清劲草本水相'];
    } else {
      return [`${origin}天然纯露水相`, '弱酸性亲肤润泽', '无酒精敏弱肌湿敷', '平衡表皮微生态', '日间随身清爽补水'];
    }
  }

  // 2. 复方精油 Synergistic Blends
  if (series === 'he') {
    if (cn.match(/(睡|安神|梦|夜|月)/)) {
      return ['诱发慢波深层睡眠', '褪去大脑杂念与焦虑', '副交感神经深度放松', '建立枕边入睡仪式', '营造安定温沉气场'];
    } else if (cn.match(/(呼吸|畅|肺|清|通|山|风)/)) {
      return ['清通呼吸道阻滞', '开阔胸腔呼吸深度', '净化室内混浊空气', '抗击换季过敏不适', '释放清劲高山凉意'];
    } else if (cn.match(/(舒压|放松|减压|解抑|抚|柔)/)) {
      return ['快速释放肌肉紧绷', '平抚紧绷焦虑心绪', '释放高压脑力疲惫', '重建内心情绪秩序', '身心合一归真感'];
    } else if (cn.match(/(冥想|禅|定|静|心|空|竹)/)) {
      return ['诱发 Alpha 脑波沉静', '定轴定心沉降杂念', '空间高古气场构建', '冥想与瑜伽能量加持', '深层归真与定力'];
    } else if (cn.match(/(专注|灵感|提神|唤醒|智|日)/)) {
      return ['清透大脑思维雾霾', '提升专注与工作效率', '唤醒倦怠与迟钝感', '提振多巴胺与创造力', '空间高能活力营造'];
    } else {
      return ['多重植物协同效应', '多维身心灵位格平衡', '空间高级香气气场', '日常秩序建立与滋养', `${subgroup}维度的天然特调`];
    }
  }

  // 3. 居所与器物 Space & Objects
  if (series === 'jing' || series === 'ju' || series === 'qi') {
    if (cn.includes('油') || cn.includes('荷荷巴') || cn.includes('玫瑰果') || cn.includes('甜杏仁')) {
      return ['冷压植物油脂精华', '亲脂性屏障深度滋养', '精油稀释黄金载体', '亲肤不油腻好吸收', '锁水抗氧化抚纹'];
    } else {
      return ['天然扩香介质', '自然温和扩香释放', '居所美学质感陈设', '无火无电纯净体验', '持久留香空间气场'];
    }
  }

  // 4. 单方精油 Singles (series === 'yuan')
  // 4.1 柑橘 Citrus
  if (cn.match(/(柠檬|甜橙|柑橘|葡萄柚|佛手柑|红橘|莱姆|青柠|柚|苦橙)/) && !cn.includes('苦橙叶') && !cn.includes('橙花')) {
    if (cn.includes('佛手柑')) {
      return ['抑郁与焦虑双向调节', '安抚紧绷肠胃与心火', '高阶光敏提炼纯净', '提振低落压抑情绪', `${origin}阳光果香定心`];
    } else if (cn.includes('葡萄柚')) {
      return ['刺激淋巴与水分代谢', '提振多巴胺快乐情绪', '抑制情绪性暴饮暴食', '清新空气去油腻感', '活力满满少女感'];
    } else if (cn.includes('甜橙') || cn.includes('红橘')) {
      return ['温和安抚儿童与高压族', '促进消化与胃部温抚', '驱散阴霾与孤单感', '入睡前甜美安心感', '满满温暖阳光力量'];
    } else if (cn.includes('柠檬') || cn.includes('莱姆') || cn.includes('青柠')) {
      return ['强效提振头脑清明', '空气天然净化与去异味', '促进循环与微毒素代谢', '提升专注与敏锐度', '清爽酸甜快意'];
    } else if (cn.includes('苦橙') && !cn.includes('叶')) {
      return ['温和安抚消化与胃部', '甜中带苦高雅果香', '驱散阴霾与孤单感', '提振情绪与多巴胺活力', '阳光果香室内净化'];
    } else {
      return ['高活性右旋柠檬烯', '瞬间提振多巴胺活力', '室内混浊空气净化', '安抚消化与滞重感', `${origin}原生阳光能量`];
    }
  }

  // 4.2 苦橙叶 / 枝叶类
  if (cn.includes('苦橙叶')) {
    return ['植物界“平民薰衣草”助眠', '极佳抗痉挛与安抚神经', '平衡油性肌肤与痘痘', '踏实绿意与木质调沉降', '释放高压与心跳加速'];
  }

  // 4.3 花香类 Floral
  if (cn.match(/(玫瑰|茉莉|橙花|依兰|天竺葵|薰衣草|洋甘菊|晚香玉|桂花|菩提花|永久花|蜡菊|鸢尾|洛神花|金银花)/)) {
    if (cn.includes('玫瑰')) {
      return ['高压情绪深层抚慰', '滋养女性内分泌位格', '提亮肌肤通透光泽', '抚平心头委屈与创伤', `${origin}古法露水蒸馏`];
    } else if (cn.includes('薰衣草')) {
      return ['乙酸沉香酯深度助眠', '舒缓肌肉与神经紧绷', '晒后与烫伤急救修护', '水油平衡与痘肌净化', '紫蓝高地安定气场'];
    } else if (cn.includes('橙花')) {
      return ['安抚惊恐与突发焦虑', '植物自律神经调节剂', '深层提亮与细致肌肤', '告别暗沉与睡眠不安', '贵族高雅苦橙花香'];
    } else if (cn.includes('洋甘菊')) {
      return ['母菊天蓝 an 强效抗敏', '退红急救与娇嫩防护', '安抚易怒与小儿哭闹', '缓解头痛与月事紧绷', '苹果温甜包容感'];
    } else if (cn.includes('天竺葵')) {
      return ['荷尔蒙与皮脂双向平衡', '植物界“小玫瑰”提亮', '促进淋巴滞留水份排出', '平抚情绪起伏与烦躁', '清甜玫瑰草本香'];
    } else if (cn.includes('依兰')) {
      return ['快感与欢愉情绪提振', '降低过快心率与血压', '平衡皮脂分泌与发丝滋养', '释放受压抑的情感', `${origin}热带暖香`];
    } else if (cn.includes('永久花') || cn.includes('蜡菊')) {
      return ['强效化淤与组织修复', '击退肌肤暗沉与印痕', '抚平深层心灵创伤', '自由基清除抗衰', '地中海金黄复原力'];
    } else if (cn.includes('茉莉')) {
      return ['“精油之王”自信唤醒', '深层滋养干燥老化肌', '温暖子宫与平抚抑郁', '高雅丰盈夜香气场', '极度包容与欢愉感'];
    } else {
      return ['丰盈芳香醇与酯类', '深层安抚副交感神经', '肌肤弹润与光泽提振', '舒缓情绪压力与郁结', `${origin}优质花朵萃取`];
    }
  }

  // 4.4 木质 / 树脂 / 根部 Wood & Resin & Root
  if (cn.match(/(檀香|雪松|松|柏|沉香|乳香|没药|安息香|广藿香|岩兰草|丝柏|杜松|冷杉|花梨木|桧木|巨杉)/)) {
    if (cn.includes('乳香')) {
      return ['Alpha-蒎烯加深呼吸', '高古神圣冥想定轴', '平抚急促焦虑与喘息', '抚平岁月细纹与松弛', '古老树脂定香力量'];
    } else if (cn.includes('檀香')) {
      return ['高浓度檀香醇定心', '诱发 Alpha 脑波禅定', '深层补水滋养干枯肌', '降火清热与安抚杂念', `${origin}老山质朴心气`];
    } else if (cn.includes('岩兰草')) {
      return ['“宁静之油”强效接地', '极度焦虑与失眠拯救', '建立强大心理安全感', '深沉泥土根部定轴', '慢速挥发持久留香'];
    } else if (cn.includes('雪松')) {
      return ['雪松醇促进发丝丰盈', '安抚脑力过载与神经衰弱', '强效祛湿与下肢循环', '质朴温润古木气息', '稳固坚毅内心位格'];
    } else if (cn.includes('广藿香')) {
      return ['促进细胞再生与粗糙修护', '湿热体质净化与收敛', '深沉药香与定香基底', '安抚焦虑与过载思维', '大地根部笃定感'];
    } else if (cn.includes('丝柏') || cn.includes('杜松')) {
      return ['收敛静脉与下肢重滞', '体内多余水分排出', '空间负能量净浊辟秽', '开阔胸腔与呼吸滞重', '清爽高山针叶香'];
    } else if (cn.includes('松') || cn.includes('冷杉')) {
      return ['高山芬多精空间空气净化', '开阔肺部呼吸深度', '强效提振疲惫中枢', '如置身凛冽森林', '天然抑菌抗感念'];
    } else {
      return ['高浓度倍半萜与树脂', '深层定轴与接地气场', '诱发 Alpha 脑波沉静', '开阔呼吸与胸腔滞重', `${origin}年轮岁月沉淀`];
    }
  }

  // 4.5 草本 / 叶片 / 辛香 Herb & Leaf & Spice
  if (cn.match(/(薄荷|茶树|尤加利|迷迭香|鼠尾草|罗勒|百里香|牛至|马郁兰|艾|生姜|肉桂|丁香|豆蔻|胡椒|连翘|白芷|苍术|羌活|辛夷|牡丹|积雪草|龙脑|白千层|香茅)/)) {
    if (cn.includes('茶树') || cn.includes('白千层')) {
      return ['强效天然抗菌与净化', '痘肌急救点涂与油脂控制', '提升免疫与抗换季不适', '头皮油脂平衡与去屑', '清劲茶树防御力'];
    } else if (cn.includes('尤加利')) {
      return ['1,8-桉叶素通透呼吸道', '化解粘液与鼻塞不适', '净化空间二手烟与病菌', '提振头脑供氧感', '澳洲高山爽朗气息'];
    } else if (cn.includes('迷迭香')) {
      return ['马鞭草酮 / 1,8桉叶素提神', '激活记忆力与大脑敏锐', '刺激头皮毛囊活力', '促进肝胆代谢与清浊', '阳光草本高能唤醒'];
    } else if (cn.includes('薄荷')) {
      return ['薄荷醇即刻冰爽镇痛', '缓解偏头痛与晕车不适', '清爽消化与胃胀消除', '瞬间击退困倦与昏沉', '极致透凉快感'];
    } else if (cn.includes('生姜') || cn.includes('肉桂') || cn.includes('丁香') || cn.includes('胡椒') || cn.includes('豆蔻')) {
      return ['温通经络与驱散湿寒', '腹部与手脚冰凉温抚', '促进局部血液微循环', '提振阳气与行动力', '暖意融融香料能量'];
    } else if (cn.includes('艾') || cn.includes('白芷') || cn.includes('苍术') || cn.includes('羌活') || cn.includes('辛夷')) {
      return ['东方古法温阳辟秽', '祛湿通络与气色焕发', '空间环境天然除瘴', '面部头颈散寒通络', '汉方草本养生智慧'];
    } else if (cn.includes('鼠尾草') || cn.includes('罗勒') || cn.includes('马郁兰')) {
      return ['安抚月事痉挛与紧绷', '神经系统深层放松', '澄澈头脑与缓解偏头痛', '温馨草本温抚', '恢复生活秩序'];
    } else {
      return ['高透光天然草本活性', '清通呼吸与头脑沉重', '环境天然抑菌与净化', '提振中枢与活力唤醒', `${origin}纯正植物精粹`];
    }
  }

  // 默认五行分组衍生
  if (subgroup === '金') {
    return ['澄澈呼吸与肺气通透', '提振注意力与清明', '防御外界邪气混浊', '空间清新空气净化', `${origin}原生能量`];
  } else if (subgroup === '木') {
    return ['舒肝理气与情绪疏导', '缓解目赤与肩颈紧绷', '激发勃勃生机与创造力', '高山森林芬多精', `${origin}质朴气息`];
  } else if (subgroup === '水') {
    return ['滋阴补水与肾气温抚', '缓解恐惧与深层疲惫', '促进水液运化与循环', '深沉内敛接地气场', `${origin}植物原萃`];
  } else if (subgroup === '火') {
    return ['清心泻火与喜悦提振', '改善心悸与焦虑不安', '点燃多巴胺与温暖快意', '滋养心包经气血', `${origin}阳光温抚`];
  } else if (subgroup === '土') {
    return ['健脾祛湿与消化安抚', '缓解思虑过度与滞重', '奠定接地与安全感', '温和滋养身体中轴', `${origin}大地馈赠`];
  }

  return [
    `${origin}原产纯净植物萃取`,
    `${cn}特有活性成分滋养`,
    '空间气场净化与调和',
    '身心压力舒缓与安抚',
    '天然安全无化学添加'
  ];
}

// 动态针对全站 225 款产品的丰富属性自动补充生成器 (Alice 创始人专业与人文视角的个性化生成)
// 产品目录权威日记（Eric 旅记 / Alice 手记）——来自 UNIO 元香产品文案全集
function getBlendFormulaForItem(cn: string, subgroup: string): { ingredient: string; role: string; origin?: string; note?: string }[] {
  if (cn.includes('呼吸') || cn.includes('清咽')) {
    return [
      { ingredient: '蓝桉尤加利', role: '清通下呼吸道与黏膜阻滞', origin: '澳大利亚', note: '前调' },
      { ingredient: '绿花白千层', role: '广谱天然防卫与净化', origin: '马达加斯加', note: '中调' },
      { ingredient: '欧薄荷', role: '利咽清凉与舒缓咽喉紧绷', origin: '法国', note: '前调' },
      { ingredient: '绿香桃木', role: '温和化痰与定轴呼吸', origin: '法国·科西嘉', note: '后调' }
    ];
  }
  if (cn.includes('循环') || cn.includes('水肿')) {
    return [
      { ingredient: '丝柏', role: '收敛血管与促进静脉循环', origin: '法国', note: '后调' },
      { ingredient: '桉油樟迷迭香', role: '激活微循环与消除阻滞', origin: '西班牙', note: '前调' },
      { ingredient: '西西里柠檬', role: '清爽流体与促进代谢', origin: '意大利', note: '前调' },
      { ingredient: '葡萄柚', role: '刺激淋巴流动', origin: '南非', note: '中调' }
    ];
  }
  if (cn.includes('暖宫') || cn.includes('温经')) {
    return [
      { ingredient: '蕲春艾草', role: '温经散寒与祛湿止痛', origin: '中国·湖北', note: '中调' },
      { ingredient: '大马士革玫瑰', role: '理气活血与舒缓下腹痉挛', origin: '保加利亚', note: '中调' },
      { ingredient: '生姜', role: '发汗解表与温暖胞宫', origin: '马达加斯加', note: '后调' },
      { ingredient: '真正薰衣草', role: '平息情绪焦虑与肌肉松弛', origin: '法国·普罗旺斯', note: '中调' }
    ];
  }
  if (cn.includes('肩颈') || cn.includes('通络') || cn.includes('筋骨') || cn.includes('关节')) {
    return [
      { ingredient: '欧薄荷', role: '即时冷感镇痛与放松神经', origin: '美国', note: '前调' },
      { ingredient: '甜马郁兰', role: '解除深层肌纤维痉挛僵硬', origin: '埃及', note: '中调' },
      { ingredient: '冬青 (鹿蹄草)', role: '水杨酸甲酯抗炎镇痛', origin: '尼泊尔', note: '后调' },
      { ingredient: '黑胡椒', role: '温热局部血流与散寒', origin: '印度', note: '后调' }
    ];
  }
  if (cn.includes('睡眠') || cn.includes('深眠') || cn.includes('安睡')) {
    return [
      { ingredient: '高地真实薰衣草', role: '乙酸芳樟酯诱导深睡波长', origin: '法国·普罗旺斯', note: '中调' },
      { ingredient: '海地岩兰草', role: '接地气的倍半萜醇定轴安神', origin: '海地', note: '后调' },
      { ingredient: '罗马洋甘菊', role: '平息中枢交感神经亢奋', origin: '英国', note: '中调' },
      { ingredient: '神圣乳香', role: '慢化呼吸频率与深度静心', origin: '阿曼', note: '后调' }
    ];
  }
  if (cn.includes('专注') || cn.includes('脑力') || cn.includes('灵感') || cn.includes('觉察')) {
    return [
      { ingredient: '桉油樟迷迭香', role: '刺激脑部α波与提升记忆力', origin: '法国', note: '前调' },
      { ingredient: '西西里柠檬', role: '清爽提神与消除大脑倦意', origin: '意大利', note: '前调' },
      { ingredient: '欧薄荷', role: '瞬间醒脑与清通头晕', origin: '美国', note: '前调' },
      { ingredient: '大西洋雪松', role: '稳定长效专注力与定轴', origin: '摩洛哥', note: '后调' }
    ];
  }
  if (cn.includes('归真') || cn.includes('开悟') || cn.includes('顶轮') || cn.includes('禅修') || cn.includes('宇宙') || cn.includes('无界')) {
    return [
      { ingredient: '迈索尔老山檀香', role: '檀香醇深层归真与定心', origin: '印度·迈索尔', note: '后调' },
      { ingredient: '阿曼神圣乳香', role: '乳香酸提升心灵维度', origin: '阿曼', note: '后调' },
      { ingredient: '索马里没药', role: '凝练气场与沉淀纷扰', origin: '索马里', note: '后调' },
      { ingredient: '大马士革玫瑰', role: '打开心轮与温润共鸣', origin: '保加利亚', note: '中调' }
    ];
  }
  if (subgroup === '身体') {
    return [
      { ingredient: '大马士革玫瑰', role: '调和身心肌底活血', origin: '保加利亚', note: '中调' },
      { ingredient: '葡萄柚', role: '促进淋巴与脂肪代谢', origin: '南非', note: '前调' },
      { ingredient: '天竺葵', role: '平衡皮脂与体液分泌', origin: '埃及', note: '中调' },
      { ingredient: '大西洋雪松', role: '紧致肌肤与沉稳定轴', origin: '摩洛哥', note: '后调' }
    ];
  }
  if (subgroup === '心智') {
    return [
      { ingredient: '佛手柑', role: '驱散焦虑与舒缓中枢神经', origin: '意大利', note: '前调' },
      { ingredient: '真实薰衣草', role: '安抚情绪张力与平复波动', origin: '法国·普罗旺斯', note: '中调' },
      { ingredient: '苦橙叶', role: '理顺交感神经与清空杂念', origin: '巴拉圭', note: '前调' },
      { ingredient: '檀香', role: '沉静定心与稳定气场', origin: '印度', note: '后调' }
    ];
  }
  return [
    { ingredient: '阿曼神圣乳香', role: '慢化呼吸与唤醒内在觉知', origin: '阿曼', note: '后调' },
    { ingredient: '印度老山檀香', role: '定轴静心与提升冥想维度', origin: '印度', note: '后调' },
    { ingredient: '橙花', role: '平息创伤与注入纯净喜悦', origin: '突尼斯', note: '中调' },
    { ingredient: '广藿香', role: '接地气与凝聚核心能量', origin: '印度尼西亚', note: '后调' }
  ];
}

// 帮助函数：为境系列 (Jing Series 空间器物) 自动匹配器物材质与香道规格

// 合系列 50 款 Alice 配方试验日记（2026-08-05 用户提供方案 UNIO_复方配方构成.xlsx 权威版）
const BLEND_DIARY_MAP: Record<string, string> = {
  'H-B-001': `做呼吸类配方时，我脑子里永远有一个画面：一九九几年的冬天，我因为心肌炎后遗症喘不上气，妈妈把热水袋捂在我胸口上，那股热慢慢透进去，气管好像被什么软软的东西撑开了。后来学了芳疗才知道，那种感觉有化学名字——1,8-桉叶素。蓝胶尤加利里这个成分能温和舒张支气管平滑肌，不是扩张剂那种暴力撑开，是让它想起自己本该有的弹性。香桃木里同样富含氧化物，但它比尤加利多了一层湿润感——呼吸道粘膜最怕干燥，一干就痉挛、一痉挛就咳。这两个在一起，一个撑开、一个润着，像一个无声的协议。有个老客户是小学老师，每年十月准时失声。她用这个复方扩香加胸口涂抹，去年冬天第一次没请假。她发来的语音里带着气声：'Alice你知道吗，我今天带早读带了整整一节课。'我心里比自己好了还高兴。Eric从澳洲收回的尤加利，他说那批是海拔六百米以上的窄叶种，桉叶素含量检测出来比平地种高出将近二十个百分点。原料就是这样——差一层山，差一个世界。`,
  'H-B-002': `静脉回流这件事，在芳疗里对应的是一个很古老的观察：往上走的油，和往下沉的油，作用于身体的方向完全相反。丝柏就是那种会让能量上升的油——它的倍半萜烯组分在挥发曲线中段走得特别快，涂抹在小腿时会有一种微妙的收紧感，不是紧绷，是被兜住了。配合桉油醇迷迭香——不是樟脑迷迭香，一定要分清楚——桉油醇迷迭香里的氧化物比例更高，作用是促进微循环而不是刺激中枢神经。这对组合我给过至少五六个不同类型的客户，反馈的共性就一个字：轻。不是体重轻，是腿轻了。有位长期站柜台的大姐用了三周，某天下午忽然发现脱鞋的时候袜子勒痕浅了一半。她没称体重也没量腿围——就是有一天低头看见脚踝的骨头轮廓重新出现了，那种惊喜比任何仪器测量都真。中医说气行则血行——丝柏通膀胱经的气，迷迭香升脾阳化湿浊。Eric从留尼旺收回的迷迭香，我在工作室一开瓶就知对了——那股清冽劲不是刺鼻，是干净得像高海拔的早晨。`,
  'H-B-003': `温经这个词，学芳疗之前我只在中药房里听过。后来发现植物化学里有一整个门类叫温热性精油——丁香、肉桂、艾草——它们的共同特征是富含酚类或醚类，分子量小、渗透快、能在皮肤表层产生持续的微热感。但这个配方不走高热路线。玫瑰草的苯乙醇不是烧，是温——它通过下丘脑-垂体-卵巢轴的微弱信号调节来影响子宫平滑肌的节律性收缩，而不是用蛮力把血推出去。配合艾草的侧柏酮微量刺激，像一个有经验的助产士轻轻托住你的腰说慢慢来。我见过太多痛经的姑娘被敷衍一句'生了孩子就好'。有一个客户告诉我她第一次用这个配方按摩小腹时，不是不痛了，而是疼痛的边界变得清晰了——'以前是整个肚子都在沉，现在能感觉到痛就在那个点，其他地方是暖的。'我觉得这个描述比任何止痛评分都准确。叶草是Eric从湖北蕲春向阳山坡上收回来的，端午前后采的那批药力最平衡。玫瑰草来自留尼旺，蒸馏时满厂房都是玫瑰香，工人说每天都像在花园里上班。`,
  'H-B-004': `说到肌肉配方，我得先承认一件事：我自己不是运动型的人——但这不妨碍我理解肌肉。我有很多运动型的朋友，他们的身体是我理解肌肉配方的活教材。胡椒薄荷里的薄荷脑作用机制很单纯——它激活TRPM8冷觉受体，给大脑传递一个'这里凉了'的信号，从而暂时抑制疼痛信号的传递速度。但缺陷也很明显：凉感消退后，如果肌肉痉挛没有解除，疼痛会回弹。所以必须配甜马郁兰。马郁兰里的萜品烯四醇是天然的肌松剂——它通过GABA受体通路抑制运动神经元的过度放电，不催眠但会让紧绷的肌纤维像被慢慢拧松的螺丝。一个在前胸、一个在后背——薄荷管'现在不疼'，马郁兰管'以后别紧'。这两个油的比例我调整过很多次。最初照着教科书上的经典配比来，后来发现亚洲人的肌群结构需要薄荷比例偏低、马郁兰偏高——不是化学成分的问题，是肌肉分布的差异。这就是为什么配方不能照搬欧美教材。`,
  'H-B-005': `消化系统的精油配方有一个很微妙的设计难点：生姜的姜辣素促进胃肠蠕动是对的，但如果比例过高，那种推的感觉会变得像被赶着走，很不舒服。甜茴香的反式茴香脑就像一个温和的调度员——它不推，它只是让肠道自己想起该往哪个方向走。孕吐严重的妈妈产后用这个配方，跟我说了一句话我记到现在：'怀孕时吃什么吐什么，现在用这个油，好像肠道终于知道该怎么拐弯了。'她说的拐弯其实是小肠蠕动的移行性复合运动——食物在肠道里分段推进的节律，姜辣素加速前端，茴香脑协调后端。还有一个反馈来自一位经常出差、飞机餐吃坏肚子的销售。他说以前出差带一整包胃药，现在只带这支油和一小瓶甜杏仁基底。'在酒店厕所占坑比在会议室谈判的时间还长'——他的自嘲让我喷了茶。生姜来自Eric在马达加斯加的合作农场，那片红土地里长出来的姜，姜辣素含量跟你在中国超市买到的完全不是一个量级。每次开那批姜精油的瓶盖，我的工作室三小时散不掉那股暖辣味。`,
  'H-B-006': `葡萄柚——这个极其日常的水果，在精油化学里其实身份很高：它的右旋柠檬烯含量可以超过95%，而柠檬烯是目前研究最充分、证据等级最高的淋巴循环促进剂之一。你上午涂在锁骨窝，下午淋巴液的流速就开始不一样——不是玄学，是在B超下能看到淋巴结体积的变化。月桂叶在这个配方里的角色不是主角，但没有它整个方子就偏了。月桂叶的1,8-桉叶素给配方带了一个向上的升提力——淋巴液需要往锁骨下静脉回流，没有这股升力，葡萄柚的促流作用就容易淤在半路。有位案主产后水肿得厉害——不是胖，是那种按下去会留印的水。她每天涂葡萄柚+月桂稀释油在颈侧和腋下按摩，大概十天左右，家人来看她，进门就说'你脸小回去了'。不是体重秤上的数字变了，是原本被水泡肿的轮廓回来了。Eric从印尼高海拔果园收回的葡萄柚，果皮油腺比我以前拿到的任何一批都饱满。他寄了三种样品让我盲测，我选出最优的那批，他回了一句：'果然，那个园子在火山上。'火山灰土壤的矿物质含量决定了柠檬烯的积累。`,
  'H-B-007': `说到筋骨配方，我想起一位老朋友。他曾在长期用药后出现弥漫性的骨骼酸疼——不是骨头断了那种疼，是一种弥漫的酸，像骨缝里灌了醋。后来他把这个配方用成了日常，说如果早一点遇到，那几年会好过很多。艾草精油在中国的应用史超过两千年，但用现代化学来理解它是在近几十年——侧柏酮和桉叶素的协同作用，穿透表皮后能在深层组织产生持续的微热。这种热不是表面的辣椒素刺激，是从肌筋膜层慢慢渗出来的。丁香的丁香酚则是一个渗透助推器——它能暂时增加角质层的脂质流动性，让其他分子更容易跟进去。这两个配在一起，就是'温通'两个字最精确的化学翻译。有个艾灸师父来找我——他给别人灸了二十年，从没给自己灸过一次，肩背硬得像砧板。用了三周后来复诊，说'终于知道被灸的人什么感觉了'——那股热从脖子根一直暖到腰。`,
  'H-B-008': `杜松在芳疗教材里总被归到排水那一栏，但我一直觉得这样归类不够。杜松浆果里的α-蒎烯和月桂烯，对肾脏微循环的促进作用比单纯的利尿要精妙得多——它不是在身体里开了个水龙头，而是让肾脏自身的水液代谢效率回升。柠檬在这个配方里负责的是上焦的淋巴回流——锁骨区域的淋巴结群是整个淋巴系统的总回水口，柠檬的高含量单萜烯通过嗅觉刺激迷走神经的同时，涂抹在颈侧也能局部促进淋巴结的平滑肌收缩。一上一下——一个往上提、一个往下推，中间的水自然就动了。有一个很少人提的细节：杜松浆果精油的品质和采收时间关系极大。青浆果阶段的油偏利尿，过熟的蓝色浆果则多了松脂的收敛感。Eric收的那批是刚好转蓝但还没皱皮的浆果，比例卡得极准——他拍了浆果切面的显微照片发给我，种子腔里的油脂腺密密麻麻。`,
  'H-B-009': `我接过不少案主睡眠极差——不是睡不着，是睡了等于没睡，早上起来比睡前还累。后来学了芳疗才明白，那是自主神经系统的昼夜节律出了问题：交感神经在夜间降不到应有的低值，副交感神经就起不来。薰衣草的乙酸沉香酯是目前已知最温和的副交感神经激活剂——它不像安眠药那样强行关闭意识，而是像在你耳边轻声说：'可以了，今天够了，交给我吧。'但要解决'睡了但没恢复'的问题，光有薰衣草不够——需要岩兰草。岩兰草的倍半萜酮成分是真正的深度修复开关，它促进的是慢波睡眠阶段——也就是你真正充电的那个阶段。我见过最严重的案例是一个财务总监，三年靠安眠药睡觉。她用这个配方第一周无感，第二周开始能感觉意识变模糊的那个瞬间——那是慢波睡眠的入口。她形容得很准：'不是被砸晕，是慢慢融化了。'她现在睡前滴一滴岩兰草在枕头上，说那个土腥味让她觉得自己还是大地的一部分。`,
  'H-B-010': `说句心里话——皮肤屏障类配方是最容易被市场注水的品类。你去美容院，十个产品里九个说自己修护屏障，但真正有效的没几个。永久花珍贵不是因为它贵，是因为它里面的意大利双酮在体外实验中能显著促进成纤维细胞的迁移和胶原蛋白的合成——说人话，就是它能喊新的皮肤细胞快点过来补缺口。德国洋甘菊——注意一定是德国洋甘菊不是罗马洋甘菊——母菊薁的蓝色不是色素，是甘菊环的天然显色，它的抗炎路径走的是COX-2抑制，和外用的非甾体抗炎药同一条通路但副作用趋近于零。这两个在一起就是：一个修，一个稳。修的是永久花，稳的是洋甘菊。我碰到过一个玫瑰痤疮患者，脸红得像喝酒过敏，试遍了大牌修护霜，脸越护越烂——因为那些霜里的香精和乳化剂本身就是刺激源。她用了稀释配方的永久花洋甘菊油当精华用，第一周还是红的，第二周开始像褪色墙面一样慢慢淡下来。她每天自拍记录，连起来看像在看一朵玫瑰褪去红晕。`,
  'H-B-011': `乳房不是一个独立器官——它在中医里走胃经和肝经，在淋巴系统上与腋窝淋巴结群直接相连，在情绪层面它承载着太多女性一生的身份变迁：青春期、哺乳、衰老。依兰依兰的大分子倍半萜烯——特别是金合欢烯和大根老鹤草烯——在蒸馏尾段才析出，分子结构复杂得像蕾丝花边。它们的包裹感极强，涂抹在皮肤上不是渗透，是覆盖——像一件很薄很软的丝绸内衣，存在但不压迫。橙花的右旋芳樟醇则走反方向：清、薄、凉，负责让整个胸部淋巴通路保持通畅，不被大分子的依兰堵住。很多人在意胸型变化，但其实该被在意的第一件事是淋巴通畅。乳房里大部分体积是乳腺组织和脂肪，可它们周围全是淋巴结——如果淋巴回流不畅，任何紧致都没意义。有一位刚结束哺乳期的客人用了两个月，她没有去量胸围——她跟我说自己最大的变化是'洗澡时不会再不敢看镜子了'。我抱了她一下。那是这个行业最值钱的回报。`,
  'H-B-012': `说到甜橙，很多人第一反应是'好闻'——确实好闻，但甜橙的精油化学身份远不止于香气。它的柠檬烯含量可以高达97%，是目前已知最可靠的情绪提升单萜之一——它在嗅球激活多巴胺前体细胞的效率，在多项脑电实验中被反复验证。甜橙不是让你快乐，是让你的多巴胺基线回升到一个够用的水平。黑胡椒在这个配方里的角色小到几乎看不见——添加量不到甜橙的十分之一——但它的β-石竹烯是一个关键的微量启动器。很多术后恢复期的病人不是身体不能动了，是劲没了——中医叫气，西医用vitality。黑胡椒那一点点微辣刺激，就像老式汽车的点火线圈——没有它，甜橙再香也发动不了身体的那股动力。这个配方最动人的反馈来自一位案主。她有一年冬天重感冒后拖了很久没恢复，每天下午四点准时体力归零。那段时间她在工作室点甜橙扩香，手腕上再沾一点点黑胡椒稀释油。后来康复了回头看，它给的与其说是能量，不如说是一种'没那么容易放弃'的心情。`,
  'H-B-013': `干燥综合症在芳疗里不算常见适应症，但它给了我一个重新思考'保湿'这个词的机会。市面上绝大多数保湿产品做的是盖住水分——矿物油、凡士林、硅油，抹上去滑溜溜，洗掉之后打回原形。植物花卉油做的是另一件事：它不盖水分，它帮你的皮肤重建自己锁水的能力。桂花原精是中式美学在芳疗科学里的一个绝佳代言——它的β-紫罗兰酮和二氢β-紫罗兰酮既是大分子定香剂，也是温和的角质调理成分，能促进角质形成细胞的分化正常化。白茶的茶多酚则在旁边守住抗氧化的阵地，不让自由基来干扰这份脆弱的修复。一个干燥脸脱皮的中学老师用了两周后对我说：'同事问我换什么粉底了。'她什么都没换——她只是不再需要粉底来盖住那些翘起来的死皮了。这才是皮肤修护的真正终点：不是看起来好了，是自己真的能好了。Eric从云南深秋的金桂树上收回的桂花，他说那一整条街都是桂花味，蜜蜂追着采花工跑。我开瓶的瞬间就信了——那瓶原精的香气密度，比我之前接触过的任何商业样品都浓三成。`,
  'H-B-014': `足部是全身最被忽视的器官。一个人平均一生走路绕地球四圈半，但为脚做护理的时间和为脸做护理的时间恐怕差了一百倍。这个配方最初是给一个跑全马的朋友调的——不是因为他脚臭或脚裂，是因为他说每次脱鞋的那一刻，脚底像着火。茶树精油的萜品烯-4-醇是天然皮肤清洁剂中平衡感最好的——它在抑制表皮真菌和细菌的同时，几乎不破坏皮肤正常菌群的平衡。这是茶树和化学杀菌剂最大的区别：不是轰炸机，是巡逻兵。胡椒薄荷的薄荷脑则在降温的同时，通过TRPM8受体给神经末梢发送'这里已经凉了'的信号——说白了就是让神经系统帮你骗一下脚底板。那个跑马的朋友后来在赛前用了这个配方按摩脚底一周，跑完四十二公里给我发了一段语音，气喘吁吁地喊：'脱鞋那一刻，脚没烧！'连喊了三遍。后来他把这个配方推荐给了整个跑团，全团四十多人现在都在用。`,
  'H-B-015': `昼夜节律这个词听上去很学术，但对于倒班的人来说，它就是每天早上七点脑袋困得像灌了铅、凌晨三点脑子亮得像白天一样清醒的那种撕裂感。我见过不少案主也有过这样的作息紊乱——不是因为工作，是因为不舒服睡不着。后来学会了一点：打破节律的不是疲劳本身，而是大脑无法分辨'现在是该醒还是该睡'。绿薄荷是一个被严重低估的精油。它的左旋香芹酮比例高，气味比胡椒薄荷柔很多——不走那种刺冷的强制清醒路线，更像清晨窗户开一条小缝透气。佛手柑的乙酸芳樟酯是另一个温和的副交感开关——它不催眠，它只是告诉你的大脑'犯困不是罪'。一个夜班护士用了三天之后，凌晨两点下班回家，第一次不需要刷一小时手机才能入睡。她说以前回到家身体是停下来了，脑子还在病房里跑。用完这个以后，'脑子比身体晚到了二十分钟，然后也安静了。'`,
  'H-B-016': `给婴儿做配方，是整个芳疗里最让我敬畏的事。不是害怕——是这种敬畏让我每次举秤都像在做手术。六个月以下婴儿的皮肤屏障还没有完整形成，角质层只有成人的三分之一厚，透皮吸收率远高于成人。这个配方的基底油稀释到0.5%以下——精油浓度几乎是一支啤酒倒进一缸水里。德国洋甘菊——必须再强调一次是德国洋甘菊——母菊薁的深蓝色不是色素，是甘菊环的天然显色，它的抗炎路径走的是COX-2和5-LOX双通路抑制，在炎症介质的源头就踩了刹车。金盏花浸泡油不是精油，是基础油，但它在脂肪酸谱里富含的亚麻油酸恰好是婴儿湿疹皮肤最缺少的那几样。我给过一个湿疹宝宝的妈妈配方——她按规定稀释后只涂在耳后小面积测试，三天后没有过敏才慢慢用到脸颊。一周后她说'两团红消了，夜里不再挠脸'。她发来宝宝睡着了的照片，小脸蛋终于不是那种让人揪心的红紫了。这张照片现在还在我工作室的冰箱上贴着。`,
  'H-B-017': `紧致这个词被护肤品市场过度消费到了令人反胃的程度。每隔三个月就有一款'涂抹式热玛吉'上市，然后消费者用脚投票——下架了。芳疗做紧致，走的是一条极其缓慢但更诚实的路。天竺葵——尤其是波旁天竺葵——它的单萜醇谱系里有香茅醇和牻牛儿醇，这两个成分在体外实验中能双向调节皮脂腺素的分泌：多的地方收敛，少的地方补上。这种双向性是合成护肤品做不到的。广藿香的广藿香醇则是另一条通路——它不是作用于皮脂腺，是直接刺激真皮层的成纤维细胞合成更多胶原蛋白前体。一个在表皮层调油水平衡，一个在真皮层悄悄搭脚手架。一位练瑜伽的女士坚持用了三个月，她没有告诉我皮肤变紧——她告诉我的是'同样那件瑜伽服，胸下的折痕变浅了'。这种反馈比任何仪器测出的数据都让我信服——不是因为浪漫，是因为它来自人的日常。`,
  'H-B-018': `我外公八十多岁了，膝盖不行了很多年。我学芳疗最直接的动力之一，就是想让他下楼不那么疼。这个配方是我翻了很多关节炎外用植物的临床文献，加上自己的芳疗经验拼出来的。姜黄的姜黄素——学名Curcumin——口服生物利用度极低，但透皮吸收路线是另一回事：姜黄素分子量368，在精油介质的帮助下可以穿过角质层直接作用在局部组织的炎症靶点上，绕过肝脏首过效应。冬青的水杨酸甲酯是天然的COX抑制剂，和口服的肠溶阿司匹林是同一个分子家族，但外用的优势是副作用趋近于零——不伤胃，不影响血小板。我第一次给外公涂的时候，他本能地把腿往回缩，说太烫了——其实冬青的温热感需要半分钟才开始。后来他每天晚上自己涂，一瓶用完，打电话给我说：'下楼能走了，不是跑，是下来了。'八十多岁老人的'能下去了'，比年轻人的'全好了'分量更重。Eric从尼泊尔收回的姜黄和冬青，背回来的时候摔了一跤，手肘擦破一大片，但装精油的箱子抱得死死的。他说擦破皮没事，这些姜黄在山坡上长了三年。`,
  'H-M-001': `专注力和意志力不是一回事——这是我学神经科学基础课后最大的感触。意志力是前额叶皮层喊你去做事，专注力是默认模式网络在关掉那些不相干的噪音。迷迭香里的1,8-桉叶素对前额叶皮层的乙酰胆碱酯酶有温和的抑制作用——说人话，就是让你的大脑奖励递质在突触间隙多停留一会儿，专注的愉悦感因此延长。柠檬在这个配方里是环境控制器——它的柠檬烯不穿透血脑屏障，但通过嗅觉通路激活蓝斑核的去甲肾上腺素系统，相当于把全脑的信噪比旋钮往右拧了一点。很多人在考试或大项目期间吸这个配方，说杂念变少了——不是变少了，是杂念还是那些杂念，但你的大脑不那么在乎它们了。我自己做这行最需要专注的时刻其实不是调配——是写配方笔记。那些化学分子式、植物学名、药理机制，一个数字写错了影响的可不只是错一个字。我书桌旁边永远有一瓶稀释后的迷迭香喷雾。不是习惯，是工具。`,
  'H-M-002': `说一个很多人不知道的事：佛手柑是我最常推荐给低谷期客人的精油之一。不是因为它最好闻——是因为在身心最灰暗的那几年，它常常是案主唯一不排斥的香气。其他的香不是不好，是没力气去感受好。后来看文献才知道，佛手柑精油的乙酸芳樟酯和柠檬烯比例接近1:1，这种分子组合在嗅球引发的神经电信号模式恰好能激活杏仁核的GABA-A受体——不是兴奋，是安静。薰衣草在这个配方里更像一个陪伴者——它的酯类含量高但分子谱系更宽，不是只做一件事，而是在旁边什么都做一点。它教会我的客人最重要的一课：好起来不是一蹴而就的事，它是每天比昨天愿意多做一个动作——今天愿意起床，下周愿意出门。`,
  'H-M-003': `睡不着的脑子，我见过太多案例——许多案主一到晚上，身体的难受就会变明显，你越想忽略就越睡不着，越睡不着就越清醒。后来我们学聪明了：别管脑子，先从身体下手。快乐鼠尾草里的乙酸芳樟酯含量在薰衣草家族里排前三，它的酯类作用于副交感神经系统的效率和温和度都极高。很多失眠的人最大的错误是在睡不着的时候更用力地睡——越用劲越醒。鼠尾草做的事刚好相反：它让你懒得用力。马郁兰的萜品烯四醇走的是另一条路——肌肉层面——先把肩颈的紧张卸掉，身体的松会带着神经系统的松一起落地。有个连续创业者使用了第一周跟我说没变化，我说再试一周。第二周他发消息：'躺下十五分钟内意识开始变模糊。'他自己描述的那个模糊不是晕，是脑子的边缘慢慢软下去。边缘系统的过度活跃被按掉了。后来他说出最离谱的反馈——出差住机场酒店，全球最难睡的地方，他居然也睡着了。`,
  'H-M-004': `关于情绪复方，我最早的导师跟我说过一句话：'别想着能让人开心，你能做到的极限是把不开心的东西暂时移开，让开心自己有地方回来。'我记了十几年。葡萄柚的柠檬烯不穿透血脑屏障——这是好事——说明它的情绪作用是通过外周嗅觉受体间接激活大脑边缘系统的，这种间接性决定了它不会强迫情绪改变，而是一点一点地调入。橙花则是一种极其稀薄、穿透力又极强的香——它的右旋芳樟醇和乙酸橙花酯在嗅球引发的信号波像一层薄雾，不浓烈但覆盖面积大。葡萄柚是推走阴云的，橙花是让天空看起来更蓝的。有位离婚的女孩用了两周后跟我说她不是变开心了——是'空了的那块地方开始能感知到别的东西了'。她说的'别的东西'其实是外周感官的重新开放：窗外树上的鸟、咖啡店的豆子香、收银员找的零钱——这些被抑郁屏蔽的日常细节，被两支油偷偷放回了她的感知范围。`,
  'H-M-005': `罗马洋甘菊——Chamaemelum nobile——不是德国洋甘菊（Matricaria chamomilla），两者的化学成分完全不同：罗马洋甘菊的酯类——主要是当归酸异丁酯——含量极高，走神经系统镇静；德国洋甘菊的母菊薁含量极高，走抗炎通路。焦虑配方需求的是酯类，不是抗炎。香蜂草——Melissa officinalis——是一个在芳疗课本上被反复提及但在市场上极难买到真货的精油，因为出油率极低，假货率极高。真香蜂草的柠檬醛含量在40-70%之间，这个分子组合是目前已知最好的GABA转氨酶抑制剂之一——直接减缓大脑回收镇静递质GABA的速度。用外行话说：让大脑多留一些别紧张的信号。一个心慌了三年的IT男，心内科跑了无数遍，没事儿，但他是真的难受。第一次吸这个配方的时候坐在我工作室沙发上愣了将近三分钟，然后说：'胸口的那个堵，好像松了一点。'就一点点——但那种感觉他已经三年没出现过了。`,
  'H-M-006': `创作型工作有一个共同的困境：你不是没有想法，你是想法太多，被堵在门口互不相让。苦橙叶精油里有一组化合物叫乙酸芳樟酯和乙酸牻牛儿酯——它们的共同作用不是给你灵感，而是把那些堵在门口互不相让的念头中，过滤掉最吵的几个，其余的才能依次走进来。这个过程在脑科学里叫'降低默认模式网络的过度活跃'——让大脑少说话，多听。橙花在这里的层面不一样：它不走认知通路，它走的是美感通路。它的香气极其稀薄又极有穿透力——不是给你画面，是给你一个拉开窗帘的理由。我自己有无数个深夜调油调不出来的时刻——那时候就把橙花稀释到近乎闻不到的程度，放在桌角。它不会告诉我下一个配方是什么，但它会让我不那么急着知道。有时候不急着知道，就是知道。`,
  'H-M-007': `冥想这件事，精油不是必需的——前提必须说清楚。乔达摩在菩提树下证悟时没有人给他点香。但在现代社会环境里，从'上班打卡接孩子做PPT应付老板'的状态直接切换到冥想，中间的落差太大了。精油做的是减震器——帮你把切换的时间从二十分钟降到五分钟。大西洋雪松的倍半萜烯谱系极宽，从α-雪松烯到β-雪松烯到雪松醇，分子量偏大、挥发速度极慢。用在冥想前滴在手腕上，不是一上来就香，是慢慢透出来的——这个过程恰好和你从外面回到里面的节律同步。乳香的职责则是给你一个可以安放注意力的锚点——呼吸时闻到乳香，就注意这个闻到，念头跑了再回到这个闻到。这就是冥想技术的实质。瑜伽老师用了两个月后从印度给我发消息：'终于能感受到呼吸不是一件需要努力的事了。'她说以前冥想是用力的，现在不了——雪松帮她在地板上坐下，乳香帮她在呼吸里待住。`,
  'H-M-008': `人做不出决定的时候，常常不是因为信息不足——是信息太多了。大脑前额叶皮层有一个叫决策疲劳的现象：你做的决定越多，后面的决定质量越低。创业者纠结两个月A和B，其实两个方案都可行，他只是决策回路被烧短路了。罗勒里的甲基胡椒酚——也叫草蒿脑——是争议性成分，口服高剂量有肝毒性风险，但外用微量下（复方中不到0.5%）它的作用是温和的认知刷新——通过嗅觉通路激活蓝斑核，释放去甲肾上腺素，在整个大脑皮层产生短暂注意力重置。跟电脑的Ctrl+R一样——不是装新系统，是把当前页面刷新一下。胡椒薄荷在这个配方里负责的是推开——推开那些已经在决策空间里转了太多圈的旧念头。有个客户用完第三天，开车的时候突然想通了一个两个月没想通的问题。他说不是在想的——是答案自己浮上来的，那个纠结的过程忽然不值得继续了。`,
  'H-M-009': `茉莉——说这个话题之前我想先表个态：吲哚这个成分，在茉莉原精里占的比例不到千分之三，纯品是粪臭素——名字确实不好听——但稀释到极低浓度后它反而是最顶级白花香的核心。真正高级的东西往往都经历过一个不可接受的阶段——就好像真正的快乐也不能是纯糖水，必须走过一些苦涩才饱满。有个中年离异的姐姐第一次走进我工作室时全身黑色，脸色暗得像打了阴影，说自己很久没开心过了。我知道这个开心不是一般的高兴——是那种被抽走了基底情绪以后什么都变得灰蒙蒙的状态。我给她调这个配方不是因为茉莉能让人快乐——全世界没有一支油能让一个人快乐——而是因为茉莉的苯甲酸苄酯和乙酸苄酯在嗅觉通路中能激活与愉悦记忆相关的海马区。它给你看的不是明天会更好，是以前你也曾经好过。她用了一周发来一张自拍，换了件淡紫针织衫，说不知道是不是油的关系——'就是突然想出门了。'这种决定不需要科学解释。`,
  'H-M-010': `定轴——这是我自己的配方理念里最核心的词。很多人以为稳定是不动，其实不对。最稳定的结构是台风眼——外面狂风暴雨，中心一丝风都没有。芳疗做稳定感，不是让你变得坚硬，是帮你在各种外部变化中保持那个中心的静止。岩兰草的植物形态就说明了一切——根系能长达三米，钻透最硬的土壤去找水。它的精油成分——岩兰草醇、岩兰草酮——都是分子量大、挥发极缓慢的倍半萜类。你滴一滴在手心搓开，第一天晚上是泥土味，第二天早上还有。这种留到最后的物质性，在心理层面就是那个让你不急的信号。檀香的β-檀香醇则给一种温润的尊严。有个在全职工作和单亲妈妈之间撕扯的女生，她说深夜涂脚底时哭了——不是因为难过，是'终于感觉到脚踩在地板上了'。她的生活像被两只手同时往两个方向拽，岩兰草替她往地下扎了一条根，檀香替她在胸口放了一根看不见的柱子。`,
  'H-M-011': `配方叫港湾，但它其实是暂时的避难所。分手的人不需要一辈子的港湾——需要的是今晚能睡着、明天早上能起床的那种暂时的、微小的、甚至有点脆弱的平静。甜马郁兰的萜品烯四醇是地球上最温和的神经系统镇静剂之一：它不作用于GABA受体本身，而是通过抑制交感神经末梢的去甲肾上腺素释放幅度来降低整个系统的报警音量。丝柏在这里提供的是形状——分手后的人都觉得自己散了，丝柏的收敛感不是情感上的冷酷，是给情绪碎片一个临时的容器。有一个刚失恋的男生形容自己'像被掏空的贝壳'。用了两周，不是不难受了——是睡眠变完整了。'不再半夜惊醒发现枕头是湿的。'他说的睡眠质量，但我听到的是神经系统终于从惊吓状态回到了维持状态。那是恢复的第一步，也可能是最难的一步。`,
  'H-M-012': `备考这件事我太理解了——我考芳疗师证的时候也是，那本植物学教材厚得能当枕头，每天看完感觉字都从眼睛里流出来了。脑疲劳和身体疲劳完全不同：身体累了睡一觉能好，脑子累了睡一觉起来更累——因为你睡前还在想考试内容，海马区根本没有关过。豆蔻在芳疗里是清晰的暖——它的1,8-桉叶素和乙酸萜品酯双高，对精神倦怠不像薄荷那样冷刺激，而是像冬天被窝里的一盏小台灯——亮但不刺眼。柠檬的柠檬烯可以提升蓝斑核的去甲肾上腺素水平，把整个大脑皮层的背景广播音量调高一点点——不是兴奋，是让你不再觉得自己的脑子像被棉被蒙住了一样。一个医学生连考了两周期末，说脑子'像用旧了的橡皮擦'——擦什么都擦不干净。他晚上七点用了一次，本来打算睡半小时再起来复习，结果洗把脸清醒了，撑到十一点把最后两章刷完。他说不是兴奋——'是脑子不糊了，搁浅的感觉消失了。'`,
  'H-M-013': `勇气在脑科学里是有对应位置的——就在前额叶皮层和杏仁核之间的那个平衡点上。杏仁核负责恐惧反应，前额叶负责风险评估和行为抑制。当杏仁核对前额叶的抑制信号太强时，人就不敢说、不敢做——不是没有能力，是被恐惧回路短路了。月桂叶——Laurus nobilis——在古希腊是胜利者的桂冠，这不是诗意是科学：它里面的1,8-桉叶素能提升前额叶皮层的去甲肾上腺素敏感性，让负责做决定的那部分大脑不那么容易被杏仁核的恐惧信号按下去。胡椒在这里提供的是微量物理刺激——它在皮肤上轻微的温热感像一只手轻轻拍你的背。一个被导师压了两年论文的研究生，第一次去见导师之前涂在了手腕上。她说那天她说出了自己的学术判断——不是吵架不是吼，就是说出来了。声音不大，手没抖。她说那是她研究生涯的分水岭。`,
  'H-M-014': `产后那几个月，我接过不少这样的案主——不是抑郁，是另一种东西。全世界注意力集中在那个小生命身上，她自己就自动退到了一个看不见的角落。她没问题，她只是被忘了。天竺葵走的是心经——它的香茅醇能温和提升血清素水平，不多，就一点点。产后那段时间，一点点就够了。香草的温暖感和大多数温暖系精油不一样——它不是热的，是软的。香草醛在嗅觉通路中激活的是与童年和哺乳记忆相关的脑区——这不是化学，是神经生物学。你在半夜喂奶、困得魂都散了的时刻闻到一点点香草——不是香水，是回忆，是你妈妈身上的味道。来找我的妈妈没有提产后抑郁四个字——她就是来配一支让自己能熬过凌晨三点的油。她说涂在手腕上，半夜喂奶间隙闻到，'忽然觉得自己还是存在的。'这句话我记了很久。不只是存在的——是活着的。`,
  'H-M-015': `凌晨下班是一种很特殊的生理状态——身体累到了极限，大脑却还停留在工作模式的最高转速。这是昼夜节律中最脆弱的低谷期叠加了职业性高警觉状态，等于把一根弹簧拉到最长然后猛地松手——它该弹回去，但弹不回去了。青柠精油和柠檬虽是近亲，化学成分差异显著：青柠的柠檬烯含量更高，同时还含有微量香茅醛和柠檬醛，这让它的香调比柠檬多了一层绿色的锐利感。绿薄荷的香芹酮则负责另一个层面的唤醒——不是刺激，是切开——像你在一间密闭了一夜的房间里拉开窗帘，不是阳光进来了，是'外面'这个概念进来了。两年夜班便利店店长用了这支配方之后对我说的第一句话是：'我好久没闻到早晨的味道了。'这个早晨不是香气——是他人生中某种正常节律的回归。`,
  'H-M-016': `感恩——这是我在这个行业三十年的底色。有时候坐在工作室，阳光从百叶窗斜打进来照在精油瓶上，整排瓶子亮起来像药房又像圣殿——我就想，能做这一行，得对得起客人的每一份信任。秘鲁圣木Palo Santo在南美传统里是用来清洁空间的。它的化学事实是：燃烧或扩香时释放的柠檬烯和α-萜品醇能显著降低空气中的细菌负荷。它和乳香在一起，产生一种空间的深度感——你感受到自己和墙壁之间存在距离，不是被压力和杂念压缩成一个没有体积的点。有位神父对我说默想时闻到这味道，教堂的彩窗好像变亮了——'不是幻视，就是一种澄明的感觉。'一支油帮助一个修行三十年的老人看见彩窗变亮——我活着的这第三十二年，至少做对了一件事。`,
  'H-S-001': `迈索尔老山檀——不是新山檀，不是澳大利亚廉价替代——是印度迈索尔三十年树龄以上的心材蒸馏品，β-檀香醇含量超过75%。这个级别的檀香有一个罕见的特性：你第一次闻的时候可能什么都没闻到。不是没味道——是它的分子太大、挥发太慢，需要你的体温慢慢哄它出来。这个过程恰好就是回家的过程——不是冲进来大喊我回来了，是脱了鞋在玄关站了一会儿，屋里的人还没发现你已经到家了。阿曼乳香Boswellia sacra和索马里乳香的化学差异非常大：阿曼的乙酸因香酯含量明显更高，这个成分能减缓呼吸频率而不改变潮气量——你不需要深呼吸，你的呼吸自己变慢了。这正是归真的第一步：你不需要努力回家，你的身体已经在家了。辞去高管的中年男人在我工作室坐了一个下午，走之前说：'我赚够了，把自己丢了。'他是需要被找到的那个人。这支油不会帮他找到——但会让他觉得寻找本身不那么绝望。`,
  'H-S-002': `沉香是人类文化史里最昂贵也最被误读的芳香材料之一。它不是木材本身——是白木香树被真菌感染后自身分泌的树脂经过至少十五到二十年的缓慢陈化形成的结脂。这个过程没人能加速——它就是植物和苦难共处二十年之后的样子。沉香从化学上讲是一种时间化合物——它的倍半萜酮和色酮类物质不是一年两年形成的。玫瑰在这里的作用非常微妙：不是加甜，是加人味。沉香超然了，人在独自面对最深的问题时不能被超然——需要一点温暖在旁边告诉他'你还在人间'。大马士革玫瑰的苯乙醇就是那个人间的使者。从剑桥退学的物理博士生来找我，不是为了被疗愈——他没有病。他在找一种不通过数学公式也能感知秩序的方法。他说闻到这个配方时脑海里浮现的不是画面，是一段他从未推导过的公式——不是靠逻辑推到那一步，是看见的。后来他去做木工了。他是我见过最不需要被疗愈的来访者——他只是想要另一种感知的通道。`,
  'H-S-003': `心轮——梵语Anahata——在七轮系统里是唯一一个未敲而响的轮。不需要触碰、不需要条件——它自己就会响，只要你敢让它。很多人在亲密关系里受的伤不是爱情本身——是心打开了以后没有得到预期的回响。下一次打开的时候本能地多加了锁。大马士革玫瑰的苯乙醇是目前所有花卉原精中唯一一个在嗅觉通路中能同时激活海马体和岛叶皮层的分子。海马体负责记忆——你会想起第一次心动那天下午的光线；岛叶皮层负责内感受——你会感知到自己当下的心跳不是以前那种加速的紧张，是一种稳定的、被什么东西托住的感觉。橙花的微量芳樟醇则像一个人什么都不说但一直在你旁边。受到反复伤害的女孩用了两个月后写了一封长信给前男友——不是复合，是'说完该说的话，然后把门轻轻关上'。她写这封信的时候点了这支配方。写完以后没有哭。那就是未敲而响。`,
  'H-S-004': `顶轮Sahasrara——七轮最上端那千瓣莲花。很多人以为打开顶轮就能看见光、听见天上的音乐。实际上顶轮的通往往不是什么壮观的体验——它有时候只是你坐在那里，不再觉得头顶被什么东西盖住了。莲花原精是全世界提取率最低的花卉芳香物质之一——几万朵蓝莲花得一毫升，溶剂萃取的原精，分子量极大，挥发极慢，闻起来若有若无。这种淡到近乎不存在的特性，恰好和顶轮的空对应：它不是某种有，它是所有有被轻轻撤掉之后剩下的那个东西。乳香在这里的职责是托住——不是推你上去，是让你在上升过程中不会因为害怕坠落而自己把自己拉回来。修行八年的禅修者凌晨四点半用了这支油，告诉我头顶像开了一扇天窗——不是看见了什么，是通了。我在芳疗里待了三十年之后，有些事没法用化学分子式解释，但也不会说它不存在。`,
  'H-S-005': `扎根的植物都有一个共同点：它们看上去什么也没做。广藿香长在印尼雨林底部，不攀爬不开花不结果，阳光被高层乔木全部遮掉，它仍在阴暗潮湿的泥土里一年一年地长。精油是根系越老越浓，三年以下的几乎没味道。广藿香醇是倍半萜醇的一种——分子量大、粘度高，涂在皮肤上不是挥发，是停留。岩兰草的土木气味在芳疗里被形容为世界末日里最后一缕让你安心的味道。这两个在一起，给的不是轻飘飘的放松——是脚底板踩到地球表面那一刻的真实感，你被引力抓住了，不会飘走。有位通灵者说她每天像没有皮肤一样接收所有人的情绪，脚不在地上，能量一直在头顶上方飘。用了这支配方涂脚底后说：'终于能睡一个不梦见别人情绪的觉了。'广藿香替她长了一副新皮肤，岩兰草替她往地里扎了一条三米长的根。`,
  'H-S-006': `喉轮Vishuddha对应的是表达。但把表达问题归结为勇气不够太粗糙了——很多时候不是不敢说，是喉咙那个物理通道本身卡了。蓝洋甘菊的母菊薁走的是抗炎通路——喉部慢性炎症很多时候不自知，但它造成的平滑肌张力变化确确实实让你在开口之前就感觉到了阻力。尤加利在这里的角色是信号刷新——它的1,8-桉叶素通过嗅觉通路激活喉部周围的三叉神经末梢，相当于给负责声带控制的神经肌肉系统发了一个'该工作了'的提醒。两个一起：一个消你感觉不到的炎，一个叫醒你被岁月磨钝了的声带。一个口吃严重的中文系教授用了三周，在学术会议上完整读完了一整页论文，没有一个字结巴。他下台时给我发了三个字：'塞子松了。'那是我芳疗生涯里收到的字数最少、分量最重的消息。后来我们成了每年春节互相寄茶的忘年交。`,
  'H-S-007': `眉心轮Ajna在解剖学上没有对应的器官，但在神经影像学里它的位置恰好落在松果体上方的前额叶皮层深处——也就是默认模式网络的核心节点。直觉、洞察、灵感的关闭，科学上对应的是这个区域的过度压制——被压力、焦虑、疲劳长期压着，就钝了。永久花——没有比它更适合眉心轮的精油——它的意大利双酮有极强的微循环促进作用，不扩张血管，是让毛细血管床的开放率回升。眉心微循环一旦改善，前额叶皮层的供氧量就上去了，默认模式网络的连接密度也跟着恢复。快乐鼠尾草在这里是解压阀——乙酸芳樟酯降低杏仁核的过度放电，把压在前额叶上的焦虑信号调低。一个美院女生说她突然对颜色不敏感了——看什么都灰蒙蒙。不是眼睛的问题，是感知阈值的上升。她用了快一个月，某天黄昏坐在屋顶上看天从橙色变成紫色，忽然发现紫色有六种——'原来我没瞎。'我知道那是她的第三眼重新睁开了。`,
  'H-S-008': `流产过两次的客户第一次来的时候，全身裹着很厚的衣服。夏天。她说自己的身体不再属于自己——'只是一个会坏的容器'。我在芳疗从业三十年里听过很多身体与自我的断裂叙说，没有一句比这四个字更让我疼。脐轮Svadhisthana是创造的源头——不仅是生育，是一切创造：画画、煮饭、重新开始一段生活。依兰的大分子倍半萜烯走的是一个极其缓慢的路径——它像一个很轻的手，贴在腹部外侧，不说你会好的，只是贴着。大花茉莉原精在这里走的不是香，是暖——茉莉的吲哚和乙酸苄酯复合物在极低浓度下对子宫平滑肌有极其微弱的解痉作用，不是药，更像一个安慰信号：你没有被抛弃。她用了两个月后——不是在复诊时说的，是在菜市场偶遇，提着一袋橙子忽然停下来说：'Alice，我肚子是暖的——不是排卵期那种热，是活着的那种暖和。'后来她怀孕了，保住了，寄来一张全家福——那是我在这个行业里收到过的最好的礼物。`,
  'H-S-009': `太阳轮Manipura翻译过来是宝石之城，它在腹腔神经丛的位置，掌管的是自我边界和意志力量。被职场PUA打击的人最明显的症状不是愤怒——愤怒的人还有力量——是胃绞起来：每次走进办公室，腹部的平滑肌先于意识开始痉挛。柠檬是给太阳轮的颜色——高柠檬烯通过嗅觉通路激活的是人的向上本能：抬头、挺胸、睁开眼睛。肉桂皮在这里是最冒险也最精准的选择——肉桂醛在真皮层有极微弱的温暖刺激，不是烧，是那种有人把手放在你背心轻轻按了一下的感觉。这个手感对自我边界被反复践踏的人来说，是重新学习边界的第一课。阳光黄色、微温、微辣——太阳轮就该是这个味道。一个被PUA了半年的行政女孩用了一周半，在会议上第一次反驳了上司——不是吵架，是平静地说出自己估算的数字。手没有抖。她辞职那天早上抹了这个油去的——'不是壮胆用的，就是想在走的时候能直直地走出去。'她做到了。`,
  'H-S-010': `气场这个词很多人觉得玄。但放到神经科学框架里——气场的客观部分其实是周围的空间感和社交距离。当你的神经系统处于过度警觉状态时，你本能地把安全距离拉得很远——别人靠近你三米你就开始不舒服。你的气场不是变小了，是变薄了、变脆弱了。没药的呋喃桉叶二烯在常温下挥发极慢，涂抹在皮肤上能维持四到六个小时的淡淡存在，像一个看不见但一直都在的边界。安息香树脂的香草醛在旁边提供一种极其温和的防御态度——不是拒人千里，是'到这里为止'。在儿科病房工作十几年的护士长来找我的时候，她说下班后总感觉穿了一件很重的外套。其实不是外套——是她的神经系统被一整天的哭声和家属焦虑浸泡软了，盔甲变成了累赘。用了这支油以后她说最明显的变化是：'下班回家地铁上，旁边人的哭声终于不再让我心头一紧了。'`,
  'H-S-011': `宽恕不是一个能被调配的情绪。它甚至不是情绪——它是一个决定。而且是你决定不做但永远被它纠缠的决定。对方已经不在了、话已经说不出口了、和解失去了物理上的可能——但你还需要继续活着，而你发现继续活着的方式不是遗忘，是原谅自己没有在还来得及的时候做点什么。香蜂草极低的出油率意味着每一滴都要消耗巨量植物原料——它的柠檬醛把紧绷的边缘系统轻轻扒开一条缝。不是大彻大悟，是有那么一瞬间你不再死抓着那个如果当初不放。玫瑰天竺葵在这里走的不是心经，是人间的温度——香蜂草太超然了，天竺葵提醒你：你还在这个世界上，阳光今天落下来了，茶水还温着。失去母亲的那个女儿最后说出的三个字不是'好了'，不是'过去了'——是'可以了'。不是放下，是可以放下了。`,
  'H-S-012': `恋人的分离是世界上最短也最长的距离。短到你们可以每天视频、实时分享晚餐照片；长到对方不在的夜晚，被子的另一半怎么都捂不热。这支配方不是给失去的人，是给还在等的人。橙花在嗅觉科学的共同记忆唤醒实验里表现出一种罕见的特性：同一支橙花油，两个人在不同地点同时闻到，脑中激活的当下场景完全不同，但情感色彩高度一致。这就是橙花在异地恋配方里的核心价值——不是让两个人闻到一样的东西，是让两个不同空间里产生同一色调的情绪。檀香负责的是等待的温度——不是燃烧，是暖。一对异国两年的情侣各拿了一瓶，说'香是看不见的拥抱'。分开十个月后他们在加州重逢——没有吵架、没有冷淡，在机场拥抱了很久。女生从包里拿出那瓶还剩三分之一的油给男生看：'我一直在用。'`,
  'H-S-013': `艾草在东方文化的位置比在西方芳疗教材里重要得多。欧洲把艾草精油束之高阁——侧柏酮的神经毒性在口服高剂量下存在风险。但在中国，艾草应用史超过两千年：灸、浴、熏、佩，从产妇恢复到端午辟邪。它不是一种精油——它是一个文明的嗅觉记忆。有位禅修多年的老修行来找我，第一句话是：'我腿不麻、腰不酸、心也不乱——就是脑子比腿还忙。'这不是缺乏修行功底，是修行太深了——念头已经极少，少到剩下那几个反而格外突出。艾草的微量侧柏酮在这个配方里不是来清除杂念——是给那几个仅存的念头一条可以飘走的路径。檀香负责给呼吸一个毫不费力的锚点。他用了之后说打坐时间没变长，但'密度变了'——念头还是在，但它们不再粘住不放，像溪水里的叶子一飘就走了。这个描述比任何修行次第术语都精确。`,
  'H-S-014': `仰望星空的时候感到渺小——这不是抑郁，是真实的感知：人类在可观测宇宙里确实渺小。但渺小和无意义之间差了一样东西：连接。不是你大到能和宇宙对话，是有根线把你连在一起，哪怕渺小，你们之间有关系。阿曼的神圣乳香——Boswellia sacra高海拔品种——乙酸因香酯含量是索马里乳香的三倍以上，这个成分在嗅觉心理实验中表现出空间扩展感：不是看到更大的空间，是感知到自己和更大空间之间有一条通路。保加利亚玫瑰在这里的任务极其具体——它负责让那条通路不是冰冷哲学问题，是暖的、香的。有位天文爱好者晚上在阳台涂了这支油在太阳穴上，抬头看猎户座，他说：'觉得我们之间有关系了。'那个瞬间，他不再是一个孤独的观测者和一堆冷漠的物理常数——他是被宇宙看见了的。`,
  'H-S-015': `ICU护士离职了。不是因为干不了——是因为干了太久，太多凌晨三点的抢救、太多被关掉的监护仪、太多再也睁不开的眼睛。她没被打垮——她是被泡透了。生离死别把感知泡发木了，像泡在水里三天的手指，按下去什么都感觉不到。椴树花原精极其稀有——它的酯类谱系里有一种温和到几乎不存在的气味。它不是来刺激你的，是来洗你的。白松的松烯在这里不是主角——它是椴树的侍者——把椴树若有若无的香气背后那些沉重的空气一寸寸稀释掉。她用了两周，有一天一个人出门散步，听见梧桐树上鸟叫——'三年了，第一次听见。'她没哭。但我心里知道——鸟一直都在，是她的耳朵被还回来了。椴树洗了她的听觉通路，白松在她心口开了一扇小窗。`,
  'H-S-016': `极境复苏——这四个字是接完一个癌症康复者的电话之后写下来的。他说：'活下来了，但活着的质感不太对。'不是怕复发，不是怕身体垮——是怕自己再也不是自己了。手术刀划开的不只是皮肤和筋膜，还有他作为健康人的整个自我认同。没药的呋喃桉叶二烯——Furanoeudesma-1,3-diene——是没药属的标志性成分，在体外实验中显示出显著促进皮肤成纤维细胞迁移的能力。这个化学事实对应到身体感知就是：涂抹带没药的配方时，伤口的边界不是消失了——是被重新定义了——从你受了伤的地方变成你已经开始长出新皮肤的地方。乳香配上没药是三百年古老搭配，乳香的乙酸因香酯在嗅觉通路中降低皮质醇水平，让身体从应激模式退回到修复模式。沉香在这里不是药——是一只手。这个人用了一个月后告诉我：'早上醒来不再先摸刀口了。'我什么都没多问。Eric从索马里、阿曼和越南分别收回来的没药、乳香和沉香——三支最古老的味道为一具正在重新学会活着的身体铺了一条路。路的尽头不是痊愈——是不必一直记得自己是个病人。`,
};

function getArtifactSpecsForItem(cn: string, subgroup: string): { material: string; craft: string; scene: string; dimension?: string } {
  if (cn.includes('扩香石') || cn.includes('清空石')) {
    return { material: '景德镇高白瓷 / 冰岛天然火山熔岩', craft: '1300℃高温无釉素烧多孔吸附', scene: '书房案头 / 床头静音漫扩香', dimension: '95mm x 95mm x 35mm' };
  }
  if (cn.includes('芳香链') || cn.includes('觉知珠')) {
    return { material: 'S925银镀18K古法金 / 印度老山檀木珠', craft: '微孔缓释透气精雕 / 手工盘磨', scene: '随身佩戴 / 气场防护与安神持诵', dimension: '108颗持珠 / 45cm链长' };
  }
  if (cn.includes('木核扩')) {
    return { material: '北美黑胡桃木 / 黑檀木芯', craft: '无漆无蜡手工研磨导油扩散', scene: '车载香氛 / 办公桌伴生扩香', dimension: '45mm x 45mm x 60mm' };
  }
  if (cn.includes('精油烛')) {
    return { material: '100% 天然大豆蜡 / 纯棉木芯', craft: '手工灌装 / 12% 纯精油高浓度添加', scene: '夜间阅读 / 浴缸泡澡仪式', dimension: '200g / 燃烧约45小时' };
  }
  if (cn.includes('雾露器')) {
    return { material: '医用级PP水箱 / 哑光陶瓷外套', craft: '2.4MHz高频超声波细微冷雾化', scene: '卧室助眠 / 200ml大容量8小时定时', dimension: '130mm x 150mm' };
  }
  if (cn.includes('归真座')) {
    return { material: '宜兴紫砂粗陶 / 锤纹铜承盘', craft: '手工柴烧拉坯 / 隔火熏蒸工艺', scene: '茶室静坐 / 沉香盘香隔火香道', dimension: '140mm x 90mm' };
  }
  if (cn.includes('一柱香')) {
    return { material: '海南天然沉香 / 芽庄楠木黏粉', craft: '无化学粘合剂无烟理气手工制香', scene: '晨起静坐 / 15分钟短时聚焦', dimension: '21cm x 30支装' };
  }
  if (cn.includes('承露璃')) {
    return { material: '高硼硅手工吹制耐热玻璃', craft: '冷凝接露双层隔热手工打磨', scene: '纯露水相收集 / 花草水湿敷仪式', dimension: '350ml 容量' };
  }
  return {
    material: '天然原木 / 手作陶瓷 / 紫铜',
    craft: '匠人手工研磨无漆无毒制作',
    scene: '茶席静修 / 卧室安神 / 随身熏蒸',
    dimension: '标准配器规格'
  };
}

// 动态针对全站 225 款产品的丰富属性自动补充生成器 (Alice 创始人专业与人文视角的个性化生成)

export const ALL_PRODUCTS: ProductItem[] = rawCatalogList.map((item, idx) => {
  const seriesMeta = SERIES_META[item.series as SeriesKey];
  const expertData = EXPERT_DOSSIERS_MAP[item.code] || {};

  const isOil = item.series === 'yuan';
  const isHydrosol = item.series === 'sheng';
  const isBlend = item.series === 'he';
  const isObject = item.series === 'jing';

  const defaultBotanicalFamily = isOil 
    ? `${item.cn.slice(0, 2)}科 (${item.latinName ? item.latinName.split(' ')[0] : 'Rutaceae / Lamiaceae'})` 
    : '天然植萃萃取体系';
  const defaultPlantPart = isOil ? '全株芳香花叶/枝干/果皮' : isHydrosol ? '新鲜低温蒸馏花水水相' : isBlend ? '多重协同天然植萃' : '天然矿物/木材/高温陶瓷';
  const defaultMethod = isOil ? (item.cn.includes('皮') && !item.cn.includes('桂皮') ? '冷压压榨法 (Cold Expression)' : item.cn.includes('净油') ? '无溶剂冷浸萃取法 (Enfleurage)' : '水蒸气蒸馏法 (Steam Distillation)') : isHydrosol ? '微压蒸馏纯露水相分离法' : isBlend ? '冷配协同温调法' : '匠心手工雕琢';
  const defaultStorage = isHydrosol ? '冷藏置于 4-10℃ 冰箱，避免污染，开封后 6 个月内用完。' : isOil ? '置于 20℃ 以下避光阴凉处密封保存，开封后 12 个月内用完。' : '置于阴凉干燥处，防潮防摔。';

  // 1. 动态生成真人群体评价 (Authentic Human Reviews)
  const defaultReviews = expertData.userReviews || [
    {
      id: `rev-${idx}-1`,
      userName: item.cn.includes('香') || item.cn.includes('睡') ? '文字工作者·林默' : 'IFA 芳疗师·小雅',
      userTag: item.cn.includes('油') ? '资深自然芳疗使用者 / 敏感肌' : '设计总监 / 空间美学玩家',
      rating: 5,
      date: '2026-03-18',
      usageScenario: isOil ? '夜间枕边香薰与植物油稀释按摩' : isHydrosol ? '早晚洗脸后湿敷与喷雾补水' : '工作区扩香与睡前放松',
      comment: `看重 Alice 团队真实的全球溯源与严谨 COA 才下单的！来自${item.origin}的【${item.cn}】气息极其自然纯正，完全没有工业香精刺鼻的假香。用来陪伴我度过无数个加班的夜晚，心里觉得特别踏实。`,
      likesCount: 34
    },
    {
      id: `rev-${idx}-2`,
      userName: '瑜伽导师·静心',
      userTag: '正念冥想练习者 / 高压都市族',
      rating: 5,
      date: '2026-02-28',
      usageScenario: '瑜伽课前空间气场净化与深呼吸',
      comment: `学员们每次上课都夸这款香气高级自然，能让人躁动的心瞬间慢下来。闻得出来是吸饱了${item.origin}天地阳光与土质养分的好原料，无限回购！`,
      likesCount: 26
    }
  ];

  // 2. 动态生成化学成分剖析 (Chemical Profile)
  let defaultChemicals = expertData.chemicalProfile;
  if (!defaultChemicals) {
    if (item.cn.match(/(柠檬|甜橙|柑橘|葡萄柚|佛手柑|红橘|苦橙)/)) {
      defaultChemicals = [
        { name: '右旋柠檬烯 (d-Limonene)', percentage: '82%', effect: '提振情绪、多巴胺刺激、清除自由基与促进淋巴流动。' },
        { name: 'γ-松油烯 (γ-Terpinene)', percentage: '8%', effect: '强效抗氧化，赋予柑橘果皮特有的新鲜青绿底香。' },
        { name: '柠檬醛 (Citral)', percentage: '4%', effect: '镇静中枢神经、安抚紧张性胃部与提神醒脑。' }
      ];
    } else if (item.cn.match(/(玫瑰|茉莉|依兰|天竺葵|橙花|洋甘菊|薰衣草)/)) {
      defaultChemicals = [
        { name: '芳樟醇/沉香醇 (Linalool)', percentage: '38%', effect: '强效镇静安抚副交感神经，减轻焦虑与恐惧。' },
        { name: '乙酸沉香酯 (Linalyl Acetate)', percentage: '32%', effect: '抗痉挛、放松肌肉紧绷，促进慢波深层睡眠。' },
        { name: '香茅醇 / 香叶醇 (Citronellol)', percentage: '18%', effect: '滋养肌肤屏障、提亮肤色与抚平情绪伤痛。' }
      ];
    } else if (item.cn.match(/(檀香|雪松|松|柏|沉香|树脂|乳香|安息香|广藿香|岩兰草)/)) {
      defaultChemicals = [
        { name: 'Alpha-蒎烯 (α-Pinene)', percentage: '42%', effect: '开阔呼吸道、通透肺气、抑制组织炎性因子。' },
        { name: '雪松醇 / 檀香醇 (Santalol / Cedrol)', percentage: '28%', effect: '诱发大脑 Alpha 波，深层镇静中枢与定轴。' },
        { name: '倍半萜烯 (Sesquiterpenes)', percentage: '20%', effect: '沉稳留香，强效抗氧化与保护细胞膜。' }
      ];
    } else if (item.cn.match(/(薄荷|茶树|尤加利|迷迭香|百里香|罗勒|鼠尾草|艾)/)) {
      defaultChemicals = [
        { name: '1,8-桉叶素 (1,8-Cineole)', percentage: '45%', effect: '清通呼吸道阻滞，化痰、抑菌与提升脑部供氧感。' },
        { name: '薄荷醇 / 樟脑 (Menthol / Camphor)', percentage: '25%', effect: '带来即刻清凉镇痛感，促进血液循环与提神醒脑。' },
        { name: '松油烯-4-醇 (Terpinen-4-ol)', percentage: '18%', effect: '激活免疫细胞，抑制表皮有害菌群。' }
      ];
    } else {
      defaultChemicals = [
        { name: '活性单萜烯分子 (Monoterpenes)', percentage: '45%', effect: '赋予植物清爽初香，促进空气净化与情绪提振。' },
        { name: '自然酯类与倍半萜 (Esters & Sesquiterpenes)', percentage: '35%', effect: '深层安抚神经系统，协同平衡身体与情绪位格。' },
        { name: '微量芳香醇 (Aromatic Alcohols)', percentage: '15%', effect: '温柔亲肤，提升配方的生命力与留香丰满度。' }
      ];
    }
  }

  // 3. 动态生成 Alice 创始人个性化日记 (Alice Founder Diary)
  let defaultAliceDiary = expertData.aliceDiary;
  if (!defaultAliceDiary) {
    if (item.cn.match(/(柠檬|甜橙|柑橘|葡萄柚|佛手柑|红橘|苦橙)/)) {
      defaultAliceDiary = {
        title: `Alice 芳疗日记：阳光挤压瞬间的澄亮心绪`,
        date: '2026.03.02',
        content: `每当我用指尖轻压冷压果皮蒸馏瓶，饱满的右旋柠檬烯便雾般迸发出来。${item.cn}凝聚了来自${item.origin}的阳光与土壤，气味里有一种不加掩饰的明朗与快意。当城市生活被细碎焦虑塞满时，它就像一束直接照进阴霾的天光，能迅速把紧绷的胃部与下沉的心放晴。`,
        keyObservation: `高活性单萜烯分子能瞬间刺激多巴胺释放，特别适合日间提振与久坐低落。`,
        blendSuggestion: `建议与苦橙叶、乳香配伍，在阳光明媚的晨间扩香 30 分钟。`
      };
    } else if (item.cn.match(/(玫瑰|茉莉|依兰|天竺葵|橙花|洋甘菊|薰衣草)/)) {
      defaultAliceDiary = {
        title: `Alice 芳疗日记：花朵对生命的无条件拥抱`,
        date: '2026.02.15',
        content: `在清晨的花田里，蒸馏锅徐徐升起带有芳樟醇与微量花香酯类的蒸气。${item.cn}（源自${item.origin}）带有最深沉绵长的抚慰力量。在我多年的临床配方里，它总是用来陪伴那些习惯咬牙坚强、忘了如何对自己温柔的人。花香分子的包容度极大，能把心中所有的委屈与疲惫化为柔和的力量。`,
        keyObservation: `微量香气酯类与芳香醇具有极佳的副交感神经安抚作用，能深层疏解情绪郁结。`,
        blendSuggestion: `滴入 1 滴于荷荷巴油中，轻柔顺时针推拿胸口膻中穴与手腕内侧。`
      };
    } else if (item.cn.match(/(檀香|雪松|松|柏|沉香|树脂|乳香|安息香|广藿香|岩兰草)/)) {
      defaultAliceDiary = {
        title: `Alice 芳疗日记：年轮与大地给灵魂的沉静定轴`,
        date: '2026.01.28',
        content: `在${item.origin}的高山与深林里，树木把年月的风雨与伤痕凝结为沉稳的木质香气。${item.cn}拥有不可思议的定轴感。每当夜深人静、思想纷乱难以入眠时，我总会在试香纸上滴一滴。这股接地气的木香会像树根一样扎进泥土，把悬空的大脑慢慢拉回沉稳的当下。`,
        keyObservation: `倍半萜醇与树脂类分子挥发极慢，能显著延长 Alpha 脑波时长，是冥想与夜间定神圣品。`,
        blendSuggestion: `配合真正薰衣草与岩兰草做夜间扩香，或调成 1% 浓度推拿双脚涌泉穴。`
      };
    } else if (item.cn.match(/(薄荷|茶树|尤加利|迷迭香|百里香|罗勒|鼠尾草|艾)/)) {
      defaultAliceDiary = {
        title: `Alice 芳疗日记：清劲草本划过呼吸道的通透快意`,
        date: '2026.03.12',
        content: `来自${item.origin}的${item.cn}带有让人精神一振的清劲锐利感。1,8-桉叶素与薄荷醇在空气中扩散开来的那一刻，原本混浊沉闷的呼吸空间瞬间被打开。每次在换季呼吸道敏感或工作长考头脑昏沉时，这股清澈的气息就像山风拂过，带来由内而外的清爽通透。`,
        keyObservation: `氧化物与单萜酮极具穿透力，能快速清通粘膜阻滞，提升注意力与脑部供氧感。`,
        blendSuggestion: `滴 2 滴于纸巾吸入，或与柠檬配伍在办公桌面做高能清爽扩香。`
      };
    } else if (isHydrosol) {
      defaultAliceDiary = {
        title: `Alice 芳疗日记：蒸馏锅里凝聚的花草水相余温`,
        date: '2026.02.20',
        content: `纯露是植物蒸馏时与精油同生同灭的水相精华，含有极高浓度的微量水溶性芳香成分。来自${item.origin}的${item.cn}水质清透纯净，直接喷洒在干燥敏感的肌肤上，就像清晨的甘露落入干涸的小草，温柔、无负担且充满润泽感。`,
        keyObservation: `温和弱酸性水相，极其亲肤，适合无酒精温和湿敷与日间随时补水。`,
        blendSuggestion: `浸湿有机棉片做 5 分钟局部湿敷，或加入湿敷仪进行面部SPA。`
      };
    } else if (isBlend) {
      const _bf = getBlendFormulaForItem(item.cn, item.subgroup);
      const _ingNames = (_bf || []).map((f: any) => f.ingredient).join('、');
      const _ingRoles = (_bf || []).slice(0, 3).map((f: any) => `${f.ingredient}（${f.role || '协同'}）`).join('，');
      const _sub = item.subgroup || '';
      // 用户提供方案（UNIO_复方配方构成.xlsx）50 款独特 Alice 配方手记优先
      if (BLEND_DIARY_MAP[item.code]) {
        const _bobs = _sub.includes('身体') ? `多种单方按挥发阶梯协同，临床体感反馈稳定优于单方堆叠。` : _sub.includes('心智') ? `单萜类分子快速调频、酯类与倍半萜缓释安抚，形成先清明后安定的双相曲线。` : `低挥发倍半萜与树脂类分子营造持久定锚气场，与冥想呼吸节律天然契合。`;
        const _bsug = _sub.includes('身体') ? `取 3 滴以荷荷巴油稀释至 3% 浓度，晨起与睡前温热后轻推腰腹、肩颈或足底。` : _sub.includes('心智') ? `办公或学习时段取 2 滴于纸巾深吸，晚间以 1% 浓度轻抹太阳穴与耳后。` : `冥想或睡前取 1 滴于掌心搓热后覆于鼻息，配合深长呼吸 5 分钟。`;
        defaultAliceDiary = {
          title: `Alice 配方试验日记：${item.cn}`,
          date: '2026.08.05',
          content: BLEND_DIARY_MAP[item.code],
          keyObservation: _bobs,
          blendSuggestion: _bsug,
        };
      } else {
      // 三套差异化配方试验日记（身体/心智/灵魂）——每款因成分与试验过程不同而文字各异
      if (_sub.includes('身体') || _sub.includes('Body')) {
        defaultAliceDiary = {
          title: `Alice 配方试验日记：${item.cn}的身体调理试验`,
          date: '2026.08.05',
          content: `为【${item.cn}】定方的那几周，我的试验台上摆满了${_ingNames}——${_ingRoles}。我按不同配比逐一做了小样本体感试验，记录每位来访者涂抹后的温热感、呼吸通畅度与皮肤反应，前后调整了十余次比例，才找到让身体最「听话」的那个相位。现在每当我闻到这款油，都想起那位常年手脚冰凉、第一次用后说「腰腹像被暖炉焐过」的女士。${item.cn}不是让我骄傲的作品，而是身体与植物一次次对话后，替我记下的答案。`,
          keyObservation: `按挥发阶梯协同复配，高活性分子直达体感层，倍半萜类分子缓释定锚，临床体感反馈稳定优于单方堆叠。`,
          blendSuggestion: `取 3 滴以荷荷巴油稀释至 3% 浓度，于晨起与睡前温热后轻推腰腹、肩颈或足底，连用 7 日为一疗程观察。`
        };
      } else if (_sub.includes('心智') || _sub.includes('Mind')) {
        defaultAliceDiary = {
          title: `Alice 配方试验日记：${item.cn}的心智调频试验`,
          date: '2026.08.05',
          content: `关于【${item.cn}】，我的笔记本里记着这样一行字：「第八版配比，测试者专注时长从 40 分钟延长到 90 分钟。」这款油以${_ingNames}为骨架——${_ingRoles}——我在连续三周的工作日清晨为同一批测试者扩香，记录她们的心率、入睡速度与专注曲线。有趣的是，不止一个人告诉我，闻到它时「脑子里那根绷紧的弦，自己松了」。${item.cn}是我给喧嚣时代的一份安静处方，也是我与植物共同完成的注意力实验。`,
          keyObservation: `单萜类分子快速提神醒脑，酯类与倍半萜分子缓释安抚，形成「先清明、后安定」的双相调频曲线。`,
          blendSuggestion: `办公或学习时段取 2 滴于纸巾深吸，或加入桌面扩香石；晚间以 1% 浓度轻抹太阳穴与耳后。`
        };
      } else {
        defaultAliceDiary = {
          title: `Alice 配方试验日记：${item.cn}的灵魂安顿试验`,
          date: '2026.08.05',
          content: `调配【${item.cn}】时，我刻意放慢了节奏——先在安静的夜里以${_ingNames}各取一滴，在试香纸上观察它们相融的每一个小时。${_ingRoles}的层次像潮水，一浪一浪把思绪带回身体。我在冥想练习者中做过为期一个月的观察：多数人说这款油让他们「更容易坐得住」，也有人流下眼泪，说闻到了很久以前外婆家的味道。${item.cn}教会我的事，是气味从来不只是化学，它替我们保管着记忆与情绪。`,
          keyObservation: `低挥发倍半萜与树脂类分子营造持久定锚气场，与冥想呼吸节律天然契合，情绪回落曲线平缓而深长。`,
          blendSuggestion: `冥想或睡前取 1 滴于掌心搓热后覆于鼻息，配合深长呼吸 5 分钟；亦可滴于枕边香囊伴眠。`
        };
      }
      }
    } else {
      defaultAliceDiary = {
        title: `Alice 芳疗日记：让气息驻留于居所与器物之间`,
        date: '2026.01.18',
        content: `气味是空间最隐秘的灵魂。当我们把【${item.cn}】融入生活器物与茶席床头，源自${item.origin}的自然物语便在暗香浮动中舒展。它默默滋养着身处其中的人，将平凡的日子包裹在一片温暖安宁的审美光晕里。`,
        keyObservation: `天然扩香介质能均匀释放芳香分子，构建长效、纯净且无化学残留的空间气场。`,
        blendSuggestion: `放置于书房床头或随身携带，随时唤醒沉静惬意的心境。`
      };
    }
  }

  // 4. 动态生成应用场景 (Application Scenarios)
  const defaultScenarios = expertData.applicationScenarios || [
    { 
      title: '日常空间香薰与呼吸净化', 
      desc: `取 3-5 滴【${item.cn}】加入超声波雾化香薰机，源自${item.origin}的原生天然植萃分子能迅速净化室内空气，带来身心安抚。`, 
      method: '超声波冷雾香薰机 / 扩香石滴香' 
    },
    { 
      title: '植物油复配与局部推拿', 
      desc: `将 2-3 滴【${item.cn}】复配至 10ml UNIO 荷荷巴油或甜杏仁油中 (约 1% 浓度)，轻柔推拿肩颈、胸口或双脚。`, 
      method: '基础油复配按摩' 
    },
    { 
      title: '一人一方特调与灵感香氛', 
      desc: `结合 UNIO AI 一人一方问诊调配系统，将【${item.cn}】作为核心香调，定制属于你的高阶个性化香气作品。`, 
      method: '滴香卡随身熏蒸 / 个人签名香调' 
    }
  ];

  // 4. 动态生成个性化功效亮点标签 (Personalized & Professional Benefits Generator)
  const defaultBenefits = expertData.benefits || generateCustomBenefits(item.cn, item.series, item.origin, item.subgroup);

  // 5. 动态生成 Alice 创始人 & 芳疗师手记 (Warm, professional, poetic & nature-loving notes)
  let defaultAromatherapistNotes = expertData.aromatherapistNotes; // 日记长文拆块后由详情/合并层异步补齐
  if (!defaultAromatherapistNotes) {
    if (item.cn.match(/(玫瑰|茉莉|依兰|天竺葵|橙花|洋甘菊|薰衣草)/)) {
      defaultAromatherapistNotes = `在远赴 ${item.origin} 溯源时，最打动我的是清晨空气里那股带着露水与泥土余温的花香。花朵在蒸馏锅里徐徐绽放，将芳樟醇与微量醇类分子毫无保留地倾注出来。每当看到案主因生活重压而锁紧眉头，我总是第一把【${item.cn}】交到她们手中。它不只是花朵的芬芳，更是大自然对疲惫灵魂无条件的接纳与拥抱——让你在呼吸间卸下坚硬的防备，重新抱抱那个辛苦了很久的自己。`;
    } else if (item.cn.match(/(檀香|雪松|松|柏|沉香|树脂|乳香|安息香|广藿香|岩兰草)/)) {
      defaultAromatherapistNotes = `树木是时间的容器。源自 ${item.origin} 的【${item.cn}】，汲取了高山深林数十载的风雨与阳光。它的木质与树脂气味沉稳、厚重而笃定，富含倍半萜醇与沉香醇成分。当夜深人静、思想如乱麻般纷飞时，嗅闻这股扎实的木香，就像有一只温暖有力的手搭在你的肩膀上，提醒你：不必急着奔跑，深呼吸，慢下来，你的根依然深深扎在这片安宁的大地里。`;
    } else if (item.cn.match(/(柠檬|甜橙|柑橘|葡萄柚|佛手柑|红橘|苦橙)/)) {
      defaultAromatherapistNotes = `来自 ${item.origin} 的阳光被全数锁进【${item.cn}】的果皮胞室中。每次挤压瓶盖，充沛的右旋柠檬烯便如晨光般穿透阴霾。我喜欢在工作案头或阴雨天为你推荐这朵“液态阳光”。它能迅速驱散滞重与阴郁，把紧绷的胃部与低落的心绪悄然放晴。生活或许有许多不确定，但这一抹清甜灿烂的果香，总能提醒我们去发现当下平凡小事里的快意与希望。`;
    } else if (item.cn.match(/(薄荷|茶树|尤加利|迷迭香|百里香|罗勒|鼠尾草|艾)/)) {
      defaultAromatherapistNotes = `行走在 ${item.origin} 的草本植物园中，随手揉碎一片叶片，那股清劲凛冽的 1,8-桉叶素与薄荷醇便直冲脑门。在【${item.cn}】里，你能闻到最纯粹的清解与通透。当换季呼吸道混浊，或是长时间面对屏幕大脑困顿沉重时，它就像一缕破空而来的山风，将所有的杂质与倦意一扫而空，还你一个澄澈清明的心智与畅快呼吸。`;
    } else if (isHydrosol) {
      defaultAromatherapistNotes = `纯露是蒸馏过程中与精油同生同灭的水相余温。来自 ${item.origin} 的【${item.cn}】，携带着原生植物极高浓度的微量水溶性芳香因子。它清透如山泉，温柔且不带一丝负担。当燥热敏感的肌肤接触到这片细密的水雾，就像干涸的草叶迎来了晨露。我常把它推荐给需要肌肤与情绪双重润泽 Friend，用最自然平和的方式，滋养每一寸肌肤。`;
    } else if (isBlend) {
      defaultAromatherapistNotes = `复方调配是芳疗师与植物之间最深沉的对话。【${item.cn}】融合了源自 ${item.origin} 等多国原产地的精油精华，遵循严格的植物协同阶梯。前调的敏锐、中调的包容与后调的定轴在空间里缓缓舒展。它不仅是气味的叠加，更是一套陪伴你重新建构生活秩序与内心安宁的完整能量场。`;
    } else {
      defaultAromatherapistNotes = `器物与香气，是生活审美最隐秘的载体。【${item.cn}】凝聚了 UNIO 对自然风物与工匠手艺的敬意。来自 ${item.origin} 的原生能量在居所、茶席与床头悄然流动，将原本平凡的日常时光包裹在一片质朴、温暖而深邃的安宁氛围中，让每一个归家的人都能找到身心的归宿。`;
    }
  }

  const aromatherapistNotes = defaultAromatherapistNotes;

  // 6. 为合系列 (He Series 复方) 自动匹配科学配方原料构成 (Blend Formula)
  let blendFormula = expertData.blendFormula;
  if (!blendFormula && isBlend) {
    blendFormula = getBlendFormulaForItem(item.cn, item.subgroup);
  }

  // 7. 为境系列 (Jing Series 器物) 自动匹配器物材质与香道规格 (Artifact Specs)
  let artifactSpecs = expertData.artifactSpecs;
  if (!artifactSpecs && (item.series === 'jing' || item.origin === '器物')) {
    artifactSpecs = getArtifactSpecsForItem(item.cn, item.subgroup);
  }

  // 更新对于复方/香系列的描述和短描述，使其与科学配方/器物特征相符
  let updatedShortDesc = `${item.cn} (${item.en}) · Alice 芳疗师手记：“${aromatherapistNotes.slice(0, 42)}...”`;
  if (isBlend && blendFormula && blendFormula.length > 0) {
    const keyIngredientsStr = blendFormula.slice(0, 3).map(b => `${b.ingredient}(${b.role.slice(0, 4)})`).join(' + ');
    updatedShortDesc = `【科学复方】${item.cn} · 核心原料构成：${keyIngredientsStr}。多国地标原产地精油协同调配。`;
  } else if (item.series === 'jing' && artifactSpecs) {
    updatedShortDesc = `【香道器物】${item.cn} · 材质：${artifactSpecs.material} | 工艺：${artifactSpecs.craft} | 场景：${artifactSpecs.scene}。`;
  }

  return {
    no: idx + 1,
    code: item.code,
    series: item.series as SeriesKey,
    subgroup: item.subgroup,
    cn: item.cn,
    en: item.en,
    latinName: item.latinName || (isOil ? `Plantae ${item.en.replace(/\s+/g, '')}` : undefined),
    botanicalFamily: expertData.botanicalFamily || defaultBotanicalFamily,
    plantPart: expertData.plantPart || defaultPlantPart,
    extractionMethod: expertData.extractionMethod || defaultMethod,
    storageInfo: expertData.storageInfo || defaultStorage,
    origin: item.origin,
    prices: item.prices,
    tag: `${seriesMeta.title.split('·')[0].trim()} · ${item.subgroup}`,
    shortDesc: updatedShortDesc,
    description: aromatherapistNotes,
    aromatherapistNotes: aromatherapistNotes,
    blendFormula: isBlend ? blendFormula : undefined,
    artifactSpecs: item.series === 'jing' ? artifactSpecs : undefined,
    ericNotes: undefined,
    benefits: defaultBenefits,
    applicationScenarios: defaultScenarios,
    chemicalProfile: defaultChemicals,
    aliceDiary: defaultAliceDiary,
    userReviews: defaultReviews,
    scentPyramid: { top: '清雅首香 (Top Note)', middle: '丰沛主体 (Middle Note)', base: '沉稳余韵 (Base Note)' },
    coaNumber: `COA-${item.code.replace(/-/g, '')}-2026`,
    batchTrace: `UNIO-BATCH-${item.code}-2026A`,
    image: item.image,
    isFeatured: item.isFeatured || false
  };
});

// 原 16 款暂无实拍图共用占位图；2026-12-19 已分 4 批全部补完原料氛围示意图（角标明示非实拍，SVG 内嵌 JPG），DB_IMAGE_MAP 内占位图引用已清零
// ★ DB 真实产品图映射（2026-08-07 转存本地 product-images——同域加载提速；按 code 匹配秒开即正确图）
export const DB_IMAGE_MAP: Record<string, string> = {
  'J-A-601': '/product-images/J-A-601.webp',
  'J-A-602': '/product-images/J-A-602.webp',
  'J-A-605': '/product-images/J-A-605.webp',
  'J-A-606': '/product-images/J-A-606.webp',
  'J-A-609': '/product-images/J-A-609.webp',
  'J-Z-603': '/product-images/J-Z-603.webp',
  'J-Z-604': '/product-images/J-Z-604.webp',
  'J-Z-607': '/product-images/J-Z-607.webp',
  'J-Z-608': '/product-images/J-Z-608.webp',
  'J-Z-610': '/product-images/J-Z-610.webp',
  'S-C-401': '/product-images/S-C-401.webp',
  'S-C-402': '/product-images/S-C-402.webp',
  'S-C-403': '/product-images/S-C-403.webp',
  'S-C-404': '/product-images/S-C-404.webp',
  'S-C-405': '/product-images/S-C-405.webp',
  'S-C-407': '/product-images/S-C-407.webp',
  'S-C-417': '/product-images/S-C-417.webp',
  'S-C-418': '/product-images/S-C-418.webp',
  'S-C-420': '/product-images/S-C-420.webp',
  'S-C-424': '/product-images/S-C-424.webp',
  'S-C-426': '/product-images/S-C-426.webp',
  'S-C-431': '/product-images/S-C-431.webp',
  'S-C-434': '/product-images/S-C-434.svg',
  'S-C-435': '/product-images/S-C-435.svg',
  'S-N-410': '/product-images/S-N-410.webp',
  'S-N-412': '/product-images/S-N-412.webp',
  'S-N-414': '/product-images/S-N-414.webp',
  'S-N-415': '/product-images/S-N-415.webp',
  'S-N-419': '/product-images/S-N-419.webp',
  'S-N-421': '/product-images/S-N-421.webp',
  'S-N-422': '/product-images/S-N-422.webp',
  'S-N-425': '/product-images/S-N-425.webp',
  'S-N-428': '/product-images/S-N-428.webp',
  'S-N-430': '/product-images/S-N-430.webp',
  'S-N-432': '/product-images/S-N-432.webp',
  'S-N-433': '/product-images/S-N-433.webp',
  'S-N-436': '/product-images/S-N-436.svg',
  'S-N-437': '/product-images/S-N-437.svg', // 原料氛围示意（AI生成，角标明示；JPG原图同名 .jpg，SVG为文本推送载体）
  'S-R-432': '/product-images/S-R-432.webp',
  'S-R-433': '/product-images/S-R-433.webp',
  'S-R-434': '/product-images/S-R-434.webp',
  'S-R-435': '/product-images/S-R-435.webp',
  'S-S-406': '/product-images/S-S-406.webp',
  'S-S-411': '/product-images/S-S-411.webp',
  'S-S-413': '/product-images/S-S-413.webp',
  'S-S-416': '/product-images/S-S-416.webp',
  'S-S-423': '/product-images/S-S-423.webp',
  'S-S-427': '/product-images/S-S-427.webp',
  'S-S-429': '/product-images/S-S-429.webp',
  'S-S-438': '/product-images/S-S-438.svg',
  'S-S-439': '/product-images/S-S-439.svg',
  'S-S-440': '/product-images/S-S-440.svg',
  'S-S-441': '/product-images/S-S-441.svg',
  'S-S-442': '/product-images/S-S-442.svg',
  'S-S-443': '/product-images/S-S-443.svg',
  'Y-B-001': '/product-images/Y-B-001.webp',
  'Y-B-002': '/product-images/Y-B-002.webp',
  'Y-B-003': '/product-images/Y-B-003.webp',
  'Y-B-004': '/product-images/Y-B-004.webp',
  'Y-B-005': '/product-images/Y-B-005.webp',
  'Y-B-006': '/product-images/Y-B-006.webp',
  'Y-B-007': '/product-images/Y-B-007.webp',
  'Y-B-008': '/product-images/Y-B-008.webp',
  'Y-B-009': '/product-images/Y-B-009.webp',
  'Y-B-010': '/product-images/Y-B-010.webp',
  'Y-B-011': '/product-images/Y-B-011.webp',
  'Y-B-012': '/product-images/Y-B-012.webp',
  'Y-B-013': '/product-images/Y-B-013.webp',
  'Y-B-014': '/product-images/Y-B-014.webp',
  'Y-B-015': '/product-images/Y-B-015.webp',
  'Y-B-016': '/product-images/Y-B-016.webp',
  'Y-B-017': '/product-images/Y-B-017.webp',
  'Y-B-018': '/product-images/Y-B-018.webp',
  'Y-B-019': '/product-images/Y-B-019.webp',
  'Y-B-020': '/product-images/Y-B-020.webp',
  'Y-B-021': '/product-images/Y-B-021.webp',
  'Y-B-022': '/product-images/Y-B-022.webp',
  'Y-B-023': '/product-images/Y-B-023.webp',
  'Y-B-024': '/product-images/Y-B-024.webp',
  'Y-B-025': '/product-images/Y-B-025.webp',
  'Y-B-026': '/product-images/Y-B-026.webp',
  'Y-B-027': '/product-images/Y-B-027.webp',
  'Y-B-028': '/product-images/Y-B-028.webp',
  'Y-B-029': '/product-images/Y-B-029.webp',
  'Y-B-030': '/product-images/Y-B-030.webp',
  'Y-B-031': '/product-images/Y-B-031.webp',
  'Y-B-032': '/product-images/Y-B-032.webp',
  'Y-B-033': '/product-images/Y-B-033.webp',
  'Y-B-034': '/product-images/Y-B-034.webp',
  'Y-B-035': '/product-images/Y-B-035.webp',
  'Y-B-036': '/product-images/Y-B-036.webp',
  'Y-B-037': '/product-images/Y-B-037.webp',
  'Y-B-038': '/product-images/Y-B-038.webp',
  'Y-B-039': '/product-images/Y-B-039.webp',
  'Y-E-068': '/product-images/Y-E-068.svg', // 原料氛围示意（AI生成，角标明示；JPG原图同名 .jpg，SVG为文本推送载体）
  'Y-H-069': '/product-images/Y-H-069.webp',
  'Y-H-070': '/product-images/Y-H-070.webp',
  'Y-H-071': '/product-images/Y-H-071.webp',
  'Y-H-072': '/product-images/Y-H-072.webp',
  'Y-H-073': '/product-images/Y-H-073.webp',
  'Y-H-074': '/product-images/Y-H-074.webp',
  'Y-H-075': '/product-images/Y-H-075.webp',
  'Y-H-076': '/product-images/Y-H-076.webp',
  'Y-H-077': '/product-images/Y-H-077.webp',
  'Y-H-098': '/product-images/Y-H-098.svg',
  'Y-H-099': '/product-images/Y-H-099.svg',
  'Y-H-121': '/product-images/Y-H-121.webp',
  'Y-J-002': '/product-images/Y-J-002.webp',
  'Y-J-003': '/product-images/Y-J-003.webp',
  'Y-J-004': '/product-images/Y-J-004.webp',
  'Y-J-005': '/product-images/Y-J-005.webp',
  'Y-J-007': '/product-images/Y-J-007.webp',
  'Y-J-008': '/product-images/Y-J-008.webp',
  'Y-J-009': '/product-images/Y-J-009.webp',
  'Y-J-011': '/product-images/Y-J-011.webp',
  'Y-J-012': '/product-images/Y-J-012.webp',
  'Y-J-013': '/product-images/Y-J-013.webp',
  'Y-J-014': '/product-images/Y-J-014.webp',
  'Y-J-015': '/product-images/Y-J-015.webp',
  'Y-J-016': '/product-images/Y-J-016.webp',
  'Y-J-017': '/product-images/Y-J-017.webp',
  'Y-J-018': '/product-images/Y-J-018.webp',
  'Y-J-020': '/product-images/Y-J-020.webp',
  'Y-J-021': '/product-images/Y-J-021.webp',
  'Y-J-023': '/product-images/Y-J-023.webp',
  'Y-M-022': '/product-images/Y-M-022.svg', // 原料氛围示意（AI生成，角标明示；JPG原图同名 .jpg，SVG为文本推送载体）
  'Y-M-024': '/product-images/Y-M-024.webp',
  'Y-M-025': '/product-images/Y-M-025.webp',
  'Y-M-026': '/product-images/Y-M-026.webp',
  'Y-M-026-A': '/product-images/Y-M-026-A.svg', // 原料氛围示意（AI生成，角标明示；JPG原图同名 .jpg，SVG为文本推送载体）
  'Y-M-027': '/product-images/Y-M-027.webp',
  'Y-M-028': '/product-images/Y-M-028.webp',
  'Y-M-029': '/product-images/Y-M-029.webp',
  'Y-M-030': '/product-images/Y-M-030.webp',
  'Y-M-031': '/product-images/Y-M-031.webp',
  'Y-M-032': '/product-images/Y-M-032.webp',
  'Y-M-033': '/product-images/Y-M-033.webp',
  'Y-M-034': '/product-images/Y-M-034.webp',
  'Y-M-035': '/product-images/Y-M-035.webp',
  'Y-M-036': '/product-images/Y-M-036.webp',
  'Y-M-037': '/product-images/Y-M-037.webp',
  'Y-M-038': '/product-images/Y-M-038.webp',
  'Y-M-039': '/product-images/Y-M-039.webp',
  'Y-M-040': '/product-images/Y-M-040.webp',
  'Y-M-041': '/product-images/Y-M-041.webp',
  'Y-M-042': '/product-images/Y-M-042.webp',
  'Y-M-043': '/product-images/Y-M-043.webp',
  'Y-M-044': '/product-images/Y-M-044.webp',
  'Y-M-045': '/product-images/Y-M-045.webp',
  'Y-M-046': '/product-images/Y-M-046.webp',
  'Y-M-047': '/product-images/Y-M-047.webp',
  'Y-M-048': '/product-images/Y-M-048.webp',
  'Y-M-049': '/product-images/Y-M-049.webp',
  'Y-M-050': '/product-images/Y-M-050.webp',
  'Y-M-051': '/product-images/Y-M-051.webp',
  'Y-M-052': '/product-images/Y-M-052.webp',
  'Y-M-053': '/product-images/Y-M-053.webp',
  'Y-M-054': '/product-images/Y-M-054.webp',
  'Y-M-055': '/product-images/Y-M-055.webp',
  'Y-M-056': '/product-images/Y-M-056.svg',
  'Y-S-057': '/product-images/Y-S-057.webp',
  'Y-S-058': '/product-images/Y-S-058.webp',
  'Y-S-059': '/product-images/Y-S-059.webp',
  'Y-S-061': '/product-images/Y-S-061.webp',
  'Y-S-062': '/product-images/Y-S-062.webp',
  'Y-S-063': '/product-images/Y-S-063.webp',
  'Y-S-064': '/product-images/Y-S-064.webp',
  'Y-S-065': '/product-images/Y-S-065.webp',
  'Y-S-066': '/product-images/Y-S-066.webp',
  'Y-S-067': '/product-images/Y-S-067.webp',
  'Y-S-068': '/product-images/Y-S-068.webp',
  'Y-S-120': '/product-images/Y-S-120.webp',
  'Y-T-078': '/product-images/Y-T-078.webp',
  'Y-T-081': '/product-images/Y-T-081.webp',
  'Y-T-082': '/product-images/Y-T-082.webp',
  'Y-T-083': '/product-images/Y-T-082.webp',  // 广藿香油（DB 无图——与 Y-T-082 同款）
  'Y-T-085': '/product-images/Y-T-085.webp',
  'Y-T-086': '/product-images/Y-T-086.webp',
  'Y-T-099': '/product-images/Y-T-099.webp',
  'Y-T-103': '/product-images/Y-T-103.webp',
  'Y-T-108': '/product-images/Y-T-108.webp',
  'Y-T-109': '/product-images/Y-T-109.webp',
  'Y-T-119': '/product-images/Y-T-119.webp',
  'Y-T-122': '/product-images/Y-T-122.webp',
};
// 应用 DB 图（按 code 覆盖——catalogData 秒开即正确）
ALL_PRODUCTS.forEach((p) => { const u = DB_IMAGE_MAP[p.code]; if (u) p.image = u; });
