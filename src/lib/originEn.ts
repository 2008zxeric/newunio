/**
 * 产地英文词典（2026-12-17）：origin 字段全站中文，英文模式列表/严选/
 * 搜索直接露中文、详情降级为 "See sourcing notes"。产地是有限集，
 * 词典全覆盖后英文模式显示真实产地（核心卖点）。
 * 未命中 token 保留原文（新产地入库时在此补一行）。
 */
const ORIGIN_EN: Record<string, string> = {
  '东欧': 'Eastern Europe',
  '中国': 'China',
  '中国·云南': 'Yunnan, China',
  '中国·四川': 'Sichuan, China',
  '中国·横断山': 'Hengduan Mountains, China',
  '中国·河南': 'Henan, China',
  '中国·浙江': 'Zhejiang, China',
  '中国·湖北': 'Hubei, China',
  '中国·湖北·蕲春': 'Qichun, Hubei, China',
  '中国·蕲春': 'Qichun, China',
  '中国台湾': 'Taiwan',
  '俄罗斯·西伯利亚': 'Siberia, Russia',
  '保加利亚': 'Bulgaria',
  '克罗地亚': 'Croatia',
  '加拿大': 'Canada',
  '北美': 'North America',
  '南非': 'South Africa',
  '印度': 'India',
  '印度·迈索尔': 'Mysore, India',
  '印度尼西亚': 'Indonesia',
  '印度尼西亚·苏门答腊': 'Sumatra, Indonesia',
  '印度洋': 'Indian Ocean',
  '危地马拉': 'Guatemala',
  '器物': 'Studio objects',
  '埃及': 'Egypt',
  '埃塞俄比亚': 'Ethiopia',
  '塞浦路斯': 'Cyprus',
  '墨西哥': 'Mexico',
  '尼泊尔': 'Nepal',
  '巴拉圭': 'Paraguay',
  '巴西': 'Brazil',
  '德国': 'Germany',
  '意大利': 'Italy',
  '摩洛哥': 'Morocco',
  '欧洲': 'Europe',
  '法国': 'France',
  '法国·普罗旺斯': 'Provence, France',
  '法国·留尼旺': 'Réunion, France',
  '法国·科西嘉': 'Corsica, France',
  '海地': 'Haiti',
  '澳大利亚': 'Australia',
  '牙买加': 'Jamaica',
  '秘鲁': 'Peru',
  '突尼斯': 'Tunisia',
  '索马里': 'Somalia',
  '美国': 'USA',
  '美国·阿拉斯加': 'Alaska, USA',
  '英国': 'United Kingdom',
  '英国·苏格兰': 'Scotland, UK',
  '西班牙': 'Spain',
  '越南': 'Vietnam',
  '阿尔巴尼亚': 'Albania',
  '阿曼': 'Oman',
  '非洲': 'Africa',
  '马达加斯加': 'Madagascar',
  '福建 · 永春': 'Yongchun, Fujian',
  '浙江 · 越窑': 'Yue Kiln, Zhejiang',
  '福建 · 德化': 'Dehua, Fujian',
  '中国 · 义乌': 'Yiwu, China',
  '福建永春 · 浙江越窑': 'Yongchun & Yue Kiln, China',
  '全球原产地': 'Global origins',
  '元境原产地': 'UNIO origins',
};

/** 英文模式产地显示：按 " / " 拆分逐段翻译，未命中保留原文 */
export function originEn(origin?: string): string {
  if (!origin) return '';
  return origin
    .split('/')
    .map((part) => ORIGIN_EN[part.trim()] || part.trim())
    .join(' / ');
}
