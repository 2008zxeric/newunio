// 后台设计 token（UX-1 收口）
// 视觉方向：深墨绿 + 琥珀金 + 暖米白。CSS 侧同源：src/index.css @theme
// （--color-ink / --color-gold / --color-cream …），改色两处一起改。
// inline style 场景用本文件，className 场景用 Tailwind token 类（bg-ink、text-gold…）。
// 禁止新代码再写裸 hex / Tailwind 彩色系。
export const adminTokens = {
  ink: '#1e3a32',        // 深墨绿：侧栏、主按钮、选中态、批量条
  inkSoft: '#2c4a3e',
  amber: '#c08a3e',      // 琥珀金：强调数字、关键标记（不大面积作底）
  goldSoft: '#d2c4ad',   // 香槟金：深底描边/浅底
  cream: '#faf7f2',      // 暖米白：页面底
  paper: '#fffdf8',      // 卡片
  border: '#e7e0d4',     // 暖灰边框
  text: '#1f2320',
  muted: '#6b756e',
  success: '#2e7d4f',
  warning: '#b06f12',
  danger: '#c0392b',
  info: '#2f6fb2',
  grey: '#7a8078',
  radiusCard: 14,
  radiusControl: 9,
  // 动效 token（与 index.css @theme --motion-*/--ease-motion 同源同值）
  motionFastMs: 120,
  motionBaseMs: 180,
  motionSlowMs: 240,
  easeMotion: 'cubic-bezier(.22,.61,.36,1)',
} as const;
