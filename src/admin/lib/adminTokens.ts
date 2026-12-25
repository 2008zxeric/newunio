// 后台设计 token（P0 第二批新增组件统一引用，不全站改版）
// 视觉方向：深墨绿 + 琥珀金 + 暖米白（见 unio-admin-upgrade/04-ux-ops-design.md §4.1）
export const adminTokens = {
  ink: '#1e3a32',        // 深墨绿：浮动批量条底、主按钮、待办标题
  inkSoft: '#2c4a3e',
  amber: '#c08a3e',      // 琥珀金：强调数字、关键标记（不大面积作底）
  cream: '#f7f3ea',      // 暖米白：卡片底
  paper: '#fffdf8',
  border: '#e3dccb',
  text: '#22302a',
  muted: '#6b756e',
  success: '#2e7d4f',
  warning: '#b45309',
  danger: '#b3261e',
  info: '#2563eb',
  radiusCard: 16,
  radiusControl: 10,
} as const;
